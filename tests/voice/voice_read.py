# Voice step 4 readings, gathered in one place (they had lived only in an analysis session, and were lost when it restarted).
# Fricatives against Jongman, Wayland and Wong (2000); the voicebox's H1-H2 and harmonics-to-noise; formant bandwidths from a
# struck tube; the syllable recognition test (PocketSphinx, forced choice among 22 consonant + /a/ syllables).
import json, os
import numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly, find_peaks

JW = {'f': (5108, -20.8), 'th': (5137, -21.9), 's': (6133, -11.0), 'sh': (4229, -9.9)}   # spectral mean Hz, level re vowel dB
CS = ['p', 'b', 't', 'd', 'k', 'g', 'f', 'v', 'th', 'dh', 's', 'z', 'sh', 'm', 'n', 'l', 'r', 'w', 'y', 'hh', 'ch', 'jh']


def fricatives(folder):
    """Each voiceless fricative of consonants.js 'fric': spectral mean (40 ms Hamming mid-fricative, 0-11 kHz) and RMS level
    over its middle 80 ms against the following vowel's."""
    import pandas as pd
    M = json.load(open(f'{folder}/cons_fric_meta.json')); rows = []
    for name, m in M['items'].items():
        c = name.split('_')[1]; sr, x = wavfile.read(f'{folder}/cons_{name}.wav'); x = resample_poly(x.astype(float), 1, 2); sr2 = sr // 2
        seg = [s for s in m['segments'] if s['p'] == c][0]; mid = seg['t'] + seg['d'] / 2
        w = int(0.040 * sr2); a = int(mid * sr2) - w // 2; y = x[a:a + w] * np.hamming(w)
        P = np.abs(np.fft.rfft(y, 4096)) ** 2; f = np.fft.rfftfreq(4096, 1 / sr2); P = P / P.sum()
        v = [s for s in m['segments'] if s['p'] == 'aa'][1]; vr = np.sqrt(np.mean(x[int(v['t'] * sr2):int((v['t'] + v['d']) * sr2)] ** 2))
        nr = np.sqrt(np.mean(x[int((mid - 0.04) * sr2):int((mid + 0.04) * sr2)] ** 2))
        rows.append(dict(fricative=c, spectral_mean_Hz=round(float((f * P).sum())), published_Hz=JW[c][0],
                         level_dB=round(20 * np.log10(nr / vr), 1), published_dB=JW[c][1]))
    return pd.DataFrame(rows).set_index('fricative')


def bands(x, sr, edges=(0, 1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000, 10000, 14000, 20000)):
    """Energy per band, dB against the strongest band."""
    P = np.abs(np.fft.rfft(x * np.hanning(len(x)))) ** 2; f = np.fft.rfftfreq(len(x), 1 / sr)
    e = [P[(f >= a) & (f < b)].sum() for a, b in zip(edges[:-1], edges[1:])]
    return [round(10 * np.log10(v / max(e) + 1e-30)) for v in e]


def h1h2(x, sr, f0, t0=0.5, t1=1.2):
    seg = np.asarray(x[int(t0 * sr):int(t1 * sr)]); n = 1 << 18
    F = 20 * np.log10(np.abs(np.fft.rfft(seg * np.hanning(len(seg)), n)) + 1e-9); f = np.fft.rfftfreq(n, 1 / sr)
    pk = lambda fc: F[(f > fc * 0.9) & (f < fc * 1.1)].max()
    return pk(f0) - pk(2 * f0)


def hnr(x, sr, f0, t0=0.5, t1=1.3):
    """Energy near the harmonics against energy between them, f0/2 to 5 kHz."""
    seg = x[int(t0 * sr):int(t1 * sr)]; n = 1 << 18; P = np.abs(np.fft.rfft(seg * np.hanning(len(seg)), n)) ** 2; f = np.fft.rfftfreq(n, 1 / sr)
    sel = (f > f0 * 0.5) & (f < 5000); d = np.abs(((f[sel] / f0 + 0.5) % 1) - 0.5)
    return 10 * np.log10(P[sel][d < 0.08].sum() / P[sel][d > 0.25].sum())


def resonances(ul, fs, fmax=5000, n=1 << 19):
    """Peaks of a struck tube's response and their -3 dB bandwidths (edges interpolated)."""
    H = np.abs(np.fft.rfft(np.asarray(ul), n)); f = np.fft.rfftfreq(n, 1 / fs); sel = f < fmax; Hd = 20 * np.log10(H[sel] + 1e-30); ff = f[sel]
    i, _ = find_peaks(Hd, prominence=3); out = []
    for k in i[:5]:
        pk = Hd[k]; l = k
        while l > 0 and Hd[l] > pk - 3: l -= 1
        r = k
        while r < len(Hd) - 1 and Hd[r] > pk - 3: r += 1
        fl = np.interp(pk - 3, [Hd[l], Hd[l + 1]], [ff[l], ff[l + 1]]); fr = np.interp(pk - 3, [Hd[r], Hd[r - 1]], [ff[r], ff[r - 1]])
        out.append((float(ff[k]), float(fr - fl)))
    return out


_dec = None
def decoder(cache):
    """PocketSphinx restricted to the 22 syllables (grammar and dictionary in cache/)."""
    global _dec
    if _dec is None:
        from pocketsphinx import Decoder, Config
        c = Config(hmm=os.path.join(os.path.dirname(__import__('pocketsphinx').__file__), 'model', 'en-us', 'en-us'),
                   lm=None, jsgf=f'{cache}/cv.jsgf', dict=f'{cache}/cv.dict', loglevel='FATAL', cmn='batch')
        # cmn batch: each syllable's cepstral mean from itself alone (the default carried it over from the syllables before, so
        # a token's reading depended on what had been heard earlier in the session: outtake voice 019)
        _dec = Decoder(c)
    return _dec


def to16(path):
    """A 44.1 kHz token as 16 kHz 16-bit for the recognizer (a proper resampler: outtake voice 012)."""
    sr, x = wavfile.read(path); x = x.astype(float); assert sr == 44100
    return np.clip(resample_poly(x, 160, 441), -32768, 32767).astype(np.int16)


def recognition(folder, cache):
    import pandas as pd
    dec = decoder(cache); rows = []
    for t in json.load(open(f'{folder}/tokens.json')):
        x = to16(f"{folder}/{t['file']}"); dec.start_utt(); dec.process_raw(x.tobytes(), full_utt=True); dec.end_utt()
        hyp = dec.hyp().hypstr if dec.hyp() else ''; heard = hyp.replace('aa', '') if hyp else ''
        rows.append(dict(voice=t['voice'], c=t['c'], f0=t['f0'], heard=heard, correct=heard == t['c']))
    return pd.DataFrame(rows)
