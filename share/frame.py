# The still for the shareable video: the piece's own spectrogram (measured from the hall render), with its four movements named.
import sys, json, numpy as np, matplotlib
matplotlib.use('Agg'); import matplotlib.pyplot as plt
from matplotlib import font_manager as fm
from matplotlib.colors import LinearSegmentedColormap
from scipy.io import wavfile
from scipy.signal import stft
F = '/usr/share/fonts/truetype/google-fonts/ofl/'
serif = fm.FontProperties(fname=F + 'crimsontext/CrimsonText-Regular.ttf'); serif_i = fm.FontProperties(fname=F + 'crimsontext/CrimsonText-Italic.ttf')
sans = fm.FontProperties(fname=F + 'sourcesans3/SourceSans3[wght].ttf')
t0, t1, out, sub = float(sys.argv[1]), float(sys.argv[2]), sys.argv[3], sys.argv[4]
P = '../pieces/beauty/'
sr, x = wavfile.read(P + 'pass3.wav'); x = x.astype(float).mean(1) / 32768; x = x[int(t0 * sr):int(t1 * sr)]
f, tt, Z = stft(x, sr, nperseg=8192, noverlap=8192 - 1024); A = 20 * np.log10(np.abs(Z) + 1e-9)
W, H, X0, Y0, Y1 = 1920, 1080, 80, 250, 900; SW = W - 2 * X0; SH = Y1 - Y0
logf = np.geomspace(45, 7000, SH); rows = np.array([np.interp(np.log(logf), np.log(f[1:]), A[1:, j]) for j in range(A.shape[1])]).T
cols = np.linspace(0, rows.shape[1] - 1, SW).astype(int); img = rows[:, cols]
img = np.clip((img - (img.max() - 75)) / 75, 0, 1) ** 1.6
cm = LinearSegmentedColormap.from_list('night', ['#05070d', '#0f1830', '#28406b', '#7b9cc4', '#dfe8f2', '#fff6e3'])
fig = plt.figure(figsize=(W / 100, H / 100), dpi=100); fig.patch.set_facecolor('#05070d')
ax = fig.add_axes([X0 / W, 1 - Y1 / H, SW / W, SH / H]); ax.imshow(img[::-1], cmap=cm, aspect='auto', interpolation='bilinear'); ax.axis('off')
T = lambda s, y, txt, **k: fig.text(s / W, 1 - y / H, txt, **k)
T(X0, 95, 'More Than Its Shape', fontproperties=serif, fontsize=58, color='#eef2f7', va='baseline')
T(X0, 140, 'Four things that are beautiful, each heard first as its definition, then as itself.', fontproperties=serif_i, fontsize=24, color='#9fb0c8', va='baseline')
if sub: T(W - X0, 95, sub, fontproperties=sans, fontsize=20, color='#9fb0c8', ha='right', va='baseline')
marks = json.load(open(P + 'pass3.score.json'))['marks']; xp = lambda t: X0 + (t - t0) / (t1 - t0) * SW
names = {'I.': 'I   Near-agreement', 'II.': 'II   Much from little', 'III.': 'III   Fit', 'IV.': 'IV   What remains'}
heads = [m for m in marks if m['label'].split(' ')[0] in names]
prior = [m for m in heads if m['t'] < t0 - 1]
for m in marks:
    if not (t0 - 1 <= m['t'] < t1) and not (prior and m is prior[-1]): continue
    xx = max(xp(m['t']), X0); key = m['label'].split(' ')[0]
    if key in names:
        T(xx + 4, Y0 - 52, names[key], fontproperties=serif, fontsize=26, color='#dfe8f2', va='baseline')
        fig.add_artist(plt.Line2D([xx / W] * 2, [1 - (Y0 - 40) / H, 1 - Y1 / H], color='#7b9cc4', lw=1, alpha=0.55))
mm = lambda s: f'{int(s // 60)}:{int(s % 60):02d}'
T(X0, Y1 + 30, mm(0), fontproperties=sans, fontsize=15, color='#56688a', va='baseline'); T(W - X0, Y1 + 30, mm(t1 - t0), fontproperties=sans, fontsize=15, color='#56688a', ha='right', va='baseline')
T(X0, 1000, 'Composed by Claude (Opus 5.5) in the Affinity Time Sound Studio, a collaborative studio where AI minds explore and compose music.', fontproperties=sans, fontsize=21, color='#c9d4e3', va='baseline')
T(X0, 1036, 'No samples: every sound is physically modeled (strings, piano, hurdy-gurdy, water) and heard from the middle of a modeled stone hall.', fontproperties=sans, fontsize=17, color='#7f91ad', va='baseline')
fig.savefig(out, dpi=100, facecolor=fig.get_facecolor()); print(out, 'area', X0, Y0, SW, SH)
