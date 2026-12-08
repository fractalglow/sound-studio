"""The ear's musical vocabulary, v0.3: notes, melody, chords, key, dynamics, returning passages.

usage: python3 read_music.py piece.wav out_prefix "title"

It says what it hears and, just as plainly, what it does not: "melody: none".
Every claim is a measurement or a rule stated here; nothing is a reading.

How it hears:
  notes      at each onset, the pitches present are found by harmonic grouping: a candidate
             fundamental scores by the partials at its whole multiples; the best is taken, its
             partials removed, and again, up to 6. A note is NEW if its fundamental rose 6 dB
             across the onset. Pitches more than 35 cents from equal temperament are set aside
             as inharmonic partials (a stone's second mode, for instance), not notes.
  melody     the highest new note at each onset (a "skyline").
  chords     the new notes at an onset (a strum), or the notes ringing in a window, named by
             template: major, minor, 7, maj7, m7, dim, aug, sus2, sus4, power; bass gives "/E".
  key        Krumhansl-Kessler profiles against the duration-weighted pitch classes.
  dynamics   the attack level of each onset; a crescendo is a rise of 6 dB or more across at
             least 4 onsets and 3 s with a clear trend (r^2 >= 0.5).
  returns    the note sequence searched for passages of 4 or more notes, with at least 2
             different pitches, that come back exactly or transposed.
"""
import json, math, sys
import numpy as np
sys.path.insert(0, '/home/claude/soundstudio/ear')
import ear
import read_piece as rp

PC = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
TEMPL = {'': [0, 4, 7], 'm': [0, 3, 7], '7': [0, 4, 7, 10], 'maj7': [0, 4, 7, 11], 'm7': [0, 3, 7, 10],
         'dim': [0, 3, 6], 'aug': [0, 4, 8], 'sus2': [0, 2, 7], 'sus4': [0, 5, 7], '5': [0, 7]}
KK_MAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88]
KK_MIN = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]


def midi_of(f):
    m = 69 + 12 * math.log2(f / 440.0)
    return int(round(m)), 100 * (m - round(m))


def name(m):
    return f"{PC[m % 12]}{m // 12 - 1}"


def amp_at(pk, f, tol=0.015):
    best = 0.0
    for q, a in pk:
        if abs(q / f - 1) < tol and a > best:
            best = a
    return best


def find_notes(pk, fmin=60, fmax=1400, max_notes=6):
    """Greedy harmonic grouping over spectral peaks [(hz, amp)]."""
    if not pk:
        return []
    pk = list(pk)
    top = max(a for _, a in pk)
    found = []
    first = None
    for _ in range(max_notes):
        cands = set()
        for f, a in pk:
            if a < top * 10 ** (-45 / 20):
                continue
            for d in (1, 2, 3):
                if fmin <= f / d <= fmax:
                    cands.add(f / d)
        best, bf = 0.0, None
        for c in cands:
            a1 = amp_at(pk, c)
            if a1 < top * 10 ** (-35 / 20):        # the fundamental must really be there
                continue
            s = sum(amp_at(pk, k * c) / math.sqrt(k) for k in range(1, 9))
            if s > best:
                best, bf = s, c
        if bf is None or (first and best < 0.12 * first):
            break
        first = first or best
        a1 = amp_at(pk, bf)
        found.append((bf, a1, best))
        pk = [(f, a) for f, a in pk if min(abs(f / (k * bf) - 1) for k in range(1, 9)) > 0.015]
        if not pk:
            break
    return found


def name_chord(weights, bass_pc=None):
    """weights: {pc: weight}. Returns (name, fit) or (None, 0)."""
    pcs = {p for p, w in weights.items() if w > 0}
    if len(pcs) < 2:
        return None, 0.0
    total = sum(weights.values())
    best = (None, 0.0)
    for r in range(12):
        for q, iv in TEMPL.items():
            tones = {(r + i) % 12 for i in iv}
            if q == '5' and len(pcs) > 2:
                continue
            missing = [t for t in tones if t not in pcs]
            if len(missing) > (1 if len(tones) == 4 else 0):
                continue
            if len(tones) == 4 and (r % 12) in missing:
                continue
            inside = sum(w for p, w in weights.items() if p in tones)
            fit = inside / total - 0.15 * len(missing) + (0.02 if r == bass_pc else 0) - (0.01 if len(tones) == 4 else 0)
            if fit > best[1]:
                nm = PC[r] + q
                if bass_pc is not None and bass_pc != r and bass_pc in tones:
                    nm += '/' + PC[bass_pc]
                best = (nm, fit)
    return best if best[1] >= 0.75 else (None, best[1])


