"""The studio's pictures of a piece, v2: what the ear measured, drawn so that it can be read.

  shadow_picture(prefix)   the shadowmap: one map, brightness = affinity, colour = direction (red toward home, green
                           balanced, blue away), folds as thin lines; the fold equation's d -> d' = d x (1 - A) in the sidebar;
                           movements along the edges; the home key the colours are relative to, named.
  piece_picture(prefix)    the spectrogram with the score's movements and passages along the top, and the level below,
                           where silence is drawn as silence (a floor band) rather than a line falling off the axis.
  passes_picture(dir, ...) every pass's level over time, first to final, with the stretches where the final pass
                           differs from the first by more than 3 dB for at least 2 s shaded.

Measurements are unchanged (shadowmap.py, read_piece.py); only the drawing is new. The map keeps the first shadowmaps'
saturated red / green / blue (Colin preferred them to a muted warm/cool pair); all numbers stay in the sidebar, off the data.

"""
import json, os, sys
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import matplotlib.patheffects as pe
from matplotlib.colors import LinearSegmentedColormap

SURF, INK, INK2, INK3, RULE = '#0f1116', '#e8e9ee', '#b9bcc6', '#7d8394', '#3a3e4a'
WARM, NEUT, COOL = np.array([0xf0, 0x70, 0x3a]) / 255, np.array([0xd4, 0xda, 0xe2]) / 255, np.array([0x3d, 0x8e, 0xf0]) / 255
FOLD, MIRROR = '#e0b84a', '#7fd1c7'
ROMAN = ('I.', 'II.', 'III.', 'IV.', 'V.', 'VI.')
HALO = [pe.withStroke(linewidth=3, foreground=SURF)]


def fmt(t):
    return f"{int(t // 60)}:{t % 60:04.1f}" if t >= 60 else f"{t:.1f} s"


def mmss(t):
    m, s = divmod(int(round(t)), 60)
    return f"{m}:{s:02d}"


def _marks(prefix):
    try:
        return json.load(open(prefix + '.score.json')).get('marks', [])
    except Exception:
        return []


def _movements(marks):
    mv = [m for m in marks if m['label'].split(' ')[0] in ROMAN or m['label'].split(' ')[0] in ('1.', '2.', '3.', '4.', '5.', '6.')]
    out = []
    for m in mv:
        head = m['label'].split(':')[0]
        out.append((m['t'], head))
    return out


CB_IN, CB_MID, CB_OUT = np.array([0xff, 0x7a, 0x1a]) / 255, np.array([0xe6, 0xe6, 0xe6]) / 255, np.array([0x2f, 0x7b, 0xff]) / 255


def dir_colour(dT, k=12.0, palette='saturated'):
    """per-moment colour. 'saturated', as in the first shadowmaps: red inbound, green balanced, blue outbound.
    'cb', for colour-blind viewers: orange inbound, pale grey balanced, blue outbound. Orange and blue stay apart for
    red-green colour blindness however dim the affinity makes them; red and green differ there mostly in lightness,
    which the map already uses for affinity. (dataviz validator, dark surface: worst adjacent pair Delta E 23.9, deutan.)"""
    if palette == 'cb':
        s = np.clip(dT * k, -1, 1)[:, None]
        return np.where(s < 0, CB_MID + (CB_IN - CB_MID) * (-s), CB_MID + (CB_OUT - CB_MID) * s)
    c = np.zeros((len(dT), 3))
    c[:, 0] = np.clip(-dT * k, 0, 1); c[:, 2] = np.clip(dT * k, 0, 1); c[:, 1] = np.clip(1 - np.abs(dT) * k, 0, 1)
    return c


