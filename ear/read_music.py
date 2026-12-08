"""The ear's musical hearing, v0.4: relations, not gates.

usage: python3 read_music.py piece.wav out_prefix "title"

v0.3 decided what was a note by thresholds (it must last, it must have harmonics) and threw the
rest away. Colin's correction: any sound can be a note; whether it is heard as music depends on
how it relates to the rest. So v0.4 keeps every pitched sound and listens for relations.

1. SOUNDS. Every pitched sound is kept, with:
     kind      harmonic (partials at whole multiples: string-like) | struck (several pure partials
               at non-whole ratios starting together: bar- or bell-like) | pure, long | pure, short
               (drop-like). The ear names kinds of sound, not instruments.
     strength  how firmly it suggests a pitch, 0-1: harmonic 1.0 (0.7 with no harmonic in view);
               struck 0.5; pure 0.7 x min(1, cycles/40). A degree, never a gate.
     plus      pitch (with cents), when, how long it lasts, how loud, where it sits left to right.
   Harmonic and struck sounds are found at onsets by harmonic grouping. Short pure sounds are
   found by a fine-grained tracker that follows each sine-like peak frame by frame, because
   onsets miss most of a dense rain.
   Faint: a sound 40 dB under the loudest sound of the piece is counted but not used in relations.

2. RELATIONS.
     key       Krumhansl-Kessler profiles against pitch classes weighted by level, duration and
               strength; each sound is then in key or not.
     pulse     the time grid (0.25-4 s) that catches the most sound onsets within 40 ms.
     lines     sounds join into lines by nearness in pitch, time, position, kind and level (how
               listeners separate a tune from its accompaniment, or rain from a song).
     melody    a verdict on a line, by stated rule: 4+ sounds; 3+ pitch classes each 8%+ of them;
               70%+ in key AND more in key than chance would give (binomial p < 0.05); median step 5 semitones or less; at least half not merely the top of
               a chord. Reasons are given either way.
     chords    sounds that start together (3+ harmonic pitch classes). A louder sound, or one placed
               apart, at the top of the group is taken as a melody note sounding with the chord.
     concord   how many melody notes are tones of the chord beneath them.
     dynamics  crescendo/diminuendo on each melodic line and on the chords: 6 dB over 3 s, clear trend.
     returns   passages of a melody (4+ notes, 3+ pitches) or chord sequences (3+) that come back,
               exactly or transposed.
"""
import json, math, sys
import numpy as np
from scipy.signal import stft
sys.path.insert(0, '/home/claude/soundstudio/ear')
import ear
import read_piece as rp

PC = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
TEMPL = {'': [0, 4, 7], 'm': [0, 3, 7], '7': [0, 4, 7, 10], 'maj7': [0, 4, 7, 11], 'm7': [0, 3, 7, 10],
         'dim': [0, 3, 6], 'aug': [0, 4, 8], 'sus2': [0, 2, 7], 'sus4': [0, 5, 7], '5': [0, 7]}
KK_MAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88]
KK_MIN = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]
SCALE = {'major': [0, 2, 4, 5, 7, 9, 11], 'minor': [0, 2, 3, 5, 7, 8, 10, 11]}  # minor incl. raised 7th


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


def find_components(pk, fmin=50, fmax=2000, max_n=8):
    """Greedy harmonic grouping: candidate fundamentals scored by partials at whole multiples."""
    if not pk:
        return []
    pk = list(pk)
    top = max(a for _, a in pk)
    found, first = [], None
    for _ in range(max_n):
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
            if a1 < top * 10 ** (-40 / 20):
                continue
            s = sum(amp_at(pk, k * c) / math.sqrt(k) for k in range(1, 9))
            if s > best:
                best, bf = s, c
        if bf is None or (first and best < 0.08 * first):
            break
        first = first or best
        found.append((bf, amp_at(pk, bf)))
        pk = [(f, a) for f, a in pk if min(abs(f / (k * bf) - 1) for k in range(1, 9)) > 0.015]
        if not pk:
            break
    return found


def name_chord(weights, bass_pc=None):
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
            if len(missing) > (1 if len(tones) == 4 else 0) or (len(tones) == 4 and r in missing):
                continue
            inside = sum(w for p, w in weights.items() if p in tones)
            fit = inside / total - 0.15 * len(missing) + (0.02 if r == bass_pc else 0) - (0.01 if len(tones) == 4 else 0)
            if fit > best[1]:
                nm = PC[r] + q
                if bass_pc is not None and bass_pc != r and bass_pc in tones:
                    nm += '/' + PC[bass_pc]
                best = (nm, fit, sorted(tones))
    return (best[0], best[1], best[2]) if best[1] >= 0.75 else (None, best[1], [])


def key_of(hist):
    v = np.array(hist, float)
    if (v > 0.05 * v.sum()).sum() < 3:
        return []
    out = []
    for r in range(12):
        for nm, prof in (('major', KK_MAJ), ('minor', KK_MIN)):
            out.append((float(np.corrcoef(v, np.roll(prof, r))[0, 1]), r, nm))
    out.sort(reverse=True)
    return out[:2]


