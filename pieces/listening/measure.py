"""What We Hear in Each Other: the bench. How each relationship came out, measured from a pass's score and the players' log,
and each player's level alone. usage: python3 measure.py TAG [stems_dir]
  relations: per movement, phrases, median phrase length, how many players sound at once, roughness between different
             players' concurrent notes (Sethares, 6 partials at 1/k, per second of overlap), the spread of onsets where
             three or more players start within 0.15 s, and how far apart the players' tunings sit.
  balance (with stems_dir holding guitar.wav, cello.wav, flute.wav, harmonica.wav, each the player alone and dry): its
             level while it plays (K-weighted roughly: 38 Hz high-pass, +4 dB above 1.5 kHz; blocks of 0.4 s within
             30 dB of its loudest)."""
import json, re, sys, os
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
_N = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def midi(n): m = re.match(r"([A-G])(#|b)?(-?\d)", n); return 12 * (int(m[3]) + 1) + _N[m[1]] + (1 if m[2] == '#' else -1 if m[2] == 'b' else 0)
def rough(f1, f2):
    r = 0
    for i in range(1, 7):
        for j in range(1, 7):
            a, b = f1 * i, f2 * j; s = 0.24 / (0.0207 * min(a, b) + 18.96); df = abs(a - b); r += min(1 / i, 1 / j) * (np.exp(-3.5 * s * df) - np.exp(-5.75 * s * df))
    return r
def relations(tag):
    S = json.load(open(f'{HERE}/{tag}.score.json')); RL = json.load(open(f'{HERE}/{tag}.relations.json'))
    marks = S['marks']; edges = [m['t'] for m in marks] + [S['length']]; notes = []
    for e in S['events']:
        if e['src'] in ('cello', 'flute'):
            t = e['t']; spb = 60 / e['bpm']
            for tok in e['notes'].split():
                n, b = tok.split(':'); d = float(b) * spb; notes.append((t, t + d, 440 * 2 ** ((midi(n) - 69 + e['cents'] / 100) / 12), e['player'])); t += d
        else:
            c = e.get('cents', 0) if e['src'] == 'nylon' else (e['bend'][0][1] if e.get('bend') else 0)
            notes.append((e['t'], e['t'] + e['len'], 440 * 2 ** ((midi(e['note']) - 69 + c / 100) / 12), e['player']))
    rows = []
    for m, a, b in zip(marks, edges[:-1], edges[1:]):
        N = [x for x in notes if a <= x[0] < b]; grid = np.arange(a, b, 0.1)
        playing = np.array([len({x[3] for x in N if x[0] <= g < x[1]}) for g in grid])
        R = ov = 0.0
        for i in range(len(N)):
            for j in range(i + 1, len(N)):
                p, q = N[i], N[j]
                if p[3] == q[3]: continue
                o = min(p[1], q[1]) - max(p[0], q[0])
                if o > 0: R += rough(p[2], q[2]) * o; ov += o
        L = [l for l in RL['log'] if 'player' in l and a <= l['t'] < b]
        starts = sorted((l['t'], l['player']) for l in L); groups, cur = [], []
        for t, p in starts:
            if cur and t - cur[0][0] > 0.15: groups.append(cur); cur = []
            cur.append((t, p))
        if cur: groups.append(cur)
        spread = [1000 * np.std([t for t, _ in g]) for g in groups if len({p for _, p in g}) >= 3]
        by = {}
        for l in L: by.setdefault(l['player'], []).append(l['cents'])
        whats = {}
        for l in L: whats[l['what']] = whats.get(l['what'], 0) + 1
        rows.append(dict(section=m['label'], phrases=len(L), median_phrase_s=round(float(np.median([l['end'] - l['t'] for l in L])), 2) if L else 0,
                         two_or_more=f"{100 * np.mean(playing >= 2):.0f}%", rough_per_s=round(R / ov, 3) if ov else 0,
                         onset_sd_ms=round(float(np.median(spread)), 1) if spread else None,
                         tuning_sd_cents=round(float(np.std([np.mean(v) for v in by.values()])), 1) if len(by) > 1 else 0, actions=whats))
    return rows
def balance(tag, stems):
    from scipy.io import wavfile
    from scipy.signal import lfilter, butter
    S = json.load(open(f'{HERE}/{tag}.score.json')); marks = S['marks']; edges = [m['t'] for m in marks] + [S['length']]; out = {}
    for p in ['guitar', 'cello', 'flute', 'harmonica']:
        sr, x = wavfile.read(f'{stems}/{p}.wav'); x = x.astype(np.float64); x /= 32768 if np.abs(x).max() > 2 else 1
        b, a = butter(2, 38 / (sr / 2), 'high'); y = lfilter(b, a, x, axis=0); b2, a2 = butter(1, 1500 / (sr / 2), 'high'); y = y + (10 ** (4 / 20) - 1) * lfilter(b2, a2, y, axis=0)
        e = (y ** 2).mean(1); hop = int(0.4 * sr); blk = np.array([e[i:i + hop].mean() for i in range(0, len(e) - hop, hop)]); t = np.arange(len(blk)) * 0.4
        out[p] = []
        for a_, b_ in zip(edges[:-1], edges[1:]):
            bb = blk[(t >= a_) & (t < b_)]; act = bb[bb > bb.max() * 1e-3] if bb.size and bb.max() > 0 else bb
            out[p].append(round(10 * np.log10(act.mean() + 1e-20), 1) if act.size else None)
    return [m['label'] for m in marks], out
if __name__ == '__main__':
    for r in relations(sys.argv[1]): print(r)
    if len(sys.argv) > 2:
        labels, out = balance(sys.argv[1], sys.argv[2])
        for k, lab in enumerate(labels): print(lab, {p: v[k] for p, v in out.items()})
