"""What Returns: the video. Each movement draws its own record as it sounds, from the same data the score reads
(data/records.json, data/commons_world.json, data/gridphase.json) and the times of the score's own events.
  The seal: ten marks round a ring, scrambled; each guess places them again; at the end they find their places.
  I. The Breath: the Keeling curve drawn month by month; a circle breathes with the season; the held tone's rise is a
     thin line climbing at the right.
  II. The Sun's Eleven: each year a dot on a turning ring, one turn per cycle (minimum to minimum), out from the centre
     as the count; the ring of cycles builds up as the music goes.
  III. The Child: the anomaly as a wandering line, the 2-7 year band as a smooth line under it, the season as a small
     clock.
  IV. The Commons: the stock as a pool, ten agents round it, each take a line from the pool (the defector red);
     droughts flash; the second time the colours turn (the failure frame).
  V. Off the Grid: the half-second grid as vertical lines, the phrase's notes where they fall, the halo as bright as
     the measured affinity; the knowing voice a pale dot half a beat ahead.
  VI. Deep Time: the ice-core temperature as a landscape drawn from the deep past to now, warm times glowing; the
     bristlecone's rings growing; then the seal.
Everything drawn is data or the score's own timing; colours, shapes and layout are choices.
usage: python3 returns.py still T out.png | python3 returns.py frames F0 F1 (raw bgr24 to stdout)"""
import json, sys, os, math, subprocess
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
from scipy.io import wavfile

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROOT = os.path.dirname(os.path.dirname(HERE))
PASS = os.environ.get('WR_PASS', 'pass1')
W, H, FPS = 1280, 720, 30
S = json.load(open(f'{HERE}/{PASS}.score.json'))
REC = json.load(open(f'{HERE}/data/records.json'))
CW = json.load(open(f'{HERE}/data/commons_world.json'))['visible']
GP = json.load(open(f'{HERE}/data/gridphase.json'))['curve']
EV = json.loads(subprocess.check_output(['node', '-e', "const {expandScore}=require('./models/score.js');"
    f"const S=require('./pieces/what-returns/{PASS}.score.json');console.log(JSON.stringify(expandScore(S,()=>{{}})))"], cwd=ROOT))
sr, x = wavfile.read(f'{HERE}/{PASS}.wav'); LENGTH = len(x) / sr; NF = int(LENGTH * FPS)
mono = x.astype(np.float32).mean(1) / 32768; hop = sr // FPS
rms = np.sqrt(np.array([np.mean(mono[i * hop:(i + 1) * hop] ** 2) + 1e-12 for i in range(NF + 1)]))
ENV = np.convolve(np.clip((20 * np.log10(rms) + 50) / 32, 0, 1), np.ones(7) / 7, mode='same')
MK = {m['label']: m['t'] for m in S['marks']}
ML = sorted(S['marks'], key=lambda m: m['t'])
def mt(label): return MK[label]
def nxt(label):
    ts = [m['t'] for m in ML]; i = ts.index(MK[label]); return ts[i + 1] if i + 1 < len(ts) else LENGTH
def between(a, b, f=None, src=None):
    return sorted([e for e in EV if a - 0.01 <= e['t'] < b - 0.01 and (f is None or e.get('fam') == f) and (src is None or e.get('src') == src)], key=lambda e: e['t'])

# ---- times from the score's own events
I0, I1 = mt('I. The Breath'), nxt('I. The Breath')
CO2_T = [e['t'] for e in between(I0, I1, 'g2')]                     # one per month, 1959-01 .. 2025-12
d = REC['co2']; i59 = d['dates'].index('1959-01')
CO2 = np.array(d['ppm'][i59:i59 + len(CO2_T)]); CO2TR = np.array(d['trend'][i59:i59 + len(CO2_T)], dtype=float)
II0, II1 = mt("II. The Sun's Eleven"), nxt("II. The Sun's Eleven")
SUN_T = [e['t'] for e in between(II0, II1, 'piano')][:len(REC['sun']['n'])]
SUN = np.array(REC['sun']['n'])
mins = []
for i in range(2, len(SUN) - 2):
    w = SUN[max(0, i - 5):i + 6]
    if SUN[i] == w.min() and (not mins or i - mins[-1] > 5): mins.append(i)
