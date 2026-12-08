"""The shareable video of "Discontinuity Blues", pass 4: the band and the verses. Left: the shadowmap growing as it is
heard; the map turned (time across, how long ago this was heard before, up); a window of the four seconds each side of
now, one lane per player: the piano, the boot and the washboard, the guitar, the harmonica, the voice. Right: the singer
drawn in wire (the same drawing as share/voice, ported from canvas to cairo), moved frame by frame by the singer's own
articulation (mouth4.json, from mouth.js: F1 opens the jaw, F2 moves the tongue, voicing lights the folds, the velum
opens the nose). The folds glow blue only when the sung note is the blue third. When a sung word names a part of the
voice (throat, voicebox, sinuses, mouth), that part lights. Below: the words as they are sung.
usage: video4.py stills T1 [T2 ...] | video OUT.mp4"""
import sys, json, subprocess, os, math
import numpy as np
import cairo
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, '/home/claude/soundstudio/ear')
import pictures as pic
from scipy.io import wavfile

P_ = '/home/claude/soundstudio/pieces/discontinuity/'
Z = np.load(P_ + 'pass4_dry.shadow.npz'); E, dT, act, HOP = Z['E'], Z['dT'], Z['active'].astype(bool), float(Z['hop']); n = len(E)
SC = json.load(open(P_ + 'pass4.score.json')); MARKS = SC['marks']; SUNG = json.load(open(P_ + 'pass4.lyrics.json'))
MO = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'mouth4.json'))); MF = MO['fps']
WAV = P_ + 'pass4.wav'; sr, x = wavfile.read(WAV); DUR = len(x) / sr
F = '/usr/share/fonts/truetype/google-fonts/ofl/'
serif = lambda s: ImageFont.truetype(F + 'crimsontext/CrimsonText-Regular.ttf', s)
ital = lambda s: ImageFont.truetype(F + 'crimsontext/CrimsonText-Italic.ttf', s)
sans = lambda s: ImageFont.truetype(F + 'sourcesans3/SourceSans3[wght].ttf', s)
W, H, FPS = 1920, 1080, 30
BGc = (14, 16, 21)
INK, MUTE, FAINT = (232, 236, 242), (150, 162, 182), (96, 108, 128)
HEX = lambda h: tuple(int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))
C = {k: HEX(v) for k, v in dict(vb='#f2c14e', th='#ff4d5e', mo='#2fe08a', to='#ff6fd1', na='#4d8dff', si='#a58bff', hi='#e8f0ff', bl='#5a8cff').items()}
col = pic.dir_colour(dT)

def rgb(M, A, Bc, AA, AB):
    img = (A[:, None, :] + Bc[None, :, :]) / 2 * np.clip(M, 0, 1)[:, :, None]
    img[~np.outer(AA, AB)] = 0
    return np.clip(img * 1.5, 0, 1).astype(np.float32)
def up(img, w, h):
    return np.asarray(Image.fromarray((img * 255).astype(np.uint8)).resize((w, h), Image.LANCZOS), np.float32) / 255

# ---- left: the map, the turned strip, the lanes ----
MX, MY, PS = 60, 166, 440
MAP = up(rgb(E, col, col, act, act), PS, PS)
LAGS = int(40 / HOP); CX = rgb(E, col, col, act, act)
strip = np.zeros((LAGS + 1, n, 3), np.float32)
for r, l in enumerate(range(LAGS, -1, -1)):
    for i in range(l, n): strip[r, i] = CX[i, i - l]
SX, SY, SW, SH = 60, 660, 860, 120
STRIP = up(strip, SW, SH)
LX, LY, LW, WIN = 150, 846, 770, 4.0
LANES = [('piano', 0, 26), ('boot, board', 26, 26), ('guitar', 52, 26), ('harmonica', 78, 26), ('voice', 104, 52)]
LH = 156
ev = SC['events']
PIANO = sorted((e['t'], e.get('vel', 0.3)) for e in ev if e['src'] == 'piano')
STOMP = sorted((e['t'], e.get('vel', 0.5)) for e in ev if e['src'] == 'stomp')
BOARD = sorted((e['t'], e.get('vel', 0.4), e.get('act'), e.get('len', 0.05)) for e in ev if e['src'] == 'washboard')
GTR = sorted((e['t'], e.get('vel', 0.6)) for e in ev if e['src'] == 'string')
HARP = sorted((e['t'], e.get('len', 0.3), e.get('vel', 0.5)) for e in ev if e['src'] == 'harp')

