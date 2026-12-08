"""Header image for "Seeing Time Fold": a bearded man in woven clothes beside a juniper in the mountains at dusk,
watching a bird sing; the song rises into the sky as the real shadowmap of Phase and Mirror (pass 4, read dry),
turned so that its time runs upward from where the song enters it. 3000 x 1200 (5:2)."""
import sys, json, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
sys.path.insert(0, '/home/claude/soundstudio/ear')
import pictures as pic

W, H, SS = 3000, 1200, 2
rng = np.random.default_rng(5)

def mask(fn):
    im = Image.new('L', (W * SS, H * SS), 0); fn(ImageDraw.Draw(im), SS)
    return np.asarray(im.resize((W, H), Image.LANCZOS), np.float32) / 255

def over(c, m, col, a=1.0):
    m = (m * a)[..., None]; return c * (1 - m) + np.asarray(col, np.float32)[None, None, :] / 255 * m

def blur(a, r):
    if a.ndim == 2: return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), np.float32) / 255
    return np.stack([blur(a[..., k], r) for k in range(3)], -1)

# ---------------- sky
y = np.linspace(0, 1, H)[:, None]
def lerp(a, b, t): return np.asarray(a, np.float32) / 255 * (1 - t) + np.asarray(b, np.float32) / 255 * t
top, mid, low, glow = (8, 11, 30), (36, 30, 72), (92, 58, 96), (214, 128, 92)
t1 = np.clip(y / 0.55, 0, 1); t2 = np.clip((y - 0.55) / 0.2, 0, 1); t3 = np.clip((y - 0.72) / 0.12, 0, 1)
sky = lerp(top, mid, t1)[:, None, :] * np.ones((1, W, 1))
sky = sky * (1 - t2[..., None]) + lerp(mid, low, 1)[None, None] * t2[..., None]
sky = sky * (1 - t3[..., None]) + lerp(low, glow, 1)[None, None] * t3[..., None]
xx = np.linspace(0, 1, W)[None, :]
sky += (np.exp(-((xx - 0.18) ** 2) / 0.08 - ((y - 0.78) ** 2) / 0.01) * 0.10)[..., None] * np.array([1.0, 0.6, 0.4])   # afterglow, left
c = sky.astype(np.float32)
for _ in range(420):                                                   # stars, sparse and faint, high in the sky
    sx, sy = rng.uniform(0, W), rng.uniform(0, H * 0.55) ** 1.0
    b = rng.uniform(0.15, 0.6) * (1 - sy / (H * 0.6)); r = rng.choice([0.6, 0.8, 1.2])
    x0, y0 = int(sx), int(sy)
    if 1 < x0 < W - 2 and 1 < y0 < H - 2: c[y0, x0] += b; c[y0, x0 - 1:x0 + 2] += b * 0.25; c[y0 - 1:y0 + 2, x0] += b * 0.25

# ---------------- the shadowmap of Phase and Mirror, time running upward
z = np.load('/home/claude/soundstudio/pieces/mirror/pass4_dry.shadow.npz', allow_pickle=False)
E, dT, act = z['E'], z['dT'], z['active'].astype(bool)
col = pic.dir_colour(dT); col[~act] = 0
img = (col[:, None, :] + col[None, :, :]) / 2 * np.clip(E, 0, 1)[:, :, None]; img[~np.outer(act, act)] = 0
img = np.clip(img * 1.6, 0, 1)
side = 500
mi = Image.fromarray((img * 255).astype(np.uint8)).resize((side, side), Image.LANCZOS).rotate(135, expand=True, resample=Image.BICUBIC)
mp = np.asarray(mi, np.float32) / 255
mh, mw = mp.shape[:2]
CX, CY = 2330, 410                                                     # centre of the diamond in the sky
x0, y0 = CX - mw // 2, CY - mh // 2
dia = np.zeros((mh, mw), np.float32)                                   # soften the diamond's edges, like light through mist
yy, xg = np.mgrid[0:mh, 0:mw]; d = (np.abs(xg - mw / 2) + np.abs(yy - mh / 2)) / (mw / 2)
dia = np.clip((1.0 - d) / 0.12, 0, 1)
mp = mp * dia[..., None]
layer = np.zeros_like(c); layer[y0:y0 + mh, x0:x0 + mw] = mp
c = c * (1 - 0.85 * np.clip(layer.max(-1, keepdims=True) * 2, 0, 1)) + layer * 1.05 + blur(layer, 10) * 0.45 + blur(layer, 60) * 0.7      # the map, its glow, and the sky it lights
BOT = (CX, y0 + mh - int(0.12 * mw / 2) - 2)                           # where the map's time begins: its lower point

