"""calibrate_cello_flute.py: the cello and the wooden flute, tested by the ear against answers known in advance.
usage: python3 ear/calibrate_cello_flute.py   (writes tests/cello/, tests/flute/ and their calibration.json)
Each test says what a real instrument does and how far the model may stray; failures are kept as outtakes."""
import json, math, os, subprocess, sys
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
import ear
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PC = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def hz(n): return 440 * 2 ** ((12 * (int(n[-1]) + 1) + PC[n[0]] + (1 if '#' in n else 0) - 69) / 12)
rows = {}
def check(inst, test, got, want, tol, unit, note='', at_most=False, at_least=False, between=None):
    if between: ok = got is not None and between[0] <= got <= between[1]; w = f'{between[0]} to {between[1]}'
    else:
        ok = got is not None and (got <= want if at_most else got >= want if at_least else abs(got - want) <= tol)
        w = ('at most ' if at_most else 'at least ' if at_least else '') + str(want) + ('' if at_most or at_least else f' ± {tol}')
    rows.setdefault(inst, []).append({'test': test, 'want': w, 'got': None if got is None else round(float(got), 2), 'unit': unit, 'ok': bool(ok), 'note': note})
    print(f"{'PASS' if ok else 'FAIL'}  {inst}: {test}: got {None if got is None else round(float(got), 2)} {unit}, want {w}")
def render(inst, name, events, length):
    T = f'{R}/tests/{inst}'; os.makedirs(T, exist_ok=True)
    json.dump({'title': name, 'length': length, 'events': events, 'gain_db': 0}, open(f'{T}/{name}.score.json', 'w'))
    subprocess.run(['node', f'{R}/models/render_score.js', f'{T}/{name}.score.json', f'{T}/{name}.wav'], check=True, capture_output=True)
    sr, x = ear.load(f'{T}/{name}.wav'); return x, sr
def spec(x, sr, a, d): return ear.spectrum(x, sr, a, d)
def band_db(fr, mg, f, c=40):
    m = (fr > f * 2 ** (-c / 1200)) & (fr < f * 2 ** (c / 1200)); return 20 * math.log10(mg[m].max() + 1e-12)
def cents(x, sr, f, a, d):
    fr, mg = spec(x, sr, a, d); m = (fr > f * 2 ** (-60 / 1200)) & (fr < f * 2 ** (60 / 1200)); p = mg[m] ** 2
    return 1200 * math.log2(float((fr[m] * p).sum() / p.sum()) / f)
def lvl(x, sr, a, b): return 20 * math.log10(np.sqrt(np.mean(x[int(a * sr):int(b * sr)] ** 2)) + 1e-12)
def env_db(x, sr, hop=0.01):
    h = int(sr * hop); n = len(x) // h; return np.arange(n) * hop, 10 * np.log10((x[:n * h].reshape(n, h) ** 2).mean(1) + 1e-14)
def track(x, sr, f, a, b, hop=0.02, win=0.12):
    """frequency over time near f: power-weighted centre within 80 cents, in windows"""
    out = []; t = a
    while t + win < b:
        fr, mg = spec(x, sr, t, win); m = (fr > f * 2 ** (-80 / 1200)) & (fr < f * 2 ** (80 / 1200)); p = mg[m] ** 2
        out.append((t + win / 2, 1200 * math.log2(float((fr[m] * p).sum() / p.sum()) / f))); t += hop
    return np.array(out)
def inst_cents(x, sr, f, a, b, hop=0.01):
    """instantaneous frequency of the fundamental: band-pass around f, the analytic signal's phase, differentiated and
    averaged over 10 ms. (Windowed spectra blur a 5 Hz vibrato: outtake cello 001.)"""
    from scipy.signal import hilbert
    seg = x[int(a * sr):int(b * sr)]; X = np.fft.rfft(seg); fr = np.fft.rfftfreq(len(seg), 1 / sr)
    X[(fr < f * 2 ** (-150 / 1200)) | (fr > f * 2 ** (150 / 1200))] = 0
    ph = np.unwrap(np.angle(hilbert(np.fft.irfft(X, len(seg))))); inst = np.diff(ph) * sr / (2 * np.pi)
    h = int(sr * hop); n = len(inst) // h; m = inst[:n * h].reshape(n, h).mean(1)
    return 1200 * np.log2(np.clip(m, 1, None) / f)[5:-5]