def key_of(hist):
    v = np.array(hist, float)
    if v.sum() <= 0:
        return []
    out = []
    for r in range(12):
        for nm, prof in (('major', KK_MAJ), ('minor', KK_MIN)):
            p = np.roll(prof, r)
            c = float(np.corrcoef(v, p)[0, 1])
            out.append((c, f"{PC[r]} {nm}"))
    out.sort(reverse=True)
    return out[:2]


def lcs_repeats(seq, key, min_len=4):
    """Repeated non-overlapping passages in seq (by key), longest first."""
    n = len(seq)
    found = []
    used = set()
    k = [key(s) for s in seq]
    best = []
    for i in range(n):
        for j in range(i + 1, n):
            L = 0
            while j + L < n and i + L < j and k[i + L] == k[j + L]:
                L += 1
            if L >= min_len:
                best.append((L, i, j))
    best.sort(reverse=True)
    for L, i, j in best:
        span = set(range(i, i + L)) | set(range(j, j + L))
        if span & used:
            continue
        used |= span
        found.append((L, i, j))
    return found


def listen(path, title):
    sr, raw = ear.wavfile.read(path)
    st = raw.astype(float) / 32768.0
    x = st.mean(axis=1) if st.ndim > 1 else st
    dur = len(x) / sr
    ons = rp.onset_times(x, sr)
    events = []
    for i, o in enumerate(ons):
        nxt = ons[i + 1] if i + 1 < len(ons) else dur
        a = o + 0.03
        L = max(0.08, min(0.35, nxt - a - 0.005))
        if a + L > dur:
            continue
        fq, mg = ear.spectrum(x, sr, a, L, pad=8)
        pk = rp.peaks(fq, mg, floor_db=-50, max_n=40, fmin=50, fmax=8000)
        notes = find_notes(pk)
        # Outtake ear 014: beating swells a held pitch by 6 dB several times a second; a raindrop's
        # onset on a swell made the ear think the E4 was played again. "New" now means louder than
        # it was anywhere in the previous 0.3 s (three 0.1 s looks).
        befores = []
        for k in range(3):
            b0 = o - 0.01 - 0.1 * (k + 1)
            if b0 >= 0:
                fqb, mgb = ear.spectrum(x, sr, b0, 0.1, pad=8)
                befores.append(rp.peaks(fqb, mgb, floor_db=-60, max_n=40, fmin=50, fmax=8000))
        # bring "before" amplitudes onto the same scale: compare to the loudest peak after
        lvl_after = 20 * math.log10(max(a for _, a in pk) + 1e-20) if pk else -200
        attack = 20 * math.log10(math.sqrt(float(np.mean(x[int(o * sr):int(min(dur, o + 0.06) * sr)] ** 2))) + 1e-12)
        ev = {'t': round(o, 3), 'attack_db': round(attack, 1), 'notes': []}
        ref = notes[0][1] if notes else 1
        # does each pitch last? (outtake ear 012: raindrop bubbles, 20 ms pure tones, were named
        # as notes B5, A#5, F6... and Tuning by Beats read as a 39-note melody)
        fql, mgl = ear.spectrum(x, sr, o + 0.16, 0.14, pad=8) if o + 0.30 <= dur else (None, None)
        pkl = rp.peaks(fql, mgl, floor_db=-70, max_n=60, fmin=50, fmax=8000) if fql is not None else []
        for f, a1, sc in notes:
            m, c = midi_of(f)
            # amplitude before, scaled by window lengths (spectrum magnitude grows with length)
            before = max([amp_at(pb, f) * (L / 0.1) for pb in befores] or [0.0])
            new = before < a1 * 10 ** (-6 / 20)
            later = amp_at(pkl, f, tol=0.03) * (L / 0.14) if fql is not None else a1
            transient = later < a1 * 10 ** (-24 / 20)
            # Outtake ear 013: a lone pure tone is a partial, not a note. The stone's 4th mode
            # (982.6 Hz, 10 cents from B5) lasts and passed every test; big raindrops too.
            # A note shows at least one harmonic (2f or 3f) within 40 dB.
            pure = max(amp_at(pk, 2 * f), amp_at(pk, 3 * f)) < a1 * 10 ** (-40 / 20)
            transient = transient or pure
            absdb = 20 * math.log10(2 * a1 / (0.35875 * L * sr) + 1e-12)
            ev['notes'].append({'abs_db': round(absdb, 1), 'note': name(m), 'midi': m, 'hz': round(f, 2), 'cents': round(c, 1),
                                'db': round(20 * math.log10(a1 / ref), 1), 'new': bool(new),
                                'inharmonic': abs(c) > 35, 'transient': bool(transient)})
        events.append(ev)
    return dur, x, sr, events


