"""Calibrate the ear on signals whose true answers are known."""
import json, math, sys
import numpy as np
sys.path.insert(0, '/home/claude/soundstudio/ear')
import ear

sr = 44100
T = np.arange(int(3.0 * sr)) / sr
results = []


def check(name, got, want, tol):
    ok = got is not None and abs(got - want) <= tol
    results.append({'test': name, 'want': want, 'got': got, 'tol': tol, 'pass': ok})


# 1. A plucked-like tone with known f0, stiffness B and per-partial T60.
f0, B = 110.0, 0.0004
x = np.zeros_like(T)
true_t60 = {}
for k in range(1, 13):
    fk = k * f0 * math.sqrt(1 + B * k * k)
    t60 = 4.0 / (1 + 0.35 * (k - 1))  # higher partials die faster, as on a string
    true_t60[k] = t60
    x += (1 / k) * np.exp(-6.9078 * T / t60) * np.sin(2 * math.pi * fk * T)
x = np.concatenate([np.zeros(int(0.1 * sr)), x]) * 0.3
a = ear.analyze_note(x, sr)
check('f0 of stiff string tone', a['f0_hz'], 110.0, 0.05)
check('inharmonicity B', a['inharmonicity_B'], B, 0.00004)
for p in a['partials'][:6]:
    check(f"T60 partial {p['k']}", p.get('t60_s'), true_t60[p['k']], 0.1 * true_t60[p['k']])
check('partial 10 stretch in cents', next(p['cents_from_harmonic'] for p in a['partials'] if p['k'] == 10),
      1200 * math.log2(math.sqrt(1 + B * 100)), 0.5)

# 2. Two strings 1.5 Hz apart (a piano unison): the beat must be found inside partial 1.
y = 0.5 * np.exp(-T / 1.5) * (np.sin(2 * math.pi * 220 * T) + np.sin(2 * math.pi * 221.5 * T))
y = np.concatenate([np.zeros(int(0.05 * sr)), y])
b = ear.analyze_note(y, sr)
check('beat rate in unison', b['partials'][0].get('beat', {}).get('hz'), 1.5, 0.15)

# 3. Two-stage decay: two polarizations, fast and slow.
z = 0.6 * np.exp(-6.9078 * T / 0.4) * np.sin(2 * math.pi * 196 * T) + 0.06 * np.exp(-6.9078 * T / 5.0) * np.sin(2 * math.pi * 196 * T + 1)
z = np.concatenate([np.zeros(int(0.05 * sr)), z])
c = ear.analyze_note(z, sr)
ts = c['partials'][0].get('two_stage')
check('two-stage decay found (first T60)', ts and ts['t60_first_s'], 0.4, 0.12)
check('two-stage decay found (after T60)', ts and ts['t60_after_s'], 5.0, 1.0)

# 4. A slow drift track: 440 -> 443 Hz ramp, must be followed.
w = np.sin(2 * math.pi * np.cumsum(np.linspace(440, 443, len(T))) / sr)
tr = ear.track_peak(w, sr, 430, 450, win=1.0, hop=0.5)
check('drift track start', tr[0][1], 440 + 3 * tr[0][0] / 3.0, 0.1)
check('drift track end', tr[-1][1], 440 + 3 * tr[-1][0] / 3.0, 0.1)

# 5. Weak fundamental: 110 Hz at -28 dB, strong 220 and 330. A listener hears A2.
q = 0.02 * np.sin(2 * math.pi * 110 * T) + 0.5 * np.sin(2 * math.pi * 220 * T) + 0.09 * np.sin(2 * math.pi * 330 * T) + 0.3 * np.sin(2 * math.pi * 440 * T) + 0.2 * np.sin(2 * math.pi * 550 * T)
q = np.concatenate([np.zeros(2205), q * np.exp(-T)])
check('weak fundamental heard as A2', ear.analyze_note(q, sr)['f0_hz'], 110.0, 0.2)
# 6. And a true A3 must stay A3 (no false octave drop).
q2 = sum((1 / k) * np.sin(2 * math.pi * 220 * k * T) for k in range(1, 8))
q2 = np.concatenate([np.zeros(2205), q2 * np.exp(-T)])
check('true A3 stays A3', ear.analyze_note(q2, sr)['f0_hz'], 220.0, 0.2)

passed = sum(r['pass'] for r in results)
for r in results:
    g = r['got']
    print(f"{'PASS' if r['pass'] else 'FAIL'}  {r['test']:38s} want {r['want']:<10.5g} got {g if g is None else round(g, 5)}")
print(f"{passed}/{len(results)} passed")
json.dump(results, open('/home/claude/soundstudio/out/calibration.json', 'w'), indent=1, default=str)
