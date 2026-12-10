"""What We Hear in Each Other: the video. Four players as four lights; what they hear of each other drawn between them.
Driven by the piece's own score and relations log (who heard whom, what each did with it), so the picture moves with
the music. usage: python3 listen.py TAG t0 t1 out.mp4   or   python3 listen.py TAG still t out.png
TAG: the pass, e.g. pass1 (reads TAG.score.json, TAG.relations.json, TAG.wav in the piece's folder)."""
import json, math, re, sys, subprocess, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.io import wavfile

W, H, FPS = 1280, 720, 30
HERE = '/home/claude/soundstudio/pieces/listening'
TAG = sys.argv[1]
S = json.load(open(f'{HERE}/{TAG}.score.json')); RL = json.load(open(f'{HERE}/{TAG}.relations.json'))
_sr, _x = wavfile.read(f'{HERE}/{TAG}.wav'); LENGTH = len(_x) / _sr
NAMES = RL['players']; NP = len(NAMES)
COL = {'guitar': (255, 200, 110), 'cello': (240, 120, 70), 'flute': (215, 230, 255), 'harmonica': (110, 170, 255)}
_N = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def midi(n): m = re.match(r"([A-G])(#|b)?(-?\d)", n); return 12 * (int(m[3]) + 1) + _N[m[1]] + (1 if m[2] == '#' else -1 if m[2] == 'b' else 0)
NOTES = []                                         # (t0, t1, hz, player index, vel)
for e in S['events']:
    j = NAMES.index(e['player'])
    if e['src'] in ('cello', 'flute'):
        t = e['t']; spb = 60 / e['bpm']
        for tok in e['notes'].split():
            n, b = tok.split(':'); d = float(b) * spb; NOTES.append((t, t + d, 440 * 2 ** ((midi(n) - 69 + e['cents'] / 100) / 12), j, e['vel'])); t += d
    else:
        c = e.get('cents', 0) if e['src'] == 'nylon' else (e['bend'][0][1] if e.get('bend') else 0)
        NOTES.append((e['t'], e['t'] + e['len'] * (0.6 if e['src'] == 'nylon' else 1), 440 * 2 ** ((midi(e['note']) - 69 + c / 100) / 12), j, e['vel']))
NOTES.sort()
SECT = [l for l in RL['log'] if 'section' in l]; PHR = [l for l in RL['log'] if 'player' in l]
def section_at(t):
    s = SECT[0]
    for x in SECT:
        if x['t'] <= t: s = x
    return s
def smooth(u): u = min(max(u, 0.0), 1.0); return u * u * (3 - 2 * u)
# where each player stands, by relationship (screen fractions), eased between sections over 4 s
BASE = [(-1, -1), (-1, 1), (1, -1), (1, 1)]
def layout(rel, leader, t):
    L = []
    for j in range(NP):
        bx, by = BASE[j]
        if rel == 'strangers': r = 0.40; x, y = bx * r, by * 0.36; x += 0.03 * math.sin(t * 0.3 + j * 2); y += 0.03 * math.cos(t * 0.27 + j)
        elif rel == 'follow':
            if j == leader: x, y = 0.0, -0.05
            else: k = [q for q in range(NP) if q != leader].index(j); x, y = (k - 1) * 0.28, 0.25
        elif rel == 'conversation': a = math.pi / 4 + j * math.pi / 2 + 0.05 * t; x, y = 0.24 * math.cos(a), 0.28 * math.sin(a)
        elif rel == 'argument': x, y = bx * 0.36 + 0.012 * math.sin(t * 23 + j), by * 0.32 + 0.012 * math.cos(t * 19 + j * 3)
        else: x, y = bx * 0.13, by * 0.13
        L.append((x, y))
    return L
def positions(t):
    s = section_at(t); prev = [x for x in SECT if x['t'] < s['t']]
    cur = layout(s['rel'], [x for x in range(NP) if any(s['listening'][q][x] > 0.3 for q in range(NP))][0] if s['rel'] == 'follow' else 0, t)
    if prev:
        p = prev[-1]; old = layout(p['rel'], [x for x in range(NP) if any(p['listening'][q][x] > 0.3 for q in range(NP))][0] if p['rel'] == 'follow' else 0, t)
        u = smooth((t - s['t']) / 4.0); cur = [(o[0] + (c[0] - o[0]) * u, o[1] + (c[1] - o[1]) * u) for o, c in zip(old, cur)]
    # in the unison and the last chord they become one light
    uni = [l for l in PHR if l['what'] in ('in unison', 'the last chord')]
    if uni and t >= uni[0]['t'] - 2:
        u = smooth((t - uni[0]['t'] + 2) / 6.0); cur = [(x * (1 - u), y * (1 - u)) for x, y in cur]
    return [(W / 2 + x * W * 0.8, H / 2 + y * H * 0.9) for x, y in cur]
SPR = {}
def sprite(r):
    r = int(max(1, r))
    if r not in SPR: n = r * 3; y, x = np.mgrid[-n:n + 1, -n:n + 1]; SPR[r] = np.exp(-(x * x + y * y) / (2.0 * r * r)).astype(np.float32)
    return SPR[r]
