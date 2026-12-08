"""The shareable video of "Discontinuity Blues", pass 2. Left: the shadowmap growing as it is heard; the same map turned
(time across, how long ago this was heard before, up); a scrolling window of the last and next four seconds, with the
band's beats, the guitar's notes and the sung syllables on three lanes. Right: the words as they are sung, and the singer:
a mouth of light driven by the singer's own articulation (mouth.json: F1 opens it, F2 widens it, voicing lights it,
hiss sprays from it), blue only when the sung note is the blue third.
usage: video.py stills T1 [T2 ...] | video OUT.mp4"""
import sys, json, subprocess, os, math
import numpy as np
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, '/home/claude/soundstudio/ear')
import pictures as pic
from scipy.io import wavfile

P_ = '/home/claude/soundstudio/pieces/discontinuity/'
Z = np.load(P_ + 'pass2_dry.shadow.npz'); E, dT, act, HOP = Z['E'], Z['dT'], Z['active'].astype(bool), float(Z['hop']); n = len(E)
SC = json.load(open(P_ + 'pass2.score.json')); MARKS = SC['marks']; SUNG = json.load(open(P_ + 'pass2.lyrics.json'))
MO = json.load(open('mouth.json')); MF = MO['fps']
WAV = P_ + 'pass2.wav'; sr, x = wavfile.read(WAV); DUR = len(x) / sr
F = '/usr/share/fonts/truetype/google-fonts/ofl/'
serif = lambda s: ImageFont.truetype(F + 'crimsontext/CrimsonText-Regular.ttf', s)
ital = lambda s: ImageFont.truetype(F + 'crimsontext/CrimsonText-Italic.ttf', s)
sans = lambda s: ImageFont.truetype(F + 'sourcesans3/SourceSans3[wght].ttf', s)
W, H, FPS = 1920, 1080, 30
BGc = (14, 16, 21); BG = np.array(BGc, np.float32) / 255
INK, MUTE, FAINT, GOLD, BLUE = (232, 236, 242), (150, 162, 182), (96, 108, 128), (232, 195, 90), (90, 140, 255)
col = pic.dir_colour(dT)

def rgb(M, A, Bc, AA, AB):
    img = (A[:, None, :] + Bc[None, :, :]) / 2 * np.clip(M, 0, 1)[:, :, None]
    img[~np.outer(AA, AB)] = 0
    return np.clip(img * 1.5, 0, 1).astype(np.float32)
def up(img, w, h):
    return np.asarray(Image.fromarray((img * 255).astype(np.uint8)).resize((w, h), Image.LANCZOS), np.float32) / 255

# ---- left: the map, the turned strip, the real-time lanes ----
MX, MY, PS = 60, 166, 440
MAP = up(rgb(E, col, col, act, act), PS, PS)
LAGS = int(40 / HOP); CX = rgb(E, col, col, act, act)
strip = np.zeros((LAGS + 1, n, 3), np.float32)
for r, l in enumerate(range(LAGS, -1, -1)):           # top: 40 s ago; bottom: now
    for i in range(l, n): strip[r, i] = CX[i, i - l]
SX, SY, SW, SH = 60, 664, 860, 150
STRIP = up(strip, SW, SH)
LX, LY, LW, LH, WIN = 60, 880, 860, 120, 4.0           # lanes: band, guitar, voice; four seconds each side of now
BAND = sorted((e['t'], e.get('vel', 0.3)) for e in SC['events'] if e['src'] == 'piano')
GTR = sorted((e['t'], e.get('vel', 0.6)) for e in SC['events'] if e['src'] == 'string')

base = Image.new('RGB', (W, H), BGc); d = ImageDraw.Draw(base)
d.text((60, 22), 'Discontinuity Blues', font=serif(50), fill=INK)
d.text((62, 82), 'a blues in E, in four discontinuities · music, words and voice by Claude (Opus 5.5)', font=ital(22), fill=MUTE)
d.line([(960, 30), (960, 1050)], fill=(38, 43, 54), width=1)
d.text((MX, MY - 26), 'The shadowmap, growing as it is heard', font=sans(19), fill=(196, 204, 218))
d.rectangle([MX - 1, MY - 1, MX + PS, MY + PS], outline=(46, 52, 64))
d.text((SX, SY - 28), 'The map turned: time across; how long ago this was heard before, up', font=sans(19), fill=(196, 204, 218))
d.rectangle([SX - 1, SY - 1, SX + SW, SY + SH], outline=(46, 52, 64))
for lab, lag in (('40 s ago', 40), ('20 s', 20), ('now', 0)):
    yy = SY + (1 - lag / 40) * SH; tw = d.textlength(lab, font=sans(14)); d.text((SX - 8 - tw, yy - 9), lab, font=sans(14), fill=FAINT)
