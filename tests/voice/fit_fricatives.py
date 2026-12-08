# Voice v1.0 step 4 (superseded in v1.1 by fric_scan.sh: with jet losses a fricative is no longer quieter for being wider, so bisection fails)
# Voice v1.0 step 4: each voiceless fricative's constriction area set so its level against the vowel is the published one
# (Jongman, Wayland and Wong 2000, Table V); strength and breadth of the noise held fixed. Bisection on log area.
import json, os, subprocess, sys, numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly
H = os.path.dirname(os.path.abspath(__file__)); OUT = sys.argv[1]; K, ST = sys.argv[2], sys.argv[3]
TARGET = {'f': -20.8, 'th': -21.9, 's': -11.0, 'sh': -9.9}
lo = {c: np.log(0.01) for c in TARGET}; hi = {c: np.log(0.6) for c in TARGET}; hist = []
def level(c):
    M = json.load(open(f'{OUT}/cons_fric_meta.json'))['items'][f'a_{c}']; sr, x = wavfile.read(f'{OUT}/cons_a_{c}.wav'); x = resample_poly(x.astype(float), 1, 2); sr //= 2
    seg = [s for s in M['segments'] if s['p'] == c][0]; mid = seg['t'] + seg['d'] / 2; v = [s for s in M['segments'] if s['p'] == 'aa'][1]
    vr = np.sqrt(np.mean(x[int(v['t'] * sr):int((v['t'] + v['d']) * sr)] ** 2)); nr = np.sqrt(np.mean(x[int((mid - 0.04) * sr):int((mid + 0.04) * sr)] ** 2))
    return 20 * np.log10(nr / vr)
for it in range(10):
    A = {c: float(np.exp((lo[c] + hi[c]) / 2)) for c in TARGET}
    subprocess.run(['node', f'{H}/consonants.js', OUT, 'fric', K, '-', ST], check=True, capture_output=True, env={**os.environ, 'FRIC_AREAS': json.dumps(A)})
    L = {c: level(c) for c in TARGET}; hist.append({'areas': A, 'levels': L})
    for c in TARGET:                    # wider is quieter (slower jet): too loud -> widen
        if L[c] > TARGET[c]: lo[c] = np.log(A[c])
        else: hi[c] = np.log(A[c])
    print(it, {c: (round(A[c], 4), round(L[c], 1)) for c in TARGET})
json.dump(hist, open(f'{OUT}/fit_history.json', 'w'))
