# Stomp v0.2 readings from stomp.wav / stomp.json (bench/perc/stomp.js): each part's peak against the piano C3, its energy in
# octave bands (dB against its strongest band), its strongest frequency below 200 Hz, and how much of it is the crack (the
# first 3 ms, above 1 kHz) against the whole.
import json, sys
import numpy as np
from scipy.io import wavfile

OCT = [31.5, 63, 125, 250, 500, 1000, 2000, 4000, 8000]


def read(folder='.'):
    meta = json.load(open(f'{folder}/stomp.json')); sr, x = wavfile.read(f'{folder}/stomp.wav'); x = x.astype(float)
    P = meta['parts']; ends = [p['t'] for p in P[1:]] + [len(x) / sr]
    seg = {p['what']: x[int(p['t'] * sr):int(e * sr)] for p, e in zip(P, ends)}
    piano = np.max(np.abs(seg['piano C3'])); rows = []
    for p in P:
        y = seg[p['what']]; S = np.abs(np.fft.rfft(y)) ** 2; f = np.fft.rfftfreq(len(y), 1 / sr)
        ob = [S[(f >= c / 2 ** 0.5) & (f < c * 2 ** 0.5)].sum() for c in OCT]; mx = max(ob)
        lo = (f > 15) & (f < 200)
        head = y[:int(0.003 * sr)]; H = np.abs(np.fft.rfft(head, 4096)) ** 2; fh = np.fft.rfftfreq(4096, 1 / sr)
        rows.append(dict(part=p['what'], peak_re_piano_dB=round(20 * np.log10(np.max(np.abs(y)) / piano), 1),
                         octaves_dB={str(c): round(10 * np.log10(v / mx + 1e-30), 1) for c, v in zip(OCT, ob)},
                         strongest_below_200_Hz=round(float(f[lo][np.argmax(S[lo])]), 1),
                         crack_share_dB=round(10 * np.log10(H[fh > 1000].sum() * len(head) / 4096 / (S.sum() / len(y) * len(y)) + 1e-30), 1)))
    return meta, rows


if __name__ == '__main__':
    meta, rows = read(sys.argv[1] if len(sys.argv) > 1 else '.')
    print('floor modes (Hz):', ', '.join(f"{m['m']},{m['n']}: {m['f']:.1f}" for m in meta['modes'][:10]), '|', meta['modeCount'], 'to 2.5 kHz')
    for r in rows: print(r)
