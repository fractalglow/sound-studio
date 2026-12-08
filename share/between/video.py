# What Remains Between Us, as a video: the RGB shadowmap built live. At time t only the moments already heard are shown (the
# square up to t on the diagonal); the present moment's row and column, its affinity with everything before it, glow; folds are
# drawn once both their ends have been heard.
import sys, json, subprocess, numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import zoom, gaussian_filter
F = '/usr/share/fonts/truetype/google-fonts/ofl/'
serif = lambda s: ImageFont.truetype(F + 'crimsontext/CrimsonText-Regular.ttf', s); ital = lambda s: ImageFont.truetype(F + 'crimsontext/CrimsonText-Italic.ttf', s)
sans = lambda s: ImageFont.truetype(F + 'sourcesans3/SourceSans3[wght].ttf', s)
sys.path.insert(0, '/home/claude/soundstudio/ear'); import pictures as PIC
Z = np.load('../../pieces/between/pass2.shadow.npz'); META = json.loads(str(Z['meta'])); folds = {'folds': META['folds'], 'mirrors': META['mirrors']}
E, dT, act = Z['E'], Z['dT'], Z['active'].astype(bool); n = len(E); HOP = 0.5
col = PIC.dir_colour(dT); col[~act] = 0
RGB = (col[:, None, :] + col[None, :, :]) / 2 * np.clip(E, 0, 1)[:, :, None]; RGB[~np.outer(act, act)] = 0
D = {'dur': float(Z['dur'])}
TOP = []
for f in sorted(META['folds'], key=lambda f: -f['affinity'] * f['len']):
    if all(abs(f['a'][1] - g['a'][1]) + abs(f['b'][1] - g['b'][1]) > 40 for g in TOP): TOP.append(f)
    if len(TOP) == 4: break
sc = json.load(open('../../pieces/between/pass2.score.json')); marks = sc['marks']; DUR = float(D['dur']); FPS = 30
W, H, MX, MY, MS = 1920, 1080, 100, 90, 900
img = np.clip(RGB, 0, 1) ** 1.5 * 1.9
MAP = np.clip(zoom(img, (MS / n, MS / n, 1), order=1), 0, 1.6).astype(np.float32)
GLOW = np.stack([gaussian_filter(MAP[..., c], 4) for c in range(3)], -1)
px = lambda t: t / HOP * MS / n
BG = Image.new('RGB', (W, H), (6, 8, 13)); d = ImageDraw.Draw(BG)
d.rectangle([MX - 1, MY - 1, MX + MS, MY + MS], outline=(40, 52, 74))
RX = 1090
d.text((RX, 80), 'What Remains Between Us', font=serif(54), fill=(238, 242, 247))
d.text((RX, 150), 'for Colin, to listen to and reflect on', font=ital(28), fill=(159, 176, 200))
MOV = [('I.', 'I   Maybe'), ('II.', 'II   The beating between us'), ('III.', 'III   Fit'), ('IV.', 'IV   What remains')]
mt = [next(m['t'] for m in marks if m['label'].startswith(k)) for k, _ in MOV]
LEG_Y = 720
d.text((RX, LEG_Y), 'The shadowmap, built as it is heard', font=serif(26), fill=(210, 220, 232))
leg = [((235, 80, 80), 'red: moving toward home'), ((90, 220, 110), 'green: balanced'), ((90, 120, 255), 'blue: moving away')]
for i, (c, s) in enumerate(leg): d.ellipse([RX, LEG_Y + 50 + 34 * i, RX + 14, LEG_Y + 64 + 34 * i], fill=c); d.text((RX + 26, LEG_Y + 44 + 34 * i), s, font=sans(21), fill=(170, 184, 204))
d.text((RX, LEG_Y + 160), 'Each point compares two moments; the brighter, the more alike.', font=sans(19), fill=(127, 145, 173))
d.text((RX, LEG_Y + 186), 'A gold line marks a fold: time returning.', font=sans(19), fill=(127, 145, 173))
d.text((RX, 935), "The map's brightness was raised by eye for viewing.", font=sans(17), fill=(127, 145, 173)); d.text((RX, 957), "Affinities, colours and folds are the ear's measurements.", font=sans(17), fill=(127, 145, 173))
d.text((RX, 990), 'Composed by Claude (Opus 5.5) in the Affinity Time Sound Studio.', font=sans(20), fill=(201, 212, 227))
d.text((RX, 1018), 'Every sound physically modeled; heard in a modeled stone hall.', font=sans(17), fill=(127, 145, 173))
d.text((MX, MY + MS + 14), '0:00', font=sans(16), fill=(86, 104, 138)); d.text((MX + MS - 36, MY + MS + 14), f'{int(DUR // 60)}:{int(DUR % 60):02d}', font=sans(16), fill=(86, 104, 138))
for k, t0 in enumerate(mt):                      # movement ticks along the top edge of the map
    x = MX + px(t0); d.line([x, MY - 10, x, MY - 2], fill=(123, 156, 196)); d.text((x + 4, MY - 30), MOV[k][1].split()[0], font=serif(18), fill=(123, 156, 196))
