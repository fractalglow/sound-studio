# Readings for the nylon guitar and unison (bench/guitars/nylon_make.js). Run where those files are.
#   strings (nylon_strings_dry.wav, no body): for partials 1-10 of each note, the frequency (peak of a long window, with
#     parabolic interpolation) and the T60 (its level in a 6 Hz band, a line fitted from -3 to -30 dB below its peak),
#     against what nylon.js says (nylon_notes.json): does the sound do what the physics in the code says?
#   brightness: spectral centroid of the first 0.1 s and of 1.0-1.1 s, each note.
#   body (nylon_body.wav): its peaks below 300 Hz, against the measured guitar's A0 98, T1 200, T2 240 Hz.
#   unison (unison.json): between-player onset differences (sd and mean absolute), each player's tuning.
import json, sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfiltfilt


def band_t60(y, sr, f):
    sos = butter(2, [max(5, f - 3), f + 3], btype='band', fs=sr, output='sos')
    e = np.abs(sosfiltfilt(sos, y)); h = int(0.02 * sr)
    env = np.array([e[k:k + h].max() for k in range(0, len(e) - h, h)]) + 1e-12
    db = 20 * np.log10(env / env.max()); tt = np.arange(len(db)) * h / sr; i0 = int(np.argmax(db))
    sel = (tt > tt[i0]) & (db < -3) & (db > -30)
    if sel.sum() < 4: return None
    return float(-60 / np.polyfit(tt[sel], db[sel], 1)[0])


def peak(y, sr, f):
    n = len(y); S = np.abs(np.fft.rfft(y * np.hanning(n), 4 * n)); fr = np.fft.rfftfreq(4 * n, 1 / sr)
    sel = np.where((fr > f * 0.985) & (fr < f * 1.015))[0]; k = sel[np.argmax(S[sel])]
    a, b, c = np.log(S[k - 1:k + 2] + 1e-12); d = 0.5 * (a - c) / (a - 2 * b + c)
    return float(fr[k] + d * (fr[1] - fr[0]))


def read(folder='.'):
    M = json.load(open(f'{folder}/nylon_notes.json')); sr, x = wavfile.read(f'{folder}/nylon_strings_dry.wav'); x = x.astype(float) / 32768
    rows = []
    for nt in M['notes']:
        y = x[int(nt['t'] * sr):int((nt['t'] + 3.9) * sr)]
        for q in nt['partials'][:10]:
            if q['f'] > 8000: break
            fm = peak(y[:int(1.5 * sr)], sr, q['f']); t60 = band_t60(y, sr, q['f'])
            rows.append({'note': nt['note'], 'string': nt['string'], 'touch': nt['touch'], 'n': q['n'], 'f_model': q['f'], 'f_heard': round(fm, 3),
                         'cents_off_model': round(1200 * np.log2(fm / q['f']), 2), 'stretch_cents': round(1200 * np.log2(fm / (q['n'] * nt['hz'])), 2),
                         't60_model': q['t60'], 't60_heard': None if t60 is None else round(t60, 3)})
        def cen(a, b):
            s = y[int(a * sr):int(b * sr)]; S = np.abs(np.fft.rfft(s * np.hanning(len(s)))) ** 2; f = np.fft.rfftfreq(len(s), 1 / sr)
            return round(float((S * f).sum() / S.sum()))
        nt['centroid_0'] = cen(0, 0.1); nt['centroid_1s'] = cen(1.0, 1.1)
    sr2, b = wavfile.read(f'{folder}/nylon_body.wav'); b = b.astype(float)
    S = np.abs(np.fft.rfft(b, 1 << 18)); f = np.fft.rfftfreq(1 << 18, 1 / sr2); sel = (f > 60) & (f < 300)
    fs_, Ss = f[sel], S[sel]; pk = [k for k in range(1, len(Ss) - 1) if Ss[k] > Ss[k - 1] and Ss[k] > Ss[k + 1] and Ss[k] > 0.3 * Ss.max()]
    body = [round(float(fs_[k]), 1) for k in pk]
    U = json.load(open(f'{folder}/unison.json')); uni = {}
    for n, evs in U.items():
        by = {}
        for e in evs: by.setdefault(e['written'], {})[e['player']] = e['t']
        d = [a[i] - a[j] for a in by.values() for i in a for j in a if i < j]
        tunes = {p: round(float(np.median([e['cents'] for e in evs if e['player'] == p])), 1) for p in sorted({e['player'] for e in evs})}
        uni[n] = {'pairs': len(d), 'sd_ms': round(1000 * float(np.std(d)), 1), 'mean_abs_ms': round(1000 * float(np.mean(np.abs(d))), 1),
                  'max_abs_ms': round(1000 * float(np.max(np.abs(d))), 1), 'tuning_cents_by_player': tunes}
    return rows, M['notes'], body, uni


if __name__ == '__main__':
    rows, notes, body, uni = read(sys.argv[1] if len(sys.argv) > 1 else '.')
    for r in rows[:12]: print(r)
    print('body peaks under 300 Hz:', body); print('unison:', uni)
