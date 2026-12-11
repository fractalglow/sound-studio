"""Heard Late: the video. A living score, as in One Pulse, Many Lines: each player a thread of its own colour, drawn as it
is played, pitch up, time running right to left past the present. The network (guitar gold, cello copper, flute white)
plays solid threads; the newcomers (the piano, the liar, rose; the hurdy-gurdy, the crazy one, green; the harmonica, the
visionary, blue) play dashed ones. When a network player tries a newcomer's material, that stretch of its thread takes
the newcomer's colour. At the top right, the network's trust in each newcomer and what it hears again of each, from the
piece's own log (TAG.relations.json); at the top left, the network's key.
usage: python3 heard.py TAG t0 t1 out.mp4   or   python3 heard.py TAG still t out.png"""
import json, sys, os, subprocess, math
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
from scipy.io import wavfile
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W, H, FPS = 1280, 720, 30
TAG = sys.argv[1]
J = json.load(open(f'{HERE}/{TAG}.relations.json'))
_sr, _x = wavfile.read(f'{HERE}/{TAG}.wav'); LENGTH = len(_x) / _sr
NET = J['network']; NEW = [d['name'] for d in J['newcomers']]; ROLE = {d['name']: d['role'] for d in J['newcomers']}
NAMES = NET + NEW
COL = {'guitar': (255, 196, 96), 'cello': (238, 116, 64), 'flute': (226, 236, 255), 'piano': (255, 120, 170), 'hurdy-gurdy': (120, 222, 140), 'harmonica': (96, 168, 255)}
LINES = {k: sorted(v, key=lambda q: q['t']) for k, v in J['lines'].items()}
LOG = J['log']; SCORE = json.load(open(f'{HERE}/{TAG}.score.json')); MARKS = SCORE['marks']
KEYNAME = {'C': 'C', 'F': 'F', 'Bb': 'B♭', 'Eb': 'E♭', 'Ab': 'A♭'}
def bar_at(t):
    b = LOG[0]
    for x in LOG:
        if x['t'] <= t: b = x
    return b
def mark_at(t):
    m = None
    for x in MARKS:
        if x['t'] - 0.01 <= t: m = x
    return m
PX, X0 = 92.0, int(W * 0.8)
ymid = lambda m: int(H * 0.9 - (m - 36) / (98 - 36) * H * 0.72)
FONT = lambda s: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf', s)
def smooth(u): u = min(max(u, 0.0), 1.0); return u * u * (3 - 2 * u)
yy = np.linspace(0, 1, H, dtype=np.float32)[:, None, None]
BG = (np.array([8, 10, 22], np.float32) * (1 - yy) + np.array([18, 12, 26], np.float32) * yy) * np.ones((1, W, 1), np.float32)
for m in range(36, 99, 12): cv2.line(BG, (0, ymid(m)), (W, ymid(m)), (16, 18, 30), 1, cv2.LINE_AA)
_TX = {}
def text(items):
    k = json.dumps(items)
    if k not in _TX:
        im = Image.new('L', (W, H), 0); d = ImageDraw.Draw(im)
        for s, size, x, y, al in items:
            f = FONT(size); w = d.textlength(s, font=f); xx = (W - w) / 2 if x is None else (x - w if al == 'r' else x); d.text((xx, y), s, fill=255, font=f)
        _TX[k] = np.asarray(im, np.float32)[:, :, None] / 255.0
    return _TX[k]