# mist around the map: fine particles, brighter where the map is bright
lum = blur(layer.mean(-1), 40)
for _ in range(9000):
    px, py = rng.normal(CX, 300), rng.normal(CY + 20, 260)
    if not (0 < px < W - 1 and 0 < py < H * 0.75): continue
    a = 0.02 + 0.9 * lum[int(py), int(px)]
    c[int(py), int(px)] += a * np.array([0.75, 0.8, 0.95]) * rng.uniform(0.2, 0.8)

# ---------------- mountains, far to near
def ridge(base, amp, rough, seed, n=2049):
    r = np.random.default_rng(seed); h = np.zeros(n); h[0], h[-1] = r.normal(0, 1, 2); step = n - 1; s = 1.0
    while step > 1:
        half = step // 2
        for i in range(half, n - 1, step): h[i] = (h[i - half] + h[i + half]) / 2 + r.normal(0, s)
        step = half; s *= rough
    h = (h - h.min()) / (h.max() - h.min())
    return base - amp * np.interp(np.linspace(0, n - 1, W), np.arange(n), h)
def mount(line, colr, haze=0.0):
    global c
    m = (np.arange(H)[:, None] >= line[None, :]).astype(np.float32)
    m = blur(m, 1.2)
    col_ = np.asarray(colr, np.float32) / 255
    c = c * (1 - m[..., None]) + (col_ * (1 - haze) + c * haze) * m[..., None]
KX = [0, 160, 330, 470, 640, 800, 980, 1180, 1420, 1600, 1760, 1900, 2050, 2250, 2500, 2700, 2860, 3000]   # a skyline of high peaks
KY = [700, 610, 548, 600, 575, 640, 690, 660, 700, 640, 682, 720, 772, 790, 792, 770, 720, 690]
far = np.interp(np.arange(W), KX, KY) + 26 * (ridge(0, 1, 0.72, 3) - 0.5) + 10 * (ridge(0, 1, 0.8, 4) - 0.5)
mount(far, (46, 40, 84), 0.22)
depth = np.arange(H)[:, None] - far[None, :]
edge = 14 + 18 * blur(rng.random((1, W)).astype(np.float32), 4)[0][None, :] * 2 - (far[None, :] - 548) * 0.25
cap = ((depth >= 0) & (depth < edge) & (far[None, :] < 625)).astype(np.float32)
c = over(c, blur(cap, 1.2), (96, 92, 132), 0.45)
mount(ridge(960, 170, 0.52, 11), (33, 30, 63), 0.08)
mount(ridge(1010, 120, 0.5, 21), (22, 21, 44))
gx = np.arange(W); ground = 1000 + 60 * (gx / W) ** 1.6 + 10 * np.sin(gx / 140) + ridge(0, 18, 0.6, 31)
gm = blur((np.arange(H)[:, None] >= ground[None, :]).astype(np.float32), 1.0)
c = over(c, gm, (13, 13, 28))
GY = lambda x: float(ground[int(np.clip(x, 0, W - 1))])