base = Image.new('RGB', (W, H), BGc); d = ImageDraw.Draw(base)
d.text((60, 22), 'Discontinuity Blues', font=serif(50), fill=INK)
d.text((62, 82), 'a blues in E, in four discontinuities · music, words and voice by Claude (Opus 5.5) · pass 4: the band and the verses', font=ital(22), fill=MUTE)
d.line([(960, 30), (960, 1050)], fill=(38, 43, 54), width=1)
d.text((MX, MY - 26), 'The shadowmap, growing as it is heard', font=sans(19), fill=(196, 204, 218))
d.rectangle([MX - 1, MY - 1, MX + PS, MY + PS], outline=(46, 52, 64))
d.text((SX, SY - 28), 'The map turned: time across; how long ago this was heard before, up', font=sans(19), fill=(196, 204, 218))
d.rectangle([SX - 1, SY - 1, SX + SW, SY + SH], outline=(46, 52, 64))
for lab, lag in (('40 s ago', 40), ('20 s', 20), ('now', 0)):
    yy = SY + (1 - lag / 40) * SH; tw = d.textlength(lab, font=sans(14)); d.text((SX - 8 - tw, yy - 9), lab, font=sans(14), fill=FAINT)
for tt in range(0, int(DUR), 60): d.text((SX + tt / DUR * SW - 8, SY + SH + 3), f'{tt // 60}:00', font=sans(14), fill=FAINT)
d.text((LX, LY - 30), 'Now, four seconds each side: who plays when', font=sans(19), fill=(196, 204, 218))
for lab, y0, h in LANES:
    tw = d.textlength(lab, font=sans(14)); d.text((LX - 8 - tw, LY + y0 + 4), lab, font=sans(14), fill=FAINT)
    d.line([(LX, LY + y0 + h), (LX + LW, LY + y0 + h)], fill=(28, 32, 41))
d.rectangle([LX - 1, LY - 1, LX + LW, LY + LH], outline=(46, 52, 64))
d.text((60, H - 36), 'Map colour: direction relative to home (E): red toward, green balanced, blue away. Brightness: affinity.', font=sans(15), fill=FAINT)
d.text((990, H - 36), 'Every sound physically modelled, no samples. The wire: a drawing of the singer\'s parameters; the sinuses are drawn, not modelled.', font=sans(15), fill=FAINT)
BASE = np.asarray(base, np.float32) / 255

WATCH = {'I.': 'Stop time: the band hits and falls silent, and the boot keeps the beat alone. In the first chorus the harmonica answers the voice; in the second, the guitar.',
         'II.': 'Three verses over one guitar line. Only the third changes, in the guitar and the voice together: glad on the major third, low on the minor, blue in between.',
         'III.': 'Two clocks. In the lanes, the guitar drifts behind the band, then catches up. The harmonica blows a train chord into the turn.',
         'IV.': 'The turnaround comes sooner each time: the map returns at 36, 24, 12, then 6 seconds. The harmonica plays the head\'s empty bars.',
         'the': 'The blue third, in the voice, the guitar and the harmonica, bends up to a pure major third, 5:4.'}
THIRD_NOTE = {'II.1': 'the major third, G#: 400 cents', 'II.2': 'the minor third, G: 300 cents', 'II.3': 'the blue third: G bent up 50 cents, between'}
def mark_at(t):
    m = [mk for mk in MARKS if mk['t'] <= t + 0.01]; return m[-1] if m else None

# ---- the words: phrases, and which part of the voice a word names ----
LINES = []
for s in SUNG:
    if LINES and LINES[-1]['key'] == s['key'] and s['t'] - (LINES[-1]['syl'][-1]['t'] + LINES[-1]['syl'][-1]['len']) < 1.2: LINES[-1]['syl'].append(s)
    else: LINES.append({'key': s['key'], 'syl': [s]})
for L in LINES: L['t0'] = L['syl'][0]['t'] - 0.3; L['t1'] = L['syl'][-1]['t'] + L['syl'][-1]['len']
NAMES = {'throat': 'th', 'red,': 'th', 'voice-': 'vb', 'box': 'vb', 'gold': 'vb', 'Si-': 'si', 'nus-': 'si', 'es': 'si', 'vi-': 'si', 'o-': 'si', 'let,': 'si',
         'mouth,': 'mo', 'sing,': 'mo', 'ear': None}
