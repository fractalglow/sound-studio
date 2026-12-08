# What Remains Between Us: (1) the beating between the hurdy-gurdy's D and the piano's (designed about 1.4 a second: the
# hurdy-gurdy 4 cents high); (2) the two tones on B: once a second, then agreed; (3) the arrival at the end of III, no longer the
# quietest moment; (4) do IV's memories fold back (from the shadowmap's folds)? All on the full mix: other sounds share these bands.
import sys, json, numpy as np
from scipy.io import wavfile
from scipy.signal import hilbert
sr, x = wavfile.read(sys.argv[2]); x = x.astype(float).mean(1) / 32768
def env(t0, t1, lo, hi):
    seg = x[int(t0 * sr):int(t1 * sr)]; X = np.fft.rfft(seg); f = np.fft.rfftfreq(len(seg), 1 / sr); X[(f < lo) | (f > hi)] = 0
    return np.abs(hilbert(np.fft.irfft(X, len(seg))))[::441]
def rate(e, lo=0.3, hi=4):
    e = e - e.mean(); F = np.abs(np.fft.rfft(e * np.hanning(len(e)), 16 * len(e))); f = np.fft.rfftfreq(16 * len(e), 0.01); k = (f > lo) & (f < hi); return round(float(f[k][F[k].argmax()]), 2)
depth = lambda e: round(float((np.percentile(e, 95) - np.percentile(e, 5)) / (np.percentile(e, 95) + np.percentile(e, 5))), 2)
marks = {m['label']: m['t'] for m in json.load(open(sys.argv[3]))['marks']}; mk = lambda p: [v for k, v in marks.items() if k.startswith(p)][0]
out = {}
for role in ('fifth (G)', 'third', 'root'):
    t0 = [v for k, v in marks.items() if k.startswith('the held D is the ' + role)][0] + 4; e = env(t0, t0 + 10, 575, 600)
    out[f'II, the two Ds, {role}'] = {'rate': rate(e), 'depth': depth(e)}
tb = mk('two tones agree'); e = env(tb + 1, tb + 5, 480, 508); out['IV, the two Bs, designed 1/s'] = {'rate': rate(e), 'depth': depth(e)}
e = env(tb + 18.5, tb + 21.8, 480, 508); out['IV, the two Bs, designed agreed (held, before the release)'] = {'depth': depth(e)}
lvl = lambda a, b: round(float(10 * np.log10((x[int(a * sr):int(b * sr)] ** 2).mean())), 1)
ta = mk('all arrive'); out['III arrival level dB (2-6 s)'] = lvl(ta, ta + 6); out['III voice stretch level dB'] = lvl(mk('the voice, last'), ta)
for k, v in out.items(): print(k, v)
json.dump(out, open(sys.argv[1], 'w'), indent=1)