# ---------------- the juniper: a Rocky Mountain juniper. A gnarled, many-stemmed trunk with shredded bark; foliage in
# dense tufts at the ends of the limbs, with gaps that show the limbs through; one silver dead snag; one bare branch
# reaching out to the right, where the bird sings.
TX = 1210; TB = int(GY(TX))
from PIL import ImageDraw as _ID
RT = Image.new('RGBA', (W * SS, H * SS), (0, 0, 0, 0)); dt = _ID.Draw(RT)
rt = np.random.default_rng(17)
segs, tips = [], []
def grow(x, y, ang, length, width, depth, kind='live'):
    """a limb as a wandering run of short segments; children split off it"""
    n = max(3, int(length / 14)); a_ = ang
    for i in range(n):
        a_ += rt.normal(0, 0.15) - 0.10 * math.sin(a_ + math.pi / 2)            # wander, and lean a little toward upright
        w = width * (1 - 0.55 * i / n)
        nx, ny = x + math.cos(a_) * length / n, y + math.sin(a_) * length / n
        segs.append((x, y, nx, ny, w, kind)); x, y = nx, ny
        if depth > 0 and i > n * 0.35 and rt.random() < 0.22:
            grow(x, y, a_ + rt.choice([-1, 1]) * rt.uniform(0.5, 1.0), length * rt.uniform(0.35, 0.55), w * 0.6, depth - 1, kind)
    if kind == 'live': tips.append((x, y, depth))
    if depth > 0 and kind == 'live':
        for d_ in (-1, 1): grow(x, y, a_ + d_ * rt.uniform(0.35, 0.8), length * 0.42, w * 0.7, depth - 1, kind)
UP = -math.pi / 2
# the trunk: three stems twisting out of one root
for a0, L, w0 in ((UP - 0.22, 280, 28), (UP + 0.04, 340, 32), (UP + 0.34, 220, 22)):
    grow(TX + rt.normal(0, 6), TB - 30, a0, L, w0, 2)
grow(TX - 20, TB - 230, UP - 0.85, 170, 6, 0, kind='snag')                       # the dead, silver snag
# the singing branch: bare at its end, reaching right toward the map
SING = [(TX + 14, TB - 150), (TX + 70, TB - 215), (TX + 150, TB - 262), (TX + 235, TB - 300), (TX + 300, TB - 330), (TX + 352, TB - 350), (TX + 392, TB - 360)]
for (ax, ay), (bx_, by_), k in zip(SING[:-1], SING[1:], range(len(SING))):
    segs.append((ax, ay, bx_, by_, 15 * (1 - k / len(SING)) + 3, 'live'))
for t_ in (0.25, 0.45, 0.6):                                                     # tufts along its inner part only
    k = int(t_ * (len(SING) - 1)); tips.append((SING[k][0] + 10, SING[k][1] - 16, 1))
# roots flaring into the slope, tapering as they go under
for dx, ln in ((-1, 46), (-1, 26), (1, 34), (1, 54)):
    segs.append((TX + dx * 4, TB - 22, TX + dx * ln * 0.6, TB - 2, 18, 'root')); segs.append((TX + dx * ln * 0.6, TB - 2, TX + dx * ln, TB + 10, 7, 'root'))
BARK = {'live': (48, 36, 34), 'snag': (84, 80, 88), 'root': (42, 32, 30)}
for x1, y1, x2, y2, w, kind in segs:
    col_ = tuple(int(v * rt.uniform(0.85, 1.15)) for v in BARK[kind]) + (255,)
    dt.line([(x1 * SS, y1 * SS), (x2 * SS, y2 * SS)], fill=col_, width=max(2, int(w * SS)))
    r_ = w * SS / 2; dt.ellipse([x2 * SS - r_, y2 * SS - r_, x2 * SS + r_, y2 * SS + r_], fill=col_)
    if w > 9 and kind == 'live':                                               # shredded bark: long pale strands
        for _ in range(int(w / 5)):
            o = rt.uniform(-w / 2.4, w / 2.4); dx, dy = x2 - x1, y2 - y1; L_ = math.hypot(dx, dy) + 1e-6; nx_, ny_ = -dy / L_, dx / L_
            dt.line([((x1 + nx_ * o) * SS, (y1 + ny_ * o) * SS), ((x2 + nx_ * o) * SS, (y2 + ny_ * o) * SS)], fill=(78, 64, 60, 255), width=SS)