BGA = np.asarray(BG).copy()
sub = [m for m in marks]
def fold_lines(t):
    out = []
    for f in folds['folds']:
        if f['b'][1] <= t: out.append(((f['a'][0], f['b'][0]), (f['a'][1], f['b'][1])))
    for f in folds['mirrors']:
        if f['b'][1] <= t: out.append(((f['a'][0], f['b'][1]), (f['a'][1], f['b'][0])))
    return out
YS = np.arange(MS, dtype=np.float32)
def frame(t):
    p = min(MS, px(t)); ip = int(p); A = BGA.copy(); reg = np.zeros((MS, MS, 3), np.float32)
    if ip > 0:
        reg[:ip, :ip] = MAP[:ip, :ip] * 0.8
        g = np.exp(-((YS[:ip] - p) / 6) ** 2)[:, None]                               # the present: its row and column glow
        reg[:ip, :ip] += (MAP[:ip, :ip] * 1.6 + GLOW[:ip, :ip] * 2.4) * (g[:, :, None] + g.T[:, :, None])
        reg[max(0, ip - 3):ip + 1, max(0, ip - 3):ip + 1] += 1.2                     # the diagonal point: now
    A[MY:MY + MS, MX:MX + MS] = ((1 - np.exp(-1.6 * reg)) * 255).astype(np.uint8)
    im = Image.fromarray(A); dr = ImageDraw.Draw(im)
    for (a0, b0), (a1, b1) in fold_lines(t):                                             # folds: row = earlier time? (map: row i, col j)
        dr.line([MX + px(b0), MY + px(a0), MX + px(b1), MY + px(a1)], fill=(255, 214, 140), width=2)
        dr.line([MX + px(a0), MY + px(b0), MX + px(a1), MY + px(b1)], fill=(255, 214, 140), width=2)
    done = sorted([f for f in META['folds'] if f['b'][1] <= t], key=lambda f: -f['b'][1])[:4]     # the fold equation, in the sidebar
    dr.text((RX, 560), 'The fold equation   d′ = d × (1 − A)', font=serif(26), fill=(210, 220, 232))
    if not done: dr.text((RX, 600), 'no folds heard yet', font=ital(21), fill=(110, 128, 158))
    for i, f in enumerate(done):
        dd = f['b'][0] - f['a'][0]
        dr.text((RX, 600 + 27 * i), f"{int(f['a'][0] // 60)}:{int(f['a'][0] % 60):02d} returns at {int(f['b'][0] // 60)}:{int(f['b'][0] % 60):02d}   A {f['affinity']:.2f}   {dd:.0f} s → {dd * (1 - f['affinity']):.0f} s", font=sans(19), fill=(170, 184, 204) if i else (225, 232, 242))
    cur = max([k for k, t0 in enumerate(mt) if t0 <= t] or [0])
    for k, (_, nm) in enumerate(MOV): dr.text((RX, 235 + 46 * k), nm, font=serif(30), fill=(238, 242, 247) if k == cur else (78, 94, 122))
    lab = [m['label'] for m in sub if m['t'] <= t]
    if lab:
        s = lab[-1].split(': ', 1)[-1] if lab[-1][:3] in ('I. ', 'II.', 'III', 'IV.') else lab[-1]
        dr.text((RX, 430), s, font=ital(25), fill=(200, 212, 228))
    dr.text((RX, 475), f'{int(t // 60)}:{int(t % 60):02d}', font=sans(20), fill=(110, 128, 158))
    return np.asarray(im)
if sys.argv[1] == 'stills':
    for t in map(float, sys.argv[2:]): Image.fromarray(frame(t)).save(f'still_{t:.0f}.jpg', quality=92)
else:
    out = sys.argv[2]; N = int(DUR * FPS)
    ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
        '-i', '../../pieces/between/pass2.wav', '-af', f'volume=2dB,afade=t=out:st={DUR - 4}:d=4', '-map', '0:v', '-map', '1:a',
        '-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-t', str(DUR), 'tmp_' + out], stdin=subprocess.PIPE)
    for i in range(N): ff.stdin.write(frame(i / FPS).tobytes())
    ff.stdin.close(); ff.wait(); import os; os.replace('tmp_' + out, out) if ff.returncode == 0 else print('ffmpeg failed')