def shadow_picture(prefix, title=None, palette='saturated'):
    z = np.load(prefix + '.shadow.npz', allow_pickle=False)
    E, dT, active, dens, hop, dur = z['E'], z['dT'], z['active'].astype(bool), z['dens'], float(z['hop']), float(z['dur'])
    meta = json.loads(str(z['meta']))
    title = title or meta.get('title', '')
    n = len(E)
    FC, MC, MLS = (FOLD, MIRROR, '-') if palette != 'cb' else ('#ffffff', '#ffffff', (0, (2, 2)))   # cb: white folds, off the orange-blue axis
    col = dir_colour(dT, palette=palette); col[~active] = 0
    pair = (col[:, None, :] + col[None, :, :]) / 2
    bright = np.clip(E, 0, 1)
    img = pair * bright[:, :, None]
    img[~np.outer(active, active)] = 0
    bg = np.array([0x0f, 0x11, 0x16]) / 255
    fig = plt.figure(figsize=(14, 8.6), dpi=100, facecolor=SURF)
    ax = fig.add_axes([0.055, 0.2, 0.46, 0.72])
    ext = [0, n * hop, n * hop, 0]
    ax.imshow(img, extent=ext, interpolation='nearest')
    ax.set_facecolor(SURF)
    folds = meta.get('folds', []); mirrors = meta.get('mirrors', [])
    ranked = sorted(folds, key=lambda f: -f['affinity'] * f['len'])
    for f in folds:
        for (x0, x1, y0, y1) in ((f['a'][0], f['a'][1], f['b'][0], f['b'][1]), (f['b'][0], f['b'][1], f['a'][0], f['a'][1])):
            ax.plot([x0, x1], [y0, y1], color=FC, lw=1.2, alpha=0.9)
    for f in mirrors:
        ax.plot([f['a'][0], f['a'][1]], [f['b'][1], f['b'][0]], color=MC, lw=1.2, alpha=0.9, ls=MLS)
    labelled = sorted(ranked[:8], key=lambda f: f['a'][0])
    marks = _marks(prefix); mv = _movements(marks)
    for t, head in mv:
        for (xs, ys) in (([t, t], [-n * hop * 0.012, 0]), ([-n * hop * 0.012, 0], [t, t])):
            ax.plot(xs, ys, color=INK2, lw=1, clip_on=False)
        ax.text(t, -n * hop * 0.02, head.split(' ')[0].rstrip('.'), color=INK2, fontsize=9, ha='left', va='bottom', clip_on=False)
    ax.set_xlim(0, n * hop); ax.set_ylim(n * hop, 0)
    ax.tick_params(colors=INK3, labelsize=8, length=3)
    ax.xaxis.set_major_formatter(plt.FuncFormatter(lambda v, p: mmss(v))); ax.yaxis.set_major_formatter(plt.FuncFormatter(lambda v, p: mmss(v)))
    for sp in ax.spines.values(): sp.set_color(RULE)
    # the strip: density over direction, below the map, its own axis
    ax3 = fig.add_axes([0.055, 0.065, 0.46, 0.075]); ax3.set_facecolor(SURF)
    strip = dir_colour(dT, palette=palette) * active[:, None] + bg * (~active[:, None])
    ax3.imshow(np.clip(strip, 0, 1)[None, :, :], extent=[0, n * hop, 0, 1], aspect='auto', interpolation='nearest')
    tt = np.arange(n) * hop
    ax3.plot(tt, np.where(active, np.nan_to_num(dens), np.nan), color=INK, lw=1.1)
    ax3.set_xlim(0, n * hop); ax3.set_ylim(0, 1); ax3.set_yticks([0, 1]); ax3.set_yticklabels(['open', 'compressed'])
    ax3.tick_params(colors=INK3, labelsize=7.5, length=2)
    ax3.xaxis.set_major_formatter(plt.FuncFormatter(lambda v, p: mmss(v)))
    for sp in ax3.spines.values(): sp.set_color(RULE)
    fig.text(0.055, 0.15, 'density: how much each moment resembles the rest of the piece (line), over its direction (colour)', color=INK3, fontsize=8.5)
    # the right column: title, how to read it, the folds with the fold equation
    X = 0.565
    fig.text(X, 0.935, title, color=INK, fontsize=15)
    fig.text(X, 0.905, 'shadowmap: every moment compared with every other' + ('  ·  colour-blind-friendly colours' if palette == 'cb' else ''), color=INK3, fontsize=9.5, style='italic')
    yy = 0.85
    fig.text(X, yy, 'Brightness: how alike two moments are (affinity). Bright off the diagonal = a return.', color=INK2, fontsize=9); yy -= 0.032
    key = meta.get('key') or 'no key found'
    fig.text(X, yy, f'Colour: direction relative to the home key the ear found, {key}.', color=INK2, fontsize=9); yy -= 0.045
    cb = fig.add_axes([X, yy, 0.25, 0.018]); grad = np.linspace(-1, 1, 256)
    cb.imshow(dir_colour(grad / 12.0, palette=palette)[None], aspect='auto', extent=[-1, 1, 0, 1])
    cb.set_xticks([-1, 0, 1]); cb.set_xticklabels(['toward home', 'balanced', 'away from home']); cb.set_yticks([])
    cb.tick_params(colors=INK2, labelsize=8, length=0, pad=3)
    for sp in cb.spines.values(): sp.set_visible(False)
    yy -= 0.075
    lg = fig.add_axes([X, yy - 0.005, 0.03, 0.03]); lg.axis('off'); lg.set_xlim(0, 1); lg.set_ylim(0, 1)
    lg.plot([0, 1], [0.7, 0.7], color=FC, lw=1.3); lg.plot([0, 1], [0.15, 0.15], color=MC, lw=1.3, ls=MLS)
    fig.text(X + 0.04, yy + 0.014, ('gold' if palette != 'cb' else 'white') + ': a fold, a stretch that returns later', color=INK2, fontsize=9)
    fig.text(X + 0.04, yy - 0.004, ('teal' if palette != 'cb' else 'dashed') + ': a mirror fold, a stretch that returns reversed', color=INK2, fontsize=9)
    yy -= 0.06
    fig.text(X, yy, "The fold equation:  d′ = d × (1 − A)", color=INK, fontsize=11); yy -= 0.028
    fig.text(X, yy, 'd, the clock distance of a return; A, its affinity; d′, the distance once folded.', color=INK3, fontsize=8.5); yy -= 0.045
    if labelled:
        fig.text(X, yy, ' first heard      returns at       A       d  →  d′', color=INK3, fontsize=8.5, family='monospace'); yy -= 0.03
        for i, f in enumerate(labelled):
            d = f['b'][0] - f['a'][0]; dp = d * (1 - f['affinity'])
            fig.text(X, yy, f" {mmss(f['a'][0]):>5}–{mmss(f['a'][1]):<6}   {mmss(f['b'][0]):>6}      {f['affinity']:.2f}   {d:5.0f} s → {dp:4.1f} s", color=INK2, fontsize=8.5, family='monospace'); yy -= 0.027
        if len(folds) > len(labelled):
            fig.text(X, yy, f'and {len(folds) - len(labelled)} more, weaker', color=INK3, fontsize=8.5); yy -= 0.027
    else:
        fig.text(X, yy, 'No folds: no stretch of 3 s returns standing clear of its surroundings.', color=INK2, fontsize=9); yy -= 0.03
    if mirrors:
        fig.text(X, yy - 0.006, f'{len(mirrors)} mirror fold{"s" if len(mirrors) > 1 else ""}, ' + ('in teal.' if palette != 'cb' else 'dashed.'), color=INK3, fontsize=8.5)
    fig.text(X, 0.065, 'Shadowmap v0.1 measurements; v2 picture. A reading of these is not a measurement.', color=INK3, fontsize=8)
    fig.savefig(prefix + ('.shadow_cb.png' if palette == 'cb' else '.shadow.png'), dpi=100, facecolor=SURF); plt.close(fig)


