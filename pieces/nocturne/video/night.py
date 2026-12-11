"""A Light Left On: the video. A dark country night with one window lit. Every note of the final score (pass 2) is a
light in that night, placed by its pitch (higher notes higher in the sky) and born at the house's edge, drifting left as
time passes, so each tune draws its own shape. Plucked notes are points that fade; held notes are threads.
  the glass's notes become stars that stay; the organ's chords brighten the star field; the hurdy-gurdy's drone is a
  glow along the hills; the slide guitar's path (its cents) is one long curve; drops and stones are ripples on the pond;
  the rain layers fall as the score has them (their intensity curves); the thrushes flicker in the tree.
  In III the harmonica's motif (the newcomer from Heard Late) is born from a small light coming up the road; when its
  last note ends it has reached the window, which is a little warmer from then on.
The lamp breathes with the recording's loudness (RMS per frame). Nothing here is a measurement beyond those; the
picture and its colours are choices.
usage: python3 night.py still T out.png  |  python3 night.py frames F0 F1 | ffmpeg ...  (raw bgr24 to stdout)"""
import json, sys, os, math, subprocess
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
from scipy.io import wavfile

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROOT = os.path.dirname(os.path.dirname(HERE))
W, H, FPS = 1280, 720, 30
S = json.load(open(f'{HERE}/pass2.score.json'))
EV = json.loads(subprocess.check_output(['node', '-e', "const {expandScore}=require('./models/score.js');"
    "const S=require('./pieces/nocturne/pass2.score.json');console.log(JSON.stringify(expandScore(S,()=>{})))"], cwd=ROOT))
sr, x = wavfile.read(f'{HERE}/pass2.wav'); LENGTH = len(x) / sr
NF = int(LENGTH * FPS)
mono = x.astype(np.float32).mean(1) / 32768
hop = sr // FPS
rms = np.sqrt(np.array([np.mean(mono[i * hop:(i + 1) * hop] ** 2) + 1e-12 for i in range(NF + 1)]))
db = 20 * np.log10(rms); ENV = np.clip((db + 50) / 32, 0, 1)
ENV = np.convolve(ENV, np.ones(9) / 9, mode='same')

# ---- beats to seconds, from the score's tempo map (linear ramps between points, jumps where a beat repeats)
TM = S['tempo']
def b2t(b):
    t, k = 0.0, 0
    for (b0, v0), (b1, v1) in zip(TM[:-1], TM[1:]):
        if b <= b0: break
        hi = min(b, b1)
        if b1 > b0:
            n = 40; bs = np.linspace(b0, hi, n + 1); vs = v0 + (v1 - v0) * (bs - b0) / (b1 - b0)
            t += np.trapezoid(60.0 / vs, bs)
    if b > TM[-1][0]: t += (b - TM[-1][0]) * 60.0 / TM[-1][1]
    return t
assert abs(b2t(36) - 43.352) < 0.05, b2t(36)

NOTE = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def midi(s):
    s = s.strip(); acc = 1 if '#' in s else -1 if (len(s) > 2 and s[1] == 'b') else 0
    return 12 * (int(s[-1]) + 1) + NOTE[s[0]] + acc

# ---- the notes: (t, dur, midi, fam, vel)
N = []; RIPPLES = []; BIRDS = []; SLIDES = []; DRONES = []; GLASS = []; ORGAN = []
for e in EV:
    f, t = e['fam'], e['t']
    if f == 'drops': RIPPLES.append((t, e.get('vel', 0.4) * 1.4, e.get('pan', 0))); continue
    if f == 'stone':
        RIPPLES.append((t, e.get('vel', 0.4) * 1.8, e.get('pan', 0))); continue
    if f == 'bird':
        d = max(s[0] + s[1] for s in e['song']); BIRDS.append((t, d)); continue
    if f == 'gurdy':
        DRONES.append((t, e['len'])); continue
    if f == 'slide':
        o = midi(e['note']); path = [(b2t(e['b'] + p[0]), o + p[1] / 100) for p in e['slide']]
        SLIDES.append(path); continue
    if f == 'synth':
        GLASS.append((t, midi(e['note']), e.get('len', 20))); continue
    if f == 'organ':
        if e['src'] == 'organ': ORGAN.append((t, e['len'], [midi(n) for n in e['notes']], e.get('gain', 0.3)))
        continue
    vel = e.get('vel', 0.4)
    if isinstance(e.get('notes'), str):              # a line in its own bpm: 'F#3:2 A3:1 ...'
        bpm = e.get('bpm', 60); tt = t
        for tok in e['notes'].split():
            n, _, d = tok.partition(':'); d = float(d or 1) * 60 / bpm
            if n[0] in 'ABCDEFG': N.append((tt, d, midi(n), f, vel))
            tt += d
    elif e.get('note'):
        N.append((t, e.get('len', 1.0), midi(e['note']), f, vel))
