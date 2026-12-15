# Per-frame tables for the Blender ocean, from ocean.py's own rules (camera path, loudness, organ light).
import json, math, sys, numpy as np
from scipy.io import wavfile
sys.argv = ['x', 'still', '0', '/dev/null']
src = open('/home/claude/soundstudio/pieces/underneath-full/video/ocean.py').read().split("if __name__ == '__main__':")[0]
g = {}; exec(src, g)
FPS_P = 15
n = int(math.ceil(g['LENGTH'] * FPS_P))
rows = []
for k in range(n):
    t = k / FPS_P
    org = sum(math.exp(-max(0, t - e['t'] - e['len']) / 1.5) for e in g['organ'] if e['t'] <= t <= e['t'] + e['len'] + 6)
    kick = sum(math.exp(-(t - e['t']) / 0.15) * e['vel'] for e in g['stomp'] if 0 <= t - e['t'] < 0.6)
    rows.append([round(t, 4), round(g['cam'](t), 2), round(g['rms'](t), 4), round(min(org, 3), 4), round(kick, 4)])
json.dump({'fps': FPS_P, 'length': g['LENGTH'], 'rows': rows}, open('plate_table.json', 'w'), separators=(',', ':'))
json.dump({'fps': 30, 'rms': [round(float(x), 4) for x in g['RMSN']]}, open('rms30.json', 'w'), separators=(',', ':'))
print(n, 'plate frames; length', g['LENGTH'], 'cam range', min(r[1] for r in rows), max(r[1] for r in rows), 'org max', max(r[3] for r in rows))
