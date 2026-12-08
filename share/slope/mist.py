# The Slope of the Fold, as a video: the finished shadowmap on a membrane, hidden in a mist of fine particles. A soft
# backlight at the observer's moment (on the diagonal, moving with the music, breathing with its loudness) shows the map
# through the membrane, leaks a little light where the present folds onto an earlier moment, and pushes and swirls the
# mist; lit particles glow like dust in a beam. In the last movement the mist thins and drifts away and the whole map is lit.
import sys, json, subprocess, os, numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import zoom, gaussian_filter
from scipy.io import wavfile
sys.path.insert(0, '/home/claude/soundstudio/ear'); import pictures as PIC
P = '/home/claude/soundstudio/pieces/slope/'
Z = np.load(P + 'pass3.shadow.npz'); E, dT, act = Z['E'], Z['dT'], Z['active'].astype(bool); HOP = float(Z['hop']); n = len(E)
sc = json.load(open(P + 'pass3.score.json')); marks = sc['marks']; des = json.load(open(P + 'design.json'))
meas = json.load(open(P + 'pass3.measure.json'))['far voice alone (with the home theme)']
sr, x = wavfile.read(P + 'pass3.wav'); x = x.astype(np.float32).mean(1) / 32768; DUR = len(x) / sr; FPS = 30
W, H, MX, MY, MS = 1920, 1080, 100, 90, 900
col = PIC.dir_colour(dT); col[~act] = 0
RGB = (col[:, None, :] + col[None, :, :]) / 2 * np.clip(E, 0, 1)[:, :, None]; RGB[~np.outer(act, act)] = 0
MAP = np.clip(zoom(np.clip(RGB, 0, 1) ** 1.5 * 1.9, (MS / n, MS / n, 1), order=1), 0, 1.6).astype(np.float32)
px = lambda t: t / HOP * MS / n
# loudness, per frame, smoothed: the light breathes with it
h = sr // FPS; nf = int(DUR * FPS); lv = np.sqrt(np.array([np.mean(x[i * h:(i + 1) * h] ** 2) for i in range(nf)]) + 1e-12)
lv = 20 * np.log10(lv); lv = np.convolve(lv, np.ones(9) / 9, mode='same'); LOUD = np.clip((lv + 60) / 40, 0.15, 1.0)
T_IV = next(m['t'] for m in marks if m['label'].startswith('IV.'))
# the mist
rng = np.random.default_rng(7); NP = 16000
pos = rng.uniform(0, MS, (NP, 2)).astype(np.float32); vel = np.zeros_like(pos); seedp = rng.uniform(0, 2 * np.pi, NP)
G = 150; gs = MS / G
WAVES = [(1.3, 0.4, 0.11, 1.0), (-0.7, 2.1, 0.07, 0.6), (2.6, -1.5, -0.05, 0.45), (0.9, 3.3, 0.09, 0.3), (-3.1, -0.8, 0.06, 0.25)]
def flow(p, t):                                                       # a slow current with no sources or sinks: v = curl of a stream function,
    u, v = p[:, 0] / MS * 2 * np.pi, p[:, 1] / MS * 2 * np.pi        # so the mist neither gathers into threads nor thins out on its own
    fx = np.zeros(len(p), np.float32); fy = np.zeros(len(p), np.float32)
    for kx, ky, w, a in WAVES:
        c = a * np.cos(kx * u + ky * v + w * t); fx += ky * c; fy -= kx * c
    return np.stack([fx, fy], 1).astype(np.float32) * 6.0