for tt in range(0, int(DUR), 60): d.text((SX + tt / DUR * SW - 8, SY + SH + 3), f'{tt // 60}:00', font=sans(14), fill=FAINT)
d.text((LX, LY - 30), 'Now, four seconds each side: the band\'s beats, the guitar\'s notes, the sung syllables', font=sans(19), fill=(196, 204, 218))
for k, lab in enumerate(('band', 'guitar', 'voice')):
    tw = d.textlength(lab, font=sans(14)); d.text((LX - 8 - tw, LY + k * LH / 3 + 10), lab, font=sans(14), fill=FAINT)
d.rectangle([LX - 1, LY - 1, LX + LW, LY + LH], outline=(46, 52, 64))
d.text((60, H - 40), 'Map colour: direction relative to home (E; the ear finds major and minor within 0.05): red toward, green balanced, blue away. Brightness: affinity.', font=sans(15), fill=FAINT)
d.text((990, H - 40), 'Affinity Time Sound Studio · every sound physically modelled, no samples · the singer: a glottal pulse through moving resonances', font=sans(15), fill=FAINT)
BASE = np.asarray(base, np.float32) / 255

# what to watch, movement by movement
WATCH = {'I.': 'Watch the band lane fall silent between hits. The dark seams in the map are those silences.',
         'II.': 'One guitar line, three times over. Only its third changes: major, minor, then blue.',
         'III.': 'Two clocks. In the lanes below, the guitar drifts behind the band, then catches up.',
         'IV.': 'The turnaround comes sooner each time: the map returns at 36, 24, 12, then 6 seconds.',
         'the': 'The blue third bends up the last 36 cents to a pure major third, 5:4.'}
def mark_at(t):
    m = [mk for mk in MARKS if mk['t'] <= t + 0.01]; return m[-1] if m else None

# ---- right: the words and the singer ----
LINES = []                                              # consecutive syllables of one phrase, with their times
for s in SUNG:
    if LINES and LINES[-1]['key'] == s['key'] and s['t'] - (LINES[-1]['syl'][-1]['t'] + LINES[-1]['syl'][-1]['len']) < 1.2: LINES[-1]['syl'].append(s)
    else: LINES.append({'key': s['key'], 'syl': [s]})
for L in LINES: L['t0'] = L['syl'][0]['t'] - 0.3; L['t1'] = L['syl'][-1]['t'] + L['syl'][-1]['len']
CXr, CYr = 1440, 360
yy_, xx_ = np.mgrid[-260:261, -260:261]; RR = np.sqrt(xx_ ** 2 + yy_ ** 2)
HALO = np.exp(-(RR / 112.0) ** 2).astype(np.float32)[..., None]
E_HZ = 329.6276