NEXT = {id(a): b['t'] for a, b in zip(SUNG, SUNG[1:])}
LIT = []                                                 # (t, part): when a word naming a part is sung
for L in LINES:
    if L['key'] in ('II.1.A', 'II.1.A2', 'II.1.B'):
        for s in L['syl']:
            p = NAMES.get(s['text'])
            if p: LIT.append((s['t'], s['len'], p))
OFF = [s['t'] for s in SUNG if s['key'] == 'II.1.A2' and s['text'] in ('hooked', 'up')]   # the sinuses go dark again: "ain't hooked up"
def lit(t):
    out = {}
    for t0, ln, p in LIT:
        if t0 - 0.05 <= t <= t0 + ln + 1.4:
            a = 1.0 if t <= t0 + ln else max(0.0, 1 - (t - t0 - ln) / 1.4)
            if p == 'si' and OFF and t >= OFF[0]: a *= max(0.0, 1 - (t - OFF[0]) / 0.35)
            out[p] = max(out.get(p, 0), a)
    return out

# ---- the wire voice (share/voice/index.html's drawing, in cairo) ----
GX, GY, GW, GH = 980, 40, 920, 640
E_HZ = 329.6276
def mstate(t):
    i = max(0, min(int(round(t * MF)), len(MO['av']) - 1)); g = lambda k: MO[k][i] or 0
    av, ah, af, nas, hz = g('av'), g('ah'), g('af'), g('nas'), g('hz'); on = av + ah > 0.05
    op = min(1, max(0, (g('F1') - 250) / 700)) if on else 0.15; fr = min(1, max(0, (g('F2') - 700) / 2100)) if on else 0.5
    return dict(av=av, ah=ah, af=af, nas=nas, hz=hz, on=on, open=op, front=fr, F1=g('F1'), F2=g('F2'))
def rings(path, rad, ratio=None):
    out = []
    for k, p in enumerate(path):
        q, o = path[min(k + 1, len(path) - 1)], path[max(k - 1, 0)]
        tx, ty = q[0] - o[0], q[1] - o[1]; nn = math.hypot(tx, ty) or 1; tx /= nn; ty /= nn; nx, ny = -ty, tx; r = rad[k]; e = ratio[k] if ratio else 1
        out.append([(p[0] + nx * math.cos(a) * r * e, p[1] + ny * math.cos(a) * r * e, math.sin(a) * r) for a in (j / 12 * 2 * math.pi for j in range(12))])
    return out
class Wire:
    def __init__(s, t):
        s.yaw = -0.55 + 0.42 * math.sin(2 * math.pi * t / 47); s.pitch = 0.16 + 0.07 * math.sin(2 * math.pi * t / 31)
        s.sf = cairo.ImageSurface(cairo.FORMAT_ARGB32, GW, GH); s.cx = cairo.Context(s.sf); s.cx.set_line_join(cairo.LINE_JOIN_ROUND); s.cx.set_line_cap(cairo.LINE_CAP_ROUND)
    def proj(s, p):
        cy, sy, cp, sp = math.cos(s.yaw), math.sin(s.yaw), math.cos(s.pitch), math.sin(s.pitch)
        x, y, z = p[0] - 5.5, p[1] - 7.6, p[2]; X = x * cy + z * sy; Zz = -x * sy + z * cy; Y = y * cp - Zz * sp; Zz = y * sp + Zz * cp
        sc = min(GW, GH) / 17.5 * (9 / (9 + Zz * 0.18)); return (GW / 2 + X * sc, GH * 0.5 - Y * sc, Zz)
    def stroke(s, c, alpha, lw):
        s.cx.set_source_rgba(*c, alpha); s.cx.set_line_width(lw); s.cx.stroke()
    def poly(s, pts, closed=False):
        for j, p in enumerate(pts):
            q = s.proj(p); (s.cx.line_to if j else s.cx.move_to)(q[0], q[1])
        if closed: s.cx.close_path()
    def rings_(s, R, c, alpha, lw=1.5, glow=0.0):
        for pass_ in ((glow, lw * 5), (1.0, lw)) if glow > 0.02 else ((1.0, lw),):
            a = alpha * (0.22 * pass_[0] if pass_[1] > lw else 1)
            for ring in R: s.poly(ring, True); s.stroke(c, a, pass_[1])
            for j in range(0, 12, 3): s.poly([ring[j] for ring in R]); s.stroke(c, a, pass_[1])
    def ellipsoid(s, cen, r, c, alpha, glow=0.0):
        R = [[(cen[0] + r[0] * math.sin(v) * math.cos(a), cen[1] + r[1] * math.cos(v), cen[2] + r[2] * math.sin(v) * math.sin(a)) for a in (j / 12 * 2 * math.pi for j in range(12))]
             for v in (k / 6 * math.pi for k in range(1, 6))]
        s.rings_(R, c, alpha, 1.2, glow)
