"""Bird maps: each bird against itself, and one bird against the other, from the bird ear (bird_ear.py).
Made as the shadowmap and the cross-map are (cosine affinity of moment profiles, averaged forward), at the bird ear's
time scale: moments of 0.1 s, averaged over 1 s (a thrush's song lasts 1 to 2.5 s). There is no home key in
birdsong, so colour here is not direction: it is pitch height, the profile's centre (low red, middle green, high blue).
usage: bird_cross.py stem_a.wav stem_b.wav out title label_a label_b [score.json]
Writes out.cross.npz/.txt/.json/.png (the three maps and, per marked stretch, the match at each offset).
The pictures are song maps: a thrush sings in songs, and the bird ear was tested on telling songs apart, so each point
of a picture is the affinity of the two songs sounding at those two moments (their best alignment within 0.3 s), and
silence is dark. Songs are found in each bird's own render (level over its background, gaps under 0.5 s closed). The
offsets per stretch are measured on the moment-by-moment map (0.1 s), not on the song map."""
import sys, json
import numpy as np
from scipy.io import wavfile
sys.path.insert(0, '/home/claude/soundstudio/ear')
import bird_ear as be, crossmap as cm

def load(p):
    sr, x = wavfile.read(p); x = x.astype(np.float64); x = x.mean(1) if x.ndim > 1 else x; return sr, x / max(np.abs(x).max(), 1e-12)
def smooth_cross(Pa, Pb, L=10):
    na = lambda P: P / np.maximum(np.linalg.norm(P, axis=1, keepdims=True), 1e-12) * (np.linalg.norm(P, axis=1, keepdims=True) > 0)
    X = na(Pa) @ na(Pb).T; n = len(X); E = np.zeros_like(X); C = np.zeros_like(X)
    for k in range(L): E[:n - k, :n - k] += X[k:, k:]; C[:n - k, :n - k] += 1
    return E / np.maximum(C, 1)
def height(P):
    w = P.sum(1); c = (P * np.arange(P.shape[1])).sum(1) / np.maximum(w, 1e-12) / (P.shape[1] - 1)
    return np.where(w > 0, c, 0.5)
def songs_of(x, sr, hop=0.1):
    from scipy import signal
    f, t, Z = signal.stft(x, fs=sr, nperseg=1024, noverlap=1024 - 256); e = 10 * np.log10((np.abs(Z[(f > 1500) & (f < 10000)]) ** 2).sum(0) + 1e-20)
    act = e > max(np.percentile(e, 30), e.max() - 70) + 12; dt = t[1] - t[0]; runs = []; i = 0
    while i < len(act):
        if act[i]:
            j = i
            while j < len(act) and act[j]: j += 1
            if runs and (t[i] - runs[-1][1]) < 0.5: runs[-1][1] = t[j - 1]
            else: runs.append([t[i], t[j - 1]])
            i = j
        else: i += 1
    return [(a, b - a) for a, b in runs if b - a >= 0.6]
def song_map(Ca, Cb, sa, sb, n, hop=0.1, pa=None, pb=None):
    pa, pb = pa or sa, pb or sb
    U = lambda P: P / np.maximum(np.linalg.norm(P, axis=1, keepdims=True), 1e-12)
    Ua, Ub = U(Ca), U(Cb); M = np.zeros((n, n), np.float32)
    for (t1, d1), (u1, e1) in zip(sa, pa):
        A = Ua[int(t1 / hop):int((t1 + d1) / hop)]
        for (t2, d2), (u2, e2) in zip(sb, pb):
            B = Ub[int(t2 / hop):int((t2 + d2) / hop)]; best = -1
            for sh in range(-3, 4):
                a, b = (A, B[sh:]) if sh > 0 else (A[-sh:], B) if sh < 0 else (A, B)
                m = min(len(a), len(b))
                if m >= 5: best = max(best, float(np.mean(np.sum(a[:m] * b[:m], 1))))
            M[int(u1 / hop):int((u1 + e1) / hop), int(u2 / hop):int((u2 + e2) / hop)] = max(best, 0) ** 2   # squared: like r², the share of the two profiles held in common
    return M