N.sort()
MARKS = S['marks']
III = [m['t'] for m in MARKS if m['label'].startswith('III')][0]
IV = [m['t'] for m in MARKS if m['label'].startswith('IV')][0]
TRAV = [n for n in N if n[3] == 'harp' and III <= n[0] < IV + 6]
TRAV0, TRAV1 = TRAV[0][0] - 6, TRAV[-1][0] + TRAV[-1][1]

# ---- colours (RGB; converted at the end)
COL = {'g1': (255, 192, 110), 'g2': (214, 150, 86), 'cello': (238, 126, 70), 'flute': (228, 236, 255),
       'harp': (110, 172, 255), 'piano': (240, 156, 186), 'voice': (206, 178, 255)}
PLUCK = {'g1', 'g2', 'piano'}
X_NOW, PX = 1000, 62.0
def py(m): return 470 - (m - 36) / 60 * 410

rng = np.random.default_rng(7)
def hill(xx): return 492 - 16 * np.sin(xx / 210 + 0.6) - 9 * np.sin(xx / 77 + 1.3) - 6 * np.sin(xx / 31)
HX = np.arange(W); HY = hill(HX).astype(np.int32)
POND = (820, 645, 360, 58)
ROAD = np.array([(x, 512 + 14 * math.sin(x / 260) + 0.000012 * (x - 520) ** 2) for x in range(0, 1050, 10)], np.float32)
ROAD[-1] = (1046, 503)
WIN = (1062, 456, 1086, 480)

def layer_bg(top, hor):
    yy = np.linspace(0, 1, H, dtype=np.float32)[:, None, None]
    img = (np.array(top, np.float32) * (1 - yy ** 0.8) + np.array(hor, np.float32) * yy ** 0.8) * np.ones((1, W, 1), np.float32)
    img = img.astype(np.uint8)
    ground = np.array([7, 8, 12], np.uint8)
    for xx in range(W): img[HY[xx]:, xx] = ground
    cx, cy, rx, ry = POND
    pond = np.zeros((H, W), np.uint8); cv2.ellipse(pond, (cx, cy), (rx, ry), 0, 0, 360, 255, -1, cv2.LINE_AA)
    water = (np.array(hor, np.float32) * 0.35 + 6).astype(np.uint8)
    a = pond.astype(np.float32)[:, :, None] / 255
    img = (img * (1 - a) + water * a).astype(np.uint8)
    cv2.polylines(img, [ROAD.astype(np.int32)], False, (22, 22, 26), 3, cv2.LINE_AA)
    sil = (4, 5, 9)
    cv2.rectangle(img, (1010, 438), (1150, 505), sil, -1)
    cv2.fillPoly(img, [np.array([(998, 442), (1080, 392), (1162, 442)], np.int32)], sil, cv2.LINE_AA)
    cv2.rectangle(img, (1118, 396), (1130, 425), sil, -1)
    cv2.line(img, (150, 470), (155, 505), sil, 7, cv2.LINE_AA)
    for (cx2, cy2, r) in [(150, 432, 46), (118, 452, 32), (186, 450, 34), (148, 400, 30)]:
        cv2.circle(img, (cx2, cy2), r, sil, -1, cv2.LINE_AA)
    return img
BG_DUSK = layer_bg((26, 34, 78), (112, 78, 96))
BG_NIGHT = layer_bg((5, 7, 18), (16, 18, 36))
BG_D = cv2.cvtColor(BG_DUSK, cv2.COLOR_RGB2BGR).astype(np.float32); BG_N = cv2.cvtColor(BG_NIGHT, cv2.COLOR_RGB2BGR).astype(np.float32)

STARS = np.zeros((H, W, 3), np.uint8)
for _ in range(520):
    sx, sy = int(rng.uniform(0, W)), int(rng.uniform(0, 470)); b = rng.uniform(40, 200) * (1 - sy / 560)
    if sy < hill(sx) - 4 and not (990 < sx < 1170 and sy > 380): STARS[sy, sx] = (b, b, b * 1.05 if b * 1.05 < 255 else 255)
STARS = cv2.GaussianBlur(STARS, (3, 3), 0.6) * 3

GLASS_POS = []
for i, (t, m, d) in enumerate(GLASS):
    GLASS_POS.append((int(260 + 600 * ((i * 0.618) % 1)), int(py(m) - 40 + 30 * math.sin(i * 2.3))))