def lcs_repeats(seq, key, min_len=4):
    n = len(seq)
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
    used, found = set(), []
    for L, i, j in best:
        span = set(range(i, i + L)) | set(range(j, j + L))
        if not span & used:
            used |= span
            found.append((L, i, j))
    return found


def pan_of(l, r):
    """Inverse of the studio's equal-power pan: pan = 4/pi * atan2(R, L) - 1."""
    if l + r <= 0:
        return 0.0
    return float(4 / math.pi * math.atan2(r, l) - 1)


# ---------------------------------------------------------------- 1. sounds
def harmonic_and_struck(x, st, sr, dur, ons):
    """Sounds found at onsets: harmonic notes, struck (inharmonic) sounds, long pure tones."""
    nper = 4096
    fL, tL, ZL = stft(x, sr, nperseg=nper, noverlap=nper - 512)
    ML = np.abs(ZL)
    out, groups = [], []
    for gi, o in enumerate(ons):
        nxt = ons[gi + 1] if gi + 1 < len(ons) else dur
        a = o + 0.03
        L = max(0.08, min(0.35, nxt - a - 0.005))
        if a + L > dur:
            continue
        fq, mg = ear.spectrum(x, sr, a, L, pad=8)
        pk = rp.peaks(fq, mg, floor_db=-50, max_n=40, fmin=45, fmax=8000)
        befores = []
        for k in range(3):
            b0 = o - 0.01 - 0.1 * (k + 1)
            if b0 >= 0:
                fqb, mgb = ear.spectrum(x, sr, b0, 0.1, pad=8)
                befores.append(rp.peaks(fqb, mgb, floor_db=-60, max_n=60, fmin=45, fmax=8000))
        # Group only what is new. (A melody's E5 entering over a chord's ringing E4 sits at E4's 2nd
        # harmonic, and grouping over everything sounding let the old E4 absorb it.) A partial is new
        # if it is 6 dB louder than at any moment in the last 0.3 s.
        pk_new = [(f, a_) for f, a_ in pk if max([amp_at(pb, f) * (L / 0.1) for pb in befores] or [0.0]) < a_ * 10 ** (-6 / 20)]
        comps = find_components(pk_new)
        if st.ndim > 1:
            fql, mgl = ear.spectrum(st[:, 0], sr, a, L, pad=8)
            fqr, mgr = ear.spectrum(st[:, 1], sr, a, L, pad=8)
        new_pure, members = [], []
        for f, a1 in comps:
            m, c = midi_of(f)
            n_harm = sum(amp_at(pk_new, k * f) >= a1 * 10 ** (-40 / 20) for k in range(2, 7))
            # how long it lasts: its level frame by frame until 30 dB down (or 8 s)
            b = int(np.argmin(np.abs(fL - f)))
            j0 = int(np.searchsorted(tL, o + 0.03))
            tr = ML[max(0, b - 1):b + 2, j0:].max(axis=0) if j0 < ML.shape[1] else np.array([a1])
            ref = tr[:3].max() if len(tr) else 1
            # Outtake ear 028: strummed notes all "lasted" the 8 s maximum, because the next chords
            # re-struck the same frequency and the level never fell. A sound's own decay only goes
            # down: it ends where the level falls 30 dB, or where it rises 3 dB above its lowest so
            # far (something new has struck that frequency).
            end = len(tr); mn = ref
            for kk in range(1, len(tr)):
                if tr[kk] < ref * 10 ** (-30 / 20):
                    end = kk; break
                tk = o + 0.03 + kk * 512 / sr
                # a rise ends the sound only where something new is struck (an onset); a beat's swell does
                # not (outtake ear 030: beating ended the E4 pair after 0.1 s and orphaned its overtones)
                if kk * 512 / sr > 0.05 and tr[kk] > mn * 10 ** (3 / 20) and any(abs(tk - q) < 0.06 for q in ons):
                    end = kk; break
                mn = min(mn, tr[kk])
            last = end * 512 / sr
            pan = pan_of(amp_at(rp.peaks(fql, mgl, -60, 60, 45, 8000), f), amp_at(rp.peaks(fqr, mgr, -60, 60, 45, 8000), f)) if st.ndim > 1 else 0.0
            ev = {'t': round(o, 3), 'hz': round(f, 2), 'midi': m, 'note': name(m), 'cents': round(c, 1),
                  'db': round(20 * math.log10(2 * a1 / (0.35875 * L * sr) + 1e-12), 1),
                  'dur': round(min(8.0, last), 2), 'pan': round(pan, 2), 'group': gi}
            # Common fate: a harmonic sound's partials begin and fade together. In dense rain, one
            # bubble at a whole multiple of another made v0.4's first cut glue them into 120 long
            # "harmonic" sounds. Harmonic now needs 2+ harmonics and a fundamental lasting 0.1 s.
            if n_harm >= 2 and ev['dur'] >= 0.1:
                ev.update(kind='harmonic', strength=1.0)
                members.append(ev)
            else:
                new_pure.append(ev)
        # pure components starting together at non-whole ratios: one struck sound, pitched at its lowest
        new_pure = [e for e in new_pure if e['dur'] >= 0.6]    # pure sounds under 0.6 s are the drop tracker's (one place, one kind)
        if len(new_pure) >= 2:
            new_pure.sort(key=lambda e: e['hz'])
            lo = new_pure[0]
            ratios = [round(e['hz'] / lo['hz'], 3) for e in new_pure[1:]]
            if any(abs(r - round(r)) > 0.05 for r in ratios):
                lo = dict(lo, kind='struck', strength=0.5, partial_ratios=ratios, db=max(e['db'] for e in new_pure))
                members.append(lo)
            else:
                for e in new_pure:
                    members.append(dict(e, kind='pure, long', strength=0.7, harmonic_series_missing=True))
        elif new_pure:
            e = new_pure[0]
            members.append(dict(e, kind='pure, long', strength=0.7))
        # pure, short sounds are the tracker's job (it hears every drop); keep the rest
        members = [e for e in members if e['kind'] != 'pure, short']
        if members:
            groups.append({'t': round(o, 3), 'members': members})
            out += members
    return out, groups