def analyse(dur, x, sr, events, title):
    # Too quiet to count: a note more than 40 dB under the loudest note of the piece
    # (two stray -68 dBFS bubbles made a false 52 dB "diminuendo" in Tuning by Beats).
    lv = [n['abs_db'] for e in events for n in e['notes'] if not n['inharmonic'] and not n['transient']]
    top = max(lv) if lv else 0
    for e in events:
        for n in e['notes']:
            if n['abs_db'] < top - 40:
                n['transient'] = True
                n['too_quiet'] = True
    # melody: highest new, pitched note per onset (within 24 dB of that onset's loudest)
    mel = []
    for e in events:
        new = [n for n in e['notes'] if n['new'] and not n['inharmonic'] and not n['transient'] and n['db'] > -24]
        if new:
            top = max(new, key=lambda n: n['midi'])
            mel.append({'t': e['t'], 'note': top['note'], 'midi': top['midi']})
    distinct = sorted({m['midi'] for m in mel})
    pcc = {}
    for m in mel:
        pcc[m['midi'] % 12] = pcc.get(m['midi'] % 12, 0) + 1
    strong_pcs = [p for p, c in pcc.items() if c >= 0.08 * len(mel)]
    has_melody = len(mel) >= 4 and len(strong_pcs) >= 3
    steps = leaps = same = 0
    for a, b in zip(mel, mel[1:]):
        d = abs(b['midi'] - a['midi'])
        if d == 0: same += 1
        elif d <= 2: steps += 1
        else: leaps += 1
    # chords: new notes at an onset (3+ pitch classes), else nothing for that onset
    chords = []
    for e in events:
        new = [n for n in e['notes'] if n['new'] and not n['inharmonic'] and not n['transient'] and n['db'] > -30]
        pcs = {}
        for n in new:
            pcs[n['midi'] % 12] = pcs.get(n['midi'] % 12, 0) + 10 ** (n['db'] / 20)
        if len(pcs) >= 3:
            bass = min(new, key=lambda n: n['midi'])['midi'] % 12
            nm, fit = name_chord(pcs, bass)
            chords.append({'t': e['t'], 'chord': nm or 'unnamed', 'fit': round(fit, 2),
                           'notes': ' '.join(n['note'] for n in sorted(new, key=lambda n: n['midi']))})
    named = [c for c in chords if c['chord'] != 'unnamed']
    # key from duration-weighted pitch classes of all pitched notes
    hist = [0.0] * 12
    for i, e in enumerate(events):
        span = (events[i + 1]['t'] if i + 1 < len(events) else dur) - e['t']
        for n in e['notes']:
            if not n['inharmonic'] and not n['transient'] and n['db'] > -30:
                hist[n['midi'] % 12] += 10 ** (n['db'] / 20) * min(span, 4)
    keys = key_of(hist) if sum(1 for h in hist if h > 0.05 * sum(hist)) >= 3 else []
    # dynamics: attack levels. Outtake ear 011: taking the longest qualifying trend smeared a
    # crescendo at 0:11-0:15 into "0:00-0:15, +8 dB". Now: seed on the steepest clear trend
    # (4+ onsets, 3+ s, r^2 >= 0.6), grow it while the trend holds, keep it, repeat.
    dyn = []
    att = []   # each onset's loudest new lasting note, at its own level (not everything sounding then)
    for e in events:
        nn = [n for n in e['notes'] if n['new'] and not n['inharmonic'] and not n['transient']]
        if nn:
            att.append((e['t'], max(n['abs_db'] for n in nn)))
    def fit(i, j):
        ts = np.array([a[0] for a in att[i:j + 1]]); ls = np.array([a[1] for a in att[i:j + 1]])
        sl, ic = np.polyfit(ts, ls, 1); pred = sl * ts + ic
        r2 = 1 - np.sum((ls - pred) ** 2) / (np.sum((ls - ls.mean()) ** 2) + 1e-12)
        return sl, r2, ts[-1] - ts[0]
    taken = set()
    while True:
        cands = []
        for i in range(len(att)):
            for j in range(i + 3, len(att)):
                if any(k in taken for k in range(i, j + 1)):
                    break
                sl, r2, span = fit(i, j)
                if span >= 3 and r2 >= 0.6 and abs(sl * span) >= 6:
                    cands.append((abs(sl), i, j, sl))
        if not cands:
            break
        _, i, j, sl0 = max(cands)
        grew = True
        while grew:
            grew = False
            for ni, nj in ((i - 1, j), (i, j + 1)):
                if ni < 0 or nj >= len(att) or ni in taken or nj in taken:
                    continue
                sl, r2, span = fit(ni, nj)
                if r2 >= 0.7 and sl * sl0 > 0 and abs(sl) >= 0.8 * abs(sl0):
                    i, j, grew = ni, nj, True
                    break
        sl, r2, span = fit(i, j)
        dyn.append({'kind': 'crescendo' if sl > 0 else 'diminuendo', 'from_s': att[i][0], 'to_s': att[j][0],
                    'change_db': round(sl * span, 1), 'r2': round(r2, 2)})
        taken |= set(range(i, j + 1))
    dyn.sort(key=lambda d: d['from_s'])
    # returns: melody passages, exact and transposed
    rets = []
    if mel:
        for L, a, b in lcs_repeats(mel, lambda m: m['midi']):
            seg = mel[a:a + L]
            if len({m['midi'] for m in seg}) >= 3:
                rets.append({'kind': 'exact', 'notes': L, 'first': [seg[0]['t'], mel[a + L - 1]['t']],
                             'again': [mel[b]['t'], mel[b + L - 1]['t']], 'passage': ' '.join(m['note'] for m in seg)})
        iv = [{'t': m['t'], 'iv': n['midi'] - m['midi'], 'midi': m['midi']} for m, n in zip(mel, mel[1:])]
        for L, a, b in lcs_repeats(iv, lambda q: q['iv'], min_len=3):
            shift = iv[b]['midi'] - iv[a]['midi']
            if shift != 0 and len({q['iv'] for q in iv[a:a + L]}) >= 2:
                rets.append({'kind': f"transposed {'+' if shift > 0 else ''}{shift} semitones", 'notes': L + 1,
                             'first': [iv[a]['t'], mel[a + L]['t']], 'again': [iv[b]['t'], mel[b + L]['t']],
                             'passage': ' '.join(m['note'] for m in mel[a:a + L + 1])})
    if chords:
        for L, a, b in lcs_repeats(named, lambda c: c['chord'], min_len=3):
            seg = named[a:a + L]
            if len({c['chord'] for c in seg}) >= 2:
                rets.append({'kind': 'chord progression', 'notes': L, 'first': [seg[0]['t'], seg[-1]['t']],
                             'again': [named[b]['t'], named[b + L - 1]['t']], 'passage': ' '.join(c['chord'] for c in seg)})
    return {'title': title, 'length_s': round(dur, 2), 'onsets': len(events),
            'melody': {'present': has_melody, 'notes': mel, 'range': [name(distinct[0]), name(distinct[-1])] if distinct else None,
                       'steps': steps, 'leaps': leaps, 'repeated': same},
            'chords': chords, 'key': [{'key': k, 'r': round(c, 2)} for c, k in keys],
            'dynamics': dyn, 'attack_range_db': round(max(a for _, a in att) - min(a for _, a in att), 1) if att else 0,
            'returns': rets, 'events': events}


