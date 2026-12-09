"""calibrate_synth.py: the synthesizer tested by the ear against answers known in advance.
Each test renders a score with models/synth.js, measures it, and compares with what the parameters promise.
usage: python3 ear/calibrate_synth.py   (writes bench/synth/*.wav and bench/synth/calibration.json)"""
import json, math, os, subprocess, sys
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
import ear
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); T = f'{R}/bench/synth'
os.makedirs(T, exist_ok=True)

def render(name, events, length, patches=None):
    sc = {'title': name, 'length': length, 'events': events, 'gain_db': 0}
    if patches: sc['patches'] = patches
    json.dump(sc, open(f'{T}/{name}.score.json', 'w'))
    subprocess.run(['node', f'{R}/models/render_score.js', f'{T}/{name}.score.json', f'{T}/{name}.wav'], check=True, capture_output=True)
    sr, x = ear.load(f'{T}/{name}.wav'); return x, sr

def cents(f, ref): return 1200 * math.log2(f / ref) if f else None
rows = []
def check(test, got, want, tol, unit, note='', at_most=False):
    ok = got is not None and (got <= want if at_most else abs(got - want) <= tol)
    rows.append({'test': test, 'want': want, 'got': None if got is None else round(float(got), 3), 'tol': tol, 'unit': unit, 'ok': bool(ok), 'note': note})
    print(f"{'PASS' if ok else 'FAIL'}  {test}: got {got if got is None else round(float(got), 3)} {unit}, want {('at most ' + str(want)) if at_most else f'{want} ± {tol}'}")

PURE = {'pure': {'osc': [{'wave': 'sine'}], 'amp': {'a': 0.01, 'd': 1, 's': 1, 'r': 0.5}}}
SAW = {'saw': {'osc': [{'wave': 'saw'}], 'amp': {'a': 0.01, 'd': 1, 's': 1, 'r': 0.5}}}
# 1. pitch, sine and saw, across the range
for wave, P in (('sine', PURE), ('saw', SAW)):
    for n, f in (('A1', 55), ('A3', 220), ('A4', 440), ('A5', 880), ('C7', 2093.005)):
        x, sr = render(f'pitch_{wave}_{n}', [{'t': 0.05, 'src': 'synth', 'patch': list(P)[0], 'note': n, 'len': 2}], 3, P)
        got = ear.estimate_f0(x, sr, 0.5, 1.0, fmin=40, fmax=2500)
        check(f'pitch, {wave} {n}', cents(got, f), 0, 1.0, 'cents')
# 2. sustain: a held sine stays level
x, sr = render('sustain', [{'t': 0.05, 'src': 'synth', 'patch': 'pure', 'note': 'A4', 'len': 6}], 7, PURE)
t, db = ear.rms_db(x, sr, 0.05); m = (t > 1) & (t < 5.5)
check('sustain: level spread while held (1 to 5.5 s)', float(db[m].max() - db[m].min()), 0, 0.2, 'dB')
# 3. release: r is the time to fall 60 dB after the key is let go
held = float(np.median(db[m])); after = (t >= 6.05)
fall = t[after][np.argmax(db[after] < held - 60)] - 6.05 if (db[after] < held - 60).any() else None
check('release: time to fall 60 dB (r = 0.5 s)', fall, 0.5, 0.05, 's')
# 4. two sines 4 cents apart beat at 440 * (2^(4/1200) - 1) = 1.018 Hz
x, sr = render('beats', [{'t': 0.05, 'src': 'synth', 'patch': 'pure', 'note': 'A4', 'len': 12}, {'t': 0.05, 'src': 'synth', 'patch': 'pure', 'note': 'A4', 'cents': 4, 'len': 12}], 13, PURE)
t, db = ear.rms_db(x, sr, 0.02); m = (t > 1) & (t < 11.5)
br = ear.beat_rate(t[m], np.maximum(db[m], db[m].max() - 40))
check('beats: two sines 4 cents apart', br and br['hz'], 440 * (2 ** (4 / 1200) - 1), 0.03, 'Hz')
# 5. bend: 0 to +1200 cents over 2 s, straight in cents: at 1 s, +600 (622.25 Hz); held at 880 after
x, sr = render('bend', [{'t': 0, 'src': 'synth', 'patch': 'pure', 'note': 'A4', 'len': 3.5, 'bend': [[0, 0], [2, 1200]]}], 4, PURE)
mid = ear.estimate_f0(x, sr, 0.975, 0.05, fmin=300, fmax=1200); end = ear.estimate_f0(x, sr, 2.5, 0.5, fmin=300, fmax=1200)
check('bend: halfway (1.0 s) should be +600 cents', cents(mid, 440), 600, 10, 'cents', 'a 50 ms window while the pitch moves 15 cents')
check('bend: held at the end (+1200)', cents(end, 440), 1200, 1, 'cents')
# 6. filter: lowpass at 880 Hz with res 0.293 (Q 0.707, Butterworth) on a saw at 220 Hz:
#    the 4th harmonic (880) should be -3.0 dB against the unfiltered saw, the 8th (1760, an octave up) -12.3, the 16th -24.1
x0, sr = render('saw_open', [{'t': 0, 'src': 'synth', 'patch': 'saw', 'note': 'A3', 'len': 2}], 2.5, SAW)
LP = {'lp': {'osc': [{'wave': 'saw'}], 'amp': {'a': 0.01, 'd': 1, 's': 1, 'r': 0.5}, 'filter': {'type': 'lp', 'cutoff': 880, 'res': 0.2929}}}
x1, sr = render('saw_lp880', [{'t': 0, 'src': 'synth', 'patch': 'lp', 'note': 'A3', 'len': 2}], 2.5, LP)
def harm(x, k):
    fr, mg = ear.spectrum(x, sr, 0.5, 1.0); f, m = ear._peak(mg, fr, 220 * k * 0.99, 220 * k * 1.01); return 20 * math.log10(m)
