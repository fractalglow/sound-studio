"""calibrate_gurdy.py: the hurdy-gurdy model tested by the ear against answers known in advance.
usage: python3 ear/calibrate_gurdy.py   (writes bench/gurdy/*.wav and bench/gurdy/calibration.json)"""
import json, math, os, subprocess, sys
import numpy as np
from scipy.signal import butter, sosfiltfilt
sys.path.insert(0, os.path.dirname(__file__))
import ear
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); T = f'{R}/bench/gurdy'
os.makedirs(T, exist_ok=True)
def render(name, ev, length):
    json.dump({'title': name, 'length': length, 'events': [{'t': 0.05, 'src': 'gurdy', **ev}], 'gain_db': 0}, open(f'{T}/{name}.score.json', 'w'))
    subprocess.run(['node', f'{R}/models/render_score.js', f'{T}/{name}.score.json', f'{T}/{name}.wav'], check=True, capture_output=True)
    sr, x = ear.load(f'{T}/{name}.wav'); return x, sr
rows = []
def check(test, got, want, tol, unit, note='', at_most=False, at_least=False):
    ok = got is not None and (got <= want if at_most else got >= want if at_least else abs(got - want) <= tol)
    rows.append({'test': test, 'want': ('at most ' if at_most else 'at least ' if at_least else '') + str(want) + ('' if at_most or at_least else f' ± {tol}'), 'got': None if got is None else round(float(got), 2), 'unit': unit, 'ok': bool(ok), 'note': note})
    print(f"{'PASS' if ok else 'FAIL'}  {test}: got {None if got is None else round(float(got), 2)} {unit}, want {rows[-1]['want']}")
def hz(n):
    pc = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}[n[0]] + (1 if '#' in n else 0)
    return 440 * 2 ** ((12 * (int(n[-1]) + 1) + pc - 69) / 12)
def cents_peak(x, sr, f, a, d):
    # First version took the single strongest bin; the wheel's once-a-turn wobble puts sidebands 1.1 Hz either side of
    # every partial, and at B4 a sideband won: -5.5 cents for a string at -1. Now the power-weighted centre within
    # 25 cents of f.
    fr, mg = ear.spectrum(x, sr, a, d); m = (fr > f * 2 ** (-25 / 1200)) & (fr < f * 2 ** (25 / 1200))
    p = mg[m] ** 2; return 1200 * math.log2(float((fr[m] * p).sum() / p.sum()) / f)
# 1. melody keys: each held 1.5 s, measured in the middle
NOTES = ['G4', 'A4', 'B4', 'C5', 'D5', 'E5', 'G5']
x, sr = render('keys', {'len': 1.5 * len(NOTES) + 0.5, 'bpm': 60, 'notes': ' '.join(n + ':1.5' for n in NOTES), 'drones': []}, 1.5 * len(NOTES) + 1.5)
for k, n in enumerate(NOTES):
    check(f'pitch, melody key {n}', cents_peak(x, sr, hz(n), 0.05 + 1.5 * k + 0.5, 0.9), 0, 3, 'cents', 'bowed pitch moves a little with wheel speed')
# 2. drones, each alone
for d, n in (('gros', 'G2'), ('petit', 'C3'), ('mouche', 'G3'), ('trompette', 'C4')):
    x, sr = render(f'drone_{d}', {'len': 3, 'melody': False, 'drones': [d]}, 4)
    check(f'pitch, drone {d} ({n})', cents_peak(x, sr, hz(n), 1.0, 1.5), 0, 3, 'cents')
# 3. where the wheel touches: Helmholtz motion bowed at 0.11 of the length has (almost) no 9th harmonic (9 x 0.11 = 0.99)
x, sr = render('bowpoint', {'len': 3, 'melody': False, 'drones': ['petit']}, 4)
fr, mg = ear.spectrum(x, sr, 1.0, 1.5)
def h(k): m = (fr > hz('C3') * k * 0.985) & (fr < hz('C3') * k * 1.015); return 20 * math.log10(mg[m].max())
check('bow position: harmonic 9 below the mean of harmonics 8 and 10', h(9) - (h(8) + h(10)) / 2, -10, 0, 'dB', 'the wheel at 0.11 of the string: harmonics near multiples of 1/0.11 vanish', at_most=True)
# 4. wheel speed: Helmholtz amplitude follows bow speed, so 1.5 times faster is 20 log 1.5 = 3.5 dB louder
lv = []
for sp in (1.0, 1.5):
    x, sr = render(f'speed_{sp}', {'len': 3, 'melody': False, 'drones': ['petit'], 'speed': sp, 'gain_db': 0}, 4)
    lv.append(20 * math.log10(np.sqrt(np.mean(x[int(1.0 * sr):int(2.5 * sr)] ** 2)) + 1e-12))