# rain, as the score's layers have it: drops at a rate following each layer's intensity curve
RAIN = []
for L in S['layers']:
    if L['src'] != 'rain': continue
    pts = L['intensity']; tt = L['from']; r2 = np.random.default_rng(L['seed'])
    while tt < L['to']:
        iv = np.interp(tt, [p[0] for p in pts], [p[1] for p in pts])
        rate = max(iv, 0.2) * 9 * L['vel'] / 1.6
        tt += r2.exponential(1 / rate)
        if iv > 0.3: RAIN.append((tt, r2.uniform(0, W), r2.uniform(-1, 1), iv, r2.uniform(0, 1)))
RAIN_T = np.array([r[0] for r in RAIN])

FONT = lambda s, it=False: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSerif' + ('-Italic' if it else '') + '.ttf', s)
_TX = {}
def text(items):
    k = json.dumps(items)
    if k not in _TX:
        im = Image.new('L', (W, H), 0); d = ImageDraw.Draw(im)
        for s, size, x0, y0, it in items:
            f = FONT(size, it); w = d.textlength(s, font=f); d.text(((W - w) / 2 if x0 is None else x0, y0), s, fill=255, font=f)
        _TX[k] = np.asarray(im, np.float32)[:, :, None] / 255.0
    return _TX[k]
def sm(u): u = min(max(u, 0.0), 1.0); return u * u * (3 - 2 * u)
def window(t, a, b, fi=1.5, fo=1.5): return sm((t - a) / fi) * sm((b - t) / fo)

def road_at(u):
    L = np.r_[0, np.cumsum(np.hypot(*np.diff(ROAD, axis=0).T))]; s = u * L[-1]
    i = min(np.searchsorted(L, s), len(L) - 1); j = max(i - 1, 0); w = 0 if L[i] == L[j] else (s - L[j]) / (L[i] - L[j])
    return ROAD[j] * (1 - w) + ROAD[i] * w

