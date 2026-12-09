# Slide2 readings from slide2.wav / slide2.json (tests/slide/make2.js).
#   glide: the pitch path (Praat), and how far it is from a straight line in cents and from a minimum-jerk path of the
#     slide's place on the neck, the two shapes slide v0.1 and slide2 are meant to make.
#   sustain: T60 of the fundamental (its level in a narrow band, a line fitted from -3 to -33 dB).
#   vibrato: depth (cents, sqrt2 x sd after drift removed) in 0.25 s windows, to see it wait and grow; rate by zero crossings.
#   attack: spectral centroid and the level above 2 kHz against the whole, first 0.1 s after the pluck.
#   release: time from letting go to -60 dB of the level just before.
import json, sys
import numpy as np
import parselmouth
from scipy.io import wavfile

HZ = {'A2': 110.0, 'D3': 146.832, 'E3': 164.814, 'A3': 220.0, 'G3': 195.998, 'G4': 391.995, 'D2': 73.416, 'G2': 97.999}


def pitch(y, sr, lo=60, hi=900):
    pt = parselmouth.Sound(y, sr).to_pitch_ac(time_step=0.005, pitch_floor=lo, pitch_ceiling=hi, silence_threshold=0.001, voicing_threshold=0.3)
    return pt.xs(), pt.selected_array['frequency']


def read(folder='.'):
    meta = json.load(open(f'{folder}/slide2.json')); sr, x = wavfile.read(f'{folder}/slide2.wav'); x = x.astype(float) / 32768
    out = {}
    for p in meta['parts']:
        y = x[int(p['t'] * sr):int((p['t'] + p['dur']) * sr)]; f0 = HZ[p['note']]; r = {}
        w = p['what']
        if w.startswith('glide'):
            ts, fs = pitch(y, sr); ok = fs > 0; c = 1200 * np.log2(np.where(ok, fs, 1) / f0)
            sel = ok & (ts > 0.4) & (ts < 1.0); tt, cc = ts[sel], c[sel]; u = (tt - 0.4) / 0.6
            lin = 500 * u
            fo = HZ[p['open']]; L = 0.648; xo = lambda cents: L * (1 - 2 ** (-(1200 * np.log2(f0 / fo) + cents) / 1200))
            mj = u ** 3 * (10 - 15 * u + 6 * u * u); xx = xo(0) + (xo(500) - xo(0)) * mj; mjc = -1200 * np.log2(1 - xx / L) - 1200 * np.log2(f0 / fo)
            r['rms_from_straight_cents'] = round(float(np.sqrt(np.mean((cc - lin) ** 2))), 1)
            r['rms_from_min_jerk_cents'] = round(float(np.sqrt(np.mean((cc - mjc) ** 2))), 1)
            r['cents_at_quarter_half_3quarters'] = [round(float(np.interp(q, u, cc)), 0) for q in (0.25, 0.5, 0.75)]
            r['held_after_cents'] = round(float(np.median(c[ok & (ts > 1.2) & (ts < 1.9)])), 1)
        if w.startswith('sustain'):
            n = int(0.02 * sr); env = []
            for k in range(0, len(y) - n, n):
                S = np.abs(np.fft.rfft(y[k:k + n] * np.hanning(n), 8192)); f = np.fft.rfftfreq(8192, 1 / sr)
                env.append(20 * np.log10(S[(f > f0 * 0.94) & (f < f0 * 1.06)].max() + 1e-12))
            env = np.array(env); env -= env.max(); tt = np.arange(len(env)) * n / sr
            sel = (env < -3) & (env > -33) & (tt > tt[np.argmax(env)]) & (tt < 5.9)
            r['T60_s'] = round(float(-60 / np.polyfit(tt[sel], env[sel], 1)[0]), 2) if sel.sum() > 5 else None
        if w.startswith('vibrato'):
            ts, fs = pitch(y, sr, 80, 1000); ok = fs > 0; c = 1200 * np.log2(np.where(ok, fs, 1) / f0)
            depths = []
            for a in np.arange(0.0, 2.75, 0.25):
                s = ok & (ts >= a) & (ts < a + 0.25)
                if s.sum() > 10: cc = c[s] - np.polyval(np.polyfit(ts[s], c[s], 1), ts[s]); depths.append(round(float(np.sqrt(2) * np.std(cc)), 1))
            r['depth_by_quarter_second'] = depths
            sel = ok & (ts > 1.2) & (ts < 2.9); tv = ts[sel]; cv = c[sel] - np.polyval(np.polyfit(tv, c[sel], 2), tv)
            up = np.where((cv[:-1] < 0) & (cv[1:] >= 0))[0]
            r['rate_Hz'] = round(float((len(up) - 1) / (tv[up[-1]] - tv[up[0]])), 2) if len(up) > 2 else None
            r['full_depth_cents'] = round(float(np.sqrt(2) * np.std(cv)), 1)
        if w.startswith('attack'):
            s = y[:int(0.1 * sr)]; S = np.abs(np.fft.rfft(s * np.hanning(len(s)))) ** 2; f = np.fft.rfftfreq(len(s), 1 / sr)
            r['centroid_Hz'] = round(float((S * f).sum() / S.sum()), 0)
            r['above_2k_dB'] = round(float(10 * np.log10(S[f > 2000].sum() / S.sum())), 1)
            r['crest_dB'] = round(float(20 * np.log10(np.abs(s).max() / np.sqrt(np.mean(s ** 2)))), 1)
        if w.startswith('release'):
            n = int(0.005 * sr); e = np.array([np.sqrt(np.mean(y[k:k + n] ** 2)) + 1e-12 for k in range(0, len(y) - n, n)]); tt = np.arange(len(e)) * n / sr
            ref = np.mean(e[(tt > 0.9) & (tt < 0.98)]); db = 20 * np.log10(e / ref); after = (tt > 1.0) & (db < -60)
            r['to_minus60_after_letting_go_s'] = round(float(tt[after][0] - 1.0), 3) if after.any() else None
        out[w] = r
    return out


if __name__ == '__main__':
    for k, v in read(sys.argv[1] if len(sys.argv) > 1 else '.').items(): print(k, v)