def _level(x, sr, hop=0.05):
    h = int(sr * hop); m = len(x) // h
    return np.arange(m) * hop, 10 * np.log10((x[:m * h].reshape(m, h) ** 2).mean(1) + 1e-12)


def _load(path):
    from scipy.io import wavfile
    sr, x = wavfile.read(path); x = x.astype(np.float32)
    if x.ndim > 1: x = x.mean(1)
    return sr, x / 32768


def piece_picture(prefix, title, floor=-70):
    from scipy.signal import stft
    sr, x = _load(prefix + '.wav'); dur = len(x) / sr
    f, tt, Z = stft(x, sr, nperseg=4096, noverlap=4096 - 1024)
    A = 20 * np.log10(np.abs(Z) + 1e-9)
    lo, hi = 50, 9000; logf = np.geomspace(lo, hi, 420)
    R = np.array([np.interp(logf, f, A[:, j]) for j in range(A.shape[1])]).T
    R = np.clip((R - (R.max() - 80)) / 80, 0, 1)
    fig = plt.figure(figsize=(12.1, 6.82), dpi=100, facecolor=SURF)
    ax = fig.add_axes([0.08, 0.3, 0.905, 0.56]); ax.set_facecolor(SURF)
    ax.imshow(R[::-1], aspect='auto', cmap='magma', extent=[0, dur, np.log2(lo), np.log2(hi)], interpolation='bilinear')
    yt = [55, 110, 220, 440, 880, 1760, 3520, 7040]
    ax.set_yticks(np.log2(yt)); ax.set_yticklabels([f'A{i + 1}  {v} Hz' for i, v in enumerate(yt)])
    ax.set_xlim(0, dur); ax.set_xticks([])
    ax.tick_params(colors=INK3, labelsize=8, length=3)
    for sp in ax.spines.values(): sp.set_color(RULE)
    marks = _marks(prefix); mv = _movements(marks)
    top = np.log2(hi)
    for m in marks:                                                         # every passage a tick, movements named
        is_mv = m['label'].split(' ')[0] in ROMAN or m['label'].split(' ')[0] in ('1.', '2.', '3.', '4.', '5.', '6.')
        ax.plot([m['t'], m['t']], [top, top + (0.42 if is_mv else 0.18)], color=INK2 if is_mv else INK3, lw=1 if is_mv else 0.7, clip_on=False)
    for k, (t, head) in enumerate(mv):
        ax.text(t + dur * 0.003, top + 0.5 + 0.35 * (k % 2), head, color=INK, fontsize=9, va='bottom', clip_on=False, path_effects=HALO)
    fig.text(0.08, 0.955, title, color=INK, fontsize=13)
    if not mv and marks:
        fig.text(0.08, 0.925, 'ticks along the top: the score\'s marked passages', color=INK3, fontsize=8.5, style='italic')
    elif mv:
        fig.text(0.6, 0.955, 'movements named; ticks: the score\'s marked passages', color=INK3, fontsize=8.5, style='italic', ha='left')
    # level: silence drawn as silence
    ax2 = fig.add_axes([0.08, 0.075, 0.905, 0.19]); ax2.set_facecolor(SURF)
    t, L = _level(x, sr)
    Lc = np.maximum(L, floor)
    ax2.fill_between(t, floor, Lc, color='#f2b45a', alpha=0.13, lw=0)
    ax2.plot(t, np.where(L > floor, L, np.nan), color='#f2b45a', lw=1.1)
    ax2.axhspan(floor, floor + 2, color=RULE, alpha=0.6, lw=0)
    ax2.text(dur * 0.998, floor + 2.5, f'silence (below {floor} dB)', color=INK3, fontsize=7.5, ha='right', va='bottom')
    ax2.set_xlim(0, dur); ax2.set_ylim(floor, max(-5, np.ceil(L.max() / 10) * 10))
    ax2.set_ylabel('level, dB', color=INK3, fontsize=8)
    ax2.xaxis.set_major_formatter(plt.FuncFormatter(lambda v, p: mmss(v)))
    ax2.tick_params(colors=INK3, labelsize=8, length=3)
    for sp in ax2.spines.values(): sp.set_color(RULE)
    for t0, _ in mv: ax2.axvline(t0, color=RULE, lw=0.8)
    fig.savefig(prefix + '.picture.png', dpi=100, facecolor=SURF); plt.close(fig)


