import json, math, subprocess, sys, numpy as np
sys.path.insert(0, '/home/claude/soundstudio/ear'); import ear
R = '/home/claude/soundstudio'
def hz(n):
    pc = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}[n[0]] + (1 if '#' in n else 0) - (1 if (len(n) == 3 and n[1] == 'b') else 0)
    return 440 * 2 ** ((12 * (int(n[-1]) + 1) + pc - 69) / 12)
def render(name, ev, length):
    json.dump({'title': name, 'length': length, 'events': [{'t': 0.05, **ev}], 'gain_db': 0}, open(f'{name}.score.json', 'w'))
    subprocess.run(['node', f'{R}/models/render_score.js', f'{name}.score.json', f'{name}.wav'], check=True, capture_output=True)
    sr, x = ear.load(f'{name}.wav'); return x, sr
def analyse(x, sr, f, a, d):
    fr, mg = ear.spectrum(x, sr, a, d)
    def band(k, c=40):
        m = (fr > f * k * 2 ** (-c / 1200)) & (fr < f * k * 2 ** (c / 1200)); return m
    m = band(1, 60); p = mg[m] ** 2; cents = 1200 * math.log2(float((fr[m] * p).sum() / p.sum()) / f) if p.sum() > 0 else None
    H = [20 * math.log10(mg[band(k)].max() + 1e-12) for k in (1, 2, 3, 4)]
    sub = 20 * math.log10(mg[band(0.5)].max() + 1e-12)
    rms = 20 * math.log10(np.sqrt(np.mean(x[int(a * sr):int((a + d) * sr)] ** 2)) + 1e-12)
    return cents, H, sub, rms
inst = sys.argv[1]; notes = sys.argv[2].split(','); extra = json.loads(sys.argv[3]) if len(sys.argv) > 3 else {}
for n in notes:
    x, sr = render(f'{inst}_{n}', {'src': inst, 'bpm': 60, 'notes': f'{n}:3', 'vib': 0, **extra}, 4)
    c, H, sub, rms = analyse(x, sr, hz(n), 1.5, 1.2)
    print(f"{n:4} cents {c:+6.1f}  H1 {H[0]:6.1f} H2-H1 {H[1]-H[0]:+5.1f} H3-H1 {H[2]-H[0]:+5.1f} sub(f/2)-H1 {sub-H[0]:+5.1f}  rms {rms:6.1f}" if c is not None else f'{n} silent')
