"""The ear reads a whole piece, v0.2. Writes a listening report in plain text that a
mind without ears (or without eyes) can use, plus a JSON copy and a spectrogram.

usage: python3 read_piece.py piece.wav out_prefix "title" [window_s]

Every number is a measurement. The report makes no claims about meaning.
Known limits are printed in the report itself.
"""
import json, math, sys
import numpy as np
from scipy.signal import stft, butter, sosfiltfilt, hilbert, find_peaks
sys.path.insert(0, '/home/claude/soundstudio/ear')
import ear


def peaks(freqs, mag, floor_db=-45, max_n=24, fmin=40, fmax=9000):
    """Spectral peaks above floor (relative to the frame's strongest), interpolated."""
    m = mag.copy()
    band = (freqs >= fmin) & (freqs <= fmax)
    m[~band] = 0
    ref = m.max() + 1e-20
    idx, _ = find_peaks(m, height=ref * 10 ** (floor_db / 20))
    idx = idx[np.argsort(m[idx])[::-1][:max_n]]
    out = []
    df = freqs[1] - freqs[0]
    for i in idx:
        if 0 < i < len(m) - 1:
            a, b, c = np.log(m[i - 1] + 1e-20), np.log(m[i] + 1e-20), np.log(m[i + 1] + 1e-20)
            d = 0.5 * (a - c) / (a - 2 * b + c) if (a - 2 * b + c) != 0 else 0
            out.append((freqs[i] + d * df, m[i]))
    return out


def roughness(pk):
    """Sethares (1993) sensory dissonance of a set of (freq, amp) peaks, normalized by
    (sum of amplitudes)^2 so it reads the same at any loudness. 0 = smooth."""
    if len(pk) < 2:
        return 0.0
    f = np.array([p[0] for p in pk]); a = np.array([p[1] for p in pk])
    D = 0.0
    for i in range(len(f)):
        for j in range(i + 1, len(f)):
            lo, hi = min(f[i], f[j]), max(f[i], f[j])
            s = 0.24 / (0.0207 * lo + 18.96)
            x = s * (hi - lo)
            D += a[i] * a[j] * (math.exp(-3.51 * x) - math.exp(-5.75 * x))
    return float(100 * D / (a.sum() ** 2 + 1e-20))   # x100 so a semitone reads about 1


def onset_times(x, sr, need=3, rise_db=6.0, minsep=0.06):
    """A sound begins where energy jumps 6 dB within 30 ms in at least 3 of 12 bands at once.
    (v0.2 first used spectral flux: it counted every 2 Hz beat as an onset, 277 in Keel's
    Maybe, and E2 threw one every 0.13 s from the frame rate aliasing against 2 x 82 Hz.)
    Known limit: dense textures such as rain are undercounted (86 of 401 drops at 40/s)."""
    pad = int(0.1 * sr)
    x = np.concatenate([np.zeros(pad), x])
    f, t, Z = stft(x, sr, nperseg=2048, noverlap=2048 - 441)
    P = np.abs(Z) ** 2
    edges = np.geomspace(60, min(14000, sr / 2 * 0.95), 13)
    B = np.array([P[(f >= a) & (f < b)].sum(axis=0) for a, b in zip(edges[:-1], edges[1:])]) + 1e-12
    dB = 10 * np.log10(B); floor = dB.max() - 60
    lag = 3
    rise = dB[:, lag:] - np.maximum(dB[:, :-lag], floor)
    hit = ((rise > rise_db) & (dB[:, lag:] > floor + 10)).sum(axis=0)
    strength = np.where(hit >= need, np.clip(rise, 0, None).sum(axis=0), 0)
    idx, _ = find_peaks(strength, height=1e-9, distance=max(1, int(minsep / 0.01)))
    return [float(t[i + lag]) - 0.1 for i in idx if t[i + lag] >= 0.1]