edges = [0] + mins + [len(SUN)]
SUN_PH = np.zeros(len(SUN)); SUN_CY = np.zeros(len(SUN), int)
for k in range(len(edges) - 1):
    a, b = edges[k], edges[k + 1]
    for i in range(a, b): SUN_PH[i] = (i - a) / (b - a); SUN_CY[i] = k
III0, III1 = mt('III. The Child'), nxt('III. The Child')
NINO_T = [e['t'] for e in between(III0, III1, 'g2')][:len(REC['elnino']['anom'])]
AN = np.array(REC['elnino']['anom']); CLIM = np.array(REC['elnino']['clim'])
Fq = np.fft.rfft(AN - AN.mean()); fr = np.fft.rfftfreq(len(AN), 1 / 12); BAND = np.fft.irfft(Fq * ((fr >= 1 / 7) & (fr <= 1 / 2)), len(AN))
IV0, IVb, IV1 = mt('IV. The Commons'), mt('IV. The Commons (as failure)'), nxt('IV. The Commons (as failure)')
ROUND_T = [[e['t'] for e in between(IV0, IVb, 'cello')], [e['t'] for e in between(IVb, IV1, 'cello')]]
V0, V1 = mt('V. Off the Grid'), nxt('V. Off the Grid')
VG1 = between(V0, V1, 'g1'); VFL = []
for e in between(V0, V1, 'flute'):
    tt = e['t']
    for tok in e['notes'].split():
        n, dd = tok.split(':'); VFL.append({'t': tt, 'note': n}); tt += float(dd) * 60 / e['bpm']
VI0, VIb, SO = mt('VI. Deep Time'), mt('VI. The bristlecone'), mt('The seal opens')
ICE = np.array(REC['ice']['dT']); ICE_T = np.linspace(VI0, VI0 + (VIb - VI0) * (len(ICE) / 2) / (len(ICE) / 2 + 1), len(ICE), endpoint=False)
TREE = np.array(REC['tree']['w']); DEC = np.array([TREE[i:i + 10].mean() for i in range(0, len(TREE) - 9, 10)])
DROPS = [e['t'] for e in between(VIb, SO, 'drops')]
GUESS = [e for e in EV if e.get('patch') == 'bell' and e['t'] < SO and any(abs(e['t'] - g) < 30 for g in [I1, II1, III1, IV1, V1]) and e['t'] > I0 + 60 and (e['t'] > I1 - 8)]

# ---- drawing helpers
FONT = lambda s, it=False: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSerif' + ('-Italic' if it else '') + '.ttf', s)
_TX = {}
def text(items):
    k = json.dumps(items)
    if k not in _TX:
        im = Image.new('L', (W, H), 0); dr = ImageDraw.Draw(im)
        for s, size, x0, y0, it in items:
            f = FONT(size, it); w = dr.textlength(s, font=f); dr.text(((W - w) / 2 if x0 is None else x0, y0), s, fill=255, font=f)
        _TX[k] = np.asarray(im, np.float32)[:, :, None] / 255.0
    return _TX[k]
def MIDI(n):
    m = __import__('re').match(r'^([A-G])(#?)(-?\d)$', n)
    return 12 * (int(m.group(3)) + 1) + {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}[m.group(1)] + (1 if m.group(2) else 0)