def drop_like_band(x, st, sr, dur, held, nper, hop, flo, fhi, rise_max, min_d):
    """Short pure sounds (drop-like), tracked frame by frame in a fine STFT: a peak is followed while
    it stays within -3%..+12% per frame (bubbles rise); tracks of 9-250 ms become sounds. Peaks that
    are partials of held sounds (harmonics of a note, or a struck sound's partials) are left out."""
    f, t, Z = stft(x, sr, nperseg=nper, noverlap=nper - hop)
    M = np.abs(Z)
    if st.ndim > 1:
        _, _, ZLc = stft(st[:, 0], sr, nperseg=nper, noverlap=nper - hop)
        _, _, ZRc = stft(st[:, 1], sr, nperseg=nper, noverlap=nper - hop)
        ML, MR = np.abs(ZLc), np.abs(ZRc)
    floor = M.max() * 10 ** (-55 / 20)
    band = (f >= flo) & (f <= min(fhi, sr / 2 * 0.9))
    idxb = np.where(band)[0]
    active, done = [], []
    for j in range(M.shape[1]):
        col = M[idxb, j]
        pk = [idxb[i] for i in range(1, len(col) - 1) if col[i] > floor and col[i] >= col[i - 1] and col[i] > col[i + 1]
              and col[i] > 4 * np.median(col[max(0, i - 8):i + 9])]
        df = f[1] - f[0]
        cand = []
        for b in pk:                       # parabolic interpolation: true frequency between bins
            a_, b_, c_ = np.log(M[b - 1, j] + 1e-20), np.log(M[b, j] + 1e-20), np.log(M[b + 1, j] + 1e-20)
            den = a_ - 2 * b_ + c_
            d_ = 0.5 * (a_ - c_) / den if den != 0 else 0.0
            cand.append((f[b] + d_ * df, M[b, j], b))
        nxt = []
        used = set()
        for tr in active:
            lf = tr['f'][-1]
            best = None
            for ci, (cf, ca, cb) in enumerate(cand):
                if ci in used:
                    continue
                r = cf / lf
                if 0.97 <= r <= rise_max and (best is None or abs(r - 1.02) < abs(cand[best][0] / lf - 1.02)):
                    best = ci
            if best is not None:
                used.add(best); cf, ca, cb = cand[best]
                tr['f'].append(cf); tr['a'].append(ca); tr['b'].append(cb); tr['end'] = t[j]
                nxt.append(tr)
            else:
                done.append(tr)
        for ci, (cf, ca, cb) in enumerate(cand):
            if ci not in used:
                nxt.append({'start': t[j], 'end': t[j], 'f': [cf], 'a': [ca], 'b': [cb]})
        active = nxt
    done += active
    sounds = []
    for tr in done:
        d = tr['end'] - tr['start'] + hop / sr
        if not (min_d <= d <= 0.6):
            continue
        i0 = int(np.argmax(tr['a']))
        f0 = tr['f'][0]
        # a partial of something held?
        part = False
        tol = max(0.02, 1.5 * (sr / nper) / f0)   # never finer than the tracker can see
        # Outtake ear 019: a drop sung on a chord tone (D5 over a ringing D4) was thrown out as the
        # guitar's overtone. A track belongs to a held sound only if it began with it (common onset)
        # or did not rise (it was already there); a drop rising on top of a ringing partial is new.
        j0 = int(round(tr['start'] * sr / hop)); b0 = tr['b'][0]
        # Outtake ear 029: beating swells a held partial past 6 dB every cycle, so the tracker heard the
        # string pair's overtones as chains of "drops". As at onsets: new only if louder than at any
        # moment in the previous 0.3 s (a beat's swell only returns to where it already was).
        pre = M[max(0, b0 - 1):b0 + 2, max(0, j0 - int(0.3 * sr / hop)):max(1, j0 - int(0.02 * sr / hop))]
        rose = pre.size == 0 or pre.max() < max(tr['a']) * 10 ** (-6 / 20)
        for h in held:
            # a track that did not rise and sits on an overtone of a note struck in the last 8 s is that
            # note, however long its measured length (outtake ear 031: in dense rain, raindrop onsets
            # ended notes early and their beating overtones were orphaned as drops)
            if h.get('faint') or not (h['t'] - 0.02 <= tr['start'] <= h['t'] + max(h['dur'], 8.0)):
                continue
            ratios = range(1, 41) if h['kind'] == 'harmonic' else [1] + h.get('partial_ratios', [])
            if any(abs(f0 / (k * h['hz']) - 1) < tol for k in ratios):
                if abs(tr['start'] - h['t']) <= 0.04 or not rose:
                    part = True; break
        if part:
            continue
        m, c = midi_of(f0)
        cols = range(int(round(tr['start'] * sr / hop)), int(round(tr['start'] * sr / hop)) + len(tr['b']))
        if st.ndim > 1:
            l = sum(ML[b, jj] for b, jj in zip(tr['b'], cols) if jj < ML.shape[1]); r = sum(MR[b, jj] for b, jj in zip(tr['b'], cols) if jj < MR.shape[1])
            pan = pan_of(l, r)
        else:
            pan = 0.0
        amp = 2 * max(tr['a'])     # scipy's stft already scales a sine of amplitude A to A/2 (v0.4 first divided twice: drops read 54 dB too quiet)
        sounds.append({'t': round(float(tr['start']), 3), 'hz': round(float(f0), 1), 'midi': m, 'note': name(m), 'cents': round(c, 1),
                       'db': round(20 * math.log10(amp + 1e-12), 1), 'dur': round(float(d), 3), 'pan': round(pan, 2),
                       'rise': round(float(tr['f'][-1] / f0), 2), 'kind': 'pure, short',
                       'strength': round(0.7 * min(1, d * f0 / 40), 2), 'group': None})
    return sounds