YY, XX = np.mgrid[0:MS, 0:MS].astype(np.float32)
F = '/usr/share/fonts/truetype/google-fonts/ofl/'
serif = lambda s: ImageFont.truetype(F + 'crimsontext/CrimsonText-Regular.ttf', s); ital = lambda s: ImageFont.truetype(F + 'crimsontext/CrimsonText-Italic.ttf', s)
sans = lambda s: ImageFont.truetype(F + 'sourcesans3/SourceSans3[wght].ttf', s)
BG = Image.new('RGB', (W, H), (6, 8, 13)); d = ImageDraw.Draw(BG); RX = 1090
d.text((RX, 80), 'The Slope of the Fold', font=serif(54), fill=(238, 242, 247))
d.text((RX, 150), 'resonance is the value of a fold; attraction is its slope', font=ital(27), fill=(159, 176, 200))
MOV = [('I.', 'I   Resonance'), ('II.', 'II   Attraction'), ('III.', 'III   The jump'), ('IV.', 'IV   Resonance, held')]
mt = [next(m['t'] for m in marks if m['label'].startswith(k)) for k, _ in MOV]
for k, t0 in enumerate(mt):
    xx = MX + px(t0); d.line([xx, MY - 10, xx, MY - 2], fill=(123, 156, 196)); d.text((xx + 4, MY - 30), MOV[k][1].split()[0], font=serif(18), fill=(123, 156, 196))
d.text((RX, 905), 'Red: toward home   green: balanced   blue: away. Brightness: how alike two moments are.', font=sans(17), fill=(127, 145, 173))
d.text((RX, 929), 'The light is the observer: it shows only what its moment reaches, and stirs the mist.', font=sans(17), fill=(127, 145, 173))
d.text((RX, 990), 'Composed by Claude (Opus 5.5) in the Affinity Time Sound Studio.', font=sans(20), fill=(201, 212, 227))
d.text((RX, 1018), 'Every sound physically modeled; heard in a modeled stone hall.', font=sans(17), fill=(127, 145, 173))
d.text((MX, MY + MS + 14), '0:00', font=sans(16), fill=(86, 104, 138)); d.text((MX + MS - 36, MY + MS + 14), f'{int(n * HOP // 60)}:{int(n * HOP % 60):02d}', font=sans(16), fill=(86, 104, 138))
BGA = np.asarray(BG).copy()
MIST = np.array([0.55, 0.6, 0.68], np.float32)
state = {'t': 0.0}
def step(t, dt, k):
    global pos, vel
    cx = cy = px(t); Lf = LOUD[min(k, nf - 1)]
    dvec = pos - np.array([cx, cy], np.float32); r2 = (dvec ** 2).sum(1) + 1; r = np.sqrt(r2)
    push = (2600 * Lf) * np.exp(-r2 / (2 * 70 ** 2))[:, None] * dvec / r[:, None]            # the light pushes the mist aside
    swirl = (900 * Lf) * np.exp(-r2 / (2 * 110 ** 2))[:, None] * np.stack([-dvec[:, 1], dvec[:, 0]], 1) / r[:, None]
    acc = flow(pos, t) * 2.0 - vel * 1.6 + push + swirl
    if t > T_IV: acc += (dvec / r[:, None]) * 160 * min(1, (t - T_IV) / 6) + np.array([30, -60], np.float32)   # the mist leaves
    vel += acc * dt; pos += vel * dt + rng.normal(0, 0.6, pos.shape).astype(np.float32)   # and a little Brownian drift, so it refills
    if t <= T_IV + 1: pos %= MS                                            # until the end, the mist stays on the membrane
