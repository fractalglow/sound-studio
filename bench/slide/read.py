# Slide guitar readings from slide.wav / slide.json (bench/slide/make.js): the pitch path against the one asked (Praat's
# pitch tracker, cents from the plucked note), how fast the fundamental dies fretted and under the slide (its level in a
# narrow band around it, a line fitted from -3 to -33 dB, as T60), the vibrato's rate and depth, and the rasp of the
# windings (energy above 2 kHz while the slide moves, against while it holds).
import json, sys
import numpy as np
import parselmouth
from scipy.io import wavfile


def path_at(path, t):
    p = np.array(path, float); return np.interp(t, p[:, 0], p[:, 1])


def read(folder='.'):
    meta = json.load(open(f'{folder}/slide.json')); sr, x = wavfile.read(f'{folder}/slide.wav'); x = x.astype(float) / 32768
    out = {}
    for p in meta['parts']:
        y = x[int(p['t'] * sr):int((p['t'] + p['dur']) * sr)]; snd = parselmouth.Sound(y, sr)
        note_hz = {'A2': 110.0, 'D3': 146.832, 'E3': 164.814, 'A3': 220.0, 'G3': 195.998, 'E2': 82.407, 'E4': 329.628}[p['note']]
        pt = snd.to_pitch_ac(time_step=0.005, pitch_floor=60, pitch_ceiling=900, silence_threshold=0.001, voicing_threshold=0.3); ts = pt.xs(); fs = pt.selected_array['frequency']
        ok = fs > 0; cents = 1200 * np.log2(np.where(ok, fs, 1) / note_hz)
        r = {}
        if p['what'] == 'pitch path':
            err = cents[ok] - path_at(p['slide'], ts[ok]); hold = [(0.1, 0.35), (0.85, 1.55), (2.0, 2.55)]
            r['held_cents_vs_asked'] = [round(float(np.median(err[(ts[ok] > a) & (ts[ok] < b)])), 1) for a, b in hold]
            r['moving_max_lag_cents'] = round(float(np.max(np.abs(err[(ts[ok] > 0.4) & (ts[ok] < 0.7)]))), 1)
        if p['what'].startswith(('fretted', 'slide ')):
            n = int(0.02 * sr); env = []
            for k in range(0, len(y) - n, n):
                seg = y[k:k + n] * np.hanning(n); S = np.abs(np.fft.rfft(seg, 8192)); f = np.fft.rfftfreq(8192, 1 / sr)
                env.append(20 * np.log10(S[(f > note_hz * 0.94) & (f < note_hz * 1.06)].max() + 1e-12))
            env = np.array(env); env -= env.max(); tt = np.arange(len(env)) * n / sr; sel = (env < -3) & (env > -33) & (tt > tt[np.argmax(env)])
            r['T60_s'] = round(float(-60 / np.polyfit(tt[sel], env[sel], 1)[0]), 2) if sel.sum() > 5 else None
        if p['what'].startswith('vibrato'):
            sel = ok & (ts > 0.6); tv = ts[sel]; c = cents[sel]; c = c - np.polyval(np.polyfit(tv, c, 2), tv)    # drift taken out
            up = np.where((c[:-1] < 0) & (c[1:] >= 0))[0]; r['rate_Hz'] = round(float((len(up) - 1) / (tv[up[-1]] - tv[up[0]])), 2) if len(up) > 2 else None
            r['depth_cents'] = round(float(np.sqrt(2) * np.std(c)), 1); r['frames'] = int(sel.sum())
        if p['what'].startswith('fast slide'):
            s = y[int(0.35 * sr):int(0.65 * sr)]; S = np.abs(np.fft.rfft(s)) ** 2; f = np.fft.rfftfreq(len(s), 1 / sr)
            r['_hf'] = float(S[f > 2000].sum()); r['_all'] = float(S.sum())
        out[p['what']] = r
    a, b = out.get('fast slide, wound string'), out.get('fast slide, same string without the windings')
    if a and b: out['windings'] = {'hf_with_vs_without_dB': round(10 * np.log10(a['_hf'] / b['_hf']), 1), 'whole_with_vs_without_dB': round(10 * np.log10(a['_all'] / b['_all']), 2)}
    if 'vibrato default (5.5 Hz, 14 cents)' in out: pass
    return out


if __name__ == '__main__':
    for k, v in read(sys.argv[1] if len(sys.argv) > 1 else '.').items(): print(k, v)
