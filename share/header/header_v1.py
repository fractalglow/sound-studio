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

# ---------------- the juniper: a Rocky Mountain juniper, twisted, with ragged blue-green masses
TX = 1210; TB = int(GY(TX))
def limb(dr, s, pts, w0, w1):
    for k, ((ax, ay), (bx, by)) in enumerate(zip(pts[:-1], pts[1:])):
        w = w0 + (w1 - w0) * (k + 1) / max(len(pts) - 1, 1)
        dr.line([(ax * s, ay * s), (bx * s, by * s)], fill=255, width=max(1, int(w * s))); dr.ellipse([(bx - w / 2) * s, (by - w / 2) * s, (bx + w / 2) * s, (by + w / 2) * s], fill=255)
def tree(dr, s):
    limb(dr, s, [(TX - 34, TB + 8), (TX - 20, TB - 60), (TX + 4, TB - 120)], 62, 40)
    limb(dr, s, [(TX + 4, TB - 120), (TX - 30, TB - 200), (TX - 10, TB - 280), (TX - 60, TB - 360), (TX - 40, TB - 450)], 30, 9)    # left leader
    limb(dr, s, [(TX + 4, TB - 120), (TX + 50, TB - 190), (TX + 40, TB - 250), (TX + 120, TB - 290), (TX + 220, TB - 320), (TX + 300, TB - 345), (TX + 334, TB - 356)], 26, 5)   # the singing branch
    limb(dr, s, [(TX - 14, TB - 70), (TX - 90, TB - 120), (TX - 160, TB - 150)], 16, 5)
    limb(dr, s, [(TX - 30, TB - 300), (TX - 130, TB - 330), (TX - 190, TB - 360)], 12, 4)
    for r_ in range(7): dr.line([((TX - 40 + r_ * 12) * s, (TB + 2) * s), ((TX - 90 + r_ * 26) * s, (TB + 20) * s)], fill=255, width=8 * s)
tm = mask(tree)
bark = blur(rng.random((H, W)).astype(np.float32), 0.8)
bark_lines = (np.sin((np.mgrid[0:H, 0:W][1] * 0.9 + np.mgrid[0:H, 0:W][0] * 0.25) + bark * 6) > 0.6).astype(np.float32)
LIMBS = [[(TX + 4, TB - 120), (TX - 30, TB - 200), (TX - 10, TB - 280), (TX - 60, TB - 360), (TX - 40, TB - 450)],
         [(TX + 40, TB - 250), (TX + 120, TB - 290), (TX + 200, TB - 316), (TX + 236, TB - 326)],
         [(TX - 14, TB - 70), (TX - 90, TB - 120), (TX - 160, TB - 150)], [(TX - 30, TB - 300), (TX - 130, TB - 330), (TX - 190, TB - 360)]]
CL = []
r9 = np.random.default_rng(9)
for L in LIMBS:
    pts = np.array(L, float); seg = np.cumsum(np.r_[0, np.hypot(*np.diff(pts, axis=0).T)])
    for _ in range(70):
        d_ = r9.uniform(0.25, 1.05) * seg[-1]; d_ = min(d_, seg[-1])
        k = min(np.searchsorted(seg, d_) - 1, len(pts) - 2); k = max(k, 0); f_ = (d_ - seg[k]) / max(seg[k + 1] - seg[k], 1)
        p = pts[k] + f_ * (pts[k + 1] - pts[k])
        up = r9.uniform(-48, 14); side = r9.normal(0, 24)
        CL.append((p[0] + side, p[1] + up, r9.uniform(10, 26)))
CL.append((TX - 40, TB - 470, 34))
bx0, bx1, by0, by1 = TX - 330, TX + 380, TB - 580, TB - 60
Yb, Xb = np.mgrid[by0:by1, bx0:bx1].astype(np.float32)
F = np.zeros_like(Xb)
for gx_, gy_, sg in CL:
    F += np.exp(-(((Xb - gx_) / (sg * 1.35)) ** 2 + ((Yb - gy_) / sg) ** 2))
nz = sum(blur(rng.random((by1 - by0, bx1 - bx0)).astype(np.float32), r_) * w_ for r_, w_ in ((1.0, 1.6), (2.5, 1.0), (6, 0.7)))
nz = (nz - nz.mean()) / nz.std()
fl = np.clip((F + 0.45 * nz - 0.70) / 0.08, 0, 1) * np.clip((F - 0.18) / 0.2, 0, 1)
fm = np.zeros((H, W), np.float32); fm[by0:by1, bx0:bx1] = fl
c = over(c, tm, (30, 23, 24)); c = over(c, tm * bark_lines, (52, 42, 44), 0.5)
c = over(c, fm, (17, 34, 38))
clump = np.zeros((H, W), np.float32); clump[by0:by1, bx0:bx1] = np.clip((nz - 0.9) / 0.8, 0, 1) * np.clip((F - 1.0) / 0.8, 0, 1)
c = over(c, clump * fm, (40, 64, 70), 0.5)                                 # lit tufts of scale-leaves
for _ in range(70):                                                         # juniper berries, dusty blue, few
    gx_, gy_, sg = CL[rng.integers(len(CL))]; px, py = int(gx_ + rng.normal(0, sg)), int(gy_ + rng.normal(0, sg * 0.6))
    if 0 < py < H - 1 and 0 < px < W - 1 and fm[py, px] > 0.9: c[py, px] = c[py, px] * 0.4 + np.array([0.34, 0.40, 0.56]) * 0.6

# ---------------- the bird, on the end of the branch, singing up toward the map
BX, BY = TX + 330, TB - 360
def bird(dr, s):
    P = lambda pts: [((BX + x) * s, (BY + y) * s) for x, y in pts]
    dr.polygon(P([(-34, 6), (-58, 18), (-55, 10), (-30, -2)]), fill=255)                      # tail
    dr.ellipse([(BX - 34) * s, (BY - 24) * s, (BX + 10) * s, (BY + 8) * s], fill=255)          # body
    dr.ellipse([(BX - 2) * s, (BY - 40) * s, (BX + 20) * s, (BY - 18) * s], fill=255)           # head, lifted
    dr.polygon(P([(16, -34), (34, -44), (19, -29)]), fill=255)                                  # upper beak, open
    dr.polygon(P([(18, -27), (33, -30), (17, -23)]), fill=255)                                  # lower beak
    dr.line([((BX - 10) * s, (BY + 6) * s), ((BX - 8) * s, (BY + 14) * s)], fill=255, width=2 * s)
    dr.line([((BX - 2) * s, (BY + 6) * s), ((BX) * s, (BY + 14) * s)], fill=255, width=2 * s)
bm = mask(bird); c = over(c, bm, (18, 16, 22))
BEAK = (BX + 36, BY - 38)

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