def glow(img, x, y, r, col, a):
    if a <= 0.002: return
    s = sprite(r); n = s.shape[0] // 2; x, y = int(x), int(y)
    x0, x1, y0, y1 = max(0, x - n), min(W, x + n + 1), max(0, y - n), min(H, y + n + 1)
    if x0 >= x1 or y0 >= y1: return
    img[y0:y1, x0:x1] += s[y0 - (y - n):y1 - (y - n), x0 - (x - n):x1 - (x - n)][:, :, None] * (np.array(col, np.float32) * a)
def line(img, a, b, col, alpha, width=2, jitter=0.0, t=0.0):
    n = int(max(8, math.hypot(b[0] - a[0], b[1] - a[1]) / 6))
    for k in range(n + 1):
        u = k / n; x = a[0] + (b[0] - a[0]) * u; y = a[1] + (b[1] - a[1]) * u
        if jitter: x += jitter * math.sin(t * 31 + k * 1.7); y += jitter * math.cos(t * 27 + k * 2.3)
        glow(img, x, y, width, col, alpha)
def rough(f1, f2):
    r = 0.0
    for i in range(1, 5):
        for j in range(1, 5):
            a, b = f1 * i, f2 * j; s = 0.24 / (0.0207 * min(a, b) + 18.96); df = abs(a - b); r += min(1 / i, 1 / j) * (math.exp(-3.5 * s * df) - math.exp(-5.75 * s * df))
    return r
FONT = lambda size: ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf", size)
_TXT = {}
def text_layer(lines):
    key = json.dumps(lines)
    if key not in _TXT:
        im = Image.new('L', (W, H), 0); d = ImageDraw.Draw(im)
        for s, size, y in lines: f = FONT(size); w = d.textlength(s, font=f); d.text(((W - w) / 2, y), s, fill=255, font=f)
        _TXT[key] = np.asarray(im, np.float32)[:, :, None] / 255.0
    return _TXT[key]
