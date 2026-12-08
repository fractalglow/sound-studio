"""calibrate_room.py: the stone hall and its cave, tested by the ear against answers known in advance.
usage: python3 ear/calibrate_room.py   (writes tests/room/*.wav and tests/room/calibration.json)"""
import json, math, os, subprocess, sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfiltfilt
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); T = f'{R}/tests/room'; os.makedirs(T, exist_ok=True)
def ir(name, place, listener, closed=False):
    out = subprocess.run(['node', f'{R}/models/room_ir.js', f'{T}/{name}.wav', place, listener] + (['closed'] if closed else []), check=True, capture_output=True, text=True).stdout
    sr, x = wavfile.read(f'{T}/{name}.wav'); return x.astype(float), sr, json.loads(out)
rows = []
def check(test, got, want, tol, unit, note='', at_least=False):
    ok = got is not None and (got >= want if at_least else abs(got - want) <= tol)
    rows.append({'test': test, 'want': ('at least ' if at_least else '') + (f'{want:.2f}' if isinstance(want, float) else str(want)) + ('' if at_least else f' ± {tol}'), 'got': None if got is None else round(float(got), 2), 'unit': unit, 'ok': bool(ok), 'note': note})
    print(f"{'PASS' if ok else 'FAIL'}  {test}: got {rows[-1]['got']} {unit}, want {rows[-1]['want']}")
def edc_db(h):                                        # Schroeder's backward integration
    e = np.cumsum((h ** 2)[::-1])[::-1]; return 10 * np.log10(e / e[0] + 1e-30)
def slope_rt(h, sr, a, b):                            # RT60 from the decay between a and b dB down
    d = edc_db(h); t = np.arange(len(d)) / sr; m = (d <= -a) & (d >= -b)
    k = np.polyfit(t[m], d[m], 1)[0]; return -60 / k
def band(h, sr, f):
    return sosfiltfilt(butter(3, [f / math.sqrt(2), f * math.sqrt(2)], btype='band', fs=sr, output='sos'), h)
# 1. decay time of the hall (cave closed off), per octave band, against Sabine's prediction from its materials
x, sr, info = ir('hall_closed', 'stage', 'middle', closed=True)
h = x[:, 0] + x[:, 1]
pred = dict(zip([125, 250, 500, 1000, 2000, 4000], info['rt']['hall']))
for f in (250, 500, 1000, 2000, 4000):
    check(f'hall alone: RT60 at {f} Hz (T20) against Sabine', slope_rt(band(h, sr, f), sr, 5, 25), pred[f], round(0.15 * pred[f], 2), 's', 'tail filters are set from 250 Hz and 4 kHz only')
# 2. the first reflection after the direct sound: off the floor. Source 1.5 m up, listener 1.6 m up, 10 m apart:
#    path sqrt(10^2 + 3.1^2) = 10.469 m against 10 m: 1.367 ms later
pk = np.argsort(np.abs(h[:int(0.06 * sr)]))[::-1]
first = min(pk[:1]); cands = sorted(set(int(p) for p in pk[:40] if p > first + 3))
second = cands[0] if cands else None
check('first reflection (the floor) after the direct sound', None if second is None else (second - first) / sr * 1000, 1.367, 0.05, 'ms')
# 3. inverse square: the direct sound from the stage at 4 m (near) against 10 m (middle): 20 log(10/4) = 7.96 dB
xn, _, _ = ir('near', 'stage', 'near'); xm, _, _ = ir('middle', 'stage', 'middle')
dn = np.abs(xn[:int(0.05 * sr), 0]).max(); dm = np.abs(xm[:int(0.05 * sr), 0]).max()
check('direct sound, near (4 m) against middle (10 m)', 20 * math.log10(dn / dm), 7.96, 0.3, 'dB')
# 4. symmetry: a source on the centre line gives the same early energy to both ears
e0 = int(0.029 * sr); e1 = e0 + int(0.08 * sr)
check('early sound (80 ms) left against right, centred source', 10 * math.log10((xm[e0:e1, 0] ** 2).sum() / (xm[e0:e1, 1] ** 2).sum()), 0, 1.0, 'dB')
# 5. the cave: coupled through the mouth, the hall's decay should bend into a longer one. Early slope (5 to 15 dB
#    down) near the hall's own; late slope (30 to 45 dB down) at least 1.3 times longer.
xc, _, info2 = ir('hall_open', 'stage', 'middle')
hc = band(xc[:, 0] + xc[:, 1], sr, 1000)
early = slope_rt(hc, sr, 5, 15); late = slope_rt(hc, sr, 30, 45)
check('with the cave: early decay (5-15 dB) at 1 kHz, against the hall alone', early, pred[1000], round(0.2 * pred[1000], 2), 's')
check('with the cave: late decay (30-45 dB) over early decay, at 1 kHz', late / early, 1.3, 0, 'times', 'a double slope: the cave rings on after the hall', at_least=True)
# 6. a source deep in the cave, heard from the middle of the hall: its direct sound arrives through the mouth, late
xd, _, info3 = ir('cave_src', 'cave', 'middle')
onset = np.argmax(np.abs(xd[:, 0]) > 0.05 * np.abs(xd[:, 0]).max()) / sr
check('a source deep in the cave: first sound arrives via the mouth', onset * 1000, round(info3['places']['cave']['direct_ms'], 1), 1.0, 'ms')
json.dump(rows, open(f'{T}/calibration.json', 'w'), indent=1)
print(f"{sum(r['ok'] for r in rows)}/{len(rows)} pass")
