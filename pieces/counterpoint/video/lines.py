"""One Pulse, Many Lines: the video. A living score: each player's line is a thread of its own colour, drawn as it is
played, pitch up and time running from right to left past the present (a bright edge). Driven by the piece's own lines
(TAG.lines.json) and its bench (measure.py): the counter at the top is the effective number of independent lines in
4-bar windows, measured from the notes. In III a faint line runs from the organ to each player it is pulling, as bright
as the pull, and the pulled threads take on its colour. In IV the witness's thread is bright and the others dim.
usage: python3 lines.py TAG t0 t1 out.mp4   or   python3 lines.py TAG still t out.png"""
import json, sys, os, subprocess, math
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, HERE); import measure
W, H, FPS = 1280, 720, 30
TAG = sys.argv[1]
J = json.load(open(f'{HERE}/{TAG}.lines.json')); NAMES = J['players']; NP = len(NAMES)
from scipy.io import wavfile
_sr, _x = wavfile.read(f'{HERE}/{TAG}.wav'); LENGTH = len(_x) / _sr
COL = {'guitar': (255, 196, 96), 'cello': (238, 116, 64), 'flute': (226, 236, 255), 'harmonica': (96, 168, 255), 'organ': (196, 132, 255)}
MOV = [l for l in J['log'] if 'movement' in l]
WIN = measure.windows(TAG)
LINES = [sorted(L, key=lambda q: q['t']) for L in J['lines']]
OI = NAMES.index('organ')
def mov_at(t):
    m = MOV[0]
    for x in MOV:
        if x['t'] - 0.01 <= t: m = x
    return m
def neff_at(t):
    v = None
    for w in WIN:
        if w['t'] <= t: v = w
    return v
def steer_at(t):   # the pull in III, as the engine sets it (steerFrom 0.12 to steerTo 0.78 of the movement)
    m = mov_at(t)
    if not m['movement'].startswith('III'): return 0.0
    u = (t - m['t']) / (m['end'] - m['t']); return float(min(1, max(0, (u - 0.12) / (0.78 - 0.12))))
def witness_at(t):
    m = mov_at(t)
    for w in m.get('witnesses', []):
        if w['t'] <= t < w['end']: return NAMES.index(w['player']), w
    return None, None
PX, X0 = 92.0, int(W * 0.8)                  # pixels a second; the present
ymid = lambda m: int(H * 0.88 - (m - 36) / (98 - 36) * H * 0.74)
FONT = lambda s: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf', s)
_TX = {}
def text(lines):
    k = json.dumps(lines)
    if k not in _TX:
        im = Image.new('L', (W, H), 0); d = ImageDraw.Draw(im)
        for s, size, x, y, al in lines:
            f = FONT(size); w = d.textlength(s, font=f); xx = (W - w) / 2 if x is None else (x - w if al == 'r' else x); d.text((xx, y), s, fill=255, font=f)
        _TX[k] = np.asarray(im, np.float32)[:, :, None] / 255.0
    return _TX[k]
def smooth(u): u = min(max(u, 0.0), 1.0); return u * u * (3 - 2 * u)
yy = np.linspace(0, 1, H, dtype=np.float32)[:, None, None]
BG = (np.array([8, 10, 22], np.float32) * (1 - yy) + np.array([18, 12, 26], np.float32) * yy) * np.ones((1, W, 1), np.float32)
for m in range(36, 99, 12):                     # faint octave lines (each C)
    cv2.line(BG, (0, ymid(m)), (W, ymid(m)), (16, 18, 30), 1, cv2.LINE_AA)
