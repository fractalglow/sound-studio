# Trajectory: (1) does the last string ring longer than the first, and is that the hall or the longer hold?
# (2) where does the hurdy-gurdy sit against everything else, in III and V?
import sys, json, numpy as np
from scipy.io import wavfile
def load(p):
    sr, x = wavfile.read(p); x = x.astype(float) / 32768; return sr, x.mean(1) if x.ndim > 1 else x
def env_db(x, sr, hop=0.02):
    h = int(sr * hop); n = len(x) // h; e = (x[:n * h].reshape(n, h) ** 2).mean(1); return 10 * np.log10(e + 1e-14), hop
def ring(x, sr, t0, t1, drop):
    e, hop = env_db(x[int(t0 * sr):int(t1 * sr)], sr); pk = e.argmax(); below = np.where(e[pk:] < e[pk] - drop)[0]
    return round(float(below[0] * hop), 2) if len(below) else None, round(float(e[pk]), 1)
out = {}
for name, f in [('as played', '/tmp/the_first_string_then_the_last.wav'), ('both held 3 s', '/tmp/same_len.wav')]:
    sr, x = load(f)
    a = {d: ring(x, sr, 0.4, 6.9, d) for d in (20, 30, 40)}; b = {d: ring(x, sr, 6.9, 16, d) for d in (20, 30, 40)}
    out[name] = {'first (dry)': a, 'last (hall)': b}
    print(name); [print(f'   {k:12} peak {v[20][1]:6.1f} dB; to fall 20/30/40 dB: {v[20][0]}, {v[30][0]}, {v[40][0]} s') for k, v in out[name].items()]
sr, g = load('/tmp/the_hurdy_gurdy_alone.wav'); _, r = load('/tmp/everything_but_the_hurdy_gurdy.wav')
n = min(len(g), len(r)); eg, hop = env_db(g[:n], sr, 2.0); er, _ = env_db(r[:n], sr, 2.0)
for lab, t0, t1 in [('III, the dance', 93.8, 120.5), ('V, the drones under the song', 163.8, 183.8)]:
    i0, i1 = int(t0 / 2), int(t1 / 2); d = eg[i0:i1] - er[i0:i1]; ok = eg[i0:i1] > -70
    out[lab] = {'median_db_over_rest': round(float(np.median(d[ok])), 1), 'max': round(float(d[ok].max()), 1), 'windows_louder': int((d[ok] > 0).sum()), 'windows': int(ok.sum())}
    print(lab, out[lab])
json.dump(out, open(sys.argv[1], 'w'), indent=1)
