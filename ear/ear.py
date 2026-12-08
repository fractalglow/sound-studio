"""The ear bench, v0.1.

What the minds use instead of ears. It reads a sound and returns
measurements (numbers) and pictures (spectrograms). It makes no claims
about meaning: readings are written elsewhere, by a mind, and kept apart.

Measures for a single note:
  f0, partial frequencies, inharmonicity B (stiffness stretch),
  per-partial decay (T60, and a two-stage decay if present),
  beat rate inside a partial, brightness (spectral centroid), attack time.
Measures for a longer piece:
  a peak-frequency track inside a band (for drones, beats, drifts),
  an RMS envelope.
"""
import json, math, sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import stft, get_window

NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']


def load(path):
    sr, raw = wavfile.read(path)
    x = raw.astype(np.float64)
    if x.ndim > 1:
        x = x.mean(axis=1)
    if np.issubdtype(raw.dtype, np.integer):
        x = x / float(np.iinfo(raw.dtype).max + 1)
    return sr, x


def note_name(f):
    if f <= 0:
        return '-'
    m = 69 + 12 * math.log2(f / 440.0)
    n = int(round(m))
    cents = 100 * (m - n)
    return f"{NOTE_NAMES[n % 12]}{n // 12 - 1}{cents:+.0f}c"


def _peak(mag, freqs, lo, hi):
    """Highest peak in [lo, hi] with parabolic interpolation on log magnitude."""
    idx = np.where((freqs >= lo) & (freqs <= hi))[0]
    if len(idx) < 3:
        return None, None
    i = idx[np.argmax(mag[idx])]
    if i <= 0 or i >= len(mag) - 1:
        return freqs[i], mag[i]
    a, b, c = np.log(mag[i - 1] + 1e-20), np.log(mag[i] + 1e-20), np.log(mag[i + 1] + 1e-20)
    d = 0.5 * (a - c) / (a - 2 * b + c) if (a - 2 * b + c) != 0 else 0.0
    df = freqs[1] - freqs[0]
    return freqs[i] + d * df, math.exp(b - 0.25 * (a - c) * d)


def spectrum(x, sr, t0=0.0, dur=None, pad=8):
    s = int(t0 * sr)
    e = len(x) if dur is None else min(len(x), s + int(dur * sr))
    seg = x[s:e]
    w = get_window('blackmanharris', len(seg))
    n = 1 << int(math.ceil(math.log2(len(seg) * pad)))
    mag = np.abs(np.fft.rfft(seg * w, n))
    freqs = np.fft.rfftfreq(n, 1 / sr)
    return freqs, mag


def estimate_f0(x, sr, t0, dur=0.5, fmin=40, fmax=2000):
    """Harmonic-sum f0: the candidate whose first 8 multiples carry the most energy."""
    freqs, mag = spectrum(x, sr, t0, dur)
    logm = np.log(mag + 1e-12)
    cands = np.exp(np.linspace(math.log(fmin), math.log(fmax), 4000))
    df = freqs[1] - freqs[0]
    best, bestf = -1e99, None
    for f in cands:
        score = 0.0
        for k in range(1, 9):
            i = int(round(k * f / df))
            if i >= len(mag):
                break
            score += logm[max(0, i - 2):i + 3].max() / k ** 0.3
        if score > best:
            best, bestf = score, f
    pf, _ = _peak(mag, freqs, bestf * 0.97, bestf * 1.03)
    # Outtake 003 (ear): v0.1's A2 had a fundamental 28 dB down and the ear called it A3.
    # A listener would still hear A2, because 330 Hz (an odd multiple of 110) proves the
    # sound repeats every 1/110 s. So test the octave below: if its odd multiples carry
    # real energy, the period is twice as long.
    if pf and pf / 2 >= fmin * 0.5:
        ref = mag.max()
        odd = []
        for k in (1, 3, 5):
            p2, m2 = _peak(mag, freqs, k * pf / 2 * 0.99, k * pf / 2 * 1.01)
            odd.append(20 * math.log10((m2 or 1e-20) / ref))
        if sum(o > -30 for o in odd) >= 2:
            p2, _ = _peak(mag, freqs, pf / 2 * 0.99, pf / 2 * 1.01)
            pf = p2 or pf / 2
    return pf


def onset(x, sr, frac=0.1):
    env = np.abs(x)
    thr = frac * env.max()
    return int(np.argmax(env > thr)) / sr


