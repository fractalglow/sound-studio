# The relay, measured where it happens. At the third note of each copy, how much do A5 (880 Hz, the first version's
# note) and B5 (987.8 Hz, the guitar's mistake) rise against the half second before? (A plain level would mislead:
# the hurdy-gurdy's drones on D carry A5 as an overtone all the way through.) And in the last chord, the tones.
import sys, json, math; sys.path.insert(0, '../../ear'); import ear, numpy as np
def at(x, sr, f, a, d):
    fr, mg = ear.spectrum(x, sr, a, d); m = (fr > f * 2 ** (-30 / 1200)) & (fr < f * 2 ** (30 / 1200)); return 20 * math.log10(mg[m].max() + 1e-12)
out = {}
for name in sys.argv[1:]:
    sr, x = ear.load(name + '.wav'); rows = []
    for who, t3, d in (('hurdy-gurdy', 10, 1.0), ('guitar', 18, 1.0), ('piano', 26, 1.0), ('synthesizer', 34, 0.8), ('water', 42, 0.25)):
        ra = at(x, sr, 880.0, t3 - 0.02, d) - at(x, sr, 880.0, t3 - 0.6, 0.5)
        rb = at(x, sr, 987.77, t3 - 0.02, d) - at(x, sr, 987.77, t3 - 0.6, 0.5)
        rows.append({'who': who, 'A5_rise': round(ra, 1), 'B5_rise': round(rb, 1), 'struck': 'B' if rb > ra + 3 else 'A' if ra > rb + 3 else 'unclear'})
    lc = {n: round(at(x, sr, f, 72.3, 3.0), 1) for n, f in (('D', 293.66), ('F#', 369.99), ('A', 440.0), ('B', 246.94), ('E', 329.63))}
    out[name] = {'thirds': rows, 'last_chord': lc}
    print(name); [print('  ', r) for r in rows]; print('   last chord, peak dB near each tone:', lc)
json.dump(out, open('handoff.json', 'w'), indent=1)
