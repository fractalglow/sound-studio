"""calibrate_piano.py: the piano model tested by the ear against answers known in advance.
usage: python3 ear/calibrate_piano.py   (writes bench/piano/*.wav and bench/piano/calibration.json)"""
import json, math, os, subprocess, sys
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
import ear
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); T = f'{R}/bench/piano'; os.makedirs(T, exist_ok=True)
params = json.loads(subprocess.run(['node', '-e', "const {pianoParams}=require('%s/models/piano.js');const o={};for(const m of [33,36,48,60,72,84,96])o[m]=pianoParams(m);console.log(JSON.stringify(o))" % R], capture_output=True, text=True, check=True).stdout)
def render(name, events, length, pedal=None):
    sc = {'title': name, 'length': length, 'events': events, 'gain_db': 0}
    if pedal: sc['pedal'] = pedal
    json.dump(sc, open(f'{T}/{name}.score.json', 'w'))
    subprocess.run(['node', f'{R}/models/render_score.js', f'{T}/{name}.score.json', f'{T}/{name}.wav', 'dry'], check=True, capture_output=True)
    sr, x = ear.load(f'{T}/{name}.wav'); return x, sr
rows = []
def check(test, got, want, tol, unit, note='', at_most=False, at_least=False):
    ok = got is not None and (got <= want if at_most else got >= want if at_least else abs(got - want) <= tol)
    rows.append({'test': test, 'want': ('at most ' if at_most else 'at least ' if at_least else '') + (f'{want:.4g}') + ('' if at_most or at_least else f' ± {tol:.3g}'), 'got': None if got is None else float(f'{got:.4g}'), 'unit': unit, 'ok': bool(ok), 'note': note})
    print(f"{'PASS' if ok else 'FAIL'}  {test}: got {rows[-1]['got']} {unit}, want {rows[-1]['want']}")
def centre(fr, mg, f, c=25):
    m = (fr > f * 2 ** (-c / 1200)) & (fr < f * 2 ** (c / 1200)); p = mg[m] ** 2; return float((fr[m] * p).sum() / p.sum())
def partials(x, sr, f1, count, a=0.15, d=1.0):
    fr, mg = ear.spectrum(x, sr, a, d); out = [centre(fr, mg, f1)]; step = out[0]
    for n in range(2, count + 1):
        guess = out[-1] + step * (1.0 + 0.01)
        m = (fr > guess - 0.35 * out[0]) & (fr < guess + 0.35 * out[0])
        pk = fr[m][np.argmax(mg[m])]; out.append(centre(fr, mg, pk, 15)); step = out[-1] - out[-2]
    return out, fr, mg
NAMES = {33: 'A1', 36: 'C2', 48: 'C3', 60: 'C4', 72: 'C5', 84: 'C6', 96: 'C7'}
# 1. the first partial in tune
for m in (33, 36, 60, 84, 96):
    x, sr = render(f'pitch_{m}', [{'t': 0.02, 'src': 'piano', 'note': NAMES[m], 'vel': 0.6, 'len': 3}], 3.5)
    fr, mg = ear.spectrum(x, sr, 0.3, 1.5)
    check(f'pitch of the first partial, {NAMES[m]}', 1200 * math.log2(centre(fr, mg, params[str(m)]['f1']) / params[str(m)]['f1']), 0, 1.5, 'cents')
# 2. inharmonicity: partials fitted to f_n = n f0 sqrt(1 + B n^2), B against the model's string
# (first version also fitted C6 from 6 partials; its 5th and 6th were under the noise floor, and the finder took
#  noise for them. Now only partials within 50 dB of the strongest are used: 4 for C6.)
for m, count in ((36, 16), (60, 12), (84, 4)):
    x, sr = render(f'partials_{m}', [{'t': 0.02, 'src': 'piano', 'note': NAMES[m], 'vel': 0.7, 'len': 3}], 3.5)
    ps, _, _ = partials(x, sr, params[str(m)]['f1'], count, 0.1, 1.2)
    n = np.arange(1, count + 1); yv = (np.array(ps) / n) ** 2; k, c0 = np.polyfit(n ** 2, yv, 1)
    check(f'inharmonicity B from {count} partials of {NAMES[m]}', k / c0, params[str(m)]['B'], 0.15 * params[str(m)]['B'], '', 'the ear finds the partials without being told B')