def mod_rate(sig, hop, lo=2, hi=10):
    s = sig - sig.mean(); F = np.abs(np.fft.rfft(s * np.hanning(len(s)), 16 * len(s))); fq = np.fft.rfftfreq(16 * len(s), hop)
    k = (fq > lo) & (fq < hi); return float(fq[k][F[k].argmax()])

# ---------------------------------------------------------------- the cello
C = 'cello'
NOTES = ['C2', 'G2', 'D3', 'A3', 'E4', 'A4', 'E5']
x, sr = render(C, 'range', [{'t': 0.05 + 3 * k, 'src': 'cello', 'bpm': 60, 'notes': f'{n}:2.6', 'vib': 0} for k, n in enumerate(NOTES)], 3 * len(NOTES) + 1)
for k, n in enumerate(NOTES):
    a = 0.05 + 3 * k + 1.0; fr, mg = spec(x, sr, a, 1.2); f = hz(n)
    check(C, f'pitch, {n}', cents(x, sr, f, a, 1.2), 0, 3, 'cents')
    check(C, f'Helmholtz motion at {n}: no sub-octave (f/2) within 40 dB of the fundamental', band_db(fr, mg, f / 2) - band_db(fr, mg, f), -40, 0, 'dB', 'a bow too light or too near the bridge slips twice a period', at_most=True)
lv = [lvl(x, sr, 0.05 + 3 * k + 1.0, 0.05 + 3 * k + 2.2) for k in range(len(NOTES))]
check(C, 'evenness: level spread across C2 to E5 (no hot note)', max(lv) - min(lv), 8, 0, 'dB', 'the body is damped like wood (Q 3 to 6)', at_most=True)
# bow position: bowed at 1/8 of the string, the 8th harmonic (and its multiples) vanish
x, sr = render(C, 'bowpoint', [{'t': 0.05, 'src': 'cello', 'bpm': 60, 'notes': 'G2:3', 'vib': 0, 'beta': 0.125}], 4)
fr, mg = spec(x, sr, 1.2, 1.5); f = hz('G2')
check(C, 'bow at 1/8 of the string: harmonic 8 below the mean of harmonics 7 and 9', band_db(fr, mg, 8 * f, 25) - (band_db(fr, mg, 7 * f, 25) + band_db(fr, mg, 9 * f, 25)) / 2, -10, 0, 'dB', 'Helmholtz motion lacks the harmonics with a node at the bow', at_most=True)
# bow speed: Helmholtz amplitude follows bow speed: 1.5 times faster is 3.5 dB louder
x, sr = render(C, 'speeds', [{'t': 0.05, 'src': 'cello', 'bpm': 60, 'notes': 'D3:3', 'vib': 0, 'vel': 0.5, 'swell': 0}, {'t': 4.05, 'src': 'cello', 'bpm': 60, 'notes': 'D3:3', 'vib': 0, 'vel': 0.75, 'swell': 0}], 8)
check(C, 'bow speed: 1.5 times faster', lvl(x, sr, 5.2, 6.4) - lvl(x, sr, 1.2, 2.4), 20 * math.log10(1.5), 1.5, 'dB louder')
# attack: a stroke reaches its steady level in 40 to 250 ms
x, sr = render(C, 'attack', [{'t': 0.5, 'src': 'cello', 'bpm': 60, 'notes': 'A3:2', 'vib': 0, 'swell': 0}], 3)
t, db = env_db(x, sr); steady = np.median(db[(t > 1.3) & (t < 2.2)]); idx = np.where((t > 0.5) & (db > steady - 3))[0]
check(C, 'attack: time to within 3 dB of the sustained level', (t[idx[0]] - 0.5) * 1000 if len(idx) else None, None, None, 'ms', 'a bowed attack: the string is caught, then settles', between=(40, 250))
# vibrato: rate and depth
x, sr = render(C, 'vibrato', [{'t': 0.05, 'src': 'cello', 'bpm': 60, 'notes': 'A3:4', 'vib': 14}], 5)
cv = inst_cents(x, sr, hz('A3'), 1.2, 3.9)   # a 120 ms window averaged the vibrato to half its depth (outtake cello 001)
check(C, 'vibrato rate', mod_rate(cv, 0.01), 5.3, 0.4, 'per second')
check(C, 'vibrato depth (half the peak-to-peak swing, 5th to 95th percentile)', (np.percentile(cv, 95) - np.percentile(cv, 5)) / 2, 14, 4, 'cents', 'from the instantaneous frequency of the fundamental')
# slur against bow change: a slur keeps the bow going; a new stroke turns it
x, sr = render(C, 'slur', [{'t': 0.05, 'src': 'cello', 'bpm': 60, 'notes': 'D3:1.5~ E3:1.5', 'vib': 0, 'swell': 0}, {'t': 4.05, 'src': 'cello', 'bpm': 60, 'notes': 'D3:1.5 E3:1.5', 'vib': 0, 'swell': 0}], 8)
t, db = env_db(x, sr)
dip = lambda c: float(np.median(db[(t > c - 0.5) & (t < c - 0.2)]) - db[(t > c - 0.08) & (t < c + 0.08)].min())
check(C, 'slurred note change: level dip', dip(1.55), 4, 0, 'dB', 'the bow keeps moving; only the finger moves', at_most=True)
check(C, 'separate strokes: dip at the bow change', dip(5.55), 8, 0, 'dB', 'the bow slows, turns, and catches the string again', at_least=True)