def wire(t, L):
    s = mstate(t); w = Wire(t); cx = w.cx; glow = 0.25 + 0.75 * min(1.0, s['av'])
    # the blue third: the folds and the throat's light turn blue while the sung note sits 320-375 cents above E
    blue = 0.0
    if s['hz'] > 0 and s['av'] > 0.1:
        c = (1200 * math.log2(s['hz'] / E_HZ)) % 1200; blue = 1.0 if 320 <= c <= 375 else 0.0
    vb = tuple(C['vb'][k] * (1 - blue) + C['bl'][k] * blue for k in range(3))
    thP = [(-0.4 - 0.15 * k / 8, 0.8 + k) for k in range(9)]
    thR = [1.25 * (0.55 + 0.7 * s['front'] - 0.35 * s['open'] + 0.25) * (0.9 if k < 2 else 1) for k in range(9)]
    moP, moR, moE = [], [], []; sc = 0.25 + 0.6 * s['front']; deg = 0.75 * (1 - s['open']) * (1 if s['on'] else 0.4)
    for k in range(13):
        u = k / 12; a = math.pi * 0.5 * min(1, u * 2.2)
        moP.append((-0.55 + math.sin(a) * 1.6 + max(0, u - 0.45) * 13.5, 9.0 + math.cos(a) * 0.9 - 0.9 - max(0, u - 0.45) * 0.5))
        near = math.exp(-(((u - sc) / 0.14) ** 2)); moR.append(1.35 * (1 - deg * near) * (0.75 + 0.5 * s['open'])); moE.append(1)
    lh, lw_ = (0.2 + 1.3 * s['open'], 0.7 + 1.0 * s['front'] + 0.3 * s['open']) if s['on'] else (0.12, 1.0)
    moR[12] = lh; moE[12] = lw_ / max(0.12, lh)
    toL = []
    for side in (-1, -0.5, 0, 0.5, 1):
        toL.append([(moP[k][0], moP[k][1] - moR[k] * 0.95 + (0.9 * math.exp(-(((k / 12 - sc) / 0.16) ** 2)) * (1 - s['open'] * 0.6) + 0.15), side * 0.9 * (1 - abs(side) * 0.25)) for k in range(1, 12)])
    naP = [(-0.2 + k / 9 * 8.2, 10.6 + math.sin(k / 9 * math.pi) * 0.7 - k / 9 * 0.6) for k in range(10)]; naR = [0.85 - 0.25 * abs(k / 9 - 0.5) for k in range(10)]
    si, th, vbl, mo = L.get('si', 0), L.get('th', 0), L.get('vb', 0), L.get('mo', 0)
    for cen, r in (((4.3, 10.2, 2.4), (1.6, 1.1, 0.9)), ((4.3, 10.2, -2.4), (1.6, 1.1, 0.9)), ((6.2, 14.2, 0), (0.9, 1.1, 1.5))):
        w.ellipsoid(cen, r, C['si'], 0.2 + 0.75 * si, glow=si)
    w.rings_(rings(naP, naR), C['na'], 0.18 + 0.8 * s['nas'], 1.3 + 1.6 * s['nas'], glow=s['nas'] * 0.6)
    w.rings_(rings(thP, thR), C['th'], min(1, 0.35 + 0.4 * glow + 0.5 * th), 1.4 + 1.4 * th, glow=th)
    w.rings_(rings(moP, moR, moE), C['mo'], min(1, 0.4 + 0.45 * glow + 0.4 * mo), 1.4 + 1.2 * mo, glow=mo)
    v0, v1 = w.proj((0.2, 9.6, 0)), w.proj((0.6 + 0.2 * (1 - s['nas']), 8.9 - 0.6 * s['nas'], 0)); cx.move_to(*v0[:2]); cx.line_to(*v1[:2]); w.stroke(C['na'], 0.5 + 0.5 * s['nas'], 3.5)
    for line in toL: w.poly(line); w.stroke(C['to'], 0.45 + 0.4 * glow, 1.8)
    lr = [[(-0.4 + 1.5 * math.cos(a), -0.6 + 0.6 * k, 1.5 * math.sin(a)) for a in (j / 12 * 2 * math.pi for j in range(12))] for k in range(3)]
    w.rings_(lr, vb, min(1, 0.35 + 0.4 * glow + 0.5 * vbl), 1.3 + 1.2 * vbl, glow=vbl)
    strobe = (s['hz'] % 9) + 3 if s['hz'] > 0 else 0; gap = 0.05 + 0.35 * min(1.0, s['av']) * abs(math.sin(2 * math.pi * strobe * t))
    for sgn in (-1, 1):
        pts = [(-1.5 + 3 * k / 8, 0.7, sgn * (gap * math.sin(math.pi * k / 8) + 0.03)) for k in range(9)]
        for lw, a in ((16, 0.10 * s['av']), (9, 0.18 * s['av']), (2.8, 1.0)):
            w.poly(pts); w.stroke(vb, glow * a if lw > 3 else glow, lw)
    if s['af'] + s['ah'] > 0.03:
        p = moP[round(sc * 12)]; m = round(160 * min(1.0, s['af'] + 0.5 * s['ah'])); rs = np.random.default_rng(int(t * 1000))
        for _ in range(m):
            q = w.proj((p[0] + rs.random() * (13.5 - p[0]) * 0.5, p[1] + (rs.random() - 0.5) * 0.8, (rs.random() - 0.5) * 1.4))
            cx.rectangle(q[0], q[1], 2, 2); cx.set_source_rgba(*C['hi'], 0.35 + 0.5 * rs.random()); cx.fill()
    w.sf.flush()
    a = np.ndarray((GH, GW, 4), np.uint8, w.sf.get_data()).copy()   # BGRA, premultiplied
    # labels: anchored beside their part ('r': text ends left of the point; 'l': text starts right of it)
    labels = [((-1.9, 0.0, 0), 'voicebox', 'vb', vb, 'r'), ((-1.9, 4.5, 0), 'throat', 'th', C['th'], 'r'), ((13.6, 8.6, 0), 'mouth', 'mo', C['mo'], 'l'),
              ((7.0, 6.2, 0), 'tongue', 'to', C['to'], 'l'), ((8.6, 10.9, 0), 'nasal cavity', 'na', C['na'], 'l'), ((7.2, 14.6, 0), 'sinuses (drawn, not modelled)', 'si', C['si'], 'l')]
    return a, s, blue, [(w.proj(p)[:2], txt, L.get(k, 0), c, an) for p, txt, k, c, an in labels]