def frame(t):
    img = BG.copy(); glow = np.zeros((H // 4, W // 4, 3), np.float32)
    s = steer_at(t); wi, wd = witness_at(t); heads = {}
    for j in range(NP):
        base = np.array(COL[NAMES[j]], np.float32)
        if j != OI and s > 0: base = base * (1 - 0.65 * s) + np.array(COL['organ'], np.float32) * 0.65 * s
        dim = 0.22 if (wi is not None and j != wi) else 1.0
        pts = []; prev = None
        for q in LINES[j]:
            if q['t'] > t: break
            if q['t'] + q['sec'] < t - X0 / PX: continue
            x0, x1 = X0 - (t - q['t']) * PX, X0 - (t - min(t, q['t'] + q['sec'])) * PX; y = ymid(q['m']) + (j - 2) * 2
            if prev is not None and abs(prev[0] - x0) < 6: pts.append((x0, prev[1])); pts.append((x0 + 3, y))
            else:
                if pts: heads.setdefault(j, None); cv2.polylines(img, [np.int32(np.array(pts) * 4)], False, tuple(float(c) * 0.85 * dim for c in base), 2, cv2.LINE_AA, shift=2); pts = []
                pts.append((x0, y))
            pts.append((x1, y)); prev = (x1, y)
            if q['t'] <= t < q['t'] + q['sec']: heads[j] = (x1, y, t - q['t'])
        if pts:
            P = np.int32(np.array(pts) * 4); cv2.polylines(img, [P], False, tuple(float(c) * 0.85 * dim for c in base), 2, cv2.LINE_AA, shift=2)
            cv2.polylines(glow, [np.int32(np.array(pts))], False, tuple(float(c) * 0.5 * dim for c in base), 2, cv2.LINE_AA, shift=2)
        if j in heads and heads[j]:
            x, y, a = heads[j]; r = 5 + 9 * math.exp(-a / 0.25)
            cv2.circle(img, (int(x), int(y)), int(r), tuple(float(c) * dim for c in base), -1, cv2.LINE_AA)
            cv2.circle(glow, (int(x / 4), int(y / 4)), int(r / 2 + 3), tuple(float(c) * dim for c in base), -1, cv2.LINE_AA)
    if s > 0.02 and OI in heads and heads[OI]:        # the pull: from the organ to each player it is pulling
        ox, oy, _ = heads[OI]
        for j, h in heads.items():
            if j != OI and h:
                cv2.line(glow, (int(ox / 4), int(oy / 4)), (int(h[0] / 4), int(h[1] / 4)), tuple(float(c) * 0.6 * s for c in COL['organ']), 1, cv2.LINE_AA)
                for k in range(0, 40, 2):           # a dotted thread on the picture itself
                    u0, u1 = k / 40, (k + 1) / 40
                    cv2.line(img, (int(ox + (h[0] - ox) * u0 - 40 * math.sin(math.pi * u0)), int(oy + (h[1] - oy) * u0)), (int(ox + (h[0] - ox) * u1 - 40 * math.sin(math.pi * u1)), int(oy + (h[1] - oy) * u1)), tuple(float(c) * 0.55 * s for c in COL['organ']), 1, cv2.LINE_AA)
    glow = cv2.GaussianBlur(glow, (0, 0), 3.0); img += cv2.resize(glow, (W, H), interpolation=cv2.INTER_LINEAR) * 1.6
    cv2.line(img, (X0, int(H * 0.08)), (X0, int(H * 0.92)), (60, 60, 80), 1, cv2.LINE_AA)     # the present
    img = np.clip(img, 0, 255)
    over = []
    if t < 7: over.append((text([("One Pulse, Many Lines", 44, None, 22, ''), ("five players, each its own line, in one time", 22, None, 80, '')]), smooth(t / 1.5) * smooth((7 - t) / 1.5)))
    m = mov_at(t); a = t - m['t']
    if m['movement'] != 'Coda' and t > 7:
        al = smooth((a - 0.3) / 1.0) * smooth((7 - a) / 1.5) if a < 7 else 0
        if m['movement'].startswith('I.') and t < 14: al = smooth((t - 7.3) / 1.0) * smooth((14 - t) / 1.5)
        if al > 0: over.append((text([(m['movement'], 26, 40, 30, '')]), al))
    if wi is not None and wd:
        a2 = t - wd['t']; al = smooth((a2 - 0.2) / 1.0) * smooth((wd['end'] - t) / 1.2)
        if al > 0: over.append((text([(f"{NAMES[wi]}: its own line, as it played it in II", 20, 40, 70, '')]), al))
    nv = neff_at(t)
    if nv and 7 < t < LENGTH - 9:
        over.append((text([("independent lines", 17, W - 40, 28, 'r'), (f"{nv['lines_independent']:.1f} of {nv['players']}", 30, W - 40, 50, 'r')]), 0.85))
    if 9 < t < 17 or (MOV[1]['t'] + 1 < t < MOV[1]['t'] + 9) or (MOV[4]['t'] + 1 < t < MOV[4]['t'] + 9):   # names beside the threads
        im = Image.fromarray(img.astype(np.uint8)); d = ImageDraw.Draw(im); f = FONT(15)
        for j, h in heads.items():
            if h: d.text((h[0] + 16, h[1] - 9), NAMES[j], fill=COL[NAMES[j]], font=f)
        img = np.asarray(im, np.float32)
    if t > LENGTH - 9: over.append((text([("One Pulse, Many Lines", 34, None, 300, ''), ("Claude (Opus 5.5), with Colin · Affinity Time Sound Studio", 18, None, 640, '')]), smooth((t - LENGTH + 9) / 2.5) * smooth((LENGTH - t) / 1.2)))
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
