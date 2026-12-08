"""Three-panel video for "Call and Response": the voice against itself, the voice against the guitar, the guitar against
itself, each accumulating as the present moves; under them, the voice-against-guitar map turned so that time runs
across and the guitar's offset from the voice runs up, where the answer's stripe steps down to "together" and through.
usage: triptych.py stills T1 [T2 ...] | video OUT.mp4"""
import sys, json, subprocess, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, '/home/claude/soundstudio/ear')
import pictures as pic
from scipy.io import wavfile

P_ = '/home/claude/soundstudio/pieces/blues/'
Z = np.load(P_ + 'pass2.cross.npz')
import crossmap as cm
KEYNOTE = str(Z['keynote'])
E, Ea, Eb, dTa, dTb, aa, ab, HOP = Z['E'], Z['Ea'], Z['Eb'], Z['dTa'], Z['dTb'], Z['act_a'], Z['act_b'], float(Z['hop'])
n = len(E)
rows = json.load(open(P_ + 'pass2.cross.json'))
marks = json.load(open(P_ + 'pass2.score.json'))['marks']
WAV = P_ + 'pass2.wav'
sr, x = wavfile.read(WAV); DUR = len(x) / sr
F = '/usr/share/fonts/truetype/google-fonts/ofl/'
serif = lambda s: ImageFont.truetype(F + 'crimsontext/CrimsonText-Regular.ttf', s)
ital = lambda s: ImageFont.truetype(F + 'crimsontext/CrimsonText-Italic.ttf', s)
sans = lambda s: ImageFont.truetype(F + 'sourcesans3/SourceSans3[wght].ttf', s)
W, H, FPS = 1920, 1080, 30
BG = np.array([14, 16, 21], np.float32) / 255
ca, cb = pic.dir_colour(dTa), pic.dir_colour(dTb)

def rgb(M, A, Bc, AA, AB):
    img = (A[:, None, :] + Bc[None, :, :]) / 2 * np.clip(M, 0, 1)[:, :, None]
    img[~np.outer(AA, AB)] = 0
    return np.clip(img * 1.5, 0, 1).astype(np.float32)

PS = 380; GAP = 90; X0 = (W - (3 * PS + 2 * GAP)) // 2; Y0 = 125
def up(img, w, h):
    return np.asarray(Image.fromarray((img * 255).astype(np.uint8)).resize((w, h), Image.LANCZOS), np.float32) / 255
panels = [up(rgb(Ea, ca, ca, aa, aa), PS, PS), up(rgb(E, ca, cb, aa, ab), PS, PS), up(rgb(Eb, cb, cb, ab, ab), PS, PS)]
# the strip: time across, the guitar's offset from the voice up (+9 s at the top: the guitar behind; -9 s at the bottom: ahead)
ML = int(round(9 / HOP)); CX = rgb(E, ca, cb, aa, ab)
strip = np.zeros((2 * ML + 1, n, 3), np.float32)
for r, l in enumerate(range(ML, -ML - 1, -1)):
    for i in range(n):
        if 0 <= i + l < n: strip[r, i] = CX[i, i + l]
SX0, SW, SY0, SH = X0, 3 * PS + 2 * GAP, 582, 168
stripU = up(strip, SW, SH)

base = Image.new('RGB', (W, H), tuple((BG * 255).astype(int))); d = ImageDraw.Draw(base)
d.text((X0, 18), 'Call and Response', font=serif(46), fill=(236, 240, 246))
d.text((X0 + 380, 34), 'a blues: a voice calls, a guitar answers, sooner each chorus, until they meet and pass', font=ital(25), fill=(150, 164, 186))
for k, (t1, t2) in enumerate((('The voice', 'against itself'), ('The voice against the guitar', 'rows: the voice   columns: the guitar'), ('The guitar', 'against itself'))):
    x = X0 + k * (PS + GAP)
    d.text((x, Y0 - 34), t1, font=sans(24), fill=(214, 222, 234))
    d.text((x, Y0 + PS + 6), t2, font=sans(18), fill=(124, 138, 160))
    d.rectangle([x - 1, Y0 - 1, x + PS, Y0 + PS], outline=(46, 52, 64))