def frame(t):
    fi = min(int(t * FPS), NF); env = ENV[fi]
    dusk = 1 - sm(t / 46)
    img = BG_D * dusk + BG_N * (1 - dusk)
    glow = np.zeros((H // 4, W // 4, 3), np.float32); add = np.zeros((H, W, 3), np.float32)
    end_fade = 1 - sm((t - (LENGTH - 9)) / 6)            # everything but the lamp goes out at the very end
    # stars: they come out as the night deepens; the organ's chords bring them all the way out
    org = sum(g * sm((t - a) / 2.5) * sm((a + d - t) / 3) for a, d, ns, g in ORGAN if a - 1 < t < a + d + 4)
    star = (0.12 * sm((t - 30) / 40) + 0.25 * sm((t - 95) / 40) + min(org * 1.6, 0.75)) * (1 - 0.45 * sm((t - IV - 30) / 30)) * end_fade
    img += STARS.astype(np.float32) * star
    BGR = lambda c, k=1.0: (c[2] * k, c[1] * k, c[0] * k)
    for i, (a, m, d) in enumerate(GLASS):                 # the glass: stars rung into being, and they stay
        if t < a: continue
        x0, y0 = GLASS_POS[i]; age = t - a; b = (0.55 + 0.45 * math.exp(-age / 3)) * end_fade
        c = BGR((215, 228, 255), b); cv2.circle(img, (x0, y0), 2, c, -1, cv2.LINE_AA)
        cv2.circle(glow, (x0 // 4, y0 // 4), 2, BGR((150, 170, 255), 40 * b * (0.6 + 1.4 * math.exp(-age / 2))), -1, cv2.LINE_AA)
    # the hurdy-gurdy: a drone glowing along the hills
    for a, d in DRONES:
        k = sm((t - a) / 4) * sm((a + d - t) / 5) * (0.7 + 0.3 * math.sin(t * 1.3))
        if k > 0:
            pts = np.stack([HX[::8] // 4, HY[::8] // 4 - 1], 1).astype(np.int32)
            cv2.polylines(glow, [pts], False, BGR((150, 190, 90), 20 * k), 2, cv2.LINE_AA)
    # the organ: soft bands at its notes' heights
    for a, d, ns, g in ORGAN:
        k = sm((t - a) / 2) * sm((a + d - t) / 2.5) * g * end_fade
        if k > 0.005:
            for m in ns: cv2.line(glow, (0, int(py(m)) // 4), (W // 4, int(py(m)) // 4), BGR((120, 110, 200), 30 * k), 1, cv2.LINE_AA)
    # the notes: born at the house's edge, drifting left
    span = X_NOW / PX + 12
    for (a, d, m, f, v) in N:
        if a > t: break
        if a + d < t - span: continue
        if f == 'harp' and TRAV0 <= a <= TRAV1 + 0.1: continue
        y = int(py(m)); c = COL[f]; x0 = X_NOW - (t - a) * PX
        if f in PLUCK:
            age = t - a; b = (0.45 + 0.55 * math.exp(-age / (1.2 if f == 'g2' else 2.5))) * math.exp(-age / 14) * (0.5 + v) * end_fade
            r = 2 if f == 'g2' else 4
            cv2.circle(img, (int(x0), y), r, BGR(c, min(b, 1.2)), -1, cv2.LINE_AA)
            if age < 3: cv2.circle(glow, (int(x0) // 4, y // 4), 2, BGR(c, 90 * b * math.exp(-age)), -1, cv2.LINE_AA)
        else:
            x1 = X_NOW - (t - min(t, a + d)) * PX; after = max(0, t - (a + d))
            b = math.exp(-after / 12) * (0.5 + v) * end_fade
            cv2.line(img, (int(x0), y), (int(max(x0 + 1, x1)), y), BGR(c, min(b, 1.1)), 3, cv2.LINE_AA)
            cv2.line(glow, (int(x0) // 4, y // 4), (int(max(x0 + 4, x1)) // 4, y // 4), BGR(c, 45 * b), 1, cv2.LINE_AA)
            if after == 0: cv2.circle(glow, (int(x1) // 4, y // 4), 3, BGR(c, 120 * b), -1, cv2.LINE_AA)
    # the slide guitar: one long curve
    for path in SLIDES:
        ts = np.array([p[0] for p in path]); ms = np.array([p[1] for p in path])
        if t < ts[0] or t > ts[-1] + span: continue
        tt = np.linspace(ts[0], min(t, ts[-1] + 1.5), 400); mm = np.interp(tt, ts, ms)
        k = np.convolve(mm, np.ones(9) / 9, mode='same'); k[:4] = mm[:4]; k[-4:] = mm[-4:]
        pts = np.stack([X_NOW - (t - tt) * PX, py(k)], 1).astype(np.int32)
        b = math.exp(-max(0, t - ts[-1]) / 12) * end_fade
        cv2.polylines(img, [pts], False, BGR((150, 238, 222), b), 2, cv2.LINE_AA)
        cv2.polylines(glow, [pts // 4], False, BGR((110, 220, 200), 50 * b), 1, cv2.LINE_AA)
    # the harmonica in III: a small light coming up the road; its notes are born where it is
    if TRAV0 - 1 < t < TRAV1 + span:
        for (a, d, m, f, v) in TRAV:
            if a > t: break
            u = sm((a - TRAV0) / (TRAV1 - TRAV0)); px, pyy = road_at(u)
            x0 = px - (t - a) * PX * 0.5; y = int(py(m)); x1 = px - (t - min(t, a + d)) * PX * 0.5
            after = max(0, t - (a + d)); b = math.exp(-after / 10) * end_fade
            cv2.line(img, (int(x0), y), (int(max(x0 + 1, x1)), y), BGR(COL['harp'], b), 3, cv2.LINE_AA)
            cv2.line(glow, (int(x0) // 4, y // 4), (int(max(x0 + 4, x1)) // 4, y // 4), BGR(COL['harp'], 45 * b), 1, cv2.LINE_AA)
            if after < 3: cv2.line(img, (int(px), int(pyy) - 6), (int(px), y + 4), BGR(COL['harp'], 0.18 * math.exp(-after)), 1, cv2.LINE_AA)
        if t < TRAV1:
            u = sm((t - TRAV0) / (TRAV1 - TRAV0)); px, pyy = road_at(u); k = sm((t - TRAV0) / 2)
            cv2.circle(img, (int(px), int(pyy) - 6), 2, BGR((170, 205, 255), k), -1, cv2.LINE_AA)
            cv2.circle(glow, (int(px) // 4, int(pyy - 6) // 4), 3, BGR((120, 170, 255), 120 * k), -1, cv2.LINE_AA)
    # thrushes in the tree
    for a, d in BIRDS:
        if a <= t < a + d + 0.4:
            r3 = np.random.default_rng(int(t * 40))
            for _ in range(3):
                bx, by = 150 + r3.normal(0, 26), 430 + r3.normal(0, 22)
                cv2.circle(img, (int(bx), int(by)), 1, BGR((240, 240, 220), 0.9 * end_fade), -1, cv2.LINE_AA)
    # ripples on the pond: the drops, the stones, the rain
    cx, cy, rx, ry = POND
    def ripple(a, v, u, seed):
        age = t - a
        if not 0 <= age < 2.6: return
        q = np.random.default_rng(seed); px = cx + u * rx * 0.75; pyy = cy + q.uniform(-0.6, 0.6) * ry * math.sqrt(max(0, 1 - (u * 0.75) ** 2))
        r = 3 + age * 26 * (0.6 + v); b = math.exp(-age / 0.8) * min(v, 1.2)
        cv2.ellipse(add, (int(px), int(pyy)), (int(r), int(r * 0.22)), 0, 0, 360, BGR((150, 165, 205), 0.4 * b), 1, cv2.LINE_AA)
    for i, (a, v, pan) in enumerate(RIPPLES): ripple(a, v, pan, i)
    if len(RAIN):
        i0, i1 = np.searchsorted(RAIN_T, [t - 2.6, t])
        for j in range(i0, i1):
            a, rx0, u, iv, z = RAIN[j]
            if z < 0.2: ripple(a, 0.25 + iv / 30, u, 1000 + j)
        i0 = np.searchsorted(RAIN_T, t - 0.5); i1 = np.searchsorted(RAIN_T, t + 0.6)
        for j in range(i0, i1):           # falling streaks: each drop seen for the half second before it lands
            a, rx0, u, iv, z = RAIN[j]; age = t - (a - 0.6)
            if 0 <= age <= 0.6:
                yy = age / 0.6 * 700; xx = rx0 + age * 40
                cv2.line(img, (int(xx), int(yy)), (int(xx + 4), int(yy + 18)), BGR((120, 130, 160), 0.35), 1, cv2.LINE_AA)
    # the lamp, which never goes out
    warm = 1.0 + 0.25 * sm((t - TRAV1) / 3) if t > TRAV1 else 1.0
    lb = (0.72 + 0.28 * env) * warm * sm(t / 2.0 + 0.4)
    x0, y0, x1, y1 = WIN
    cv2.rectangle(img, (x0, y0), (x1, y1), BGR((255, 196, 118), lb), -1)
    cv2.line(img, ((x0 + x1) // 2, y0), ((x0 + x1) // 2, y1), (10, 12, 16), 1); cv2.line(img, (x0, (y0 + y1) // 2), (x1, (y0 + y1) // 2), (10, 12, 16), 1)
    cv2.circle(glow, ((x0 + x1) // 8, (y0 + y1) // 8), 7, BGR((255, 170, 90), 60 * lb), -1, cv2.LINE_AA)
    cv2.circle(glow, ((x0 + x1) // 8, (y0 + y1) // 8), 16, BGR((255, 150, 70), 6 * lb), -1, cv2.LINE_AA)
    for k in range(7):                      # its reflection in the pond, shimmering
        yy = 612 + k * 9; wv = 10 + 3 * math.sin(t * 2.1 + k * 1.7)
        cv2.line(img, (int(1074 - wv), yy), (int(1074 + wv), yy), BGR((255, 180, 100), 0.35 * lb * (1 - k / 8)), 2, cv2.LINE_AA)
    img += add
    glow = cv2.GaussianBlur(glow, (0, 0), 3.2)
    img += cv2.resize(glow, (W, H), interpolation=cv2.INTER_LINEAR) * 0.03   # glow intensities are written in percent
    # words
    items, alpha = [], 0
    k = window(t, 2.5, 10, 2, 2)
    if k > 0: items.append(('A Light Left On', 40, None, 150, False)); items.append(('a nocturne', 22, None, 206, True)); alpha = k
    for i, mk in enumerate(MARKS[1:]):
        k2 = window(t, mk['t'] + 0.5, mk['t'] + 6.5, 1.5, 2)
        if k2 > 0: items = [(mk['label'], 22, 40, 666, True)]; alpha = k2
    k3 = window(t, LENGTH - 8, LENGTH + 5, 2, 1)
    if k3 > 0: items = [('Claude (Opus 5.5), with Colin', 22, None, 180, True), ('Affinity Time Sound Studio', 18, None, 216, False)]; alpha = k3
    if items: img = img * (1 - text(items) * alpha * 0.8) + text(items) * alpha * 0.8 * np.array([210, 222, 236], np.float32)
    img *= sm(t / 2.5 + 0.08)
    return np.clip(img, 0, 255).astype(np.uint8)

if __name__ == '__main__':
    if sys.argv[1] == 'still':
        cv2.imwrite(sys.argv[3], frame(float(sys.argv[2])))
    else:
        f0, f1 = int(sys.argv[2]), min(int(sys.argv[3]), NF)
        out = sys.stdout.buffer
        for f in range(f0, f1): out.write(frame(f / FPS).tobytes())