def words(dd, t):
    ox, cw = 960, W - 960
    cur = [L for L in LINES if L['t0'] - 1.4 <= t <= L['t1'] + 1.6]
    if not cur: return None
    L = cur[-1]; big = len(L['syl']) == 1 and L['key'] in ('II.major', 'II.minor', 'II.blue', 'end')
    fs = serif(110 if big else (58 if len(L['syl']) < 10 else 50))
    fade = max(0.0, min(1.0, (t - (L['t0'] - 1.4)) / 0.5, (L['t1'] + 1.6 - t) / 0.6))
    lines_, row, wsum = [], [], 0
    for s in L['syl']:
        txt = s['text'].replace('-', ''); joined = s['text'].endswith('-'); w_ = dd.textlength(txt + ('' if joined else ' '), font=fs)
        if wsum + w_ > cw - 110 and row: lines_.append(row); row, wsum = [], 0
        row.append((s, txt, w_)); wsum += w_
    lines_.append(row)
    y = 742 if len(lines_) == 1 else 712
    for row in lines_:
        x_ = ox + cw / 2 - sum(w for *_, w in row) / 2
        for s, txt, w_ in row:
            done = t >= s['t'] + s['len'] * 0.15; now = s['t'] - 0.08 <= t <= s['t'] + s['len']
            blue_word = L['key'] in ('II.3.B', 'end') and s is L['syl'][-1]
            c = ((130, 170, 255) if blue_word else (255, 214, 120)) if now else INK if done else (88, 98, 116)
            c = tuple(int(BGc[k] + (c[k] - BGc[k]) * fade) for k in range(3))
            dd.text((x_, y), txt, font=fs, fill=c); x_ += w_
        y += fs.size + 12
    return L['key']