def beat_near(x, sr, f, t0, t1):
    """Slow loudness wobble (0.6-10 Hz) in a band around f: what two near-equal tones do."""
    a, b = int(max(0, t0) * sr), int(min(len(x), t1 * sr))
    if b - a < sr or f < 60:
        return None
    w = max(12.0, 0.04 * f)
    sos = butter(4, [max(20, f - w), min(sr / 2 - 100, f + w)], btype='band', fs=sr, output='sos')
    env = np.abs(hilbert(sosfiltfilt(sos, x[a:b])))
    if env.mean() < 1e-6:
        return None
    # A decay is a straight line in dB: remove that, and what is left is the wobble.
    # (A smooth curve on the linear envelope could not flatten an exponential decay,
    # and attacks inside the window drowned the beat.)
    edb = 20 * np.log10(env + env.max() * 1e-4)
    tr = np.linspace(-1, 1, len(edb)); edb = edb - np.polyval(np.polyfit(tr, edb, 1), tr)
    e = edb / 8.686   # dB to nepers: about a fractional amplitude
    n = 1 << 20
    sp = np.abs(np.fft.rfft(e * np.hanning(len(e)), n)); fr = np.fft.rfftfreq(n, 1 / sr)
    m = (fr >= 0.6) & (fr <= 10)   # below 0.6 Hz, fades and swells read as beats
    j = np.argmax(np.where(m, sp, 0))
    depth = float(np.std(e) * 2.83)
    prom = sp[j] / (np.median(sp[m]) + 1e-20)
    lo_edge = fr[m][0]
    if depth < 0.15 or prom < 15 or fr[j] < lo_edge + 0.08:   # a beat is a peak inside the range, not slope at its edge
        return None
    return {'hz': round(float(fr[j]), 2), 'depth': round(depth, 2)}


def read(path, title, win=2.0):
    sr, raw = ear.wavfile.read(path)
    st = raw.astype(float) / 32768.0
    x = st.mean(axis=1) if st.ndim > 1 else st
    side = None
    if st.ndim > 1:
        side = st[:, 1] - st[:, 0]
    dur = len(x) / sr
    ons = onset_times(x, sr)
    rows = []
    t = 0.0
    while t < dur - 0.05:
        a, b = int(t * sr), int(min(dur, t + win) * sr)
        seg = x[a:b]
        rms = math.sqrt(float(np.mean(seg ** 2)) + 1e-20)
        lvl = 20 * math.log10(rms)
        row = {'t0': round(t, 2), 't1': round(min(dur, t + win), 2), 'level_db': round(lvl, 1)}
        if lvl > -75:
            freqs, mag = ear.spectrum(x, sr, t, min(win, dur - t), pad=4)
            row['brightness_hz'] = int((freqs * mag ** 2).sum() / ((mag ** 2).sum() + 1e-20))
            pk = peaks(freqs, mag)
            row['pitches'] = [{'hz': round(f, 1), 'note': ear.note_name(f), 'db': round(20 * math.log10(m / pk[0][1]), 1)} for f, m in pk[:6]] if pk else []
            # roughness averaged over 0.25 s frames inside the window
            rs = []
            for u in np.arange(t, min(dur, t + win) - 0.25, 0.125):
                fq, mg = ear.spectrum(x, sr, u, 0.25, pad=4)
                rs.append(roughness(peaks(fq, mg, floor_db=-40, max_n=16)))
            row['roughness'] = round(float(np.mean(rs)), 3) if rs else 0.0
            # Beats near each of the three strongest separate pitches, not only the loudest.
            # (Found composing: with a stone on A2 loudest, the ear stopped seeing the
            # strings' beats near E4 entirely.)
            distinct = []
            for f, m in pk:
                if f >= 60 and all(abs(f / d - 1) > 0.06 for d in distinct):
                    distinct.append(f)
                if len(distinct) == 3:
                    break
            best = None
            prior = [o for o in ons if t - 1.0 <= o <= t + win - 1.0]
            b0 = (prior[-1] + 0.08) if prior else t
            for f in distinct:
                bt = beat_near(x, sr, f, b0, min(dur, b0 + 4))
                if bt and (best is None or bt['depth'] > best['depth']):
                    best = {**bt, 'near_hz': round(f, 1)}
            if best:
                row['beat'] = best
            if side is not None:
                sw = float(np.mean(side[a:b] ** 2) / (np.mean(st[a:b] ** 2) * 2 + 1e-20))
                row['stereo_width'] = round(min(1.0, sw), 2)
        row['onsets'] = sum(1 for o in ons if t <= o < t + win)
        rows.append(row)
        t += win
    audible = [r for r in rows if r['level_db'] > -60]
    summary = {
        'title': title, 'length_s': round(dur, 2), 'channels': 2 if st.ndim > 1 else 1, 'window_s': win,
        'onsets_total': len(ons),
        'loudest': max(rows, key=lambda r: r['level_db']) if rows else None,
        'roughest': max(audible, key=lambda r: r.get('roughness', 0)) if audible else None,
        'brightest': max(audible, key=lambda r: r.get('brightness_hz', 0)) if audible else None,
        'silences': [[r['t0'], r['t1']] for r in rows if r['level_db'] <= -60],
    }
    return summary, rows