def passes_picture(d, final_pass, title, out, floor=-70):
    """every pass's level, first to final; shaded where the final differs from the first by > 3 dB for >= 2 s"""
    series = []
    for p in range(1, final_pass + 1):
        w = f'{d}/pass{p}.wav'
        if os.path.exists(w):
            sr, x = _load(w); t, L = _level(x, sr, 0.25)
            k = int(round(1.0 / 0.25)); Ls = np.convolve(L, np.ones(k) / k, mode='same')   # 1 s smoothing for reading
            series.append((p, t, Ls))
    if len(series) < 2: return False
    fig = plt.figure(figsize=(12.1, 3.4), dpi=100, facecolor=SURF)
    ax = fig.add_axes([0.08, 0.17, 0.905, 0.62]); ax.set_facecolor(SURF)
    p1, t1, L1 = series[0]; pf, tf, Lf = series[-1]
    m = min(len(L1), len(Lf)); diff = np.abs(np.maximum(Lf[:m], floor) - np.maximum(L1[:m], floor)) > 3
    i = 0; shaded = []
    while i < m:
        if diff[i]:
            j = i
            while j < m and diff[j]: j += 1
            if (j - i) * 0.25 >= 2: shaded.append((t1[i], t1[j - 1])); ax.axvspan(t1[i], t1[j - 1], color='#ffffff', alpha=0.06, lw=0)
            i = j
        else: i += 1
    greys = ['#6b7180', '#8a909e', '#a9aebb']
    for k, (p, t, L) in enumerate(series):
        last = k == len(series) - 1
        ax.plot(t, np.where(L > floor, L, np.nan), color='#f2b45a' if last else greys[min(k, 2)], lw=1.4 if last else 0.9, alpha=1 if last else 0.85, label=f'pass {p}' + (' (final)' if last else ''))
    ax.set_ylim(floor, max(-5, np.ceil(max(np.nanmax(s[2]) for s in series) / 10) * 10))
    ax.set_xlim(0, max(s[1][-1] for s in series))
    ax.xaxis.set_major_formatter(plt.FuncFormatter(lambda v, p: mmss(v)))
    ax.tick_params(colors=INK3, labelsize=8, length=3); ax.set_ylabel('level, dB', color=INK3, fontsize=8)
    for sp in ax.spines.values(): sp.set_color(RULE)
    lg = ax.legend(loc='lower left', fontsize=8, frameon=False, ncol=len(series), bbox_to_anchor=(0, 1.0))
    for txt in lg.get_texts(): txt.set_color(INK2)
    fig.text(0.08, 0.92, f'{title}: every pass, first to final', color=INK, fontsize=12)
    fig.text(0.985, 0.92, 'shaded: where the final pass differs from the first by more than 3 dB for 2 s or more', color=INK3, fontsize=8, ha='right', style='italic')
    fig.savefig(out, dpi=100, facecolor=SURF); plt.close(fig)
    return True


if __name__ == '__main__':
    what, prefix = sys.argv[1], sys.argv[2]
    if what == 'shadow': shadow_picture(prefix)
    elif what == 'piece': piece_picture(prefix, sys.argv[3])