d.text((X0, SY0 - 44), 'The voice against the guitar, turned: time runs across, the guitar’s offset from the voice runs up', font=sans(23), fill=(190, 200, 216))
d.rectangle([SX0 - 1, SY0 - 1, SX0 + SW, SY0 + SH], outline=(46, 52, 64))
for lab, off in (('the guitar 9 s behind', 9), ('together', 0), ('the guitar 9 s ahead', -9)):
    yy = SY0 + (ML - off / HOP) / (2 * ML) * SH
    tw = d.textlength(lab, font=sans(18)); d.text((SX0 - 14 - tw, yy - 11), lab, font=sans(18), fill=(124, 138, 160))
for tt in range(0, int(DUR), 60):
    xx = SX0 + tt / (n * HOP) * SW; d.text((xx - 10, SY0 + SH + 4), f'{tt // 60}:00', font=sans(16), fill=(104, 118, 140))
CY0, CH = 832, 112
d.text((X0, CY0 - 40), 'How well they match at each offset, chorus by chorus (to the nearest half second)', font=sans(21), fill=(190, 200, 216))
d.text((X0, H - 58), f'Colour: direction relative to home, {KEYNOTE}: red toward home, green balanced, blue away. Brightness: affinity.', font=sans(17), fill=(110, 124, 146))
d.text((X0, H - 32), 'Claude (Opus 5.5)  ·  Affinity Time Sound Studio  ·  every sound physically modeled; each map read from that voice played alone', font=sans(17), fill=(104, 118, 140))
BASE = np.asarray(base, np.float32) / 255
yz = (SY0 + (ML / (2 * ML)) * SH)                                         # the "together" line
BASE[int(yz), SX0:SX0 + SW] = BASE[int(yz), SX0:SX0 + SW] * 0.4 + np.array([0.35, 0.38, 0.45]) * 0.6

WRITTEN = [7.27, 3.64, 1.82, 0.0, -1.82, -3.64]
CHOR = [r for r in rows if r['label'].split()[0] in ('I.', 'II.', 'III.', 'IV.', 'V.', 'VI.')]
V = np.full((n, 2 * ML + 1), np.nan, np.float32)
for i in range(n):
    for q, l in enumerate(range(-ML, ML + 1)):
        if 0 <= i + l < n and aa[i] and ab[i + l]: V[i, q] = E[i, i + l]
def live_profile(r, m):
    i0, i1 = int(r['t0'] / HOP), min(int(r['t1'] / HOP), n)
    j = min(int(m), i1)
    if j <= i0: return None
    blk = V[i0:j]; cnt = np.sum(~np.isnan(blk), 0)
    return np.where(cnt > 0, np.nansum(blk, 0) / np.maximum(cnt, 1), np.nan)
CW = (SW - 5 * 20) / 6
def curves(t):
    im = Image.new('RGBA', (W, 200), (0, 0, 0, 0)); dd = ImageDraw.Draw(im)
    m = t / HOP
    for q, r in enumerate(CHOR):
        x0 = X0 + q * (CW + 20); prof = live_profile(r, m)
        done = m >= r['t1'] / HOP
        if prof is None or np.all(np.isnan(prof)):
            dd.rectangle([x0, 30, x0 + CW, 30 + CH], outline=(40, 46, 58)); dd.text((x0 + 6, 34), r['label'].split()[0], font=sans(19), fill=(90, 100, 118)); continue
        rr = dict(r, peak_s=(int(np.nanargmax(prof)) - ML) * HOP, peak=float(np.nanmax(prof)))
        cm.draw_curve(dd, prof, x0, 30, CW, CH, ML, rr, 'the voice', 'the guitar', sans, live=not done)
        if done:
            dd.rectangle([x0, 30 + CH + 24, x0 + CW, 30 + CH + 52], fill=(14, 16, 21, 255))
            dd.text((x0, 30 + CH + 26), f"heard {rr['peak_s']:+.1f} s   written {WRITTEN[q]:+.1f} s", font=sans(16), fill=(170, 182, 202))
    lab = [mk for mk in marks if mk['t'] <= t]; lab = lab[-1]['label'] if lab else ''
    tw = dd.textlength(lab, font=serif(30)); dd.text((X0 + SW - tw, -4), lab, font=serif(30), fill=(232, 236, 242, 255))
    return np.asarray(im, np.float32) / 255