def report(summary, rows):
    L = []
    s = summary
    L.append(f"LISTENING REPORT: {s['title']}")
    L.append(f"Length {s['length_s']} s, {'stereo' if s['channels'] == 2 else 'mono'}. Read by the ear v0.2 in {s['window_s']} s windows. Every number is a measurement; nothing here is a reading.")
    L.append('')
    if s['loudest']:
        L.append(f"Loudest:   {s['loudest']['t0']}-{s['loudest']['t1']} s at {s['loudest']['level_db']} dBFS")
    if s['roughest']:
        L.append(f"Roughest:  {s['roughest']['t0']}-{s['roughest']['t1']} s, roughness {s['roughest']['roughness']}")
    if s['brightest']:
        L.append(f"Brightest: {s['brightest']['t0']}-{s['brightest']['t1']} s, {s['brightest']['brightness_hz']} Hz")
    L.append(f"Near-silent windows (below -60 dBFS): {', '.join(f'{a}-{b} s' for a, b in s['silences']) or 'none'}")
    L.append(f"Onsets found: {s['onsets_total']}")
    L.append('')
    L.append('time        level   bright  rough   onsets  width  beat           strongest pitches (partials included)')
    for r in rows:
        if 'brightness_hz' not in r:
            L.append(f"{r['t0']:5.1f}-{r['t1']:<5.1f} {r['level_db']:6.1f}   (silent)")
            continue
        beat = f"{r['beat']['hz']} Hz @{int(r['beat']['near_hz'])}" if r.get('beat') else '-'
        p = ', '.join(f"{q['note']}" for q in r['pitches'][:5])
        L.append(f"{r['t0']:5.1f}-{r['t1']:<5.1f} {r['level_db']:6.1f}  {r['brightness_hz']:6d}  {r['roughness']:5.2f}  {r['onsets']:6d}  {r.get('stereo_width', 0):5.2f}  {beat:14s} {p}")
    L.append('')
    L.append('How to read it: level in dBFS (0 is the loudest possible). Brightness is the spectral centroid. Roughness is Sethares\' sensory dissonance of the strongest partials, normalized for loudness: 0 is smooth. Calibration, two tones of six harmonics on A3: semitone 1.06, major third 0.60, fourth 0.40, tritone 0.40, fifth 0.19, octave 0.02. (Sethares\' model ties the fourth and tritone at this register; that is the model, not a measuring error: measured and exact agree within 0.02.) Width is how different left and right are, 0 to 1. Beat is the slow loudness wobble near the strongest pitch, which two almost-equal tones make. Note names carry cents from equal temperament.')
    L.append('Known limits: onsets are undercounted in dense textures such as rain; pitches list partials as well as notes; roughness ignores sounds below -40 dB of the loudest in each 0.25 s.')
    return '\n'.join(L)


if __name__ == '__main__':
    path, prefix, title = sys.argv[1:4]
    win = float(sys.argv[4]) if len(sys.argv) > 4 else 2.0
    summary, rows = read(path, title, win)
    txt = report(summary, rows)
    open(prefix + '.report.txt', 'w').write(txt)
    json.dump({'summary': summary, 'rows': rows}, open(prefix + '.report.json', 'w'), indent=1)
    sr, x = ear.load(path)
    ear.picture(x, sr, prefix + '.png', title=title, fmin=50, fmax=min(12000, sr / 2 * 0.95))
    print(txt)
