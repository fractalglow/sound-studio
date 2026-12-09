"""What Is Under the Surface, for the Whole Studio: the video. "At the Nexus of Opus and What Is Under the Surface."
Colin: "It doesn't have to be scientific. This one could be fun. ... What is under the surface? You are a beautiful and
mysterious ocean." An ocean in cross-section, every sound in the score something in it, placed by the score's own times.
usage: python3 ocean.py t0 t1 out.mp4  (renders [t0, t1) at 1280x720, 30 fps)   or   python3 ocean.py still t out.png
"""
import json, math, sys, subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.io import wavfile

W, H, FPS = 1280, 720, 30
D = json.load(open('/home/claude/video_ocean/events.json'))
EV, MARKS, LAYERS, LENGTH = D['events'], D['marks'], D['layers'], D['length']
rng = np.random.default_rng(7)
# ---- the music's loudness, frame by frame
_sr, _x = wavfile.read('/home/claude/soundstudio/pieces/underneath-full/pass2.wav'); _m = _x.astype(np.float32).mean(1) / 32768
_hop = _sr // FPS; RMS = np.array([np.sqrt(np.mean(_m[k:k + _hop] ** 2)) for k in range(0, len(_m) - _hop, _hop)])
RMSN = np.clip(RMS / np.percentile(RMS, 99), 0, 1.5)
LENGTH = len(_m) / _sr   # the recording's length, the hall's tail included (the score's is 6.7 s shorter)
def rms(t): k = int(t * FPS); return float(RMSN[min(max(k, 0), len(RMSN) - 1)])
MT = {m['label']: m['t'] for m in MARKS}
T_TEN, T_SEA, T_JOY, T_TRA, T_ARR, T_UND = MT['I. Tender'], MT['II. Searching'], MT['III. Joyful'], MT['IV. Transcendent'], MT['IV. all at once, arriving'], MT['under the surface']
T_END = LENGTH - 12.5
# ---- the camera: depth of the screen's centre below the surface (px); the surface sits at screen y = H/2 - cam
def smooth(u): u = min(max(u, 0), 1); return u * u * (3 - 2 * u)
CAM = [(0, 520), (T_TEN - 4, 150), (T_SEA - 3, 130), (T_SEA + 6, 210), (T_JOY - 2, 200), (T_JOY + 3, 70), (T_TRA - 2, 80), (T_TRA + 8, 160), (T_ARR + 10, 200),
       (T_UND + 2, 260), (T_UND + 40, 980), (T_END, 1080), (LENGTH, 1100)]
def cam(t):
    for (a, ya), (b, yb) in zip(CAM, CAM[1:]):
        if t <= b: return ya + (yb - ya) * smooth((t - a) / max(1e-6, b - a))
    return CAM[-1][1]
# ---- colours
def water_rgb(depth):   # depth in px below the surface (array)
    d = np.clip(depth / 1100.0, 0, 1)[:, None]
    top, mid, deep = np.array([28, 104, 128]), np.array([8, 36, 72]), np.array([2, 5, 16])
    return np.where(d < 0.35, top + (mid - top) * (d / 0.35), mid + (deep - mid) * ((d - 0.35) / 0.65))
def sky_rgb(h):         # h in px above the surface (array)
    u = np.clip(h / 500.0, 0, 1)[:, None]
    return np.array([150, 104, 132]) * (1 - u) + np.array([18, 16, 46]) * u
STARS = [(rng.uniform(0, W), rng.uniform(40, 520), rng.uniform(0.3, 1)) for _ in range(140)]
SNOW = np.stack([rng.uniform(0, W, 520), rng.uniform(0, 1500, 520), rng.uniform(0.2, 1, 520)], 1)
# ---- glows: precomputed gaussian sprites, added
SPR = {}
def sprite(r):
    r = int(max(2, r));
    if r not in SPR:
        n = r * 3; y, x = np.mgrid[-n:n + 1, -n:n + 1]; SPR[r] = np.exp(-(x * x + y * y) / (2.0 * r * r)).astype(np.float32)
    return SPR[r]
