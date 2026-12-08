# Measurements for "Sing Us the Song", each aimed at one movement's claim.
#  II:  each near-unison pair should beat at its designed rate (1, 1.5, 2, 3 a second) while the voice is silent.
#  III: where the hurdy-gurdy (5 cents high) and the piano share A4, they should beat about 1.27 times a second.
#  IV:  the miss (E flat 5) should sound both times; met by C minor the second time, the moment should be smoother
#       (lower roughness) than over A the first time.
import sys, json, math; sys.path.insert(0, '../../ear'); import ear, numpy as np
from scipy.signal import butter, sosfiltfilt
import read_piece as rp
name = sys.argv[1]; sc = json.load(open(name + '.score.json')); marks = {}
for m in sc['marks']: marks.setdefault(m['label'][:12], m['t'])
B = 60 / 66; BAR = 4 * B
def band_beats(x, sr, f, a, d, fmax=6):
    y = sosfiltfilt(butter(3, [f * 2 ** (-0.6 / 12), f * 2 ** (0.6 / 12)], btype='band', fs=sr, output='sos'), x)
    t, db = ear.rms_db(y, sr, 0.01); m = (t >= a) & (t < a + d); r = ear.beat_rate(t[m], db[m], fmin=0.3, fmax=fmax); return r and round(r['hz'], 2)
out = {}
for where in sys.argv[2:]:
    sr, x = ear.load(f"{name}{'' if where == 'middle' else '_' + where}.wav"); o = {}
    t2 = marks['II. Maybe: t'] + 2.5                                 # the pairs alone, before the voice enters
    o['II_pairs'] = {n: {'want': w, 'got': band_beats(x, sr, 440 * 2 ** ((p - 69) / 12), t2, 2 * BAR - 2.5)} for n, p, w in (('D3', 50, 1.0), ('A3', 57, 1.5), ('D4', 62, 2.0), ('F#4', 66, 3.0))}
    t3 = marks['III. the bea']
    o['III_shared_A4'] = {'want': round(440 * (2 ** (5 / 1200) - 1), 2), 'got': [band_beats(x, sr, 440, t3 + k * (8 * BAR / 6) + 2 * B + 0.3, 8 * BAR / 6 - 2 * B - 0.5, 4) for k in range(6)]}
    def rough_at(a, d=1.2):                                     # Sethares roughness of the strongest peaks, as the ear's sound report does
        fr, mg = ear.spectrum(x, sr, a, d); return round(rp.roughness(rp.peaks(fr, mg)), 2)
    t4 = marks['the miss: E ']; t5 = marks['the miss is ']
    o['IV_miss'] = {'first_over_A': rough_at(t4 + 0.05), 'second_over_Cm': rough_at(t5 + 0.05)}
    # the whole-spectrum figure is dominated by the low piano chords and the hall's tail of the chord before; the
    # claim is about the E flat itself, so also: roughness among the peaks within a fourth of it (470-830 Hz)
    def local(a, d=1.2):
        fr, mg = ear.spectrum(x, sr, a, d); return round(rp.roughness(rp.peaks(fr, mg, fmin=470, fmax=830)), 2)
    o['IV_miss_near_Eb'] = {'first_over_A': local(t4 + 0.05), 'second_over_Cm': local(t5 + 0.05)}
    fr, mg = ear.spectrum(x, sr, t4 + 0.1, 1.0); fr2, mg2 = ear.spectrum(x, sr, t5 + 0.1, 1.0)
    pk = lambda fr, mg, f: round(20 * math.log10(mg[(fr > f * 0.985) & (fr < f * 1.015)].max() + 1e-12), 1)
    o['IV_Eb5_dB'] = {'first': pk(fr, mg, 622.25), 'second': pk(fr2, mg2, 622.25), 'C#5_first': pk(fr, mg, 554.37)}
    out[where] = o; print(where, json.dumps(o))
json.dump(out, open(name + '.measure.json', 'w'), indent=1)