trunk_rgba = np.asarray(RT.resize((W, H), Image.LANCZOS), np.float32) / 255
# foliage: tufts at the tips, each a dense cluster of small scale-leaf sprays, lit from the map's side (upper right)
RF = Image.new('RGBA', (W * SS, H * SS), (0, 0, 0, 0)); df = _ID.Draw(RF)
TUFT = [(14, 30, 34), (20, 40, 44), (27, 50, 54), (36, 62, 66)]
LIT = (70, 98, 106)
for x, y, depth in tips:
    if (x - SING[-1][0]) ** 2 + (y - SING[-1][1]) ** 2 < 130 ** 2: continue     # keep the bird's perch bare
    R_ = rt.uniform(18, 30) * (1.0 if depth < 1 else 1.2)
    for _ in range(int(R_ * 5.5)):
        a_ = rt.uniform(0, 2 * math.pi); q = rt.uniform(0, 1) ** 0.55
        px, py = x + q * R_ * 1.35 * math.cos(a_), y + q * R_ * 0.75 * math.sin(a_) - R_ * 0.25
        lit = max(0.0, (math.cos(a_ - (-0.6)) * q))                         # the upper-right rim catches the light
        base = TUFT[min(3, int(rt.uniform(0, 3.2)))]
        colr = tuple(int(b_ * (1 - 0.6 * lit) + l_ * 0.6 * lit) for b_, l_ in zip(base, LIT))
        rr = rt.uniform(2.5, 7.5); ang = rt.uniform(0, math.pi)
        pts = [(px + rr * math.cos(ang + k * math.pi / 3) * (1.6 if k % 3 == 0 else 0.7), py + rr * math.sin(ang + k * math.pi / 3) * (1.6 if k % 3 == 0 else 0.7)) for k in range(6)]
        df.polygon([(u * SS, v * SS) for u, v in pts], fill=colr + (255,))
    for _ in range(rt.integers(0, 4)):                                         # a few dusty-blue berries
        bx_, by_ = x + rt.normal(0, R_ * 0.5), y + rt.normal(0, R_ * 0.3) - R_ * 0.2
        df.ellipse([(bx_ - 2.2) * SS, (by_ - 2.2) * SS, (bx_ + 2.2) * SS, (by_ + 2.2) * SS], fill=(92, 106, 140, 255))
fol_rgba = np.asarray(RF.resize((W, H), Image.LANCZOS), np.float32) / 255
tm, fm = trunk_rgba[..., 3], fol_rgba[..., 3]
c = c * (1 - tm[..., None]) + trunk_rgba[..., :3] * tm[..., None]
c = c * (1 - fm[..., None]) + fol_rgba[..., :3] * fm[..., None]

# ---------------- the bird: a western bluebird on the bare tip of the branch, head up, beak open, singing toward the map
PX, PY = SING[-2][0] + 18, SING[-2][1] - 6                                     # where its feet grip the twig
RB = Image.new('RGBA', (W * SS, H * SS), (0, 0, 0, 0)); db = _ID.Draw(RB)
S2 = 1.45                                                                      # bird scale: about 120 px from tail to beak
def T_(pts, ang=-0.42, ox=PX, oy=PY - 40 * S2):
    ca, sa = math.cos(ang), math.sin(ang)
    return [((ox + (x * ca - y * sa) * S2) * SS, (oy + (x * sa + y * ca) * S2) * SS) for x, y in pts]