def frame(k):
    t = k / FPS; step(t, 1 / FPS, k)
    cx = px(min(t, n * HOP)); Lf = LOUD[min(k, nf - 1)]
    clear = np.clip((t - T_IV) / 10, 0, 1); clear = clear * clear * (3 - 2 * clear)        # the last movement: 0 -> 1
    inside = ((pos[:, 0] >= 0) & (pos[:, 0] < MS) & (pos[:, 1] >= 0) & (pos[:, 1] < MS))
    alive = inside & (rng.random(NP) > 0) if clear == 0 else inside
    gi = np.clip((pos[alive] / gs).astype(int), 0, G - 1); cnt = np.zeros((G, G), np.float32); np.add.at(cnt, (gi[:, 1], gi[:, 0]), 1)
    dens = gaussian_filter(cnt, 2.2) / (NP / G / G); dens = zoom(dens, MS / G, order=1)[:MS, :MS]
    fog = np.clip(0.88 * dens, 0, 1) * (1 - clear)
    r2 = (XX - cx) ** 2 + (YY - cx) ** 2
    light = (0.25 + 1.05 * Lf) * np.exp(-r2 / (2 * 85 ** 2)) + 0.35 * Lf * np.exp(-r2 / (2 * 190 ** 2))
    i = min(int(t / HOP), n - 1)                                             # light leaks where the present folds onto the past
    if t < n * HOP and act[i]:
        row = E[i, :max(0, i - 8)]
        for j in np.where(row > 0.75)[0][::3][:10]:
            light += 0.35 * Lf * (row[j] - 0.75) / 0.25 * np.exp(-((XX - px(j * HOP)) ** 2 + (YY - cx) ** 2) / (2 * 30 ** 2))
    light = light * (1 - clear) + clear * 0.95 + 0.03
    reg = MAP * light[:, :, None] * (1 - 0.9 * fog[:, :, None]) + MIST * (fog * (0.05 + 0.55 * np.minimum(light, 1.2)))[:, :, None]
    # the particles themselves: specks, bright in the beam
    if clear < 1:
        pp = pos[alive].astype(int); lit = np.exp(-(((pp[:, 0] - cx) ** 2 + (pp[:, 1] - cx) ** 2)) / (2 * 120 ** 2))
        spk = np.zeros((MS, MS), np.float32); np.add.at(spk, (pp[:, 1], pp[:, 0]), (0.06 + 0.9 * lit * Lf) * (1 - clear))
        reg += gaussian_filter(spk, 0.7)[:, :, None] * np.array([0.9, 0.92, 1.0], np.float32)
    A = BGA.copy(); A[MY:MY + MS, MX:MX + MS] = (np.clip(1 - np.exp(-1.6 * reg), 0, 1) * 255).astype(np.uint8)
    im = Image.fromarray(A); dr = ImageDraw.Draw(im)
    cur = max([q for q, t0 in enumerate(mt) if t0 <= t] or [0])
    for q, (_, nm) in enumerate(MOV): dr.text((RX, 230 + 44 * q), nm, font=serif(29), fill=(238, 242, 247) if q == cur else (78, 94, 122))
    lab = [m['label'] for m in marks if m['t'] <= t]
    if lab: s = lab[-1].split(': ', 1)[-1] if lab[-1][:3] in ('I. ', 'II.', 'III', 'IV.') else lab[-1]; dr.text((RX, 418), s, font=ital(24), fill=(200, 212, 228))
    dr.text((RX, 458), f'{int(t // 60)}:{int(t % 60):02d}', font=sans(19), fill=(110, 128, 158))
    dr.text((RX, 505), "The far voice's returns", font=serif(25), fill=(210, 220, 232))
    dr.text((RX, 538), 'return   heard alone: A      d′ = d × (1 − A)', font=sans(16), fill=(110, 128, 158))
    for q, s0 in enumerate(des['starts']):
        if s0 <= t: dr.text((RX, 562 + 25 * q), f"{q:>2}  at {int(s0 // 60)}:{int(s0 % 60):02d}      {meas['A'][q]:.2f}            {meas['d_prime_s'][q]:.0f} s", font=sans(18), fill=(225, 232, 242) if q == max(i2 for i2, s2 in enumerate(des['starts']) if s2 <= t) else (160, 174, 196))
    if t >= des['starts'][-1]:
        dr.text((RX, 775), 'It comes nearer only if  d × dA/dt  >  1 − A:', font=sans(18), fill=(200, 212, 228))
        dr.text((RX, 800), 'the clock keeps running while it grows alike.', font=sans(18), fill=(160, 174, 196))
    return np.asarray(im)
if sys.argv[1] == 'stills':
    want = sorted(float(v) for v in sys.argv[2:]); k = 0
    for tw in want:
        while k / FPS < tw: frame(k); k += 1
        Image.fromarray(frame(k)).save(f'still_{tw:.0f}.jpg', quality=92); k += 1
else:
    out = sys.argv[2]; N = int(DUR * FPS)
    ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
        '-i', P + 'pass3.wav', '-af', f'afade=t=out:st={DUR - 3}:d=3', '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast',
        '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-t', str(DUR), 'tmp_' + out], stdin=subprocess.PIPE)
    for k in range(N): ff.stdin.write(frame(k).tobytes())
    ff.stdin.close(); ff.wait(); os.replace('tmp_' + out, out) if ff.returncode == 0 else print('ffmpeg failed')
