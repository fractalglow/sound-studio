# Organ v0.1 readings from organ.wav / organ.json (bench/organ/make.js): each pitch class's frequency against the gears and
# against equal temperament, the drawbar taper, the key click, and what the rotating loudspeaker does to a held high A (the
# horn) and low A (the drum): the Doppler swing in cents, how often it swings, how deep the level pulses, and how long each
# rotor takes to come up to speed and back down.
import json, sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfiltfilt, hilbert

GEARS = [85 / 104, 71 / 82, 67 / 73, 35 / 36, 103 / 100, 12 / 11, 37 / 32, 49 / 40, 48 / 37, 11 / 8, 67 / 46, 54 / 35]
PCS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']


def peak_hz(y, sr, near):
    n = 1 << 21; S = np.abs(np.fft.rfft(y * np.hanning(len(y)), n)); f = np.fft.rfftfreq(n, 1 / sr)
    sel = (f > near * 0.97) & (f < near * 1.03); k = np.argmax(S * sel)
    a, b, c = np.log(S[k - 1]), np.log(S[k]), np.log(S[k + 1]); return f[k] + 0.5 * (a - c) / (a - 2 * b + c) * (f[1] - f[0])


def swing(y, sr, fc):
    """Cents and level of the tone near fc, sample by sample (band-pass, analytic signal)."""
    sos = butter(4, [fc * 0.85, fc * 1.15], 'band', fs=sr, output='sos'); z = hilbert(sosfiltfilt(sos, y))
    ph = np.unwrap(np.angle(z)); inst = np.gradient(ph) * sr / (2 * np.pi)
    k = int(0.01 * sr); inst = np.convolve(inst, np.ones(k) / k, 'same'); amp = np.convolve(np.abs(z), np.ones(k) / k, 'same')
    return 1200 * np.log2(np.maximum(inst, 1) / fc), 20 * np.log10(amp + 1e-12)


def rot_rate(lv, sr, a, b):
    """How often the level pulses (the rotor's turns): the strongest component of the level between 0.4 and 12 Hz."""
    s = lv[int(a * sr):int(b * sr):int(sr / 400)]; s = s - s.mean(); n = 1 << 16
    S = np.abs(np.fft.rfft(s * np.hanning(len(s)), n)); f = np.fft.rfftfreq(n, 1 / 400.0); ok = (f > 0.4) & (f < 12)
    return float(f[ok][np.argmax(S[ok])])


def mod_stats(c, lv, sr, a, b):
    s = slice(int(a * sr), int(b * sr)); x = c[s]; l = lv[s]; loud = l > np.percentile(l, 99) - 6     # pitch read only while the tone is near full
    x = x[loud] - np.median(x[loud]); r = rot_rate(lv, sr, a, b)
    return dict(rate_Hz=round(float(r), 2) if r else None, swing_cents=round(float((np.percentile(x, 98) - np.percentile(x, 2)) / 2), 1),
                level_pulse_dB=round(float(np.percentile(l, 99) - np.percentile(l, 1)), 1))


def read(folder='.'):
    meta = json.load(open(f'{folder}/organ.json')); sr, x = wavfile.read(f'{folder}/organ.wav'); x = x.astype(float)
    res = {'tuning': [], 'taper_dB': {}, 'click': [], 'rotors': {}}
    for p in meta['parts']:
        y = x[int(p['t'] * sr):int((p['t'] + p['dur']) * sr)]
        if p['what'].startswith('tune'):
            nm = p['what'].split()[1]; pc = PCS.index(nm[:-1]); gear = 20 * GEARS[pc] * 16; et = 440 * 2 ** ((pc - 9) / 12)
            f = peak_hz(y[int(0.3 * sr):int(1.4 * sr)], sr, gear)
            res['tuning'].append(dict(note=nm, measured_Hz=round(f, 3), gears_Hz=round(gear, 3), vs_gears_cents=round(1200 * np.log2(f / gear), 2), vs_equal_cents=round(1200 * np.log2(f / et), 2)))
            hfS = lambda s: (lambda S, ff: S[ff > 2000].sum() / len(s))(np.abs(np.fft.rfft(s)) ** 2, np.fft.rfftfreq(len(s), 1 / sr))
            res['click'].append(round(10 * np.log10(hfS(y[:int(0.012 * sr)]) / (hfS(y[int(0.5 * sr):int(0.512 * sr)]) + 1e-30)), 1))
        if p['what'].startswith('drawbar'):
            res['taper_dB'][p['what'][-1]] = 20 * np.log10(np.sqrt(np.mean(y[int(0.2 * sr):int(0.9 * sr)] ** 2)))
        if p['what'].startswith('rotors held'):
            for name, fc in [('horn (A5)', 880.0), ('drum (A2)', 110.0)]:
                c, lv = swing(y, sr, fc)
                r = dict(slow=mod_stats(c, lv, sr, 2.0, 5.8), fast=mod_stats(c, lv, sr, 11.0, 13.8), back_to_slow=mod_stats(c, lv, sr, 19.0, 21.0))
                fastr = r['fast']['rate_Hz'] or 1; tr = [(t0 + 0.75, rot_rate(lv, sr, t0, t0 + 1.5) or 0) for t0 in np.arange(5.0, 13.0, 0.25)]
                hit = [t for t, v in tr if t > 6 and v >= 0.9 * fastr]; r['spin_up_to_90pct_s'] = round(hit[0] - 6, 2) if hit else None
                res['rotors'][name] = r
    top = res['taper_dB']['8']; res['taper_dB'] = {k: round(v - top, 1) for k, v in res['taper_dB'].items()}
    return res


if __name__ == '__main__':
    r = read(sys.argv[1] if len(sys.argv) > 1 else '.')
    for k, v in r.items(): print(k, v)