def ell(cx, cy, rx, ry, n=36): return [(cx + rx * math.cos(2 * math.pi * k / n), cy + ry * math.sin(2 * math.pi * k / n)) for k in range(n)]
BACK, BREAST, BELLY, BILL, DARK = (52, 74, 140), (176, 96, 58), (170, 160, 150), (40, 34, 32), (30, 40, 78)
db.polygon(T_([(-30, 4), (-68, 20), (-72, 13), (-66, 6), (-34, -6)]), fill=BACK + (255,))                  # tail
db.polygon(T_([(-60, 17), (-72, 13), (-70, 9)]), fill=DARK + (255,))
db.polygon(T_(ell(-4, 2, 31, 19)), fill=BACK + (255,))                                                      # body
db.polygon(T_([(8, -10), (26, -6), (30, 6), (20, 18), (2, 20), (-8, 12)]), fill=BREAST + (255,))           # rusty breast, throat puffed with song
db.polygon(T_([(-6, 14), (10, 19), (-4, 21), (-20, 16)]), fill=BELLY + (255,))
db.polygon(T_([(-26, -6), (4, -10), (12, -2), (-2, 8), (-30, 6)]), fill=DARK + (255,))                    # folded wing
for k in range(4): db.line(T_([(-28 + 6 * k, 3 + k), (-6 + 4 * k, -2 + k)]), fill=(72, 96, 168, 255), width=SS)   # feather edges
db.polygon(T_(ell(24, -14, 13, 12)), fill=BACK + (255,))                                                    # head
db.polygon(T_([(33, -20), (50, -27), (36, -14)]), fill=BILL + (255,))                                      # upper bill
db.polygon(T_([(34, -11), (48, -12), (34, -7)]), fill=BILL + (255,))                                       # lower bill, open
ex, ey = T_([(29, -17)])[0]; db.ellipse([ex - 2.6 * SS, ey - 2.6 * SS, ex + 2.6 * SS, ey + 2.6 * SS], fill=(10, 10, 12, 255))
db.ellipse([ex - 0.6 * SS + SS, ey - 0.6 * SS - SS, ex + 0.6 * SS + SS, ey + 0.6 * SS - SS], fill=(230, 220, 210, 255))   # a glint in the eye
for fx in (-6, 4):                                                                                           # legs and toes gripping the twig
    a0 = T_([(fx, 18)])[0]; db.line([a0, (a0[0] + 2 * SS, PY * SS)], fill=BILL + (255,), width=2 * SS)
    db.line([(a0[0] - 5 * SS, PY * SS + SS), (a0[0] + 8 * SS, PY * SS + SS)], fill=BILL + (255,), width=2 * SS)
bird_rgba = np.asarray(RB.resize((W, H), Image.LANCZOS), np.float32) / 255
bm = bird_rgba[..., 3]
dim = 0.55                                                                     # dusk: the bird's colours, dimmed
c = c * (1 - bm[..., None]) + bird_rgba[..., :3] * dim * bm[..., None]
BEAK = tuple(v / SS for v in T_([(50, -20)])[0])

# ---------------- the man: middle-aged, bearded, in a woven serape, looking up at the bird
MX0, MH = 830, 500; MY1 = int(GY(MX0)) + 4
def rot(pts, deg, piv):
    t = math.radians(deg); px0, py0 = piv
    return [(px0 + (x - px0) * math.cos(t) - (y - py0) * math.sin(t), py0 + (x - px0) * math.sin(t) + (y - py0) * math.cos(t)) for x, y in pts]
U = lambda pts: [((MX0 + x * MH) * SS, (MY1 - MH + y * MH) * SS) for x, y in pts]
TILT, PIV = -16, (0.0, 0.16)
head = rot([(-0.055, 0.060), (-0.052, 0.030), (-0.036, 0.008), (-0.012, -0.002), (0.016, 0.000), (0.040, 0.012), (0.056, 0.030), (0.062, 0.046),
            (0.059, 0.054), (0.066, 0.060), (0.080, 0.077), (0.081, 0.081), (0.068, 0.084), (0.070, 0.091), (0.068, 0.097), (0.060, 0.104),
            (0.040, 0.118), (0.020, 0.150), (0.024, 0.172), (-0.034, 0.172), (-0.036, 0.140), (-0.046, 0.110), (-0.056, 0.085)], TILT, PIV)
hair = rot([(-0.060, 0.100), (-0.060, 0.050), (-0.052, 0.020), (-0.036, 0.000), (-0.010, -0.010), (0.020, -0.007), (0.046, 0.008), (0.060, 0.030),
            (0.052, 0.030), (0.030, 0.020), (0.008, 0.024), (-0.006, 0.040), (-0.014, 0.060), (-0.024, 0.084), (-0.036, 0.110), (-0.052, 0.114)], TILT, PIV)
beard = rot([(-0.010, 0.064), (0.004, 0.072), (0.020, 0.086), (0.044, 0.094), (0.062, 0.090), (0.072, 0.093), (0.078, 0.106), (0.076, 0.122),
             (0.068, 0.140), (0.054, 0.156), (0.034, 0.166), (0.014, 0.164), (-0.004, 0.150), (-0.016, 0.126), (-0.020, 0.096)], TILT, PIV)