def drop_like(x, st, sr, dur, held):
    """Two views: 23 ms windows for drops up to 2 kHz, 6 ms windows above (small drops sing high,
    rise up to a quarter per frame, and are gone in under 10 ms; v0.4's first tracker kept 22 of 151)."""
    lo = drop_like_band(x, st, sr, dur, held, 1024, 128, 350, 2000, 1.12, 0.009)
    hi = drop_like_band(x, st, sr, dur, held, 256, 32, 2000, 12000, 1.35, 0.003)
    return lo + hi


# ---------------------------------------------------------------- 2. relations
def pulse_of(times, weights):
    """The time grid (0.25-4 s) catching the most onsets within 40 ms; among grids that catch nearly
    as much (within 3 points), the slowest, as listeners settle on (a grid twice as fast also catches
    everything a slower one does)."""
    if len(times) < 4:
        return None
    T = np.array(times); W = np.array(weights)
    res = []
    for per in np.exp(np.linspace(math.log(0.25), math.log(4.0), 400)):
        hb, phb = -1, 0
        for ph in np.linspace(0, per, 24, endpoint=False):
            d = np.abs(((T - ph + per / 2) % per) - per / 2)
            hit = W[d <= 0.04].sum() / W.sum()
            if hit > hb:
                hb, phb = hit, ph
        res.append((per, phb, hb))
    top = max(h for _, _, h in res)
    per, ph, hit = max((r for r in res if r[2] >= top - 0.03), key=lambda r: r[0])
    return {'period_s': round(float(per), 3), 'bpm': round(60 / per, 1), 'phase_s': round(float(ph), 3), 'caught': round(float(hit), 2)}


def on_pulse(t, P):
    if not P:
        return False
    per, ph = P['period_s'], P['phase_s']
    return abs(((t - ph + per / 2) % per) - per / 2) <= 0.04


def form_lines(evs):
    """Sequential grouping by nearness. Sounds that start together never join the same line."""
    lines = []
    for e in sorted(evs, key=lambda e: e['t']):
        best, bc = None, 1e9
        for L in lines:
            p = L[-1]
            gap = e['t'] - p['t']
            if gap < 0.03 or gap > 8.0:          # the same sound every 4 s is a ground; a 3 s cap hid Keel's
                continue
            short = e['kind'] == 'pure, short' and p['kind'] == 'pure, short'
            c = (abs(e['midi'] - p['midi']) / (10 if short else 3) + max(0.0, gap - 0.5) / 1.5
                 + abs(e['pan'] - p['pan']) * 2 + (6 if e['kind'] != p['kind'] else 0) + abs(e['db'] - p['db']) / 10)
            if c < bc:
                best, bc = L, c
        if best is not None and bc < 4.5:
            best.append(e)
        else:
            lines.append([e])
    return lines