# 3. the striking point: struck at about 1/8.6 of its length, C2 has almost no 8th and 9th partials
x, sr = render('strike_C2', [{'t': 0.02, 'src': 'piano', 'note': 'C2', 'vel': 0.6, 'len': 3}], 3.5)
ps, fr, mg = partials(x, sr, params['36']['f1'], 11, 0.05, 0.5)
lv = [20 * math.log10(mg[np.argmin(abs(fr - f))] + 1e-12) for f in ps]
# (first version asked partials 8 and 9 to sit 6 dB under 7 and 10; they sat 3.6 under, because the spectrum also
#  falls with frequency. Now the shape: partial levels 4 to 13, with their trend removed, should follow
#  20 log |sin(n pi alpha)|, the pattern the striking point predicts.)
ps, fr, mg = partials(x, sr, params['36']['f1'], 13, 0.05, 0.5)
lv = np.array([20 * math.log10(mg[np.argmin(abs(fr - f))] + 1e-12) for f in ps])
n = np.arange(1, 14); alpha = 0.122 - 0.03 * (36 - 21) / 87
pat = 20 * np.log10(np.abs(np.sin(n * np.pi * alpha)))
sel = (n >= 4); res = lv[sel] - np.polyval(np.polyfit(n[sel], lv[sel], 1), n[sel])
check('striking point: partial levels 4-13 of C2 follow |sin(n pi alpha)|', float(np.corrcoef(res, pat[sel])[0, 1]), 0.7, 0, 'correlation', 'alpha = 0.117, so partials 8 and 9 nearly vanish', at_least=True)
# 4. double decay: three coupled strings, mistuned by fractions of a cent, decay fast then slow; one string does not
def slopes(x, sr, f):
    from scipy.signal import butter, sosfiltfilt
    y = sosfiltfilt(butter(2, [f * 0.9, f * 1.1], btype='band', fs=sr, output='sos'), x)
    t, db = ear.rms_db(y, sr, 0.05); db = db - db.max(); i0 = np.argmax(db > -1)
    def sl(a, b):
        m = (t > t[i0]) & (db <= -a) & (db >= -b); return -np.polyfit(t[m], db[m], 1)[0] if m.sum() > 4 else None
    return sl(3, 18), sl(30, 45)
x3, sr = render('decay_C4_3', [{'t': 0.02, 'src': 'piano', 'note': 'C4', 'vel': 0.6, 'len': 20}], 20)
x1, sr = render('decay_C4_1', [{'t': 0.02, 'src': 'piano', 'note': 'C4', 'vel': 0.6, 'len': 20, 'strings': 1}], 20)
e3, l3 = slopes(x3, sr, 261.63); e1, l1 = slopes(x1, sr, 261.63)
check('double decay, C4 three strings: early decay rate over late (first partial)', e3 / l3 if e3 and l3 else None, 2.0, 0, 'times', 'the prompt sound, then the aftersound', at_least=True)
check('one string alone: early over late decay rate', e1 / l1 if e1 and l1 else None, 1.3, 0, 'times', 'no unison, no double decay', at_most=True)
# 5. a harder blow is louder and brighter
lv, cen = {}, {}
for v in (0.2, 0.95):
    x, sr = render(f'dyn_{v}', [{'t': 0.02, 'src': 'piano', 'note': 'C4', 'vel': v, 'len': 2}], 2.5)
    # renders are normalised per file, so render both in one score to compare levels
lvx, sr = render('dyn_both', [{'t': 0.02, 'src': 'piano', 'note': 'C4', 'vel': 0.2, 'len': 2}, {'t': 3.02, 'src': 'piano', 'note': 'C4', 'vel': 0.95, 'len': 2}], 5.5)
a = lvx[int(0.05 * sr):int(0.55 * sr)]; b = lvx[int(3.05 * sr):int(3.55 * sr)]
check('pp (hammer 0.66 m/s) to ff (4.4 m/s): level', 20 * math.log10(np.sqrt((b ** 2).mean()) / np.sqrt((a ** 2).mean())), 15, 0, 'dB louder', at_least=True)
def cent(y):
    # first version used the magnitude spectrum to 22 kHz: the quiet blow's file noise, flat to the top, pulled its
    # centre up (pp read brighter than ff). Now the power spectrum below 10 kHz.
    f = np.fft.rfftfreq(len(y), 1 / sr); m = np.abs(np.fft.rfft(y * np.hanning(len(y)))) ** 2; k = f < 10000; return (f[k] * m[k]).sum() / m[k].sum()
check('pp to ff: spectral centre (power, below 10 kHz)', cent(b) / cent(a), 1.25, 0, 'times higher', 'felt hardens as it is squeezed', at_least=True)
# 6. dampers and the pedal: key let go at 1 s
xd, sr = render('damper_C4', [{'t': 0.02, 'src': 'piano', 'note': 'C4', 'vel': 0.6, 'len': 1.0}], 2.5)
xp, sr = render('pedal_C4', [{'t': 0.02, 'src': 'piano', 'note': 'C4', 'vel': 0.6, 'len': 1.0}], 2.5, pedal=[[0, 2.5]])
def drop(x, a, b):
    t, db = ear.rms_db(x, sr, 0.02); return float(np.mean(db[(t > a - 0.05) & (t < a)]) - np.mean(db[(t > b - 0.05) & (t < b)]))
check('damper: key let go, level 0.3 s later', drop(xd, 1.0, 1.32), 30, 0, 'dB down', at_least=True)
check('pedal down: key let go, level 0.3 s later', drop(xp, 1.0, 1.32), 6, 0, 'dB down', at_most=True)
xt, sr = render('damper_C7', [{'t': 0.02, 'src': 'piano', 'note': 'C7', 'vel': 0.6, 'len': 0.3}], 1.5)
check('C7 has no damper: key let go at 0.3 s, level 0.3 s later', drop(xt, 0.32, 0.62), 12, 0, 'dB down', at_most=True)
json.dump(rows, open(f'{T}/calibration.json', 'w'), indent=1)
print(f"{sum(r['ok'] for r in rows)}/{len(rows)} pass")