def singer(f, t):
    i = min(int(t * MF), len(MO['av']) - 1)
    av, af, ah, F1, F2, nas, hz = (MO[k][i] for k in ('av', 'af', 'ah', 'F1', 'F2', 'nas', 'hz'))
    # the colour of the voice: gold; blue only when the sung note is the blue third (320-375 cents above E)
    blue = 0.0
    if hz > 0:
        c = (1200 * math.log2(hz / E_HZ)) % 1200
        blue = 1.0 if 320 <= c <= 375 else 0.0   # between the minor (300) and the major (386 just, 400 tempered)
    tint = (np.array([1.0, 0.78, 0.38]) * (1 - blue) + np.array([0.36, 0.55, 1.0]) * blue).astype(np.float32)
    glow = 0.12 + 0.75 * min(1.0, av)
    y0, x0 = CYr - 260, CXr - 260
    f[y0:y0 + 521, x0:x0 + 521] += HALO * tint * glow * 0.55
    im = Image.new('RGBA', (W - 960, H), (0, 0, 0, 0)); dd = ImageDraw.Draw(im); ox = 960
    # the mouth: F1 opens it (jaw), F2 widens it (front vowels spread, rounded ones narrow); a nasal closes it a little
    op = 0 if av + ah < 0.05 else 14 + 120 * max(0.0, min(1.0, (F1 - 250) / 700)) * (1 - 0.6 * nas)
    wd = 70 + 190 * max(0.0, min(1.0, (F2 - 700) / 2100))
    rim = tuple(int(255 * min(1.0, v * (0.35 + 0.65 * min(1.0, av + ah)))) for v in tint) + (255,)
    cx, cy = CXr - ox, CYr
    dd.ellipse([cx - wd / 2, cy - op / 2 - 2, cx + wd / 2, cy + op / 2 + 2], fill=(8, 9, 12, 255), outline=rim, width=4)
    # the pitch as rings: one ring for every 40 Hz, drifting outward as it sings (vibrato wobbles them)
    if hz > 0 and av > 0.2:
        k = int(hz / 40); ph = (t * hz / 120) % 1
        for j in range(3):
            r = 150 + 30 * ((j + ph) % 3) + 2 * math.sin(2 * math.pi * 5.3 * t)
            a = int(80 * av * (1 - ((j + ph) % 3) / 3))
            dd.ellipse([cx - r * (0.8 + wd / 600), cy - r * 0.55, cx + r * (0.8 + wd / 600), cy + r * 0.55], outline=tint_c(tint, a), width=2)
    # hiss: a spray from the mouth, as many grains as the noise is loud
    if af + ah > 0.03:
        rs = np.random.default_rng(int(t * 1000)); m = int(260 * min(1.0, af + 0.5 * ah)); al = int(220 * min(1.0, af * 2 + ah))
        for _ in range(m):
            r_ = rs.uniform(op / 2 + 6, 160); xx = cx + rs.uniform(-1, 1) * wd * 0.75 * (r_ / 160); yy = cy + op / 2 + r_ * 0.6
            dd.ellipse([xx - 1.2, yy - 1.2, xx + 1.2, yy + 1.2], fill=(220, 228, 240, al))
    return im
def tint_c(tint, a): return tuple(int(255 * v) for v in tint) + (max(0, min(255, a)),)

def words(im, t):
    dd = ImageDraw.Draw(im); ox = 960; cw = W - 960
    cur = [L for L in LINES if L['t0'] - 1.6 <= t <= L['t1'] + 1.8]
    if not cur:
        m = mark_at(t)
        if m and m['label'].split()[0] in ('II.', 'III.', 'IV.'): dd.text((cw / 2 - dd.textlength('(the guitar)', font=ital(30)) / 2, 640), '(the guitar)', font=ital(30), fill=FAINT)
        return
    L = cur[-1]; big = len(L['syl']) == 1 and L['key'].startswith('II.')
    fs = serif(150 if big else (60 if len(L['syl']) < 10 else 48))
    fade = max(0.0, min(1.0, (t - (L['t0'] - 1.6)) / 0.5, (L['t1'] + 1.8 - t) / 0.6))
    # lay the syllables out, wrapping to a second line if wide
    pieces = []
    for s in L['syl']:
        txt = s['text'].replace('-', '')
        joined = s['text'].endswith('-')
        pieces.append((s, txt, joined))
    lines_, row, wsum = [], [], 0
    for p in pieces:
        w_ = dd.textlength(p[1] + ('' if p[2] else ' '), font=fs)
        if wsum + w_ > cw - 120 and row: lines_.append(row); row, wsum = [], 0
        row.append((p, w_)); wsum += w_
    lines_.append(row)
    y = (690 if not big else 600) - (len(lines_) - 1) * 40
    for row in lines_:
        x_ = cw / 2 - sum(w for _, w in row) / 2
        for (s, txt, joined), w_ in row:
            done = t >= s['t'] + s['len'] * 0.15; now = s['t'] - 0.08 <= t <= s['t'] + s['len']
            if now: c = (255, 214, 120) if not big or L['key'] != 'II.blue' else (130, 170, 255)
            elif done: c = INK
            else: c = (88, 98, 116)
            c = tuple(int(BGc[k] + (c[k] - BGc[k]) * fade) for k in range(3))
            dd.text((x_, y), txt, font=fs, fill=c + (255,)); x_ += w_
        y += 80 if not big else 0
    if big:
        third = {'II.major': 'the major third, 400 cents', 'II.minor': 'the minor third, 300 cents', 'II.blue': 'the blue third, 350 cents: between'}[L['key']]
        dd.text((cw / 2 - dd.textlength(third, font=ital(26)) / 2, 800), third, font=ital(26), fill=tuple(int(BGc[k] + (MUTE[k] - BGc[k]) * fade) for k in range(3)) + (255,))