rng = np.random.default_rng(3); DUST = np.stack([rng.uniform(0, W, 300), rng.uniform(0, H, 300), rng.uniform(0.2, 1, 300)], 1)
def frame(t):
    yy = np.linspace(0, 1, H, dtype=np.float32)[:, None]
    img = np.empty((H, W, 3), np.float32); img[:] = (np.array([10, 12, 26], np.float32) * (1 - yy) + np.array([22, 14, 30], np.float32) * yy)[:, None, :] if False else 0
    img += (np.array([9, 11, 24], np.float32) * (1 - yy) + np.array([20, 13, 28], np.float32) * yy)[:, None, :]
    dx = (DUST[:, 0] + t * 4 * DUST[:, 2]) % W; dy = (DUST[:, 1] + 3 * np.sin(t * 0.2 + DUST[:, 0])) % H
    img[dy.astype(int), dx.astype(int)] += (30 * DUST[:, 2])[:, None]
    pos = positions(t); s = section_at(t); rel = s['rel']; A = s['listening']
    act = [0.0] * NP; sounding = []
    for (t0, t1, hz, j, v) in NOTES:
        if t0 > t: break
        a = t - t0
        if a < 2.5: act[j] = max(act[j], v * 2 * math.exp(-a / 0.5) * (1 if t < t1 else 0.6))
        if t0 <= t < t1: sounding.append((hz, j))
    # the lines: how much each pair listens (the section's weights), how much they beat right now
    for j in range(NP):
        for k in range(j + 1, NP):
            w = max(abs(A[j][k]), abs(A[k][j])); r = sum(rough(h1, h2) for h1, p1 in sounding if p1 == j for h2, p2 in sounding if p2 == k)
            base = {'strangers': 0.0, 'follow': 0.25, 'conversation': 0.12, 'argument': 0.10, 'agreement': 0.3}.get(rel, 0) * (1 if w or rel != 'follow' else 0.15)
            if rel == 'agreement': base *= 0.6 + 0.8 * min(1, (t - s['t']) / 30)
            flick = min(1.0, 3 * r) * (0.5 + 0.5 * math.sin(t * 40 + j * 3 + k))
            col = tuple((np.array(COL[NAMES[j]]) + np.array(COL[NAMES[k]])) / 2)
            if rel == 'argument': col = (255, 90, 80)
            a_ = base + 0.35 * flick
            if a_ > 0.01: line(img, pos[j], pos[k], col, a_, 2 if rel != 'agreement' else 3, jitter=4 if rel == 'argument' else 0, t=t)
    # what was heard, travelling: from the one heard to the one who answers or echoes
    for l in PHR:
        if l['from'] is None or l['what'] in ('holds a note under',): continue
        a = t - l['t'] + 0.6
        if 0 <= a < 1.2:
            p0, p1 = pos[NAMES.index(l['from'])], pos[NAMES.index(l['player'])]
            for k in range(8):
                u = min(1, max(0, a / 1.0 - k * 0.04)); x = p0[0] + (p1[0] - p0[0]) * u; y = p0[1] + (p1[1] - p0[1]) * u - 40 * math.sin(math.pi * u)
                glow(img, x, y, 3, COL[l['from']], 0.7 * (1 - k / 9) * (1 - abs(2 * u - 1) * 0.3))
    # each phrase as it begins: a ring of its colour spreading from the player, what the others will hear
    for l in PHR:
        a = t - l['t']
        if 0 <= a < 3.0:
            j = NAMES.index(l['player']); x0, y0 = pos[j]; r = 20 + 150 * a; al = 0.10 * (1 - a / 3.0) ** 1.5
            if l['what'] == 'holds a note under': al *= 0.5
            if al > 0.004:
                x0i, x1i, y0i, y1i = int(max(0, x0 - r - 6)), int(min(W, x0 + r + 7)), int(max(0, y0 - r - 6)), int(min(H, y0 + r + 7))
                if x0i < x1i and y0i < y1i:
                    yy_, xx_ = np.mgrid[y0i:y1i, x0i:x1i]; d = np.hypot(xx_ - x0, yy_ - y0) - r
                    img[y0i:y1i, x0i:x1i] += np.exp(-d * d / 18.0)[:, :, None] * (np.array(COL[l['player']], np.float32) * al)
    # the players: their light, flaring with each note, a spark from each note flying out
    for j in range(NP):
        x, y = pos[j]; c = COL[NAMES[j]]
        glow(img, x, y, 34, c, 0.18 + 0.35 * act[j]); glow(img, x, y, 10, c, 0.6 + 0.6 * act[j]); glow(img, x, y, 4, (255, 255, 255), 0.6 + 0.4 * act[j])
    for (t0, t1, hz, j, v) in NOTES:
        if t0 > t: break
        a = t - t0
        if a < 1.6:
            x, y = pos[j]; ang = (hz % 97) / 97 * 2 * math.pi + j; d = 25 + 90 * a
            glow(img, x + d * math.cos(ang), y + d * math.sin(ang) - 20 * a, 2, COL[NAMES[j]], v * 1.4 * math.exp(-a / 0.5))
    img = np.clip(img, 0, 255)
    over = []
    if t < 8: over.append((text_layer([("What We Hear in Each Other", 50, 300), ("four players who listen", 26, 368), ("a guitar, a cello, a flute, a harmonica", 20, 420)]), smooth(t / 2) * smooth((8 - t) / 2)))
    for x in SECT:
        a = t - x['t']
        if x['t'] < 1: a = t - 8.5          # the first section's name waits for the title to go
        if 0.3 <= a < 6: over.append((text_layer([(x['section'], 28, 40)]), smooth((a - 0.3) / 1.2) * smooth((6 - a) / 1.5)))
    for (nm, k) in zip(NAMES, range(NP)):
        if t < 14: over.append((text_layer([(nm, 16, int(pos[k][1] + 44))]), 0))     # (names are drawn below, at the lights)
    if t > LENGTH - 9: over.append((text_layer([("What We Hear in Each Other", 34, 440), ("Claude (Opus 5.5), with Colin · Affinity Time Sound Studio", 18, 640)]), smooth((t - LENGTH + 9) / 2.5) * smooth((LENGTH - t) / 1.2)))
    for L_, a in over:
        if a > 0: img = img * (1 - L_ * a) + 235 * L_ * a
    # the names under the lights, in the first section and as the agreement begins
    if 8 < t < 20 or abs(t - [x['t'] for x in SECT if x['rel'] == 'agreement'][0] - 4) < 4:
        im = Image.fromarray(img.astype(np.uint8)); d = ImageDraw.Draw(im); f = FONT(15)
        fade = smooth(min(t - 8, 20 - t) / 2) if t < 20 else smooth((4 - abs(t - [x['t'] for x in SECT if x['rel'] == 'agreement'][0] - 4)) / 2)
        for j in range(NP):
            if fade > 0.02: w = d.textlength(NAMES[j], font=f); d.text((pos[j][0] - w / 2, pos[j][1] + 40), NAMES[j], fill=tuple(int(c * fade) for c in COL[NAMES[j]]), font=f)
        return np.asarray(im)
    return img.astype(np.uint8)

if __name__ == '__main__':
    if sys.argv[2] == 'still': Image.fromarray(frame(float(sys.argv[3]))).save(sys.argv[4]); sys.exit()
    t0, t1, out = float(sys.argv[2]), float(sys.argv[3]), sys.argv[4]; tmp = out.replace('.mp4', '.part.mp4')
    p = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                          '-c:v', 'libx264', '-crf', '20', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', tmp], stdin=subprocess.PIPE)
    for k in range(round(t0 * FPS), round(t1 * FPS)): p.stdin.write(frame(k / FPS).tobytes())
    p.stdin.close(); rc = p.wait()
    if rc == 0: os.replace(tmp, out)
    print(out, 'ok' if rc == 0 else 'FAILED')