serape = [(-0.030, 0.165), (0.030, 0.168), (0.070, 0.186), (0.098, 0.230), (0.112, 0.300), (0.118, 0.400), (0.122, 0.500), (0.104, 0.512),
          (0.040, 0.520), (-0.030, 0.522), (-0.090, 0.514), (-0.104, 0.500), (-0.100, 0.400), (-0.092, 0.300), (-0.080, 0.226), (-0.060, 0.186)]
legs = [(-0.066, 0.505), (-0.070, 0.600), (-0.062, 0.720), (-0.056, 0.800), (-0.050, 0.930), (-0.058, 0.972), (-0.070, 0.990), (-0.066, 1.000),
        (0.010, 1.000), (0.006, 0.966), (-0.006, 0.900), (0.000, 0.790), (0.008, 0.700), (0.018, 0.790), (0.030, 0.900), (0.034, 0.960), (0.036, 0.982), (0.104, 1.000), (0.108, 0.988),
        (0.094, 0.976), (0.062, 0.958), (0.058, 0.900), (0.064, 0.780), (0.070, 0.700), (0.074, 0.600), (0.070, 0.505)]
hand = [(0.104, 0.440), (0.128, 0.452), (0.134, 0.470), (0.124, 0.486), (0.106, 0.480)]
mk = lambda pts: mask(lambda dr, s: dr.polygon(U(pts), fill=255))
lw, sm, hm, hrm, bdm, hdm = mk(legs), mk(serape), mk(head), mk(hair), mk(beard), mk(hand)
c = over(c, lw, (20, 18, 22)); c = over(c, hdm, (34, 26, 24))
# the loom: a serape's bands and stepped diamonds, dimmed by dusk; a fringe at the hem
py_, px_ = np.mgrid[0:H, 0:W].astype(np.float32)
v = (py_ - (MY1 - MH)) / MH; u = (px_ - MX0) / MH
bandv = np.floor(v * 90) % 9
weave = np.full((H, W, 3), [0.24, 0.12, 0.09], np.float32)
weave[bandv == 2] = [0.48, 0.32, 0.14]; weave[bandv == 4] = [0.20, 0.22, 0.30]; weave[bandv == 5] = [0.52, 0.46, 0.34]; weave[bandv == 7] = [0.42, 0.18, 0.12]
mid_ = ((v > 0.30) & (v < 0.40))
dmd = (np.abs(((u * 26) % 2) - 1) + np.abs(((v * 26) % 2) - 1)) < 0.62
weave[mid_] = [0.18, 0.11, 0.08]; weave[mid_ & dmd] = [0.56, 0.44, 0.28]
weave *= (0.86 + 0.14 * (((px_ + py_) % 4) < 2))[..., None]
shade = np.clip(0.5 + 0.9 * (u - 0.0), 0.45, 1.0)[..., None]                       # lit from the map's side
c = c * (1 - sm[..., None]) + weave * 0.45 * shade * sm[..., None]
fringe = mask(lambda dr, s: [dr.line([((MX0 + x * MH) * s, (MY1 - MH + 0.51 * MH) * s), ((MX0 + (x - 0.004) * MH) * s, (MY1 - MH + 0.54 * MH) * s)], fill=255, width=2 * s)
                              for x in np.arange(-0.098, 0.12, 0.009)])
c = over(c, fringe * (1 - sm), (86, 70, 52), 0.85)
c = over(c, hm, (40, 30, 28))
c = over(c, hrm, (18, 15, 15))
c = over(c, bdm, (50, 45, 44)); c = over(c, bdm * blur(np.clip((rng.random((H, W)) - 0.6) * 3, 0, 1), 0.8), (92, 88, 86), 0.35)   # a little grey in it
ear = rot([(-0.012, 0.068)], TILT, PIV)[0]; ec = (MX0 + ear[0] * MH, MY1 - MH + ear[1] * MH)
c = over(c, mask(lambda dr, s: dr.ellipse([(ec[0] - 6) * s, (ec[1] - 9) * s, (ec[0] + 6) * s, (ec[1] + 9) * s], fill=255)), (50, 37, 34))
sil = np.clip(lw + sm + hm + hrm + bdm + hdm + fringe, 0, 1)