YY_, XX_ = np.mgrid[-40:41, -40:41]; GLOW = np.exp(-(XX_ ** 2 + YY_ ** 2) / (2 * 12.0 ** 2)).astype(np.float32)[..., None] * np.array([1.0, 0.95, 0.85], np.float32)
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
    sing = singer(f, t)
    f = (np.clip(f, 0, 1) * 255).astype(np.uint8)
    img = Image.fromarray(f); img.paste(sing, (960, 0), sing)
    words(sing2 := Image.new('RGBA', (W - 960, H), (0, 0, 0, 0)), t); img.paste(sing2, (960, 0), sing2)
    dd = ImageDraw.Draw(img)
    # the lanes: band beats, guitar notes, sung syllables, four seconds each side of now
    px = LW / (2 * WIN); x_now = LX + LW / 2
    for (tb, v) in BAND:
        if abs(tb - t) < WIN: xx = x_now + (tb - t) * px; h = 10 + 40 * v; a = 1.0 if tb <= t else 0.45; dd.line([(xx, LY + 34 - h * 0.6), (xx, LY + 34)], fill=tuple(int(c * a) for c in (210, 180, 120)), width=2)
    for (tg, v) in GTR:
        if abs(tg - t) < WIN: xx = x_now + (tg - t) * px; a = 1.0 if tg <= t else 0.45; dd.ellipse([xx - 3, LY + 56, xx + 3, LY + 62], fill=tuple(int(c * a) for c in (140, 200, 255)))
    for s in SUNG:
        if s['t'] + s['len'] > t - WIN and s['t'] < t + WIN:
            xa, xb = x_now + (s['t'] - t) * px, x_now + (s['t'] + s['len'] - t) * px; a = 1.0 if s['t'] <= t else 0.45
            xa, xb = max(LX, xa), min(LX + LW, xb)
            if xb > xa: dd.rectangle([xa, LY + 84, xb, LY + 98], fill=tuple(int(c * a) for c in (255, 214, 120)))
            if xa + 4 < xb and xb - xa > 18: dd.text((xa + 2, LY + 99), s['text'].replace('-', ''), font=sans(13), fill=tuple(int(c * a) for c in (200, 190, 160)))
    dd.line([(x_now, LY), (x_now, LY + LH)], fill=(220, 215, 200), width=2)
    # the movement, and what to watch
    mk = mark_at(t)
    if mk:
        lab = mk['label']; dd.text((MX + PS + 30, MY + 4), lab.split(':')[0] if ':' in lab else lab, font=serif(34), fill=INK)
        if ':' in lab: wrap(dd, lab.split(':', 1)[1].strip(), MX + PS + 30, MY + 52, 380, ital(24), MUTE)
        key = lab.split()[0]; watch = WATCH.get(key, WATCH['the'] if lab.startswith('the') else '')
        wrap(dd, watch, MX + PS + 30, MY + 180, 380, sans(20), (178, 188, 204))
    fade = min(1.0, t / 1.0, max(0.0, (DUR - t) / 2.0))
    return (np.asarray(img, np.float32) * fade).astype(np.uint8)
def wrap(dd, text, x, y, w, font, fill):
    words_, line = text.split(), ''
    for wd_ in words_:
        tryl = (line + ' ' + wd_).strip()
        if dd.textlength(tryl, font=font) > w and line: dd.text((x, y), line, font=font, fill=fill); y += font.size + 8; line = wd_
        else: line = tryl
    if line: dd.text((x, y), line, font=font, fill=fill)

if __name__ == '__main__':
    if sys.argv[1] == 'stills':
        for s in sys.argv[2:]: Image.fromarray(frame(float(s))).save(f'still_{s}.jpg', quality=90)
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