def crescendos(pts):
    """pts: [(t, level_db)]. Steepest clear trend first, grown while it holds; repeat."""
    dyn, taken = [], set()
    def fit(i, j):
        ts = np.array([a[0] for a in pts[i:j + 1]]); ls = np.array([a[1] for a in pts[i:j + 1]])
        sl, ic = np.polyfit(ts, ls, 1); pred = sl * ts + ic
        r2 = 1 - np.sum((ls - pred) ** 2) / (np.sum((ls - ls.mean()) ** 2) + 1e-12)
        return sl, r2, ts[-1] - ts[0]
    while True:
        cands = []
        for i in range(len(pts)):
            for j in range(i + 3, len(pts)):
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
                if ni < 0 or nj >= len(pts) or ni in taken or nj in taken:
                    continue
                sl, r2, span = fit(ni, nj)
                if r2 >= 0.7 and sl * sl0 > 0 and abs(sl) >= 0.8 * abs(sl0):
                    i, j, grew = ni, nj, True
                    break
        sl, r2, span = fit(i, j)
        dyn.append({'kind': 'crescendo' if sl > 0 else 'diminuendo', 'from_s': pts[i][0], 'to_s': pts[j][0], 'change_db': round(sl * span, 1)})
        taken |= set(range(i, j + 1))
    return sorted(dyn, key=lambda d: d['from_s'])


def listen(path, title):
    sr, raw = ear.wavfile.read(path)
    st = raw.astype(float) / 32768.0
    x = st.mean(axis=1) if st.ndim > 1 else st
    dur = len(x) / sr
    ons = rp.onset_times(x, sr)
    held, groups = harmonic_and_struck(x, st, sr, dur, ons)
    top_h = max((e['db'] for e in held), default=0)
    for e in held:
        e['faint'] = e['db'] < top_h - 40
    drops = drop_like(x, st, sr, dur, held)
    sounds = sorted(held + drops, key=lambda e: e['t'])
    top = max((e['db'] for e in sounds), default=0)
    for e in sounds:
        e['faint'] = e['db'] < top - 40
    return dur, sounds, groups