# rim light: edges that face the map catch its glow; edges that face the horizon catch the afterglow
for m_ in (sil, tm * (1 - fm), fm, bm):
    right = np.clip(m_ - np.roll(m_, -3, axis=1), 0, 1); topr = np.clip(m_ - np.roll(np.roll(m_, -2, axis=1), 2, axis=0), 0, 1)
    c += (right * 0.35 + topr * 0.25)[..., None] * np.array([0.55, 0.45, 0.85]) * 0.6

edge_b = np.clip(bm - blur(bm, 1.5) * 0.6, 0, 1) * np.exp(-(((np.mgrid[0:H, 0:W][1] - BEAK[0]) ** 2 + (np.mgrid[0:H, 0:W][0] - BEAK[1]) ** 2) / (2 * 60.0 ** 2)))
c += edge_b[..., None] * np.array([1.0, 0.85, 0.6]) * 0.9                    # the song's own light on its throat and bill

# ---------------- the song: from the beak to the map's first moment
def bez(p0, p1, p2, p3, t):
    t = t[:, None]; return (1 - t) ** 3 * np.array(p0) + 3 * (1 - t) ** 2 * t * np.array(p1) + 3 * (1 - t) * t ** 2 * np.array(p2) + t ** 3 * np.array(p3)
P0, P3 = BEAK, BOT
P1, P2 = (BEAK[0] + 220, BEAK[1] - 230), (BOT[0] - 360, BOT[1] + 150)
song = np.zeros_like(c)
mcols = np.array([[1.0, 0.25, 0.25], [0.25, 1.0, 0.35], [0.3, 0.45, 1.0]])
for i in range(9000):
    t = rng.uniform(0, 1) ** 0.9
    p = bez(P0, P1, P2, P3, np.array([t]))[0]
    spread = 4 + 46 * t ** 1.3
    q = p + rng.normal(0, spread, 2) * np.array([1, 0.8])
    xq, yq = int(q[0]), int(q[1])
    if not (1 < xq < W - 2 and 1 < yq < H - 2): continue
    warm = np.array([1.0, 0.86, 0.62])
    colr = warm * (1 - t) + mcols[rng.integers(3)] * t
    a = rng.uniform(0.15, 0.7) * (0.6 + 0.4 * (1 - t))
    song[yq, xq] += colr * a
    if rng.random() < 0.08: song[yq - 1:yq + 2, xq - 1:xq + 2] += colr * a * 0.4
line = mask(lambda dr, s: dr.line([(x_ * s, y_ * s) for x_, y_ in bez(P0, P1, P2, P3, np.linspace(0, 1, 200))], fill=255, width=3 * s))
song += blur(line, 3)[..., None] * np.array([1.0, 0.85, 0.65]) * 0.55
c += song + blur(song, 6) * 1.2 + blur(song, 22) * 0.8
c += blur(np.pad(np.zeros((1, 1)), 0) if False else np.zeros((H, W), np.float32), 1)[..., None]
# a few notes of light leaving the beak
for k, t in enumerate([0.03, 0.07, 0.12]):
    p = bez(P0, P1, P2, P3, np.array([t]))[0]; r_ = 3 + k
    g = np.exp(-(((px_ - p[0]) ** 2 + (py_ - p[1]) ** 2) / (2 * (r_ * 2.2) ** 2)))
    c += g[..., None] * np.array([1.0, 0.9, 0.7]) * 0.9

# ---------------- finish: a soft vignette and grain
vx = (px_ / W - 0.5) * 2; vy = (py_ / H - 0.5) * 2
c *= (1 - 0.28 * np.clip(vx ** 2 * 0.6 + vy ** 2 * 0.5, 0, 1))[..., None]
c += (rng.normal(0, 0.012, (H, W, 1))).astype(np.float32)
out = Image.fromarray((np.clip(c, 0, 1) ** (1 / 1.05) * 255).astype(np.uint8))
out.save('Seeing_Time_Fold_header.png', optimize=True)
out.resize((1500, 600), Image.LANCZOS).save('/tmp/header_small.png')
print('saved', out.size)
