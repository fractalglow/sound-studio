"""The bird ear, v0.2: a profile for birdsong that keeps exact pitch.
The studio's ear (read_music.py) finds notes and folds them into twelve pitch classes. Tested on the thrush model,
whose every syllable is known: dry, it found the right pitch for 190 of 278 syllables (68%) and heard 111 sounds that
were not sung; at 21 m in the forest, 71 of 278 (26%), with 474 sounds not sung (outtake ear 044). It looks for
fundamentals up to 2 kHz, and a thrush sings at 2 to 8; and a bird does not treat an octave as the same note.
So for birds the profile is not notes but energy: per moment (0.1 s, a bird's notes are short), the level in each
sixth-octave band from 1.5 to 10.7 kHz over that band's own background. No octave folding, no note-finding.
Tested by telling song types apart, which a listener does without naming a note. For each pair of songs, the best
alignment within 0.3 s, mean cosine over the song; then how often a pair of the same type outranks a pair of different
types (the area under the curve, 1 perfect, 0.5 chance):
  the thrush model, dry, 19 songs of 6 known types        0.995
  the same, at 21 m in the modelled forest                 0.984
  XC1036596, 20 songs, types guessed from the whistle      0.946   (not an independent check: the guess uses the
                                                                    whistle's pitch, which this ear also hears)
v0.2, centred: every thrush song fills much the same bands (2.5 to 5 kHz), so in v0.1 two songs of different types
still scored 0.64 alike (dry) and a map of two birds was an even lattice. Centring each band (taking away the mean over
the sounding moments, dividing by the spread) leaves what tells songs apart. Same test, same songs:
                                   v0.1 (as built)              v0.2 (centred)
                                   score  same   different      score  same   different
  the thrush model, dry            0.995  0.919  0.644          0.990  0.807  0.277
  the same, 21 m in the forest     0.984  0.889  0.576          0.992  0.784  0.238
  XC1036596, guessed types         0.946  0.920  0.410          0.898  0.793  0.062
The gap between same and different widens by a factor of two to three; the ranking holds on the model and drops on
the real bird (0.946 to 0.898). Kept for the maps, where the gap is what shows; both are reported.
usage (a library): bird_profiles(x, sr) -> moments x 16 bands; centre(P, ref) -> centred on ref's sounding moments;
song_affinity(P, starts, durs) -> songs x songs.
"""
import numpy as np
from scipy import signal

BIRD_EDGES = 1500 * 2 ** (np.arange(0, 17) / 6)            # sixth-octave bands, 1.5 to 10.7 kHz
HOP = 0.1

def bird_profiles(x, sr, hop=HOP):
    f, t, Z = signal.stft(x, fs=sr, nperseg=1024, noverlap=1024 - 256, window='hann'); Pw = np.abs(Z) ** 2
    B = np.array([Pw[(f >= a) & (f < b)].sum(0) for a, b in zip(BIRD_EDGES[:-1], BIRD_EDGES[1:])])
    db = 10 * np.log10(B + 1e-20)
    floor = np.maximum(np.percentile(db, 30, axis=1, keepdims=True), db.max() - 70)   # a rendering's digital silence is no background
    lv = np.clip(db - floor - 6, 0, None)
    n = int(t[-1] / hop); P = np.zeros((n, B.shape[0]))
    for i in range(n): P[i] = lv[:, (t >= i * hop) & (t < (i + 1) * hop)].mean(1)
    return P

def centre(P, ref=None):
    R = P if ref is None else ref
    act = R.sum(1) > 0; mu = R[act].mean(0); sd = R[act].std(0) + 1e-9
    Q = np.zeros_like(P); a = P.sum(1) > 0; Q[a] = (P[a] - mu) / sd
    return Q

def song_affinity(P, starts, durs, hop=HOP, shift=3):
    U = P / np.maximum(np.linalg.norm(P, axis=1, keepdims=True), 1e-12)
    segs = [U[int(s / hop):int((s + d) / hop)] for s, d in zip(starts, durs)]
    n = len(segs); A = np.full((n, n), np.nan)
    for i in range(n):
        for j in range(n):
            if i == j: continue
            best = -1.0
            for sh in range(-shift, shift + 1):
                a, b = segs[i], segs[j]
                if sh > 0: b = b[sh:]
                elif sh < 0: a = a[-sh:]
                m = min(len(a), len(b))
                if m >= 5: best = max(best, float(np.mean(np.sum(a[:m] * b[:m], 1))))
            A[i, j] = best
    return A
