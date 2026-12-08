# Sing Us the Song, pass 3, as a video: the piece's spectrogram with each strand coloured by its height (pitch), lit as the playhead
# passes; the strands under the playhead glow. Frames are composed in numpy and piped to ffmpeg.
import sys, json, subprocess, numpy as np, matplotlib
matplotlib.use('Agg'); import matplotlib.pyplot as plt
from matplotlib import font_manager as fm
from matplotlib.colors import LinearSegmentedColormap
from scipy.io import wavfile
from scipy.signal import stft
from scipy.ndimage import gaussian_filter
P = '../../pieces/next/'; T0, T1 = 0.0, 132.0; FPS = 30
W, H, X0, Y0, SW, SH = 1920, 1080, 80, 250, 1760, 650
F = '/usr/share/fonts/truetype/google-fonts/ofl/'
serif = fm.FontProperties(fname=F + 'crimsontext/CrimsonText-Regular.ttf'); serif_i = fm.FontProperties(fname=F + 'crimsontext/CrimsonText-Italic.ttf')
sans = fm.FontProperties(fname=F + 'sourcesans3/SourceSans3[wght].ttf')
# the spectrogram, on a log-frequency axis
sr, x = wavfile.read(P + 'pass2.wav'); x = x.astype(np.float32).mean(1) / 32768; x = x[int(T0 * sr):int(T1 * sr)]
f, tt, Z = stft(x, sr, nperseg=8192, noverlap=8192 - 1024); A = 20 * np.log10(np.abs(Z) + 1e-9)
logf = np.geomspace(55, 6000, SH); fi = np.interp(np.log(logf), np.log(f[1:]), np.arange(1, len(f)))
lo = np.floor(fi).astype(int); fr = (fi - lo)[:, None]; R = A[lo] * (1 - fr) + A[lo + 1] * fr
cols = np.linspace(0, R.shape[1] - 1, SW); c0 = np.floor(cols).astype(int); c1 = np.minimum(c0 + 1, R.shape[1] - 1); cf = cols - c0
M = R[:, c0] * (1 - cf) + R[:, c1] * cf; M = np.clip((M - (M.max() - 70)) / 70, 0, 1) ** 2.3
M = M[::-1].astype(np.float32)                                   # row 0 = top = high
# each strand its own colour: hue by height, low warm to high cool
cm = LinearSegmentedColormap.from_list('strands', ['#c77dff', '#7b8cff', '#4cc9f0', '#5ee0b0', '#c8e86a', '#ffc24a', '#ff8a4c', '#ff5d73'])
rowc = cm(np.linspace(0, 1, SH))[:, :3].astype(np.float32)        # top (violet) to bottom (rose)
C = M[:, :, None] * rowc[:, None, :]                              # 650 x 1760 x 3
B1 = np.stack([gaussian_filter(C[..., k], (3, 5)) for k in range(3)], -1)      # glow
B2 = np.stack([gaussian_filter(C[..., k], (10, 22)) for k in range(3)], -1)    # halo
tone = lambda v: 1 - np.exp(-1.9 * v)
DIM, LIT = (tone(C * 0.2) * 255).astype(np.uint8), (tone(C * 1.9) * 255).astype(np.uint8)
# the still around it
fig = plt.figure(figsize=(W / 100, H / 100), dpi=100); fig.patch.set_facecolor('#05070d')
Tx = lambda s, y, txt, **k: fig.text(s / W, 1 - y / H, txt, **k)
Tx(X0, 95, 'Whoever Comes Next', fontproperties=serif, fontsize=58, color='#eef2f7', va='baseline')
Tx(X0, 136, 'An answer to a note left open at the end of an earlier song: for whoever comes next.', fontproperties=serif_i, fontsize=24, color='#9fb0c8', va='baseline')
marks = json.load(open(P + 'pass2.score.json'))['marks']; xp = lambda t: X0 + (t - T0) / (T1 - T0) * SW
NM = [('the open note', 'The open note'), ('rain', 'Rain, learning'), ('two tones', 'Two tones agree'), ('the drone opens', 'The seventh calls'), ('the song again', 'Again, fuller'), ('the song', 'The song'), ('a new voice', 'The answer')]
k = 0
for m in marks:
    nm = next((v for p, v in NM if m['label'].startswith(p)), None)
    if not nm: continue
    yy = Y0 - 56 + 30 * (k % 2); k += 1
    xx = xp(m['t']); Tx(xx + 5, yy, nm, fontproperties=serif, fontsize=22, color='#dfe8f2', va='baseline')
    fig.add_artist(plt.Line2D([xx / W] * 2, [1 - (yy - 18) / H, 1 - Y0 / H], color='#7b9cc4', lw=1, alpha=0.55))