def analyse(dur, sounds, groups, title):
    live = [e for e in sounds if not e['faint']]
    # chords, and melody notes sounding with them
    chords, mel_from_chords = [], set()
    for g in groups:
        hm = [e for e in g['members'] if e['kind'] == 'harmonic' and not e['faint']]
        if len({e['midi'] % 12 for e in hm}) < 3:
            continue
        hm.sort(key=lambda e: e['midi'])
        topn, rest = hm[-1], hm[:-1]
        med_db = float(np.median([e['db'] for e in rest]))
        med_pan = float(np.median([e['pan'] for e in rest]))
        lead = (topn['midi'] - rest[-1]['midi'] >= 3) and (topn['db'] - med_db >= 2 or abs(topn['pan'] - med_pan) >= 0.1)
        body = rest if lead else hm
        if lead:
            mel_from_chords.add(id(topn))
        pcs = {}
        for e in body:
            pcs[e['midi'] % 12] = pcs.get(e['midi'] % 12, 0) + 10 ** (e['db'] / 20)
        bass = body[0]['midi'] % 12
        nm, fit, tones = name_chord(pcs, bass) if len(pcs) >= 2 else (None, 0, [])
        root_pc = PC.index(nm[:2]) if nm and len(nm) > 1 and nm[1] == '#' else (PC.index(nm[0]) if nm else None)
        chords.append({'t': g['t'], 'chord': nm or 'unnamed', 'root': root_pc, 'tones': tones, 'level': max(e['db'] for e in body),
                       'notes': ' '.join(e['note'] for e in body), 'ids': [id(e) for e in body]})
    chord_ids = {i for c in chords for i in c['ids']}
    # key from everything that sounds, by level x duration x strength
    hist = [0.0] * 12
    for e in live:
        hist[e['midi'] % 12] += 10 ** (e['db'] / 20) * min(e['dur'], 4) * e['strength']
    keys = key_of(hist)
    kroot, kmode = (keys[0][1], keys[0][2]) if keys else (None, None)
    # When two keys tie (within 0.05), a line is judged against whichever of them it fits better.
    cand_keys = [(r, m) for c, r, m in keys if keys and keys[0][0] - c < 0.05] if keys else []
    inkey = (lambda m: ((m - kroot) % 12) in SCALE[kmode]) if keys else (lambda m: False)
    # pulse over all sound onsets (one per group, plus each drop)
    ts, ws = [], []
    for g in groups:
        ts.append(g['t']); ws.append(max(10 ** (e['db'] / 20) for e in g['members']))
    for e in live:
        if e['kind'] == 'pure, short':
            ts.append(e['t']); ws.append(10 ** (e['db'] / 20))
    P = pulse_of(ts, ws)
    if P:
        chance = min(1.0, 0.08 / P['period_s'])
        P['chance'] = round(chance, 2)
        if P['caught'] < max(0.6, 2 * chance):
            P = None if P['caught'] < 1.5 * chance else dict(P, weak=True)
    # lines over sounds that are not chord body notes
    free = [e for e in live if id(e) not in chord_ids]
    lines = [L for L in form_lines(free) if len(L) >= 4]
    out = []
    for L in sorted(lines, key=lambda L: -sum(e['strength'] for e in L)):
        mids = [e['midi'] for e in L]
        ivs = [abs(b - a) for a, b in zip(mids, mids[1:])]
        if len(cand_keys) > 1:
            kr, km = max(cand_keys, key=lambda k: sum(((m - k[0]) % 12) in SCALE[k[1]] for m in mids))
            inkey = (lambda m, kr=kr, km=km: ((m - kr) % 12) in SCALE[km])
            kmode_line = km
        else:
            kmode_line = kmode
        pcc = {}
        for m in mids:
            pcc[m % 12] = pcc.get(m % 12, 0) + 1
        strong = [p for p, c in pcc.items() if c >= 0.08 * len(L)]
        ink = sum(inkey(m) for m in mids) / len(L)
        onp = sum(on_pulse(e['t'], P) for e in L) / len(L) if P else 0
        with_chord = sum(id(e) in mel_from_chords or any(abs(e['t'] - c['t']) < 0.04 for c in chords) for e in L) / len(L)
        only_tops = all(any(abs(e['t'] - c['t']) < 0.04 for c in chords) for e in L) and not any(id(e) in mel_from_chords for e in L)
        med = float(np.median(ivs)) if ivs else 0
        kinds = {}
        for e in L:
            kinds[e['kind']] = kinds.get(e['kind'], 0) + 1
        why = []
        if len(strong) < 3: why.append(f"only {len(strong)} pitch class(es) carry 8%+")
        if not keys: why.append('no key to relate to')
        else:
            p0 = len(SCALE[kmode_line]) / 12; k_in = sum(inkey(m) for m in mids); n_ = len(mids)
            pval = sum(math.comb(n_, j) * p0 ** j * (1 - p0) ** (n_ - j) for j in range(k_in, n_ + 1))
            if ink < 0.7 or pval >= 0.05:
                why.append(f"{round(100 * ink)}% in key, no more than chance ({round(100 * p0)}%) would give for {n_} sounds (p = {pval:.2f})")
        if med > 5: why.append(f"median step {med:g} semitones")
        if only_tops: why.append('every sound is the top of a chord')
        melodic = not why
        # concord: melody notes that are tones of the chord beneath (latest chord within 2.5 s)
        conc = None
        if melodic and chords:
            n = c = 0
            for e in L:
                under = [ch for ch in chords if ch['t'] <= e['t'] + 0.04 and e['t'] - ch['t'] < 2.5 and ch['tones']]
                if under:
                    n += 1; c += (e['midi'] % 12) in under[-1]['tones']
            conc = round(c / n, 2) if n else None
        rets = []
        if melodic:
            for Lr, a, b in lcs_repeats(L, lambda e: e['midi']):
                seg = L[a:a + Lr]
                if len({e['midi'] for e in seg}) >= 3:
                    rets.append({'kind': 'exact', 'notes': Lr, 'first': [seg[0]['t'], L[a + Lr - 1]['t']], 'again': [L[b]['t'], L[b + Lr - 1]['t']], 'passage': ' '.join(e['note'] for e in seg)})
            iv = [{'iv': y['midi'] - x_['midi'], 'midi': x_['midi'], 't': x_['t']} for x_, y in zip(L, L[1:])]
            for Lr, a, b in lcs_repeats(iv, lambda q: q['iv'], min_len=3):
                sh = iv[b]['midi'] - iv[a]['midi']
                if sh != 0 and len({q['iv'] for q in iv[a:a + Lr]}) >= 2:
                    rets.append({'kind': f"transposed {'+' if sh > 0 else ''}{sh} semitones", 'notes': Lr + 1, 'first': [iv[a]['t'], L[a + Lr]['t']], 'again': [iv[b]['t'], L[b + Lr]['t']], 'passage': ' '.join(e['note'] for e in L[a:a + Lr + 1])})
        iois = np.diff([e['t'] for e in L])
        reg = None
        if len(iois) >= 3 and np.median(iois) > 0:
            cv = float(np.std(iois) / np.mean(iois))
            if cv < 0.15:
                reg = round(float(np.median(iois)), 3)
        out.append({'regular_s': reg, 'sounds': len(L), 'kinds': kinds, 'range': [name(min(mids)), name(max(mids))],
                    'pan': round(float(np.median([e['pan'] for e in L])), 2), 'in_key': round(ink, 2), 'on_pulse': round(onp, 2),
                    'median_step': med, 'steps': sum(1 for d in ivs if 0 < d <= 2), 'leaps': sum(1 for d in ivs if d > 2),
                    'with_chords': round(with_chord, 2), 'melody': melodic, 'why_not': why, 'concord': conc,
                    'dynamics': crescendos([(e['t'], e['db']) for e in L]) if melodic else [], 'returns': rets,
                    'first': L[0]['t'], 'last': L[-1]['t'],
                    'notes': [{'t': e['t'], 'note': e['note'], 'kind': e['kind']} for e in L]})
    # Roles: what each sound IS, by its relations (relational constitution). Degree in the key;
    # role in the chord sounding beneath it (the latest chord within 2.5 s).
    DEG = ['1', 'b2', '2', 'b3', '3', '4', '#4', '5', 'b6', '6', 'b7', '7']
    def chord_role(iv, ch):
        q = ch['chord'].split('/')[0][1:].lstrip('#')
        if iv == 0: return 'root'
        if iv in (3, 4) and q != '5': return 'third'      # a bare fifth (power chord) has no third
        if iv == 7 or (iv == 6 and q == 'dim') or (iv == 8 and q == 'aug'): return 'fifth'
        if iv in (10, 11) and q in ('7', 'maj7', 'm7'): return 'seventh'
        if iv == 2 and q == 'sus2': return 'second (sus2)'
        if iv == 5 and q == 'sus4': return 'fourth (sus4)'
        return 'outside the chord'
    roles = []
    for e in free:
        if e['kind'] not in ('harmonic', 'struck'):
            continue
        under = [ch for ch in chords if ch['t'] <= e['t'] + 0.04 and e['t'] - ch['t'] < 2.5 and ch['root'] is not None]
        if not under:
            continue
        ch = under[-1]
        iv = (e['midi'] - ch['root']) % 12
        roles.append({'t': e['t'], 'note': e['note'], 'pc': PC[e['midi'] % 12], 'chord': ch['chord'], 'role': chord_role(iv, ch),
                      'degree': DEG[(e['midi'] - kroot) % 12] if keys else None})
    identities = {}
    for r_ in roles:
        identities.setdefault(r_['pc'], [])
        key_ = (r_['role'], r_['chord'])
        if key_ not in [(x['role'], x['chord']) for x in identities[r_['pc']]]:
            identities[r_['pc']].append(r_)
    identities = {pc: v for pc, v in identities.items() if len({x['role'] for x in v}) >= 2}
    named = [c for c in chords if c['chord'] != 'unnamed']
    crets = []
    for Lr, a, b in lcs_repeats(named, lambda c: c['chord'], min_len=3):
        seg = named[a:a + Lr]
        if len({c['chord'] for c in seg}) >= 2:
            crets.append({'kind': 'chord progression', 'notes': Lr, 'first': [seg[0]['t'], seg[-1]['t']], 'again': [named[b]['t'], named[b + Lr - 1]['t']], 'passage': ' '.join(c['chord'] for c in seg)})
    kinds = {}
    for e in sounds:
        if not e['faint']:
            kinds[e['kind']] = kinds.get(e['kind'], 0) + 1
    return {'roles': roles, 'identities': identities, 'kinds_weighed': kinds, 'title': title, 'length_s': round(dur, 2), 'sounds': len(sounds), 'faint': sum(e['faint'] for e in sounds), 'kinds': kinds,
            'key': [{'key': f"{PC[r]} {m}", 'r': round(c, 2)} for c, r, m in keys], 'pulse': P,
            'lines': out, 'chords': [{k: v for k, v in c.items() if k != 'ids'} for c in chords],
            'chord_dynamics': crescendos([(c['t'], c['level']) for c in chords]) if len(chords) >= 4 else [],
            'chord_returns': crets, 'all_sounds': sounds}


