"""What Is Under the Surface, the Blender video: put the notes (overlay.py) over Blender's water (plate.py's frames).
The water was rendered at 10 frames a second, 960x540; each 30 fps frame blends the two nearest water frames,
scaled to 1280x720, and the notes are drawn on it at their own time, as ocean.py drew them.
usage: python3 compose.py PLATES T0 T1 OUT.mp4      (frames [T0, T1) seconds; one encoded file per call)
"""
import sys, os, math, subprocess
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import overlay as O

PLATES, T0, T1, OUT = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]), sys.argv[4]
W, H, FPS, FPS_P = O.W, O.H, O.FPS, 10
_cache = {}
def plate(k):
    k = max(0, k)
    if k not in _cache:
        if len(_cache) > 4: _cache.clear()
        p = os.path.join(PLATES, f'{k:05d}.jpg')
        if not os.path.exists(p):               # past the last water frame: hold the last one
            ks = sorted(int(f[:5]) for f in os.listdir(PLATES) if f.endswith('.jpg') and f[:5].isdigit())
            p = os.path.join(PLATES, f'{min(ks, key=lambda j: abs(j - k)):05d}.jpg')
        _cache[k] = np.asarray(Image.open(p).convert('RGB').resize((W, H), Image.BICUBIC), np.float32)
    return _cache[k]
def water(t):
    x = t * FPS_P; a = int(math.floor(x)); f = x - a
    return plate(a) if f < 1e-6 else plate(a) * (1 - f) + plate(a + 1) * f

tmp = OUT[:-4] + '.part.mp4'
p = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                      '-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', tmp], stdin=subprocess.PIPE)
n0, n1 = round(T0 * FPS), round(T1 * FPS)
for n in range(n0, n1):
    t = n / FPS
    p.stdin.write(O.compose(water(t), t).tobytes())
p.stdin.close(); rc = p.wait()
if rc == 0: os.replace(tmp, OUT)
print(OUT, n1 - n0, 'frames', 'ok' if rc == 0 else 'FAILED', flush=True)
