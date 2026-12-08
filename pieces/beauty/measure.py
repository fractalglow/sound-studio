# More Than Its Shape: (1) do the two tones beat at 1, 0.5, 0.25 a second, and stop at the end? (2) is nature's seventh still against
# the drone, and does the tempered C beat? (in the solos, and in the piece where the piano's C meets the drone)
import sys, json, numpy as np
from scipy.io import wavfile
from scipy.signal import hilbert
def load(p):
    sr, x = wavfile.read(p); x = x.astype(float) / 32768; return sr, x.mean(1) if x.ndim > 1 else x
def beat(x, sr, t0, t1, lo=0.08, hi=2.5):
    seg = x[int(t0 * sr):int(t1 * sr)]; h = int(sr * 0.02); n = len(seg) // h; e = np.sqrt((seg[:n * h].reshape(n, h) ** 2).mean(1))
    depth = (np.percentile(e, 95) - np.percentile(e, 5)) / (np.percentile(e, 95) + np.percentile(e, 5))
    e = e - e.mean(); F = np.abs(np.fft.rfft(e * np.hanning(len(e)), 16 * len(e))); f = np.fft.rfftfreq(16 * len(e), 0.02)
    k = (f > lo) & (f < hi); return round(float(f[k][F[k].argmax()]), 3), round(float(depth), 2)
def band_beat(x, sr, t0, t1, flo=490, fhi=545):
    seg = x[int(t0 * sr):int(t1 * sr)]; X = np.fft.rfft(seg); f = np.fft.rfftfreq(len(seg), 1 / sr); X[(f < flo) | (f > fhi)] = 0
    env = np.abs(hilbert(np.fft.irfft(X, len(seg))))[::441]; m = env.mean(); e = env - m
    F = np.abs(np.fft.rfft(e * np.hanning(len(e)), 8 * len(e))); ff = np.fft.rfftfreq(8 * len(e), 0.01); k = (ff > 0.5) & (ff < 30)
    return {'fluctuation': round(float(e.std() / m), 3), 'strongest_rate_hz': round(float(ff[k][F[k].argmax()]), 2)}
out = {}
marks = {m['label']: m['t'] for m in json.load(open(sys.argv[3]))['marks']}
ti = [v for k, v in marks.items() if k.startswith('the thing: two tones')][0]; tr = [v for k, v in marks.items() if k.startswith('the two tones return')][0]
sr, x = load('/tmp/b_the_two_tones_alone.wav')
for lab, a, b, want in [('I, designed 1/s', ti + 7, ti + 16, 1), ('I, designed 0.5/s', ti + 19, ti + 30, 0.5), ('I, designed 0.25/s', ti + 33, ti + 46, 0.25),
                         ('IV, designed 0.5/s', tr + 0.5, tr + 6, 0.5), ('IV, designed 0 (agreed)', tr + 19, tr + 25.5, 0)]:
    r, d = beat(x, sr, a, b); out[lab] = {'measured_hz': r, 'depth': d}; print(f'{lab:26} measured {r} /s, envelope depth {d}')
sr, x = load('/tmp/b_the_two_tones_alone.wav'); out['IV, agreed: envelope depth only'] = beat(x, sr, tr + 19, tr + 25.5)[1]
for lab, f in [("drone + nature's seventh", '/tmp/b_the_drone_with_natures_seventh.wav'), ("drone + nature's seventh + the tempered C", '/tmp/b_natures_seventh_and_the_tempered_C.wav')]:
    sr, x = load(f); out[lab] = band_beat(x, sr, 5, 13); print(lab, out[lab])
sr, x = load(sys.argv[2]); t2 = json.load(open(sys.argv[3]))['marks']
tm = {m['label'][:30]: m['t'] for m in t2}; tc = [m['t'] for m in t2 if m['label'].startswith('the definition meets')][0]
out["in the piece: the piano's C against the drone"] = band_beat(x, sr, tc + 0.3, tc + 4.5)
out["in the piece: after the C has faded"] = band_beat(x, sr, tc + 9, tc + 13)
out['in the piece: the chord built, before the C'] = band_beat(x, sr, tc - 6, tc - 2)
for k in list(out)[-3:]: print(k, out[k])
json.dump(out, open(sys.argv[1], 'w'), indent=1)