def main(wa, wb, out, title, la, lb, scorefile=None):
    (sa, xa), (sb, xb) = load(wa), load(wb)
    Pa, Pb = be.bird_profiles(xa, sa), be.bird_profiles(xb, sb); n = min(len(Pa), len(Pb)); Pa, Pb = Pa[:n], Pb[:n]
    aa, ab = Pa.sum(1) > 0, Pb.sum(1) > 0
    ha, hb = (height(Pa) - 0.5) * 2.2 / 12, (height(Pb) - 0.5) * 2.2 / 12          # colour from the uncentred profile
    ref = np.vstack([Pa, Pb]); Ca, Cb = be.centre(Pa, ref), be.centre(Pb, ref)   # both birds centred alike (bird ear v0.2)
    E, Ea, Eb = smooth_cross(Ca, Cb), smooth_cross(Ca, Ca), smooth_cross(Cb, Cb)
    hop = be.HOP; dur = n * hop
    np.savez_compressed(out + '.cross.npz', E=E.astype(np.float32), Ea=Ea.astype(np.float32), Eb=Eb.astype(np.float32), dTa=ha, dTb=hb, act_a=aa, act_b=ab, hop=hop, dur=dur,
                        key='', keynote='none: colour is pitch height (low red, middle green, high blue)')
    lines = [f'{title}: {la} against {lb}', 'Bird ear v0.2 (bird_ear.py): moments of 0.1 s, sixth-octave bands 1.5 to 10.7 kHz, both birds centred alike, affinity averaged over 1 s.',
             'Colour is pitch height, not direction: birdsong has no home key.', 'Offsets to the nearest 0.1 s.', '']
    rows = []
    if scorefile:
        marks = json.load(open(scorefile))['marks']; ML = int(round(9 / hop))
        lines.append(f'Where the cross-map is brightest, stretch by stretch: the offset of {lb} after {la} (negative: {lb} ahead).')
        lines.append(f"{'stretch':<52}{'peak offset':>12}{'affinity':>10}{'on the diagonal':>17}")
        for k, m in enumerate(marks):
            t0 = m['t']; t1 = marks[k + 1]['t'] if k + 1 < len(marks) else dur
            i0, i1 = int(t0 / hop), min(int(t1 / hop), n)
            prof = []
            for l in range(-ML, ML + 1):
                v = [E[i, i + l] for i in range(i0, i1) if 0 <= i + l < n and aa[i] and ab[i + l]]
                prof.append(np.mean(v) if v else np.nan)
            prof = np.array(prof)
            if np.all(np.isnan(prof)): continue
            j = int(np.nanargmax(prof)); off = (j - ML) * hop
            rows.append(dict(label=m['label'], t0=t0, t1=t1, peak_s=round(off, 2), peak=float(prof[j]), diag=float(prof[ML]), profile=[None if np.isnan(x) else round(float(x), 4) for x in prof]))
            lines.append(f"{m['label'][:50]:<52}{off:>+10.1f} s{prof[j]:>10.2f}{prof[ML]:>17.2f}")
    open(out + '.cross.txt', 'w').write('\n'.join(lines) + '\n'); json.dump(rows, open(out + '.cross.json', 'w'), indent=1)
    sa_songs, sb_songs = songs_of(xa, sa), songs_of(xb, sb); sa, sb_ = sa_songs, sb_songs
    # held songs, for the pictures: each song stands until the bird's next song (at most 6 s), so a map is a mosaic of
    # song against song rather than a lattice of dots with the silences between. The affinities are of the songs alone.
    def held(songs):
        return [(t, min((songs[i + 1][0] if i + 1 < len(songs) else t + d), t + max(d, 6.0)) - t) for i, (t, d) in enumerate(songs)]
    pa_, pb_ = held(sa), held(sb_)
    Sab, Saa, Sbb = song_map(Ca, Cb, sa, sb_, n, pa=pa_, pb=pb_), song_map(Ca, Ca, sa, sa, n, pa=pa_, pb=pa_), song_map(Cb, Cb, sb_, sb_, n, pa=pb_, pb=pb_)
    # for the song maps: a moment is lit only inside a found song, and its colour is that song's pitch height (the
    # centroid of its mean uncentred profile), scaled from the lowest song heard by either bird (red) to the highest (blue)
    def song_h(P, songs): return [height(P[int(t / hop):int((t + d) / hop)].mean(0, keepdims=True))[0] for t, d in songs]
    hs_a, hs_b = song_h(Pa, sa), song_h(Pb, sb_); lo, hi = min(hs_a + hs_b), max(hs_a + hs_b)
    def fill(songs, hs):
        h = np.zeros(n); m = np.zeros(n, bool)
        for (t, d), v in zip(songs, hs): i, j = int(t / hop), int((t + d) / hop); h[i:j] = ((v - lo) / (hi - lo + 1e-12) - 0.5) * 2 / 12; m[i:j] = True
        return h, m
    ha, aa = fill(pa_, hs_a); hb, ab = fill(pb_, hs_b)
    np.savez_compressed(out + '.songmaps.npz', ab=Sab, aa=Saa, bb=Sbb, songs_a=np.array(sa), songs_b=np.array(sb_), hop=hop, dTa=ha, dTb=hb, held_a=aa, held_b=ab)
    lines.insert(4, f'Songs found in each render: {len(sa)} by {la}, {len(sb_)} by {lb}.')
    open(out + '.cross.txt', 'w').write('\n'.join(lines) + '\n')
    cm.picture(out, title, la, lb, Sab, Saa, Sbb, ha, hb, aa, ab, dur, scorefile, rows,
               colour_note='Song maps: each song held until the next; brightness, how alike two songs are, squared (bird ear v0.2). Colour: song pitch, lowest heard red, highest blue. Read from each bird in the forest.', step='0.1 s')
    print('\n'.join(lines))
if __name__ == '__main__':
    main(*sys.argv[1:8])