for k, want in ((4, -3.01), (8, -12.30), (16, -24.10)):
    check(f'filter: harmonic {k} ({220 * k} Hz) through a lowpass at 880 Hz', harm(x1, k) - harm(x0, k), want, 0.5, 'dB')
# 7. aliasing: a band-limited saw at C7. Folded-back partials land between the harmonics; the strongest of them,
#    against the fundamental. A naive saw here measures about -20 dB.
for n, f1 in (('C7', 2093.005), ('A5', 880.0)):
    x, sr = render(f'alias_{n}', [{'t': 0, 'src': 'synth', 'patch': 'saw', 'note': n, 'len': 2}], 2.5, SAW)
    fr, mg = ear.spectrum(x, sr, 0.5, 1.0); db_ = 20 * np.log10(mg / mg.max() + 1e-12)
    near = np.zeros_like(fr, bool)
    for k in range(1, 30): near |= np.abs(fr - k * f1) < 25
    check(f'aliasing: strongest folded partial under a saw at {n} (at most)', float(db_[(~near) & (fr > 100) & (fr < 20000)].max()), -35, 0, 'dB', 'a naive saw at C7 measures about -20 dB', at_most=True)
# 8. FM bell: carrier 440, modulator ratio 3.5 (1540 Hz): sidebands at |440 ± k 1540|: 1100, 1980, 2640, 3520
BELL = {'b': {'osc': [{'wave': 'fm', 'ratio': 3.5, 'index': 2.5}], 'amp': {'a': 0.002, 'd': 1, 's': 1, 'r': 0.5}}}
x, sr = render('fm', [{'t': 0, 'src': 'synth', 'patch': 'b', 'note': 'A4', 'len': 2}], 2.5, BELL)
fr, mg = ear.spectrum(x, sr, 0.5, 1.0)
for want in (1100, 1980, 2640):
    f, m = ear._peak(mg, fr, want * 0.97, want * 1.03)
    check(f'FM: sideband at |440 ± k·1540| = {want} Hz', f, want, want * 0.002, 'Hz')
# 9. the voice: the strongest harmonics should gather near each vowel's first two resonances (formants), whatever the
#    pitch. Sung on A3 (220 Hz): for "a", near 800 and 1150 Hz; for "i", near 270 and 2290 Hz. A harmonic is "near"
#    within one harmonic spacing (220 Hz).
for vw, regions in (('a', ((550, 1000, 800), (1000, 1500, 1150))), ('i', ((150, 500, 270), (1700, 2900, 2290))), ('u', ((150, 500, 325), (500, 1000, 700)))):
    x, sr = render(f'voice_{vw}', [{'t': 0.05, 'src': 'synth', 'patch': 'voice', 'note': 'A3', 'len': 2.5, 'vowel': vw, 'lfo': {'vib': 0}}], 3)
    fr, mg = ear.spectrum(x, sr, 0.6, 1.5)
    for k, (lo, hi, want) in enumerate(regions):
        hs = [h * 220 for h in range(1, 40) if lo <= h * 220 <= hi]
        lv = [mg[(fr > h - 6) & (fr < h + 6)].max() for h in hs]
        check(f'voice "{vw}": strongest harmonic between {lo} and {hi} Hz (formant {k + 1})', hs[int(np.argmax(lv))], want, 220, 'Hz')
json.dump(rows, open(f'{T}/calibration.json', 'w'), indent=1)
print(f"{sum(r['ok'] for r in rows)}/{len(rows)} pass")
