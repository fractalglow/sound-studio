# Colin heard the hurdy-gurdy's drone drowning the others at times. Rendered apart, in the hall from the middle:
# the hurdy-gurdy's level against everything else, two seconds at a time, wherever it plays.
import sys, json, numpy as np
from scipy.io import wavfile
g, o, score = sys.argv[1], sys.argv[2], json.load(open(sys.argv[3]))
sr, a = wavfile.read(g); _, b = wavfile.read(o); a = a.sum(1); b = b.sum(1); n = min(len(a), len(b))
rows = []
for t0 in np.arange(0, n / sr - 2, 2.0):
    i, j = int(t0 * sr), int((t0 + 2) * sr); ea = (a[i:j] ** 2).mean(); eb = (b[i:j] ** 2).mean()
    if ea > 1e-9: rows.append((round(float(t0), 1), round(float(10 * np.log10(ea / (eb + 1e-20))), 1)))
over = [r for r in rows if r[1] > 0]
print('windows with the hurdy-gurdy sounding:', len(rows), '| louder than everything else together:', len(over), '| median', np.median([r[1] for r in rows]), 'dB')
for lo, hi, nm in ((29, 48, 'I, two minds'), (73, 106, 'III'), (106, 136, 'IV, first time')):
    sel = [r[1] for r in rows if lo <= r[0] < hi]; print(f'  {nm:<16} median {np.median(sel):5.1f} dB, max {max(sel):5.1f}')
json.dump(rows, open(sys.argv[4], 'w'))