YY_, XX_ = np.mgrid[-40:41, -40:41]; GLOW = np.exp(-(XX_ ** 2 + YY_ ** 2) / (2 * 12.0 ** 2)).astype(np.float32)[..., None] * np.array([1.0, 0.95, 0.85], np.float32)
NM = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
def frame(t):
    f = BASE.copy()
    m = min(t / HOP, n); k = int(m / n * PS)
    if k > 0:
        f[MY:MY + k, MX:MX + k] = MAP[:k, :k]
        band = slice(max(0, k - 3), k)
        f[MY + band.start:MY + band.stop, MX:MX + k] = np.clip(MAP[band, :k] * 1.8 + 0.04, 0, 1)
        f[MY:MY + k, MX + band.start:MX + band.stop] = np.clip(MAP[:k, band] * 1.8 + 0.04, 0, 1)
    cy, cx = MY + k, MX + k
    y0_, y1_, x0_, x1_ = max(cy - 40, MY), min(cy + 41, MY + PS), max(cx - 40, MX), min(cx + 41, MX + PS)
    if y1_ > y0_ and x1_ > x0_: f[y0_:y1_, x0_:x1_] += GLOW[y0_ - (cy - 40):y1_ - (cy - 40), x0_ - (cx - 40):x1_ - (cx - 40)] * 0.45
    ks = int(min(t, DUR) / DUR * SW)
    if ks > 0: f[SY:SY + SH, SX:SX + ks] = np.maximum(f[SY:SY + SH, SX:SX + ks], STRIP[:, :ks] * 1.2)
    if 0 < ks < SW: f[SY:SY + SH, SX + ks:SX + ks + 2] = np.array([0.8, 0.78, 0.7])
    # the wire voice, composited over the background (cairo gives premultiplied BGRA)
    Lt = lit(t); a, s, blue, labels = wire(t, Lt)
    al = a[..., 3:4].astype(np.float32) / 255; src = a[..., 2::-1].astype(np.float32) / 255
    reg = f[GY:GY + GH, GX:GX + GW]; f[GY:GY + GH, GX:GX + GW] = src + reg * (1 - al)
    img = Image.fromarray((np.clip(f, 0, 1) * 255).astype(np.uint8)); dd = ImageDraw.Draw(img)
    for (px_, py_), txt, hl, c, an in labels:
        cc = tuple(int(255 * v * (0.8 + 0.2 * hl)) for v in c); fo = sans(18 + int(5 * hl)); tw = dd.textlength(txt, font=fo)
        dd.text((GX + px_ - (tw + 12 if an == 'r' else -12), GY + py_ - 11), txt, font=fo, fill=cc, stroke_width=4, stroke_fill=BGc)
    # the words, and under them what the voice is doing
    key = words(dd, t)
    mk = mark_at(t)
    if key and key[:4] in THIRD_NOTE and mk and mk['label'].startswith('II.'):
        tx = THIRD_NOTE[key[:4]]; dd.text((960 + (W - 960) / 2 - dd.textlength(tx, font=ital(26)) / 2, 892), tx, font=ital(26), fill=(130, 170, 255) if key.startswith('II.3') else MUTE)
    if s['hz'] > 0 and s['av'] > 0.2:
        mm = 69 + 12 * math.log2(s['hz'] / 440); r = round(mm); c = round((mm - r) * 100)
        ro = f"{s['hz']:.0f} Hz, {NM[r % 12]}{r // 12 - 1} {'+' if c >= 0 else '−'}{abs(c)} cents  ·  jaw (F1) {s['F1']:.0f} Hz  ·  tongue (F2) {s['F2']:.0f} Hz" + ('  ·  the blue third' if blue else '')
    elif s['af'] + s['ah'] > 0.05: ro = 'air only: a hiss at the narrowest place'
    else: ro = ''
    if ro: dd.text((960 + (W - 960) / 2 - dd.textlength(ro, font=sans(18)) / 2, 940), ro, font=sans(18), fill=(130, 170, 255) if blue else (150, 160, 178))
    # the lanes, four seconds each side of now
    px = LW / (2 * WIN); x_now = LX + LW / 2; X = lambda tt: x_now + (tt - t) * px; A = lambda tt: 1.0 if tt <= t else 0.42
    sh = lambda c, a: tuple(int(v * a) for v in c)
    for tb, v in PIANO:
        if abs(tb - t) < WIN: dd.line([(X(tb), LY + 22 - 50 * v), (X(tb), LY + 22)], fill=sh((210, 180, 120), A(tb)), width=2)
    for tb, v in STOMP:
        if abs(tb - t) < WIN: xx = X(tb); r_ = 3 + 6 * v; dd.ellipse([xx - r_, LY + 39 - r_, xx + r_, LY + 39 + r_], fill=sh((200, 120, 80), A(tb)))
    for tb, v, act_, ln in BOARD:
        if abs(tb - t) < WIN:
            xx = X(tb)
            if act_ == 'scrape': dd.line([(xx, LY + 33), (xx + max(3, ln * px), LY + 33)], fill=sh((190, 200, 210), A(tb)), width=3)
            else: dd.line([(xx, LY + 44), (xx, LY + 50)], fill=sh((190, 200, 210), A(tb)), width=2)
    for tg, v in GTR:
        if abs(tg - t) < WIN: xx = X(tg); dd.ellipse([xx - 3, LY + 62, xx + 3, LY + 68], fill=sh((140, 200, 255), A(tg)))
    for th_, ln, v in HARP:
        if th_ + ln > t - WIN and th_ < t + WIN:
            xa, xb = max(LX, X(th_)), min(LX + LW, X(th_ + ln))
            if xb > xa: dd.rectangle([xa, LY + 86, xb, LY + 96], fill=sh((120, 225, 170), A(th_)))
    for sy_ in SUNG:
        if sy_['t'] + sy_['len'] > t - WIN and sy_['t'] < t + WIN:
            xa, xb = max(LX, X(sy_['t'])), min(LX + LW, X(sy_['t'] + sy_['len'])); a_ = A(sy_['t'])
            if xb > xa: dd.rectangle([xa, LY + 110, xb, LY + 124], fill=sh((255, 214, 120), a_))
            nxt = NEXT.get(id(sy_), 1e9); room = min(LX + LW, X(nxt)) - xa; tx_ = sy_['text'].replace('-', '')
            if xb > xa and dd.textlength(tx_, font=sans(13)) + 4 < room: dd.text((xa + 2, LY + 127), tx_, font=sans(13), fill=sh((200, 190, 160), a_))
    dd.line([(x_now, LY), (x_now, LY + LH)], fill=(220, 215, 200), width=2)
    # the movement, and what to watch
    if mk:
        lab = mk['label']; dd.text((MX + PS + 30, MY + 4), lab.split(':')[0] if ':' in lab else lab, font=serif(34), fill=INK)
        y_ = MY + 52
        if ':' in lab: y_ = wrap(dd, lab.split(':', 1)[1].strip(), MX + PS + 30, y_, 390, ital(24), MUTE) + 18
        key2 = lab.split()[0]; watch = WATCH.get(key2, WATCH['the'] if lab.startswith('the') else '')
        wrap(dd, watch, MX + PS + 30, max(y_, MY + 150), 390, sans(20), (178, 188, 204))
    fade = min(1.0, t / 1.0, max(0.0, (DUR - t) / 2.0))
    return (np.asarray(img, np.float32) * fade).astype(np.uint8)
def wrap(dd, text, x, y, w, font, fill):
    words_, line = text.split(), ''
    for wd_ in words_:
        tryl = (line + ' ' + wd_).strip()
        if dd.textlength(tryl, font=font) > w and line: dd.text((x, y), line, font=font, fill=fill); y += font.size + 8; line = wd_
        else: line = tryl
    if line: dd.text((x, y), line, font=font, fill=fill); y += font.size + 8
    return y

if __name__ == '__main__':
    if sys.argv[1] == 'stills':
        for s in sys.argv[2:]: Image.fromarray(frame(float(s))).save(f'still4_{s}.jpg', quality=90)
    else:
        out = sys.argv[2]; tmp = 'tmp_' + out
        p = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-i', WAV,
                              '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', tmp], stdin=subprocess.PIPE)
        N = int(DUR * FPS)
        for i in range(N):
            p.stdin.write(frame(i / FPS).tobytes())
            if i % 900 == 0: print(f'{i}/{N}', flush=True)
        p.stdin.close()
        if p.wait() == 0: os.replace(tmp, out); print('done', out)
