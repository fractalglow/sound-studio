"""Rays, v0.1: the piece heard from several vantage points.

usage: python3 rays.py piece.wav out_prefix "title"

Dictionary (AT term -> what this code computes):
  observer / vantage   a point in the piece's space: a register (MIDI note) and a place left to right.
  attenuation          how much a sound is dimmed for that observer: 1 dB per semitone away from its
                       register, 12 dB per full width of the stereo field away from its place; and, since
                       a ray is a path, for leaving the ray's last sound (see cast()).
  ray                  at each moment a sound begins, the sound most present to the observer (its level
                       less its attenuation; nothing more than 40 dB under the most present sound of the
                       piece); the path of these is the ray: what that observer hears.
Each ray is then read like a line: range, kinds of sound, in key, steps, melody by the same rule as the
relational ear (read_music.py). A piece is relationally constituted if its rays differ: the same sounds,
heard from elsewhere, make a different piece.
"""
import json, math, sys
import numpy as np
sys.path.insert(0, '/home/claude/soundstudio/ear')
import read_music as rm

VANTAGES = [('from above', 96, 0.0), ('from below', 33, 0.0), ('from the left', 72, -1.0), ('from the right', 72, 1.0)]


def cast(sounds, target, pan):
    """A ray follows a path. (v0.1's first cast took a fresh snapshot at every moment and zigzagged
    between the tune and the tops of strums.) Presence now also pays for leaving the ray's last sound:
    0.7 dB per semitone, 6 dB per half-width of the stereo field, 6 dB to change kind; and the ray holds
    rather than take a sound that, after paying for the jump, is more than 10 dB under what it has been following."""
    live = [e for e in sounds if not e.get('faint')]
    if not live:
        return []
    att = lambda e: abs(e['midi'] - target) * 1.0 + abs(e['pan'] - pan) * 12.0
    top = max(e['db'] - att(e) for e in live)
    live.sort(key=lambda e: e['t'])
    ray, i, recent = [], 0, None
    while i < len(live):
        j = i
        while j < len(live) and live[j]['t'] - live[i]['t'] <= 0.04:
            j += 1
        def pres(e):
            p_ = e['db'] - att(e)
            if ray:
                q = ray[-1]
                p_ -= abs(e['midi'] - q['midi']) * 0.7 + abs(e['pan'] - q['pan']) * 12.0 + (6 if e['kind'] != q['kind'] else 0)
            return p_
        best = max(live[i:j], key=pres)
        lvl = best['db'] - att(best); pv = pres(best)
        # hold: take a sound only if, after paying for the jump, it is within 10 dB of what the ray has
        # been following (a listener tracking the top line waits through a rest; it does not drop two octaves)
        if lvl >= top - 40 and (recent is None or pv >= recent - 10):
            ray.append(best)
            recent = lvl if recent is None else 0.7 * recent + 0.3 * lvl
        i = j
    return ray


def describe(ray, key):
    if len(ray) < 4:
        return {'sounds': len(ray), 'melody': False, 'why_not': ['fewer than 4 sounds']}
    mids = [e['midi'] for e in ray]
    kinds = {}
    for e in ray:
        kinds[e['kind']] = kinds.get(e['kind'], 0) + 1
    ivs = [abs(b - a) for a, b in zip(mids, mids[1:])]
    pcc = {}
    for m in mids:
        pcc[m % 12] = pcc.get(m % 12, 0) + 1
    strong = [p for p, c in pcc.items() if c >= 0.08 * len(ray)]
    why = []
    ink = None
    if key:
        kr = rm.PC.index(key.split()[0]); km = key.split()[1]
        k_in = sum(((m - kr) % 12) in rm.SCALE[km] for m in mids); ink = k_in / len(mids)
        p0 = len(rm.SCALE[km]) / 12; n_ = len(mids)
        # the same binomial tail, summed in logs: with thousands of sounds the exact counts overflow a float (outtake ear 001)
        lt = [math.lgamma(n_ + 1) - math.lgamma(j + 1) - math.lgamma(n_ - j + 1) + j * math.log(p0) + (n_ - j) * math.log(1 - p0) for j in range(k_in, n_ + 1)]
        mx = max(lt); pval = math.exp(mx) * sum(math.exp(x - mx) for x in lt)
        if ink < 0.7 or pval >= 0.05:
            why.append(f"{round(100 * ink)}% in key, no more than chance would give (p = {pval:.2f})")
    else:
        why.append('no key to relate to')
    if len(strong) < 3:
        why.append(f"only {len(strong)} pitch class(es) carry 8%+")
    med = float(np.median(ivs))
    if med > 5:
        why.append(f"median step {med:g} semitones")
    return {'sounds': len(ray), 'kinds': kinds, 'range': [rm.name(min(mids)), rm.name(max(mids))], 'in_key': round(ink, 2) if ink is not None else None,
            'median_step': med, 'melody': not why, 'why_not': why, 'first': [{'t': e['t'], 'note': e['note'], 'kind': e['kind']} for e in ray[:24]]}


def run(path, prefix, title):
    dur, sounds, groups = rm.listen(path, title)
    R = rm.analyse(dur, sounds, groups, title)
    key = R['key'][0]['key'] if R['key'] and R['key'][0]['r'] >= 0.7 else None
    out = {}
    L = [f"RAYS: {title}", f"Heard from {len(VANTAGES)} vantage points. Rays v0.1; definitions in the file's header. Measurements and stated rules only.", '']
    rays = {}
    for nm, tgt, pan in VANTAGES:
        ray = cast(sounds, tgt, pan)
        rays[nm] = ray
        d = describe(ray, key)
        out[nm] = d
        if d['sounds'] < 4:
            L.append(f"{nm.capitalize()}: {d['sounds']} sounds; too few to read."); continue
        kinds = ', '.join(f"{n} {k}" for k, n in sorted(d['kinds'].items(), key=lambda q: -q[1]))
        L.append(f"{nm.capitalize()}: {d['sounds']} sounds ({kinds}), {d['range'][0]} to {d['range'][1]}" + (f", {round(100 * d['in_key'])}% in key" if d['in_key'] is not None else '') + f", median step {d['median_step']:g}. " +
                 ('MELODY.' if d['melody'] else 'Not melody: ' + '; '.join(d['why_not']) + '.'))
        L.append('  ' + '  '.join(f"{rm.fmt_t(e['t'])} {e['note']}" for e in d['first'][:16]) + (' ...' if d['sounds'] > 16 else ''))
    # how much do the rays differ? share of moments where two vantages hear the same sound
    names = [v[0] for v in VANTAGES]
    L.append('')
    L.append('How alike the rays are (share of sounds two vantages both hear):')
    for a in range(len(names)):
        for b in range(a + 1, len(names)):
            A = {id(e) for e in rays[names[a]]}; B = {id(e) for e in rays[names[b]]}
            if A or B:
                L.append(f"  {names[a]} / {names[b]}: {round(100 * len(A & B) / max(1, len(A | B)))}%")
    txt = '\n'.join(L)
    open(prefix + '.rays.txt', 'w').write(txt)
    json.dump(out, open(prefix + '.rays.json', 'w'), indent=1, default=float)
    return txt


if __name__ == '__main__':
    print(run(*sys.argv[1:4]))