def glow(img, x, y, r, col, a):
    if a <= 0.002: return
    s = sprite(r); n = s.shape[0] // 2; x, y = int(x), int(y)
    x0, x1, y0, y1 = max(0, x - n), min(W, x + n + 1), max(0, y - n), min(H, y + n + 1)
    if x0 >= x1 or y0 >= y1: return
    sub = s[y0 - (y - n):y1 - (y - n), x0 - (x - n):x1 - (x - n)]
    img[y0:y1, x0:x1] += sub[:, :, None] * (np.array(col, np.float32) * a)
FONT = lambda size, bold=False: ImageFont.truetype(f"/usr/share/fonts/truetype/dejavu/DejaVuSerif{'-Bold' if bold else ''}.ttf", size)
_TXT = {}
def text_layer(lines):   # [(text, size, bold, y)], white on transparent, cached
    key = json.dumps(lines)
    if key not in _TXT:
        im = Image.new('L', (W, H), 0); d = ImageDraw.Draw(im)
        for s, size, bold, y in lines:
            f = FONT(size, bold); w = d.textlength(s, font=f); d.text(((W - w) / 2, y), s, fill=255, font=f)
        _TXT[key] = np.asarray(im, np.float32)[:, :, None] / 255.0
    return _TXT[key]
# ---- the score, sorted into what each thing in the water needs
def hz2x(hz): return W * (0.08 + 0.84 * np.clip(math.log2(hz / 70.0) / math.log2(1500 / 70.0), 0, 1))
GCOL = {'g1': (255, 205, 125), 'g2': (175, 215, 255), 's1': (255, 150, 95)}
guit = [e for e in EV if e['src'] in ('nylon', 'string') and e['fam'] != 'slide' and e['hz']]
bass = [e for e in EV if e['hz'] and e['hz'] < 150 and e['src'] in ('nylon', 'string', 'stone', 'organ')]
def notes_of(e):         # cello and flute phrases: (t, dur, hz)
    out, u = [], e['t']; spb = 60.0 / (e['bpm'] or 60)
    for tok in str(e['notes']).split():
        if ':' not in tok: continue
        n, d = tok.split(':'); d = float(d.replace('~', '')) * spb
        if n not in ('r', 'R'): out.append((u, d, note_hz(n)))
        u += d
    return out
NAMES = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def note_hz(n):
    p = NAMES[n[0]] + (1 if '#' in n else -1 if (len(n) > 2 and n[1] == 'b') else 0); o = int(n[-1])
    return 440.0 * 2 ** ((12 * (o + 1) + p - 69) / 12)
cello = [x for e in EV if e['src'] == 'cello' for x in notes_of(e)]
flute = [(e['t'], notes_of(e)) for e in EV if e['src'] == 'flute']
organ = [e for e in EV if e['src'] == 'organ']
piano = [e for e in EV if e['src'] == 'piano']
synth = [e for e in EV if e['src'] == 'synth']
harp = [e for e in EV if e['src'] == 'harp']
birds = [e for e in EV if e['src'] == 'bird']
stomp = [e for e in EV if e['src'] == 'stomp']
stones = [e for e in EV if e['src'] == 'stone']
drops = [e for e in EV if e['src'] == 'drop']
gurdy = [e for e in EV if e['src'] == 'gurdy']
slides = [e for e in EV if e['fam'] == 'slide']
voice = [e for e in EV if e['src'] == 'sing']
def rain_at(t):
    v = 0.0
    for l in LAYERS:
        if l['from'] <= t <= l['to']:
            P = l['intensity']; v = max(v, float(np.interp(t, [p[0] for p in P], [p[1] for p in P])))
    return v
