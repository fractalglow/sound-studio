# First Duet: (1) balance: where both play, how far the flute sits over or under the cello, second by second;
# (2) the ending: are the two Ds in tune with each other (cents between the flute's D5 and the cello's D2 x 8)?
import sys, json, numpy as np
sys.path.insert(0, '/home/claude/soundstudio/ear'); import ear
sr, c = ear.load('/tmp/d_the_cello_alone.wav'); _, f = ear.load('/tmp/d_the_flute_alone.wav')
# the renderer normalises each render's peak, so compare in the full mix's scale: the mix is their sum before normalising
# only if both were scaled alike; instead render-level comparisons use the solos' own peaks recorded in the render text
n = min(len(c), len(f)); h = sr
ec = 10 * np.log10((c[:n // h * h].reshape(-1, h) ** 2).mean(1) + 1e-14); ef = 10 * np.log10((f[:n // h * h].reshape(-1, h) ** 2).mean(1) + 1e-14)
out = {}
for lab, a, b in [('4. together', 63, 78), ('against each other, then home', 79, 94)]:
    d = (ef - ec)[a:b]; out[f'flute over cello, {lab}'] = {'median_db': round(float(np.median(d)), 1), 'min': round(float(d.min()), 1), 'max': round(float(d.max()), 1)}
def centre(x, f0, a, dur):
    fr, mg = ear.spectrum(x, sr, a, dur); m = (fr > f0 * 2 ** (-40 / 1200)) & (fr < f0 * 2 ** (40 / 1200)); p = mg[m] ** 2
    return float((fr[m] * p).sum() / p.sum())
fd = centre(f, 587.33, 90, 3); cd = centre(c, 73.42, 90, 3)
out['the ending: flute D5 against 8 x the cello D2, cents'] = round(1200 * np.log2(fd / (8 * cd)), 2)
for k, v in out.items(): print(k, v)
json.dump(out, open(sys.argv[1], 'w'), indent=1)