# ---------------------------------------------------------------- the flute
F = 'flute'
FN = ['D4', 'F#4', 'A4', 'C5', 'E5', 'G5', 'B5', 'D6', 'G6', 'A6']
x, sr = render(F, 'range', [{'t': 0.05 + 2.6 * k, 'src': 'flute', 'bpm': 60, 'notes': f'{n}:2.2', 'vib': 0, 'breath': 0} for k, n in enumerate(FN)], 2.6 * len(FN) + 1)
for k, n in enumerate(FN):
    a = 0.05 + 2.6 * k + 0.9; fr, mg = spec(x, sr, a, 1.0); f = hz(n)
    check(F, f'pitch, {n}', cents(x, sr, f, a, 1.0), 0, 3, 'cents', 'tuned by a measured table at D4, F4, A4 ... A6; most of these lie between its points')
    h1, h2 = band_db(fr, mg, f), band_db(fr, mg, 2 * f)
    check(F, f'speaks at its fundamental at {n}: harmonic 2 below harmonic 1', h2 - h1, 0, 0, 'dB', 'a flute\'s low and middle registers are fundamental-strong', at_most=True)
lv = [lvl(x, sr, 0.05 + 2.6 * k + 0.9, 0.05 + 2.6 * k + 1.9) for k in range(len(FN))]
check(F, 'evenness: level spread across D4 to A6', max(lv) - min(lv), 6, 0, 'dB', at_most=True)
# the second harmonic: a wooden flute's tone is fundamental-strong but not a sine
x, sr = render(F, 'tone', [{'t': 0.05, 'src': 'flute', 'bpm': 60, 'notes': 'A4:3', 'vib': 0, 'breath': 0}], 4)
fr, mg = spec(x, sr, 1.0, 1.5)
check(F, 'tone colour at A4: harmonic 2 below harmonic 1', band_db(fr, mg, 2 * hz('A4')) - band_db(fr, mg, hz('A4')), None, None, 'dB', 'measured flutes: roughly 5 to 25 dB in the middle register', between=(-30, -5))
# breath: audible air, well under the tone
xa, sr = render(F, 'breath_on', [{'t': 0.05, 'src': 'flute', 'bpm': 60, 'notes': 'D5:3', 'vib': 0}], 4)
fr, mg = spec(xa, sr, 1.0, 1.5); f = hz('D5')
tone = 10 * math.log10(sum((mg[(fr > f * k * 0.98) & (fr < f * k * 1.02)] ** 2).sum() for k in range(1, 6)))
m = np.ones_like(fr, bool)
for k in range(1, 12): m &= ~((fr > f * k * 0.95) & (fr < f * k * 1.05))
m &= (fr > 200) & (fr < 8000)
air = 10 * math.log10((mg[m] ** 2).sum() + 1e-20)
check(F, 'breath noise below the tone (D5, default breath)', air - tone, None, None, 'dB', 'a wooden flute is airy; too much and it hisses, too little and it is a whistle', between=(-40, -12))
# dynamics and pitch with breath: harder is louder, and a flute goes sharp when blown harder
x, sr = render(F, 'dyn', [{'t': 0.05, 'src': 'flute', 'bpm': 60, 'notes': 'D5:2.5', 'vib': 0, 'breath': 0, 'vel': 0.4}, {'t': 3.05, 'src': 'flute', 'bpm': 60, 'notes': 'D5:2.5', 'vib': 0, 'breath': 0, 'vel': 1.0}], 6)
check(F, 'dynamics: vel 1.0 against 0.4', lvl(x, sr, 4.0, 5.0) - lvl(x, sr, 1.0, 2.0), None, None, 'dB louder', between=(4, 12))
check(F, 'pitch rises when blown harder (vel 1.0 against 0.4)', cents(x, sr, hz('D5'), 4.0, 1.0) - cents(x, sr, hz('D5'), 1.0, 1.0), 0, 0, 'cents', 'the jet crosses faster', at_least=True)
# attack: tongued notes speak in 30 to 150 ms
x, sr = render(F, 'attack', [{'t': 0.5, 'src': 'flute', 'bpm': 60, 'notes': 'A5:2', 'vib': 0, 'breath': 0}], 3)
t, db = env_db(x, sr); steady = np.median(db[(t > 1.3) & (t < 2.2)]); idx = np.where((t > 0.5) & (db > steady - 3))[0]
check(F, 'attack (tongued): time to within 3 dB of the steady level', (t[idx[0]] - 0.5) * 1000 if len(idx) else None, None, None, 'ms', between=(30, 150))
# vibrato: a flautist's vibrato is mostly loudness
x, sr = render(F, 'vibrato', [{'t': 0.05, 'src': 'flute', 'bpm': 60, 'notes': 'G5:4', 'breath': 0}], 5)
t, db = env_db(x, sr, 0.01); m = (t > 1.0) & (t < 3.9)
check(F, 'vibrato rate (loudness)', mod_rate(db[m], 0.01), 4.8, 0.4, 'per second')
check(F, 'vibrato depth (loudness swing, 5th to 95th percentile)', float(np.percentile(db[m], 95) - np.percentile(db[m], 5)), None, None, 'dB', between=(0.5, 4))
# overblowing: much harder breath on a low fingering jumps to the octave
x, sr = render(F, 'overblow', [{'t': 0.05, 'src': 'flute', 'bpm': 60, 'notes': 'D4:2.5', 'vib': 0, 'breath': 0, 'vel': 3.0}], 3.5)
fr, mg = spec(x, sr, 1.0, 1.2)
sounding = lvl(x, sr, 1.0, 2.2) > -50          # first version compared two silences and passed (outtake flute 004)
check(F, 'overblowing: D4 fingering blown very hard sounds the octave (harmonic 2 above 1)', band_db(fr, mg, 2 * hz('D4')) - band_db(fr, mg, hz('D4')) if sounding else None, 0, 0, 'dB', 'the jet crosses fast enough to lock to the bore\'s second resonance' + ('' if sounding else '; got silence: blown this hard, the model chokes'), at_least=True)

json.dump({k: v for k, v in rows.items()}, open(f'{R}/tests/cello_flute_calibration.json', 'w'), indent=1)
for k, v in rows.items(): print(k, sum(r['ok'] for r in v), '/', len(v))