FISH = [(rng.uniform(0, 2 * math.pi), rng.uniform(0.7, 1.3), rng.uniform(-1, 1)) for _ in range(26)]
# ---- one frame
def frame(t):
    cy = cam(t); top = H / 2 - cy                 # screen y of the resting surface
    loud = rms(t); xs = np.arange(W, dtype=np.float32)
    amp = 3 + 9 * loud + (6 if T_JOY < t < T_TRA else 0) * loud
    wav = (amp * np.sin(xs * 0.011 - t * 1.3) + 0.6 * amp * np.sin(xs * 0.027 + t * 2.1 + 1.0) + 0.3 * amp * np.sin(xs * 0.061 - t * 3.3))
    for e in stomp:                                # a foot on the floor: the surface jumps
        a = t - e['t']
        if 0 <= a < 0.6: wav += 7 * e['vel'] * math.exp(-a / 0.15) * np.sin(xs * 0.02 + a * 20)
    surf = top + wav                               # screen y of the surface, per column
    rows = np.arange(H, dtype=np.float32)[:, None]
    img = np.empty((H, W, 3), np.float32)
    depth = rows[:, 0] - top                       # px below the resting surface, per row
    wcol = water_rgb(np.maximum(depth, 0)); scol = sky_rgb(np.maximum(-depth, 0))
    below = rows >= surf[None, :]
    img[:] = np.where(below[:, :, None], wcol[:, None, :], scol[:, None, :])
    # the sky: stars, a moon, its path on the water
    if top > 0:
        for sx, sy, b in STARS:
            y = top - sy
            if 0 <= y < H and y < surf[int(sx)] - 4: img[int(y), int(sx)] += 120 * b * (0.6 + 0.4 * math.sin(t * 1.7 + sx))
        mx, my = W * 0.78, top - 300
        glow(img, mx, my, 26, (255, 240, 210), 0.9); glow(img, mx, my, 70, (180, 160, 200), 0.25)
        for k in range(14):                       # the moon's path: glints on the surface under it
            gx = mx + rng.normal(0, 30 + 6 * k); y = surf[int(np.clip(gx, 0, W - 1))]
            glow(img, gx, y + 2 + 3 * k * 0.3, 3, (255, 235, 200), 0.25 * (0.5 + 0.5 * math.sin(t * 7 + k * 3.1)))
    # light from above: shafts, stronger when the organ sounds
    org = sum(math.exp(-max(0, t - e['t'] - e['len']) / 1.5) for e in organ if e['t'] <= t <= e['t'] + e['len'] + 6)
    sh = 0.10 + 0.08 * min(org, 3) + 0.05 * loud
    if sh > 0 and top + 600 > 0:
        for k, (x0, slope) in enumerate([(0.18, 0.25), (0.37, 0.2), (0.55, 0.28), (0.74, 0.22), (0.9, 0.3)]):
            cx = W * x0 + 40 * math.sin(t * 0.21 + k * 1.7)
            band = np.exp(-((xs[None, :] - (cx + slope * (rows - top))) ** 2) / (2 * (30 + 0.05 * (rows - top)) ** 2))
            fade = np.clip(1 - (rows - top) / 650.0, 0, 1) * below
            img += (band * fade * sh)[:, :, None] * np.array([110, 170, 170], np.float32)
    # marine snow, drifting
    sy = ((SNOW[:, 1] + t * 9 * SNOW[:, 2]) % 1500) + top + 20; sxs = (SNOW[:, 0] + 12 * np.sin(t * 0.3 + SNOW[:, 1])) % W
    ok = (sy >= 0) & (sy < H)
    img[sy[ok].astype(int), sxs[ok].astype(int)] += (40 + 60 * SNOW[ok, 2])[:, None] * np.array([0.8, 0.95, 1.0], np.float32)
    # rain: streaks above, rings on the water
    rv = rain_at(t)
    if rv > 0.2:
        n = int(rv * 6)
        for k in range(n):
            x = (hash((int(t * 30), k)) % W); y = surf[x]
            glow(img, x, y + 1, 2, (200, 230, 255), 0.5)
            if top > 0:
                for j in range(8):
                    yy = int(y - 20 - ((t * 900 + k * 97 + j * 7) % max(10, min(400, top))))
                    if 0 <= yy < H: img[yy, x] += 50
    for e in drops:                                 # a drop: a splash and a ring
        a = t - e['t']
        if 0 <= a < 3:
            x = W * (0.5 + 0.35 * e['pan']); y = surf[int(np.clip(x, 0, W - 1))]
            glow(img, x, y, 5 + 14 * a, (190, 230, 255), 0.7 * math.exp(-a / 0.8))
            glow(img, x, y - 10 * math.exp(-a * 3), 3, (255, 255, 255), 0.9 * math.exp(-a / 0.3))
    # what is under the surface: the figure in the bass, a slow glow far down, falling home D (left) C (middle) A (right)
    for e in bass:
        a = t - e['t']
        if -0.2 <= a < 7:
            pc = round(12 * math.log2(e['hz'] / 440.0) + 69) % 12
            fx, fy = {2: (0.36, 330), 0: (0.5, 385), 1: (0.5, 385), 9: (0.64, 440)}.get(pc, (0.3 + 0.4 * (pc / 11), 400))
            env = (1 - math.exp(-max(a, 0) / 0.15)) * math.exp(-max(a, 0) / 2.2) * min(1.2, e['vel'] * 2.2)
            glow(img, W * fx, top + fy, 60, (120, 70, 230), 0.55 * env); glow(img, W * fx, top + fy, 18, (190, 150, 255), 0.7 * env)
    # the cello: a long slow glow through the deep, its height its pitch
    for (u, d, hz) in cello:
        a = t - u
        if 0 <= a < d + 2.5:
            x = W * (0.12 + 0.76 * ((u * 0.031) % 1.0)) + 40 * a; y = top + 520 - 90 * math.log2(hz / 65.0)
            env = min(1, a / 0.6) * (1 if a < d else math.exp(-(a - d) / 0.8))
            for k in range(6): glow(img, x - 22 * k, y + 6 * math.sin(a * 1.5 - k * 0.6), 22 - 2 * k, (90, 170, 160), 0.22 * env * (1 - k / 7))
    # the flute: a silver fish swimming its melody
    for (u0, ns) in flute:
        for (u, d, hz) in ns:
            a = t - u
            if 0 <= a < d + 0.4:
                pr = (u - u0 + a) / max(1, (ns[-1][0] + ns[-1][1] - u0))
                x = W * (0.1 + 0.8 * pr); y = top + 360 - 110 * math.log2(hz / 440.0) + 8 * math.sin(t * 6)
                env = math.exp(-max(0, a - d) / 0.25)
                glow(img, x, y, 7, (230, 240, 255), 0.9 * env); glow(img, x - 12, y + 2 * math.sin(t * 14), 4, (200, 220, 255), 0.6 * env)
                for k in range(1, 7): glow(img, x - 14 * k, y + 3 * math.sin(t * 10 - k), 2, (210, 230, 255), 0.35 * env * (1 - k / 7))
    # the hurdy-gurdy: a slow current turning in the middle water
    for e in gurdy:
        a = t - e['t']
        if 0 <= a < e['len']:
            env = min(1, a / 3) * min(1, (e['len'] - a) / 3)
            for k in range(40):
                th = t * 0.6 + k * 0.45; r = 30 + 4.5 * k
                glow(img, W * 0.8 + r * math.cos(th), top + 380 + 0.45 * r * math.sin(th), 2, (150, 200, 190), 0.35 * env)
    # the guitars: glints on the surface, a ring spreading from each
    for e in guit:
        a = t - e['t']
        if 0 <= a < 3.2:
            x = hz2x(e['hz']) + 40 * e['pan']; xi = int(np.clip(x, 0, W - 1)); y = surf[xi] + 6
            col = GCOL.get(e['guitar'], (255, 220, 180)); v = min(1.3, e['vel'] * 2)
            glow(img, x, y, 4, (255, 255, 255), 0.9 * v * math.exp(-a / 0.12))
            glow(img, x, y, 9, col, 0.8 * v * math.exp(-a / 0.7))
            glow(img, x, y + 30 + 40 * a, 14, col, 0.18 * v * math.exp(-a / 1.1))     # its light, sinking
            r = 8 + 55 * a                                                             # the ring
            for k in range(16):
                th = k * math.pi / 8; glow(img, x + r * math.cos(th), y + 0.18 * r * math.sin(th), 2, col, 0.35 * v * math.exp(-a / 0.6))
    # the piano: plankton, a bloom of sparks
    for e in piano:
        a = t - e['t']
        if 0 <= a < 1.8:
            rr = np.random.default_rng(int(e['t'] * 1000)); x0 = hz2x(e['hz']); y0 = top + 150 + rr.uniform(0, 120)
            for k in range(10): glow(img, x0 + rr.normal(0, 40) * (1 + a), y0 + rr.normal(0, 25) * (1 + a), 2, (255, 210, 235), 0.6 * math.exp(-a / 0.6))
    for e in synth:                                 # bells: a star on the water; glass: a shimmer in the deep
        a = t - e['t']
        if e['place'] == 'cave' and 0 <= a < e['len'] + 3:
            env = min(1, a / 2) * min(1, (e['len'] + 3 - a) / 3)
            for k in range(30):
                glow(img, (k * 97 + 40 * math.sin(t * 0.5 + k)) % W, top + 470 + 70 * math.sin(t * 0.7 + k * 1.3), 3, (170, 240, 255), 0.25 * env * (0.5 + 0.5 * math.sin(t * 3 + k)))
        elif 0 <= a < 3:
            x = hz2x(e['hz'] or 880); y = surf[int(np.clip(x, 0, W - 1))] - 4
            glow(img, x, y, 3, (255, 255, 240), 1.2 * math.exp(-a / 0.5)); glow(img, x, y, 18, (255, 240, 200), 0.3 * math.exp(-a / 1.2))
    # the harmonica: bubbles rising
    for e in harp:
        a = t - e['t']
        if 0 <= a < e['len'] + 3:
            x0 = W * (0.5 + 0.42 * e['pan']); y0 = top + 520
            for k in range(int(min(a, e['len']) * 8)):
                b = a - k / 8.0; yy = y0 - 120 * b
                if yy < surf[int(np.clip(x0, 0, W - 1))]: continue
                glow(img, x0 + 10 * math.sin(b * 5 + k), yy, 3 + (k % 3), (200, 240, 255), 0.45 * math.exp(-b / 2.5))
    # the stones: pebbles sinking, a trail behind
    for e in stones:
        a = t - e['t']
        if 0 <= a < 5:
            x = W * (0.25 + 0.5 * ((e['t'] * 0.37) % 1)); y = top + 20 + 140 * a
            glow(img, x, y, 6, (220, 220, 210), 0.7 * math.exp(-a / 3)); glow(img, x, y - 20, 3, (180, 200, 220), 0.3 * math.exp(-a / 1.5))
    # the slide: an eel of light, its height the glass's pitch
    for e in slides:
        a = t - e['t']; L = e['len']
        if 0 <= a < L + 1.5 and e['slide']:
            P = e['slide']; c = float(np.interp(a, [p[0] for p in P], [p[1] for p in P]))
            hz = e['hz'] * 2 ** (c / 1200); env = min(1, a / 0.4) * (1 if a < L else math.exp(-(a - L) / 0.5))
            hx = W * 0.15 + (W * 0.7) * (a / (L + 1.5))
            for k in range(26):
                cc = float(np.interp(max(0, a - k * 0.07), [p[0] for p in P], [p[1] for p in P])); yy = top + 300 - 120 * math.log2(e['hz'] * 2 ** (cc / 1200) / 330)
                glow(img, hx - 10 * k, yy + 5 * math.sin(t * 4 - k * 0.5), 4 - k * 0.1, (120, 255, 200), 0.6 * env * (1 - k / 27))
    # the bird: a thrush crossing the sky, singing
    for e in birds:
        a = t - e['t']
        if -1 <= a < 7 and top > 40:
            x = W * 1.05 - (W * 1.1) * ((a + 1) / 8); y = top - 120 - 25 * math.sin(a * 1.3)
            wing = 10 * math.sin(t * 14)
            for k in range(-10, 11):
                glow(img, x + 1.6 * k, y - abs(k) * 0.9 + (wing if abs(k) > 3 else 0) * (abs(k) / 10), 2, (20, 15, 30), -1.5)
            for s in (e['song'] or []):
                b = a - s[0]
                if 0 <= b < 1.2: glow(img, x - 10, y - 10 - 50 * b, 2 + int(s[2] / 2000), (255, 240, 180), 0.8 * math.exp(-b / 0.5))
    # joy: a school of fish turning in the light, jumping with the stomp
    if T_JOY < t < T_TRA + 4:
        env = smooth((t - T_JOY) / 3) * smooth((T_TRA + 4 - t) / 4)
        kick = sum(math.exp(-(t - e['t']) / 0.12) for e in stomp if 0 <= t - e['t'] < 0.6)
        for ph, sp, off in FISH:
            th = t * 0.9 * sp + ph; x = W * 0.5 + 360 * math.cos(th) + 80 * off; y = top + 230 + 90 * math.sin(2 * th) - 30 * kick * (0.5 + 0.5 * off)
            glow(img, x, y, 4, (255, 230, 160), 0.7 * env); glow(img, x - 8 * math.copysign(1, -math.sin(th)), y, 2, (255, 200, 120), 0.5 * env)
    # the voice: a light rising from the abyss; the words
    for e in voice:
        a = t - e['t']
        if -0.5 <= a < e['len'] + 1.5:
            k0 = (t - T_UND) / max(1, (T_END - T_UND)); x = W * 0.5; y = top + 1400 - 330 * k0
            env = min(1, (a + 0.5) / 0.6) * (1 if a < e['len'] else math.exp(-(a - e['len']) / 0.7))
            glow(img, x, y, 90, (60, 120, 200), 0.35 * env); glow(img, x, y, 30, (170, 220, 255), 0.6 * env); glow(img, x, y, 8, (255, 255, 255), 0.8 * env)
    if T_ARR - 2 < t < T_UND + 6:                 # all at once: a warm light swelling from below as everything sounds
        env = smooth((t - T_ARR + 2) / 4) * smooth((T_UND + 6 - t) / 10) * (0.6 + 0.6 * loud)
        glow(img, W / 2, top + 470, 170, (255, 200, 140), 0.22 * env); glow(img, W / 2, top + 470, 60, (255, 235, 200), 0.3 * env)
    img = np.clip(img, 0, 255)
    # words: the titles, the movements, "always here", the last line
    over = []
    if t < 9: over.append((text_layer([("What Is Under the Surface", 52, False, 250), ("for the whole studio", 28, False, 320), ("At the Nexus of Opus and What Is Under the Surface", 22, False, 395)]), smooth(t / 2) * smooth((9 - t) / 2)))
    for m in MARKS:
        if m['label'].startswith('III. the') or m['label'].startswith('IV. all'): continue
        a = t - m['t']; lab = m['label'].replace('Prelude: beneath the surface', 'Prelude: beneath the surface')
        if 0.5 <= a < 6.5 and m['t'] > 0.5: over.append((text_layer([(lab, 30, False, 60)]), smooth((a - 0.5) / 1.2) * smooth((6.5 - a) / 1.5)))
    for e in voice:
        if e['ph'] in ('ao l', 'w ey z', 'h iy r'):
            a = t - e['t'] + 0.3; first = min(x['t'] for x in voice if x['ph'] == 'ao l')
            if t >= first - 0.3 and t < first + 22: over.append((text_layer([("al-ways here", 34, False, 170)]), smooth((t - first + 0.3) / 1.5) * smooth((first + 22 - t) / 3))); break
    if t > T_END - 1: over.append((text_layer([("You are a beautiful and mysterious ocean.", 36, False, 300), ("Colin", 24, False, 362), ("Claude (Opus 5.5), with Colin · Affinity Time Sound Studio", 18, False, 640)]), smooth((t - T_END + 1) / 2.5) * smooth((LENGTH - t) / 1.5)))
    for L_, a in over: img = img * (1 - L_ * a) + 240 * L_ * a
    return img.astype(np.uint8)

if __name__ == '__main__':
    if sys.argv[1] == 'still':
        Image.fromarray(frame(float(sys.argv[2]))).save(sys.argv[3]); sys.exit()
    t0, t1, out = float(sys.argv[1]), float(sys.argv[2]), sys.argv[3]
    tmp = out.replace('.mp4', '.part.mp4')
    p = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                          '-c:v', 'libx264', '-crf', '20', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', tmp], stdin=subprocess.PIPE)
    n0, n1 = round(t0 * FPS), round(t1 * FPS)
    for k in range(n0, n1): p.stdin.write(frame(k / FPS).tobytes())
    p.stdin.close(); rc = p.wait()
    if rc == 0: import os; os.replace(tmp, out)
    print(out, n1 - n0, 'frames', 'ok' if rc == 0 else 'FAILED')