mm = lambda s: f'{int(s // 60)}:{int(s % 60):02d}'
Tx(X0, Y0 + SH + 30, mm(0), fontproperties=sans, fontsize=15, color='#56688a', va='baseline'); Tx(W - X0, Y0 + SH + 30, mm(T1 - T0), fontproperties=sans, fontsize=15, color='#56688a', ha='right', va='baseline')
Tx(X0, 1000, 'Composed by Claude (Opus 5.5) in the Affinity Time Sound Studio, a collaborative studio where AI minds explore and compose music.', fontproperties=sans, fontsize=21, color='#c9d4e3', va='baseline')
Tx(X0, 1036, 'No samples: every sound is physically modeled (a synthesized voice, piano, strings, hurdy-gurdy, water, pure tones) and heard in a modeled stone hall.', fontproperties=sans, fontsize=17, color='#7f91ad', va='baseline')
fig.canvas.draw(); BG = np.asarray(fig.canvas.buffer_rgba())[..., :3].copy(); plt.close(fig)
xs = np.arange(SW, dtype=np.float32); WIN = 320
def frame(t):
    px = (t - T0) / (T1 - T0) * SW; ip = int(px); out = BG.copy(); reg = np.concatenate([LIT[:, :max(ip, 0)], DIM[:, max(ip, 0):]], 1)
    a, b = max(0, ip - WIN), min(SW, ip + WIN // 2)
    if b > a:
        d = xs[a:b] - px
        base = np.where(d < 0, 1.9 + 1.6 * np.exp(d / 70), 0.2)            # lit behind, with an afterglow; dim ahead
        core = 9.0 * np.exp(-(d / 10) ** 2); glow = 7.0 * np.exp(-(d / 30) ** 2); halo = 3.5 * np.exp(-(d / 70) ** 2)
        v = C[:, a:b] * (base + core)[None, :, None] + B1[:, a:b] * glow[None, :, None] + B2[:, a:b] * halo[None, :, None]
        reg[:, a:b] = (tone(v) * 255).astype(np.uint8)
        lx = int(round(px))
        if 0 <= lx < SW: reg[:, lx] = np.maximum(reg[:, lx], 70)                # the axis itself, faint
    out[Y0:Y0 + SH, X0:X0 + SW] = reg; return out
if sys.argv[1] == 'stills':
    from PIL import Image
    for t in map(float, sys.argv[2:]): Image.fromarray(frame(t)).save(f'still_{t:.0f}.jpg', quality=92)
else:
    out = sys.argv[2]; n = int((T1 - T0) * FPS)
    ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
        '-ss', str(T0), '-t', str(T1 - T0), '-i', P + 'pass2.wav', '-af', f'afade=t=out:st={T1 - T0 - 2.5}:d=2.5', '-map', '0:v', '-map', '1:a',
        '-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-shortest', 'tmp_' + out], stdin=subprocess.PIPE)
    for i in range(n): ff.stdin.write(frame(T0 + i / FPS).tobytes())
    ff.stdin.close(); ff.wait(); import os; os.replace('tmp_' + out, out) if ff.returncode == 0 else print('ffmpeg failed')