def fmt_t(t):
    return f"{int(t // 60)}:{t % 60:04.1f}"


def report(R):
    L = [f"MUSIC: {R['title']}", f"Length {R['length_s']} s, {R['onsets']} onsets. Read by the ear v0.3. Measurements and stated rules only; nothing here is a reading.", '']
    m = R['melody']
    if m['present']:
        L.append(f"Melody: {len(m['notes'])} notes, {m['range'][0]} to {m['range'][1]}; {m['steps']} steps, {m['leaps']} leaps, {m['repeated']} repeated notes.")
        L.append('  ' + '  '.join(f"{fmt_t(n['t'])} {n['note']}" for n in m['notes'][:64]) + (' ...' if len(m['notes']) > 64 else ''))
    else:
        why = 'no new pitched notes' if not m['notes'] else f"{len(m['notes'])} new notes, but only {len([1 for p in set(n['midi'] % 12 for n in m['notes']) if sum(1 for q in m['notes'] if q['midi'] % 12 == p) >= 0.08 * len(m['notes'])])} pitch class(es) carry 8% or more"
        L.append(f"Melody: none ({why}; a melody needs 4 or more notes on 3 or more pitch classes, each at least 8% of the notes).")
    named = [c for c in R['chords'] if c['chord'] != 'unnamed']
    if named:
        L.append(f"Chords: {len(named)} named" + (f", {len(R['chords']) - len(named)} unnamed" if len(R['chords']) > len(named) else '') + ':')
        L.append('  ' + '  '.join(f"{fmt_t(c['t'])} {c['chord']}" for c in named[:48]))
    else:
        L.append('Chords: none (no onset brought 3 or more pitch classes that fit a chord).' if not R['chords'] else f"Chords: none named ({len(R['chords'])} groups of 3+ notes fit no template).")
    if R['key']:
        k = R['key']
        L.append(f"Key: {k[0]['key']} (r = {k[0]['r']}), next {k[1]['key']} ({k[1]['r']})." + (' Weak: below 0.6, treat as no clear key.' if k[0]['r'] < 0.6 else ' Ambiguous: the two are within 0.05.' if k[0]['r'] - k[1]['r'] < 0.05 else ''))
    else:
        L.append('Key: none (fewer than 3 pitch classes carry 5% or more of the sounding notes).')
    if R['dynamics']:
        L.append('Dynamics: ' + '; '.join(f"{d['kind']} {fmt_t(d['from_s'])} to {fmt_t(d['to_s'])}, {'+' if d['change_db'] > 0 else ''}{d['change_db']} dB" for d in R['dynamics']) + f". Note levels span {R['attack_range_db']} dB.")
    else:
        L.append(f"Dynamics: no crescendo or diminuendo (no trend of 6 dB over 3 s). Note levels span {R['attack_range_db']} dB.")
    if R['returns']:
        L.append('Returning passages:')
        for r in R['returns'][:8]:
            L.append(f"  {r['kind']}: {r['notes']} {'chords' if r['kind'] == 'chord progression' else 'notes'} at {fmt_t(r['first'][0])}-{fmt_t(r['first'][1])} come back at {fmt_t(r['again'][0])}-{fmt_t(r['again'][1])}: {r['passage']}")
    else:
        L.append('Returning passages: none (no passage of 4+ notes on 3+ pitches, or 3+ chords, comes back).')
    L.append('')
    L.append("Limits: melody is the highest new note at each onset, so chord tops count as melody; a note doubled an octave higher inside a chord is heard as the lower note's overtone, so strummed tops read low; notes that begin without a broadband attack are missed; pitches gone within 0.16 s (raindrop bubbles, clicks), and lone pure tones with no harmonic (a stone's modes), are not notes, so pure sine-wave music is not heard as notes; notes 40 dB under the loudest note are ignored; a note repeated while it still rings is not counted again (it can't be told from a beat's swell); a return must match exactly, so one missed note hides it; inharmonic partials (more than 35 cents off) are set aside, not named.")
    return '\n'.join(L)


if __name__ == '__main__':
    path, prefix, title = sys.argv[1:4]
    dur, x, sr, events = listen(path, title)
    R = analyse(dur, x, sr, events, title)
    txt = report(R)
    open(prefix + '.music.txt', 'w').write(txt)
    json.dump(R, open(prefix + '.music.json', 'w'), indent=1, default=float)
    print(txt)