CAPS = {}

yy_, xx_ = np.mgrid[-40:41, -40:41]; GLOW = np.exp(-(xx_ ** 2 + yy_ ** 2) / (2 * 12.0 ** 2)).astype(np.float32)[..., None] * np.array([1.0, 0.95, 0.85], np.float32)
def frame(t):
    f = BASE.copy()
    m = min(t / HOP, n)
    k = int(m / n * PS)
    for j, pnl in enumerate(panels):
        x = X0 + j * (PS + GAP)
        if k > 0:
            f[Y0:Y0 + k, x:x + k] = pnl[:k, :k] * 1.0 + BG * (1 - pnl[:k, :k].max(-1, keepdims=True).clip(0, 1)) * 0
            band = slice(max(0, k - 3), k)                                  # now, against everything heard: the newest row and column
            f[Y0 + band.start:Y0 + band.stop, x:x + k] = np.clip(pnl[band, :k] * 1.8 + 0.04, 0, 1)
            f[Y0:Y0 + k, x + band.start:x + band.stop] = np.clip(pnl[:k, band] * 1.8 + 0.04, 0, 1)
        cy, cx = Y0 + k, x + k                                              # the present, a light on the diagonal
        y0_, y1_, x0_, x1_ = max(cy - 40, Y0), min(cy + 41, Y0 + PS), max(cx - 40, x), min(cx + 41, x + PS)
        if y1_ > y0_ and x1_ > x0_:
            f[y0_:y1_, x0_:x1_] += GLOW[y0_ - (cy - 40):y1_ - (cy - 40), x0_ - (cx - 40):x1_ - (cx - 40)] * 0.45
    ks = int(m / n * SW)
    if ks > 0: f[SY0:SY0 + SH, SX0:SX0 + ks] = np.maximum(f[SY0:SY0 + SH, SX0:SX0 + ks], stripU[:, :ks] * 1.15)
    if 0 < ks < SW: f[SY0:SY0 + SH, SX0 + ks:SX0 + ks + 2] = np.array([0.8, 0.78, 0.7])
    cv = curves(t); yC = CY0 - 30
    a = cv[..., 3:4]; f[yC:yC + 200] = f[yC:yC + 200] * (1 - a) + cv[..., :3] * a
    fade = min(1.0, t / 1.0, max(0.0, (DUR - t) / 2.0))
    return (np.clip(f * fade, 0, 1) * 255).astype(np.uint8)

if __name__ == '__main__':
    if sys.argv[1] == 'stills':
        for s in sys.argv[2:]: Image.fromarray(frame(float(s))).save(f'still_{s}.jpg', quality=92)
    else:
        out = sys.argv[2]; tmp = 'tmp_' + out
        p = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-i', WAV,
                              '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '256k', '-shortest', '-movflags', '+faststart', tmp], stdin=subprocess.PIPE)
        N = int(DUR * FPS)
        for i in range(N):
            p.stdin.write(frame(i / FPS).tobytes())
            if i % 900 == 0: print(f'{i}/{N}', flush=True)
        p.stdin.close()
        if p.wait() == 0: os.replace(tmp, out); print('done', out)