def frame(t):
    img = BG.copy(); glow = np.zeros((H // 4, W // 4, 3), np.float32); heads = {}
    B = bar_at(t); gone = B['liarGone']
    for name in NAMES:
        net = name in NET
        for q in LINES[name]:
            if q['t'] > t: break
            if q['t'] + q['sec'] < t - X0 / PX: continue
            x0 = X0 - (t - q['t']) * PX; x1 = X0 - (t - min(t, q['t'] + q['sec'])) * PX; y = ymid(q['m'])
            col = np.array(COL[q['trial']] if q.get('trial') else COL[name], np.float32) * (0.9 if net else 0.75)
            thick = 3 if q.get('trial') else 2
            if net or q.get('trial'):
                cv2.line(img, (int(x0), y), (int(max(x0 + 1, x1)), y), tuple(map(float, col)), thick, cv2.LINE_AA)
            else:                                   # the newcomers: dashed
                for xa in np.arange(x0, x1, 9): cv2.line(img, (int(xa), y), (int(min(x1, xa + 5)), y), tuple(map(float, col)), 2, cv2.LINE_AA)
            cv2.line(glow, (int(x0 / 4), y // 4), (int(max(x0 + 4, x1) / 4), y // 4), tuple(float(c) * 0.5 for c in col), 2, cv2.LINE_AA)
            if q['t'] <= t < q['t'] + q['sec']: heads[name] = (x1, y, t - q['t'], col)
    for name, (x, y, a, col) in heads.items():
        r = 4 + 9 * math.exp(-a / 0.25); cv2.circle(img, (int(x), int(y)), int(r), tuple(map(float, col)), -1, cv2.LINE_AA)
        cv2.circle(glow, (int(x / 4), int(y / 4)), int(r / 2 + 3), tuple(map(float, col)), -1, cv2.LINE_AA)
    glow = cv2.GaussianBlur(glow, (0, 0), 3.0); img += cv2.resize(glow, (W, H), interpolation=cv2.INTER_LINEAR) * 1.5
    cv2.line(img, (X0, int(H * 0.12)), (X0, int(H * 0.93)), (60, 60, 80), 1, cv2.LINE_AA)
    # the panel: the network's trust in each newcomer, and what it hears again of each (bars)
    started = t >= LOG[12]['t'] - 0.5
    if started and t < LENGTH - 9:
        for i, name in enumerate(NEW):
            y0 = 30 + i * 34; c = COL[name]; tr = sum(r[i] for r in B['trust']) / len(B['trust'])
            cv2.rectangle(img, (W - 230, y0 + 14), (W - 70, y0 + 22), (40, 40, 56), -1)
            cv2.rectangle(img, (W - 230, y0 + 14), (W - 230 + int(160 * tr), y0 + 22), tuple(float(v) * 0.9 for v in c), -1)
            rh = B.get('reheard', [None] * 3)[i]
            if rh is not None: cv2.line(img, (W - 230 + int(160 * rh), y0 + 10), (W - 230 + int(160 * rh), y0 + 26), (210, 210, 220), 1, cv2.LINE_AA)
    img = np.clip(img, 0, 255)
    over = []
    if t < 7: over.append((text([("Heard Late", 46, None, 22, ''), ("a network, a liar, a crazy one and a visionary", 22, None, 82, '')]), smooth(t / 1.5) * smooth((7 - t) / 1.5)))
    m = mark_at(t)
    if m and t > 7:
        a = t - m['t']; al = smooth((a - 0.3) / 1.0) * smooth((7 - a) / 1.5) if a < 7 else 0
        if m['label'].startswith('I.') and t < 14: al = smooth((t - 7.3) / 1.0) * smooth((14 - t) / 1.5)
        if al > 0: over.append((text([(m['label'], 26, 40, 56, '')]), al))
    if 7 < t < LENGTH - 9:
        over.append((text([(f"the network's key: {KEYNAME[B['key']]}", 17, 40, 24, '')]), 0.8))
    if started and t < LENGTH - 9:
        items = [("trust (bar) · heard again (tick)", 13, W - 70, 8, 'r')]
        for i, name in enumerate(NEW):
            lab = f"{name}, the {ROLE[name]}" + (" (left)" if (ROLE[name] == 'liar' and gone is not None) else '')
            items.append((lab, 14, W - 240, 30 + i * 34 + 8, 'r'))
        over.append((text(items), 0.85))
    if 9 < t < 17 or (LOG[12]['t'] + 1 < t < LOG[12]['t'] + 10):
        im = Image.fromarray(img.astype(np.uint8)); d = ImageDraw.Draw(im); f = FONT(15)
        for name, (x, y, a, col) in heads.items(): d.text((x + 16, y - 9), name, fill=COL[name], font=f)
        img = np.asarray(im, np.float32)
    if t > LENGTH - 9: over.append((text([("Heard Late", 34, None, 300, ''), ("Claude (Opus 5.5), with Colin · Affinity Time Sound Studio", 18, None, 640, '')]), smooth((t - LENGTH + 9) / 2.5) * smooth((LENGTH - t) / 1.2)))
    for L_, al in over: img = img * (1 - L_ * al) + 232 * L_ * al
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
