# Washboard v0.2 readings from washboard.wav / washboard.json (bench/perc/washboard.js): each part's peak against the piano
# C3, its spectral centroid, the rib rate a scrape actually makes (impacts found as peaks of a 1 ms envelope), and how long a
# tap rings in octave bands (Schroeder's backward integral, -5 to -25 dB, x3; a band's first few ms
# fall faster as its modes lose step, so a plain envelope read them 3 to 6 times short) against the prediction 2.2 / (eta f).
import json, sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import find_peaks, butter, sosfiltfilt


def read(folder='.'):
    meta = json.load(open(f'{folder}/washboard.json')); sr, x = wavfile.read(f'{folder}/washboard.wav'); x = x.astype(float)
    P = meta['parts']; ends = [p['t'] for p in P[1:]] + [len(x) / sr]
    seg = {p['what']: x[int(p['t'] * sr):int(e * sr)] for p, e in zip(P, ends)}
    piano = np.max(np.abs(seg['piano C3'])); rows = []
    for p in P:
        y = seg[p['what']]; w = np.ones(len(y)); k = int(0.02 * sr); w[-k:] = np.hanning(2 * k)[k:]   # taper the end only: a Hann
        S = np.abs(np.fft.rfft(y * w)) ** 2; f = np.fft.rfftfreq(len(y), 1 / sr)                            # window hid each part's onset
        row = dict(part=p['what'], peak_re_piano_dB=round(20 * np.log10(np.max(np.abs(y)) / piano), 1), centroid_Hz=round(float((f * S).sum() / S.sum())))
        if 'scrape' in p['what'] and p['len'] >= 0.3:
            env = np.sqrt(np.convolve(y ** 2, np.ones(int(0.001 * sr)) / int(0.001 * sr), 'same'))
            pk, _ = find_peaks(env[:int(p['len'] * sr)], distance=int(0.6 * sr / p['rate']), prominence=0.2 * env.max())
            row['ribs_per_s'] = round(float((len(pk) - 1) / ((pk[-1] - pk[0]) / sr)), 1) if len(pk) > 2 else None
        if p['what'] == 'tap vel 0.6':                                         # ring time per octave band, -10 to -30 dB of the band's peak, x3
            ring = {}
            for fc in [500, 1000, 2000, 4000, 8000]:
                sos = butter(4, [fc / 2 ** 0.5, fc * 2 ** 0.5], 'band', fs=sr, output='sos'); b = sosfiltfilt(sos, y)
                i0 = int(np.argmax(np.abs(b))); sch = np.cumsum((b[i0:] ** 2)[::-1])[::-1]; e = 10 * np.log10(sch / sch[0] + 1e-30)   # Schroeder's backward integral
                a = np.argmax(e < -5); c = np.argmax(e < -25)
                ring[fc] = dict(T60_ms=round(3 * (c - a) / sr * 1000, 1) if c > a > 0 else None, predicted_ms=round(2.2 / (0.04 * fc) * 1000, 1))
            row['ring'] = ring
        rows.append(row)
    return meta, rows


if __name__ == '__main__':
    meta, rows = read(sys.argv[1] if len(sys.argv) > 1 else '.')
    print('lowest modes (Hz):', ', '.join(f"{m['m']},{m['n']}: {m['f']:.0f}" for m in meta['modes'][:12]), '|', meta['modeCount'], 'modes to 16 kHz')
    print('Hertz contact (us):', meta['hertz_us'])
    for r in rows: print(r)
