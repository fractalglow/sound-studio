# Two measurements for The Resultant. 1: the stone's beat, as rises in the low band at each stone stroke, against
# the 0.1 s before (dry, near, middle). 2: the resultant itself: at the third note of each statement (F#5, 740 Hz,
# which neither mind plays at that moment), how much 740 Hz rises.
import sys, json, math; sys.path.insert(0, '../../ear'); import ear, numpy as np
from scipy.signal import butter, sosfiltfilt
sc = json.load(open(sys.argv[1] + '.score.json')); B = 60 / 112
stones = [e['t'] for e in sc['events'] if e['src'] == 'stone']
marks = {m['label'][:12]: m['t'] for m in sc['marks']}
out = {}
for where in sys.argv[2:]:
    sr, x = ear.load(f"{sys.argv[1]}{'' if where == 'middle' else '_' + where}.wav")
    lo, hi = (70, 400) if sys.argv[1] == 'pass1' else (1500, 6000)  # pass 3 as pass 2     # pass 1's stones were low; pass 2's are wooden and high
    y = sosfiltfilt(butter(3, [lo, hi], btype='band', fs=sr, output='sos'), x); t, db = ear.rms_db(y, sr, 0.01)
    rises = [float(db[(t >= s) & (t < s + 0.06)].max() - np.median(db[(t >= s - 0.1) & (t < s - 0.01)])) for s in stones if s > 1]
    z = sosfiltfilt(butter(3, [700, 780], btype='band', fs=sr, output='sos'), x); tz, dz = ear.rms_db(z, sr, 0.02)
    r3 = []
    for sec in ('both togethe', 'the resultan', 'everyone: al'):
        t0 = [v for k, v in marks.items() if k.startswith(sec[:10])][0]
        for k in range(4):
            a = t0 + k * 8 * B + 2 * B
            r3.append(float(dz[(tz >= a - 0.02) & (tz < a + 0.15)].max() - np.median(dz[(tz >= a - 0.45) & (tz < a - 0.05)])))
    out[where] = {'stone_rise_median_dB': round(float(np.median(rises)), 1), 'stone_rise_min_dB': round(min(rises), 1), 'stones': len(rises),
                  'resultant_F#5_rise_dB': [round(v, 1) for v in r3]}
    print(where, out[where])
json.dump(out, open(sys.argv[1] + '.measure.json', 'w'))