def sm(u): u = min(max(u, 0.0), 1.0); return u * u * (3 - 2 * u)
def win(t, a, b, fi=1.5, fo=1.5): return sm((t - a) / fi) * sm((b - t) / fo)
def C(rgb, k=1.0): return (rgb[2] * k, rgb[1] * k, rgb[0] * k)
BGTOP, BGBOT = np.array([10, 12, 26], np.float32), np.array([20, 16, 30], np.float32)
yy = np.linspace(0, 1, H, dtype=np.float32)[:, None, None]
BG = (BGTOP * (1 - yy) + BGBOT * yy) * np.ones((1, W, 1), np.float32); BG = BG[:, :, ::-1].copy()
SEAL_POS = None
def seal_ring(img, glow, cx, cy, r, places, k, col=(235, 215, 160)):
    for j, a in enumerate(places):
        x0, y0 = int(cx + r * math.cos(a)), int(cy + r * math.sin(a))
        cv2.circle(img, (x0, y0), 4, C(col, k), -1, cv2.LINE_AA); cv2.circle(glow, (x0 // 4, y0 // 4), 2, C(col, 60 * k), -1, cv2.LINE_AA)
TRUE = [-math.pi / 2 + 2 * math.pi * j / 10 for j in range(10)]
SCR = [TRUE[p] for p in [3, 7, 1, 9, 5, 0, 8, 2, 6, 4]]

def frame(t):
    fi = min(int(t * FPS), NF); env = ENV[fi]
    img = BG.copy(); glow = np.zeros((H // 4, W // 4, 3), np.float32)
    items = []
    # ---- the seal, scrambled at the start, its places guessed at each movement's end, true at the end
    if t < I0 + 2:
        k = win(t, 0.5, I0 + 2, 2, 2); seal_ring(img, glow, W // 2, H // 2, 200, SCR, k)
        items.append(('What Returns', 44, None, 300, False, k)); items.append(('the seal', 20, None, 360, True, k))
    for j, g0 in enumerate([I1, II1, III1, IV1, V1]):
        k = win(t, g0 - 0.5, g0 + 7, 1, 2)
        if k > 0:
            frac = [0.0, 0.3, 0.6, 0.75, 0.9][j]
            places = [s + (tt - s) * frac for s, tt in zip(SCR, TRUE)]
            seal_ring(img, glow, W // 2, H // 2, 120, places, k * 0.9)
            items.append((['a first guess', 'a second guess', 'a third guess', 'a fourth guess', 'a fifth guess'][j], 18, None, 610, True, k))
    # ---- I. The Breath
    if I0 - 1 < t < I1 + 1:
        k = win(t, I0 - 1, I1 + 1, 2, 2); n = int(np.searchsorted(CO2_T, t))
        x0, x1, y0, y1 = 140, 1140, 560, 160; lo, hi = 310, 435
        if n > 1:
            xs = x0 + (x1 - x0) * np.arange(n) / (len(CO2_T) - 1); ys = y0 + (y1 - y0) * (CO2[:n] - lo) / (hi - lo)
            cv2.polylines(img, [np.stack([xs, ys], 1).astype(np.int32)], False, C((120, 200, 230), k), 1, cv2.LINE_AA)
            cv2.polylines(glow, [(np.stack([xs, ys], 1) / 4).astype(np.int32)], False, C((90, 170, 220), 25 * k), 1, cv2.LINE_AA)
            s = CO2[n - 1] - CO2TR[n - 1]; R0 = 40 + 9 * s
            cx, cy = int(xs[-1]), int(ys[-1])
            cv2.circle(img, (cx, cy), int(max(6, R0)), C((170, 220, 240), 0.5 * k), 1, cv2.LINE_AA)
            cv2.circle(glow, (cx // 4, cy // 4), int(max(2, R0 / 4)), C((120, 200, 240), 50 * k), -1, cv2.LINE_AA)
            rise = CO2TR[n - 1] - CO2TR[0]
            cv2.line(img, (1190, 560), (1190, int(560 - 3.2 * rise)), C((240, 170, 120), k), 2, cv2.LINE_AA)
            items.append((f'{d["dates"][i59 + n - 1]}   {CO2[n - 1]:.1f} ppm', 16, 140, 600, False, k))
            items.append((f'the held tone +{rise:.0f} cents', 14, 1060, 590, True, k))
        items.append(('I. The Breath', 26, 140, 70, False, win(t, I0, I0 + 9, 1.5, 2)))
        items.append(('Mauna Loa CO2, every month 1959 to 2025', 16, 140, 108, True, win(t, I0, I0 + 9, 1.5, 2)))
    # ---- II. The Sun's Eleven
    if II0 - 1 < t < II1 + 1:
        k = win(t, II0 - 1, II1 + 1, 2, 2); n = int(np.searchsorted(SUN_T, t)); cx, cy = W // 2, H // 2 + 10
        for i in range(n):
            a = -math.pi / 2 + 2 * math.pi * SUN_PH[i]; r = 40 + 1.4 * SUN[i] + 1.2 * SUN_CY[i]
            age = SUN_T[n - 1] - SUN_T[i]; b = k * (0.25 + 0.75 * math.exp(-age / 6))
            col = (255, 200 - 0.4 * SUN[i], 110)
            px, py = int(cx + r * math.cos(a)), int(cy + r * math.sin(a))
            cv2.circle(img, (px, py), 2 if age > 2 else 4, C(col, b), -1, cv2.LINE_AA)
            if age < 3: cv2.circle(glow, (px // 4, py // 4), 3, C(col, 120 * b), -1, cv2.LINE_AA)
        cv2.circle(glow, (cx // 4, cy // 4), 6, C((255, 210, 140), 40 * k * env), -1, cv2.LINE_AA)
        if n: items.append((f'{REC["sun"]["year"][n - 1]}   {SUN[n - 1]:.0f} spots', 16, 140, 640, False, k))
        items.append(("II. The Sun's Eleven", 26, 140, 70, False, win(t, II0, II0 + 9, 1.5, 2)))
        items.append(('sunspots, every year 1700 to 2008; one turn a cycle', 16, 140, 108, True, win(t, II0, II0 + 9, 1.5, 2)))
    # ---- III. The Child
    if III0 - 1 < t < III1 + 1:
        k = win(t, III0 - 1, III1 + 1, 2, 2); n = int(np.searchsorted(NINO_T, t))
        x0, x1 = 120, 1160
        if n > 1:
            xs = x0 + (x1 - x0) * np.arange(n) / (len(NINO_T) - 1)
            ya = 360 - 55 * AN[:n]; yb = 520 - 55 * BAND[:n]
            cv2.polylines(img, [np.stack([xs, ya], 1).astype(np.int32)], False, C((240, 150, 120), k), 1, cv2.LINE_AA)
            cv2.polylines(img, [np.stack([xs, yb], 1).astype(np.int32)], False, C((140, 190, 255), k), 2, cv2.LINE_AA)
            cv2.polylines(glow, [(np.stack([xs, ya], 1) / 4).astype(np.int32)], False, C((240, 140, 110), 25 * k), 1, cv2.LINE_AA)
            m = (n - 1) % 12; a = -math.pi / 2 + 2 * math.pi * m / 12
            cv2.circle(img, (1180, 160), 34, C((200, 200, 210), 0.4 * k), 1, cv2.LINE_AA)
            cv2.line(img, (1180, 160), (int(1180 + 30 * math.cos(a)), int(160 + 30 * math.sin(a))), C((230, 230, 240), k), 2, cv2.LINE_AA)
            items.append((f'{1950 + (n - 1) // 12}', 16, 140, 640, False, k))
            items.append(('the anomaly', 14, 1040, 300, True, k)); items.append(('its 2-7 year band', 14, 1040, 470, True, k)); items.append(('the season', 14, 1140, 205, True, k))
        items.append(('III. The Child', 26, 140, 70, False, win(t, III0, III0 + 9, 1.5, 2)))
        items.append(('Nino 1+2 sea surface, every month 1950 to 2010', 16, 140, 108, True, win(t, III0, III0 + 9, 1.5, 2)))
    # ---- IV. The Commons
    for fr_, (a0, a1) in enumerate([(IV0, IVb), (IVb, IV1)]):
        if a0 - 1 < t < a1 + 0.5:
            k = win(t, a0 - 0.5, a1 + 0.5, 1.5, 1.5); RT = ROUND_T[fr_]; r = max(0, min(len(RT) - 1, int(np.searchsorted(RT, t)) - 1))
            st = CW['stock'][r]; cx, cy = W // 2, H // 2 + 20
            pool = (90, 170, 160) if fr_ == 0 else (110, 120, 190)
            cv2.circle(img, (cx, cy), int(30 + 160 * math.sqrt(st)), C(pool, 0.32 * k), -1, cv2.LINE_AA)
            cv2.circle(glow, (cx // 4, cy // 4), int((30 + 160 * math.sqrt(st)) / 4), C(pool, 10 * k), -1, cv2.LINE_AA)
            for i, tk in enumerate(CW['take'][r]):
                a = -math.pi / 2 + 2 * math.pi * i / 10; ax, ay = int(cx + 280 * math.cos(a)), int(cy + 250 * math.sin(a))
                isd = i in CW['defector']; col = (240, 90, 80) if isd else ((240, 220, 160) if fr_ == 0 else (180, 190, 240))
                cv2.line(img, (cx, cy), (ax, ay), C(col, k * min(1, 0.2 + tk / 22.5)), max(1, int(tk / 3)), cv2.LINE_AA)
                cv2.circle(img, (ax, ay), 9, C(col, k), -1, cv2.LINE_AA)
            if CW['drought'][r] and t - RT[r] < 1.2:
                img *= 1 + 0.4 * k * (1 - (t - RT[r]) / 1.2)
            items.append((f'round {r + 1}   stock {st * 100:.0f}% of capacity', 16, 140, 640, False, k))
            items.append((['IV. The Commons, framed as success', 'the same rounds, framed as failure'][fr_], 26, 140, 70, False, win(t, a0, a0 + 9, 1.5, 2)))
            items.append(('one world of Commons 2: ten agents, one defector (red)', 16, 140, 108, True, win(t, a0, a0 + 9, 1.5, 2)))
    # ---- V. Off the Grid
    if V0 - 1 < t < V1 + 0.5:
        k = win(t, V0 - 1, V1 + 0.5, 2, 1.5); span = 6.0; t0 = t - span / 2
        for g in np.arange(math.floor(t0 / 0.5) * 0.5, t0 + span, 0.5):
            xg = int((g - t0) / span * W); cv2.line(img, (xg, 200), (xg, 520), C((80, 90, 120), k), 1)
        for e in VG1:
            if t0 - 1 < e['t'] < t0 + span:
                xe = int((e['t'] - t0) / span * W); ye = int(1020 - 9 * MIDI(e['note']))
                b = k * (1 if e['t'] <= t else 0.35)
                cv2.circle(img, (xe, ye), 6, C((240, 220, 170), b), -1, cv2.LINE_AA)
        for e in VFL:
            if t0 - 1 < e['t'] < t0 + span:
                xe = int((e['t'] - t0) / span * W); cv2.circle(img, (xe, int(1020 - 9 * MIDI(e['note']) + 90)), 5, C((190, 220, 255), 0.7 * k), -1, cv2.LINE_AA)
        kk = max(0, min(len(GP) + 1, int((t - V0) / (7.5 * 60 / 90))))
        r = (GP + [[0, 1], [0, 1]])[min(kk, len(GP) + 1)][1]
        cv2.ellipse(glow, (W // 8, 360 // 4), (60, 22), 0, 0, 360, C((200, 210, 255), 22 * k * max(0, (r - 0.6) / 0.4)), -1, cv2.LINE_AA)
        phi = (GP + [[0, 1], [0, 1]])[min(kk, len(GP) + 1)][0]
        items.append((f'repeat {min(kk + 1, 12)}: {phi:.2f} s off the grid; the map hears it {r:.2f} the same', 16, 140, 640, False, k))
        items.append(('V. Off the Grid', 26, 140, 70, False, win(t, V0, V0 + 9, 1.5, 2)))
        items.append(('one year of the breath, repeated exactly; the flute knows it half a beat ahead', 16, 140, 108, True, win(t, V0, V0 + 9, 1.5, 2)))
    # ---- VI. Deep Time
    if VI0 - 1 < t < SO + 1:
        k = win(t, VI0 - 1, SO + 2, 2, 2); n = int(np.searchsorted(ICE_T, t)); x0, x1 = 100, 1180
        if n > 1:
            xs = x0 + (x1 - x0) * np.arange(n) / (len(ICE) - 1); ys = 470 - 18 * ICE[:n]
            poly = np.concatenate([np.stack([xs, ys], 1), [[xs[-1], 620], [xs[0], 620]]]).astype(np.int32)
            cv2.fillPoly(img, [poly], C((30, 40, 70), k), cv2.LINE_AA)
            cv2.polylines(img, [np.stack([xs, ys], 1).astype(np.int32)], False, C((150, 190, 230), k), 1, cv2.LINE_AA)
            for i in range(n):
                if ICE[i] > 0: cv2.circle(glow, (int(xs[i]) // 4, int(ys[i]) // 4), 2, C((255, 190, 110), 60 * k), -1, cv2.LINE_AA)
            age = REC['ice']['ageBP'][n - 1]
            items.append((f'{age // 1000:,} thousand years ago   {ICE[n - 1]:+.1f} C from today', 16, 140, 650, False, k * win(t, VI0, VIb, 1, 1)))
        if t > VIb:
            m = int(np.searchsorted(DROPS, t)); kk = win(t, VIb - 0.5, SO + 1.5, 1, 1.5)
            for j in range(0, m, 4):
                cv2.circle(img, (W // 2, 300), 6 + j // 4, C((200, 160, 110), kk * (0.3 + 0.5 * DEC[min(j, len(DEC) - 1)] / DEC.max())), 1, cv2.LINE_AA)
            yr = -6000 + 10 * m
            items.append((f'bristlecone pine, {abs(yr)} {"BCE" if yr < 0 else "CE"}', 16, 140, 650, False, kk))
        items.append(('VI. Deep Time', 26, 140, 70, False, win(t, VI0, VI0 + 9, 1.5, 2)))
        items.append(('EPICA Dome C, 800,000 years of Antarctic temperature; then 7,980 tree rings', 16, 140, 108, True, win(t, VI0, VI0 + 9, 1.5, 2)))
    # ---- the seal opens
    if t > SO - 1:
        k = win(t, SO - 1, LENGTH + 5, 2, 1)
        seal_ring(img, glow, W // 2, H // 2, 200, TRUE, k)
        cv2.circle(glow, (W // 8, H // 8), 30, C((255, 220, 160), 12 * k * env), -1, cv2.LINE_AA)
        items.append(('the seal opens', 22, None, 600, True, win(t, SO, SO + 10, 2, 2)))
        items.append(('What Returns', 40, None, 300, False, win(t, LENGTH - 12, LENGTH + 5, 2, 1)))
        items.append(('Claude (Opus 5.5), with Colin  ·  Affinity Time Sound Studio', 18, None, 360, True, win(t, LENGTH - 12, LENGTH + 5, 2, 1)))
    glow = cv2.GaussianBlur(glow, (0, 0), 3.0)
    img += cv2.resize(glow, (W, H), interpolation=cv2.INTER_LINEAR) * 0.03
    for s, size, x0, y0, it, a in items:
        if a > 0.01:
            m = text([(s, size, x0, y0, it)]); img = img * (1 - m * a * 0.85) + m * a * 0.85 * np.array([215, 225, 238], np.float32)
    img *= sm(t / 2.0)
    return np.clip(img, 0, 255).astype(np.uint8)

if __name__ == '__main__':
    if sys.argv[1] == 'still':
        cv2.imwrite(sys.argv[3], frame(float(sys.argv[2])))
    else:
        f0, f1 = int(sys.argv[2]), min(int(sys.argv[3]), NF)
        out = sys.stdout.buffer
        for f in range(f0, f1): out.write(frame(f / FPS).tobytes())
