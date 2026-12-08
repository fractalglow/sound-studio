# Whoever Comes Next: (1) the two tones: beating once a second, then agreed (in the band around 220 Hz, where the drone's third
# harmonic also lies)? (2) is the voice on top of everything else in the song and in the answer? (3) does the last E ring out in the
# end, above what is left? (4) the length, for X: whole in under 140 s?
import sys, json, numpy as np
from scipy.io import wavfile
from scipy.signal import hilbert
def load(p):
    sr, x = wavfile.read(p); x = x.astype(float) / 32768; return sr, x.mean(1) if x.ndim > 1 else x
def band_env(x, sr, t0, t1, lo, hi, step=0.01):
    seg = x[int(t0 * sr):int(t1 * sr)]; X = np.fft.rfft(seg); f = np.fft.rfftfreq(len(seg), 1 / sr); X[(f < lo) | (f > hi)] = 0
    return np.abs(hilbert(np.fft.irfft(X, len(seg))))[::int(sr * step)]
def rate(e, step=0.01, lo=0.3, hi=3):
    e = e - e.mean(); F = np.abs(np.fft.rfft(e * np.hanning(len(e)), 16 * len(e))); f = np.fft.rfftfreq(16 * len(e), step); k = (f > lo) & (f < hi); return round(float(f[k][F[k].argmax()]), 2)
depth = lambda e: round(float((np.percentile(e, 95) - np.percentile(e, 5)) / (np.percentile(e, 95) + np.percentile(e, 5))), 2)
out = {}; sr, x = load('/tmp/n_the_two_tones_alone.wav')
e = band_env(x, sr, 25, 28.5, 205, 235); out['tones, designed 1/s'] = {'rate': rate(e), 'depth': depth(e)}
e = band_env(x, sr, 39, 50, 205, 235); out['tones, designed agreed'] = {'depth': depth(e)}
sr, v = load('/tmp/n_the_voices_alone.wav'); _, r = load('/tmp/n_everything_but_the_voices.wav'); n = min(len(v), len(r)); h = sr
ev = 10 * np.log10((v[:n // h * h].reshape(-1, h) ** 2).mean(1) + 1e-14); er = 10 * np.log10((r[:n // h * h].reshape(-1, h) ** 2).mean(1) + 1e-14)
for lab, a, b in [('the song, first time', 55, 83), ('the song, second time', 84, 112), ('the answer', 113, 122)]:
    d = (ev - er)[a:b]; ok = ev[a:b] > ev.max() - 40; d = d[ok]
    out[f'voice over the rest: {lab}'] = {'median_db': round(float(np.median(d)), 1), 'min_db': round(float(d.min()), 1), 'seconds_under': int((d < 0).sum()), 'of': int(len(d))}
sr, x = load(sys.argv[2]); m = {k['label']: k['t'] for k in json.load(open(sys.argv[3]))['marks']}; te = [t for l, t in m.items() if l.startswith('far in the cave')][0]
before = band_env(x, sr, te - 4, te - 0.5, 1280, 1360).mean(); ring = band_env(x, sr, te + 1, te + 7, 1280, 1360).mean(); late = band_env(x, sr, te + 7, te + 11, 1280, 1360).mean()
out['the last E (band 1280-1360 Hz), dB against the 4 s before it'] = {'ringing': round(20 * np.log10(ring / before), 1), 'late': round(20 * np.log10(late / before), 1)}
out['length_s'] = round(len(x) / sr, 2)
for k, val in out.items(): print(k, val)
json.dump(out, open(sys.argv[1], 'w'), indent=1)