def attack_time(x, sr):
    """10% to 90% of the RMS envelope peak, in ms (1 ms frames)."""
    h = max(1, sr // 1000)
    n = len(x) // h
    rms = np.sqrt((x[:n * h].reshape(n, h) ** 2).mean(axis=1))
    p = np.argmax(rms)
    a = np.argmax(rms[:p + 1] >= 0.1 * rms[p])
    b = np.argmax(rms[:p + 1] >= 0.9 * rms[p])
    return float((b - a) * h / sr * 1000)


def _fit_line(t, y):
    A = np.vstack([t, np.ones_like(t)]).T
    coef, res, *_ = np.linalg.lstsq(A, y, rcond=None)
    pred = A @ coef
    return coef[0], coef[1], float(np.sum((y - pred) ** 2))


def decay_fit(t, db):
    """One slope versus two slopes (a knee). Returns T60s and whether two fit clearly better."""
    s1, i1, r1 = _fit_line(t, db)
    best = None
    for k in range(4, len(t) - 4):
        a = _fit_line(t[:k], db[:k])
        b = _fit_line(t[k:], db[k:])
        r = a[2] + b[2]
        if best is None or r < best[0]:
            best = (r, k, a[0], b[0])
    out = {'t60_s': (-60 / s1) if s1 < 0 else None}
    if best and best[0] < 0.4 * r1 and best[2] < 0 and best[3] < 0 and best[2] < 1.6 * best[3]:
        k = best[1]
        # Outtake 001 (ear): fitting the first stage right up to the knee let the slow stage
        # bend it (0.63 s measured for a true 0.4 s). Fit the first stage only where it is
        # still at least 10 dB above the level the slow stage extrapolates back to.
        sb, ib, _ = _fit_line(t[k:], db[k:])
        early = np.where(db[:k] > (sb * t[:k] + ib) + 10)[0]
        s_first = _fit_line(t[early], db[early])[0] if len(early) >= 4 else best[2]
        out['two_stage'] = {'knee_s': float(t[k]), 't60_first_s': -60 / s_first, 't60_after_s': -60 / sb}
    return out


def beat_rate(t, db, fmin=0.3, fmax=15.0):
    """Dominant slow modulation in a partial's level, after removing its decay trend."""
    if len(t) < 32:
        return None
    s, i, _ = _fit_line(t, db)
    r = db - (s * t + i)
    r = r - r.mean()
    hop = t[1] - t[0]
    n = 1 << int(math.ceil(math.log2(len(r) * 8)))
    spec = np.abs(np.fft.rfft(r * np.hanning(len(r)), n))
    fr = np.fft.rfftfreq(n, hop)
    m = (fr >= fmin) & (fr <= fmax)
    if not m.any():
        return None
    j = np.argmax(np.where(m, spec, 0))
    depth = float(np.std(r) * 2 * math.sqrt(2))  # rough peak-to-peak in dB
    prominence = spec[j] / (np.median(spec[m]) + 1e-12)
    if prominence < 6 or depth < 1.0:
        return None
    return {'hz': float(fr[j]), 'depth_db': round(depth, 1)}


def analyze_note(x, sr, max_partials=16, floor_db=-70):
    t_on = onset(x, sr)
    f0 = estimate_f0(x, sr, t_on + 0.02, dur=min(0.5, (len(x) / sr) - t_on - 0.03))
    nper = 4096 if sr >= 32000 else 2048
    f, tt, Z = stft(x, sr, window='hann', nperseg=nper, noverlap=nper - nper // 8)
    mag = np.abs(Z) + 1e-12
    global_peak = mag.max()
    # Partial frequencies from an early, long window; search allows stretch.
    freqs, spec = spectrum(x, sr, t_on + 0.02, dur=min(0.6, (len(x) / sr) - t_on - 0.03))
    partials, B_est = [], 0.0
    for k in range(1, max_partials + 1):
        pred = k * f0 * math.sqrt(1 + B_est * k * k)
        if pred > sr / 2 * 0.9:
            break
        pf, pm = _peak(spec, freqs, pred * 0.985, pred * 1.015)
        if pf is None or 20 * math.log10(pm / spec.max() + 1e-20) < -60:
            continue
        partials.append({'k': k, 'hz': pf})
        if len(partials) >= 4:  # refine B as we go: f_k^2/k^2 = f0^2 + f0^2*B*k^2
            ks = np.array([p['k'] for p in partials], float)
            hs = np.array([p['hz'] for p in partials])
            s, i, _ = _fit_line(ks ** 2, hs ** 2 / ks ** 2)
            B_est = max(0.0, s / i) if i > 0 else 0.0
    B = B_est
    for p in partials:
        b = np.argmin(np.abs(f - p['hz']))
        lo, hi = max(0, b - 2), b + 3
        trace = 20 * np.log10(mag[lo:hi].max(axis=0) / global_peak)
        # Outtake 004 (ear): level was the loudest moment, which includes the attack's
        # broadband splash, so a partial the pluck never made (v0.4, k=5) read -31 dB
        # instead of -45. Read every partial at the same moment, 0.1 s after onset.
        j = int(np.argmin(np.abs(tt - (t_on + 0.1))))
        p['level_db'] = round(float(trace[j]), 1)
        p['peak_db'] = round(float(trace.max()), 1)
        p['cents_from_harmonic'] = round(1200 * math.log2(p['hz'] / (p['k'] * f0)), 2)
        i0 = int(np.argmax(trace))
        # Outtake 005 (ear): the fit ran to the LAST frame above the threshold, so a
        # partial that died in 0.8 s and then sat on the noise floor read T60 = 3.98 s
        # (v0.5, E5, k=6). Stop at the FIRST fall below the threshold.
        below = np.where(trace[i0:] <= max(floor_db, trace[i0] - 50))[0]
        end = below[0] if len(below) else len(trace) - i0
        keep = np.arange(end)
        if len(keep) > 10:
            sl = slice(i0 + 2, i0 + end)
            tsec, db = tt[sl], trace[sl]
            if len(tsec) > 10:
                p.update(decay_fit(tsec, db))
                br = beat_rate(tsec, db)
                if br:
                    p['beat'] = br
        p['hz'] = round(p['hz'], 3)
    # brightness over time
    cent = (f[:, None] * mag).sum(axis=0) / mag.sum(axis=0)
    lvl = 20 * np.log10(mag.max(axis=0) / global_peak)
    sel = lambda tq: float(cent[np.argmin(np.abs(tt - (t_on + tq)))])
    out = {
        'f0_hz': round(f0, 3), 'note': note_name(f0),
        'inharmonicity_B': float(f'{B:.3g}'),
        'attack_ms': round(attack_time(x, sr), 2),
        'brightness_hz': {'at_0.05s': round(sel(0.05)), 'at_0.5s': round(sel(0.5)), 'at_1.5s': round(sel(1.5))},
        'partials': partials,
    }
    return out


def track_peak(x, sr, lo, hi, win=1.0, hop=0.25):
    """Strongest frequency in [lo, hi] over time. For drones, beats, drifts."""
    out = []
    t = 0.0
    while t + win <= len(x) / sr:
        freqs, mag = spectrum(x, sr, t, win, pad=16)
        pf, pm = _peak(mag, freqs, lo, hi)
        lvl = 20 * math.log10(pm / (np.max(mag) + 1e-20) + 1e-20) if pm else -200
        out.append((round(t + win / 2, 3), round(pf, 3) if pf else None, round(lvl, 1)))
        t += hop
    return out


def rms_db(x, sr, frame=0.02):
    h = int(frame * sr)
    n = len(x) // h
    r = np.sqrt((x[:n * h].reshape(n, h) ** 2).mean(axis=1)) + 1e-12
    return np.arange(n) * frame, 20 * np.log10(r)


def picture(x, sr, path, title='', fmin=40, fmax=8000, marks=None, dur=None):
    """Spectrogram on a log-frequency axis over an RMS envelope. Note names on the axis."""
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    if dur:
        x = x[:int(dur * sr)]
    nper = 4096 if sr >= 32000 else 2048
    f, tt, Z = stft(x, sr, window='hann', nperseg=nper, noverlap=nper - nper // 8)
    db = 20 * np.log10(np.abs(Z) / (np.abs(Z).max() + 1e-12) + 1e-9)
    fig, (a1, a2) = plt.subplots(2, 1, figsize=(11, 6.2), sharex=True,
                                 gridspec_kw={'height_ratios': [4, 1]}, facecolor='#0f1116')
    for a in (a1, a2):
        a.set_facecolor('#0f1116')
        a.tick_params(colors='#b9bcc6', labelsize=8)
        for s in a.spines.values():
            s.set_color('#3a3e4a')
    m = (f >= fmin * 0.9) & (f <= fmax)
    a1.pcolormesh(tt, f[m], db[m], vmin=-80, vmax=0, cmap='magma', shading='auto')
    a1.set_yscale('log')
    a1.set_ylim(fmin, fmax)
    ticks = [27.5 * 2 ** i for i in range(0, 10) if fmin <= 27.5 * 2 ** i <= fmax]
    a1.set_yticks(ticks)
    a1.set_yticklabels([f"A{i}  {27.5 * 2 ** i:g} Hz" for i in range(0, 10) if fmin <= 27.5 * 2 ** i <= fmax])
    a1.minorticks_off()
    a1.set_title(title, color='#e8e9ee', fontsize=10, loc='left')
    te, le = rms_db(x, sr)
    a2.plot(te, le, color='#f2b45f', lw=0.9)
    a2.set_ylim(max(-90, le.max() - 70), le.max() + 3)
    a2.set_ylabel('level dB', color='#b9bcc6', fontsize=8)
    a2.set_xlabel('seconds', color='#b9bcc6', fontsize=8)
    if marks:
        for t, label in marks:
            for a in (a1, a2):
                a.axvline(t, color='#7fd1c7', lw=0.7, alpha=0.7)
            a1.text(t, fmax * 0.8, ' ' + label, color='#7fd1c7', fontsize=7, va='top')
    fig.tight_layout()
    fig.savefig(path, dpi=110, facecolor=fig.get_facecolor())
    plt.close(fig)


if __name__ == '__main__':
    sr, x = load(sys.argv[1])
    print(json.dumps(analyze_note(x, sr), indent=1))