def fmt_t(t):
    return f"{int(t // 60)}:{t % 60:04.1f}"


def report(R):
    L = [f"MUSIC: {R['title']}", f"Length {R['length_s']} s. Read by the ear v0.4 (relations). Measurements and stated rules only; nothing here is a reading.", '']
    k = R['kinds_weighed']
    L.append(f"Sounds: {R['sounds']} pitched sounds kept; {R['sounds'] - R['faint']} loud enough to weigh: " + (', '.join(f"{n} {kd}" for kd, n in sorted(k.items(), key=lambda q: -q[1])) or 'none') + (f"; {R['faint']} more too faint to weigh (40 dB under the loudest)." if R['faint'] else '.'))
    if R['key']:
        kk = R['key']
        L.append(f"Key: {kk[0]['key']} (r = {kk[0]['r']}), next {kk[1]['key']} ({kk[1]['r']})." + (' Weak: below 0.7, treat as no clear key.' if kk[0]['r'] < 0.7 else ' Ambiguous: within 0.05.' if kk[0]['r'] - kk[1]['r'] < 0.05 else ''))
    else:
        L.append('Key: none (fewer than 3 pitch classes carry 5% of the sound).')
    P = R['pulse']
    if P:
        L.append(f"Pulse: every {P['period_s']} s ({P['bpm']} per minute); it catches {round(100 * P['caught'])}% of sound onsets (a random grid would catch {round(100 * P['chance'])}%)." + (' Weak.' if P.get('weak') else ''))
    else:
        L.append('Pulse: none (no grid catches clearly more onsets than chance).')
    mel = [l for l in R['lines'] if l['melody']]
    tex = [l for l in R['lines'] if not l['melody'] and set(l['kinds']) == {'pure, short'}]
    shown = [l for l in R['lines'] if l not in tex]
    L.append('')
    L.append(f"Lines (sounds that hang together): {len(R['lines'])} of 4+ sounds; {len(mel)} heard as melody by the rule.")
    if tex:
        n = sum(l['sounds'] for l in tex)
        ik = sum(l['in_key'] * l['sounds'] for l in tex) / n
        lo = min(min(e['midi'] for e in []) if False else 999, 999)
        L.append(f"  Texture: {len(tex)} lines of short pure (drop-like) sounds, {n} sounds in all, {round(100 * ik)}% in key, median steps {', '.join(str(l['median_step']) for l in tex[:6])}{'...' if len(tex) > 6 else ''} semitones; none heard as melody.")
    for i, l in enumerate(shown[:8]):
        kinds = ', '.join(f"{n} {kd}" for kd, n in l['kinds'].items())
        side = 'centre' if abs(l['pan']) < 0.1 else ('left' if l['pan'] < 0 else 'right') + f" {abs(l['pan'])}"
        L.append(f"  Line {i + 1}: {l['sounds']} sounds ({kinds}), {l['range'][0]} to {l['range'][1]}, {side}, {fmt_t(l['first'])} to {fmt_t(l['last'])}. "
                 f"In key {round(100 * l['in_key'])}%, on the pulse {round(100 * l['on_pulse'])}%" + (f", regular every {l['regular_s']} s" if l['regular_s'] else '') + f", median step {l['median_step']:g} semitones ({l['steps']} steps, {l['leaps']} leaps).")
        if l['melody']:
            L.append(f"    MELODY." + (f" {round(100 * l['concord'])}% of its notes are tones of the chord beneath." if l['concord'] is not None else ''))
            L.append('    ' + '  '.join(f"{fmt_t(n['t'])} {n['note']}" for n in l['notes'][:40]) + (' ...' if len(l['notes']) > 40 else ''))
            for d in l['dynamics']:
                L.append(f"    {d['kind']} {fmt_t(d['from_s'])} to {fmt_t(d['to_s'])}, {'+' if d['change_db'] > 0 else ''}{d['change_db']} dB")
            for r in l['returns'][:4]:
                L.append(f"    returns ({r['kind']}): {r['notes']} notes at {fmt_t(r['first'][0])}-{fmt_t(r['first'][1])} come back at {fmt_t(r['again'][0])}-{fmt_t(r['again'][1])}: {r['passage']}")
        else:
            L.append(f"    Not melody: {'; '.join(l['why_not'])}.")
    if not R['lines']:
        L.append('  none.')
    L.append('')
    named = [c for c in R['chords'] if c['chord'] != 'unnamed']
    if named:
        L.append(f"Chords: {len(named)} named" + (f", {len(R['chords']) - len(named)} unnamed" if len(R['chords']) > len(named) else '') + ': ' + '  '.join(f"{fmt_t(c['t'])} {c['chord']}" for c in named[:40]))
        for d in R['chord_dynamics']:
            L.append(f"  chords: {d['kind']} {fmt_t(d['from_s'])} to {fmt_t(d['to_s'])}, {'+' if d['change_db'] > 0 else ''}{d['change_db']} dB")
        for r in R['chord_returns'][:3]:
            L.append(f"  returns: {r['notes']} chords at {fmt_t(r['first'][0])}-{fmt_t(r['first'][1])} come back at {fmt_t(r['again'][0])}-{fmt_t(r['again'][1])}: {r['passage']}")
    else:
        L.append('Chords: none (no 3+ harmonic pitch classes starting together that fit a chord).')
    if R.get('identities'):
        L.append('')
        L.append('Roles (relational constitution: the same pitch made different things by what sounds with it):')
        for pc, v in sorted(R['identities'].items(), key=lambda q: -len(q[1]))[:6]:
            L.append(f"  {pc}: " + '; '.join(f"{x['role']} of {x['chord']} ({fmt_t(x['t'])})" for x in v[:8]) + (' ...' if len(v) > 8 else ''))
    L.append('')
    L.append("Limits: a note re-played while it still rings is not counted again; a note doubled an octave higher inside a chord is taken as the lower one's overtone; a melody note is told from a chord it sounds with only if it is louder or placed apart; returns must match exactly.")
    return '\n'.join(L)


if __name__ == '__main__':
    path, prefix, title = sys.argv[1:4]
    dur, sounds, groups = listen(path, title)
    R = analyse(dur, sounds, groups, title)
    txt = report(R)
    open(prefix + '.music.txt', 'w').write(txt)
    json.dump({k: v for k, v in R.items() if k != 'all_sounds'} | {'sounds_list': R['all_sounds']}, open(prefix + '.music.json', 'w'), indent=1, default=float)
    print(txt)