# render_score normalises peaks, so compare against a third render holding both in one score
json.dump({'title': 'speeds', 'length': 8, 'gain_db': 0, 'events': [{'t': 0.05, 'src': 'gurdy', 'len': 3, 'melody': False, 'drones': ['petit'], 'speed': 1.0}, {'t': 4.05, 'src': 'gurdy', 'len': 3, 'melody': False, 'drones': ['petit'], 'speed': 1.5}]}, open(f'{T}/speeds.score.json', 'w'))
subprocess.run(['node', f'{R}/models/render_score.js', f'{T}/speeds.score.json', f'{T}/speeds.wav'], check=True, capture_output=True)
sr, x = ear.load(f'{T}/speeds.wav')
a = 20 * math.log10(np.sqrt(np.mean(x[int(1.0 * sr):int(2.5 * sr)] ** 2))); b = 20 * math.log10(np.sqrt(np.mean(x[int(5.0 * sr):int(6.5 * sr)] ** 2)))
check('wheel speed: 1.5 times faster', b - a, 20 * math.log10(1.5), 1.5, 'dB louder')
# 5. sustain: steady cranking holds its level (the wheel's 3% wobble is about 0.3 dB). First version used two drones,
#    G2 and C3, and measured 2.1 dB: they beat, because an equal-tempered fifth is not pure. Now one drone; the beating
#    became its own test (5b).
x, sr = render('sustain', {'len': 6, 'melody': False, 'drones': ['petit']}, 7)
t, db = ear.rms_db(x, sr, 0.05); m = (t > 1) & (t < 5.5)
check('sustain: level spread while cranking steadily', float(db[m].max() - db[m].min()), 1.5, 0, 'dB', at_most=True)
# 5b. two drones a tempered fifth apart beat: G2's 4th harmonic (392.00 Hz) against C3's 3rd (392.44 Hz): 0.44 Hz
x, sr = render('fifth', {'len': 14, 'melody': False, 'drones': ['gros', 'petit']}, 15)
bsos = butter(4, [385, 399], btype='band', fs=44100, output='sos'); t, dbb = ear.rms_db(sosfiltfilt(bsos, x), sr, 0.05); m = (t > 1.5) & (t < 13.5)
br = ear.beat_rate(t[m], dbb[m], fmin=0.15, fmax=3)
check('drones G2 and C3 beat (tempered fifth: 392.44 - 392.00 Hz)', br and br['hz'], 0.44, 0.06, 'Hz')
# 6. the chien: no buzz without coups; buzz at each coup
sos = butter(4, [1800, 5000], btype='band', fs=44100, output='sos')
x, sr = render('chien_still', {'len': 6, 'melody': False, 'drones': ['trompette'], 'bpm': 90}, 7)
t, db0 = ear.rms_db(sosfiltfilt(sos, x), sr, 0.02); m = (t > 1) & (t < 5.5)
check('chien: high band (1.8-5 kHz) steady without coups', float(db0[m].max() - db0[m].min()), 3, 0, 'dB spread', at_most=True)
x, sr = render('chien_coups', {'len': 6, 'melody': False, 'drones': ['trompette'], 'bpm': 90, 'coups': 'x . x .'}, 7)
t, db1 = ear.rms_db(sosfiltfilt(sos, x), sr, 0.02)
coup_t = [0.05 + k * 2 * 60 / 90 for k in range(5) if 0.05 + k * 2 * 60 / 90 > 0.5]
rise = [float(db1[(t >= c) & (t < c + 0.15)].max() - np.median(db1[(t >= c - 0.6) & (t < c - 0.1)])) for c in coup_t]
check('chien: the high band rises at every coup (smallest rise)', min(rise), 6, 0, 'dB', 'the buzz', at_least=True)
json.dump(rows, open(f'{T}/calibration.json', 'w'), indent=1)
print(f"{sum(r['ok'] for r in rows)}/{len(rows)} pass")
