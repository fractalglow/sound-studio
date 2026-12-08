"""Shadowmaps of a piece, v0.1: Affinity Time's projection, with operational definitions.

usage: python3 shadowmap.py piece.wav out_prefix "title"

Dictionary (AT term -> what this code computes; the vocabularies are kept apart, not merged):
  moment        a 0.5 s window. Its profile: the pitch classes of every sound sounding in it (from the
                relational ear, read_music.py), weighted by level x pitch strength x overlap.
  affinity      cosine of two moments' profiles, averaged along 6 consecutive moments (3 s), so a
                single chord in common does not count: a sequence must match.
  shadowmap     the time x time map of affinity. Bands, after the modules: black >= 0.5 (fold,
                compressed time), grey 0.1-0.5 (transitional), white < 0.1 (open time).
  fold          a stripe away from the diagonal: a stretch of >= 3 s whose affinity with a stretch
                >= 4 s away is >= 0.75 AND stands >= 0.15 above the map 2-3 s to either side. Clock-distant,
                affinity-near: time folding back.
  mirror fold   the same along an anti-diagonal: a stretch that returns reversed in time.
  density       a moment's mean affinity with the rest of the piece (more than 4 s away): high is
                compressed time (it resembles much else), low is open time.
  direction     tension = share of a moment's profile outside the home key's tonic triad; its slope
                over 2 s: falling is inbound (red, converging toward home), rising is outbound (blue,
                moving away), flat is balanced (green).
Each of these could be shown wrong: a fold that a listener does not hear as a return; density that
does not track felt time (see the timing experiment); direction that disagrees with heard tension.
"""
import json, math, sys
import numpy as np
sys.path.insert(0, '/home/claude/soundstudio/ear')
import read_music as rm

HOP = 0.5
PC = rm.PC


def profiles(dur, sounds):
    n = int(math.ceil(dur / HOP))
    P = np.zeros((n, 12)); lvl = np.zeros(n)
    for e in sounds:
        if e.get('faint'):
            continue
        w = 10 ** (e['db'] / 20) * e['strength']
        a, b = e['t'], e['t'] + max(e['dur'], 0.05)
        # What starts in a moment counts fully; what is still ringing counts a third. (v0.1 first used
        # everything sounding: in C G Am F, shared tones and ringing strings made 97% of the map black.)
        i0 = int(a / HOP)
        if i0 < n:
            P[i0, e['midi'] % 12] += w; lvl[i0] += w
        for i in range(i0 + 1, min(n, int(b / HOP) + 1)):
            ov = max(0.0, min(b, (i + 1) * HOP) - max(a, i * HOP))
            if ov > 0:
                P[i, e['midi'] % 12] += w * ov / HOP / 3
                lvl[i] += w * ov / HOP / 3
    return P, lvl


def shadow(P, L=6):
    nrm = np.linalg.norm(P, axis=1, keepdims=True)
    U = np.divide(P, nrm, out=np.zeros_like(P), where=nrm > 0)
    S = U @ U.T
    n = len(S)
    E = np.zeros_like(S); C = np.zeros_like(S)
    for k in range(L):                       # forward: (i+k, j+k)
        E[:n - k, :n - k] += S[k:, k:]; C[:n - k, :n - k] += 1
    E = E / np.maximum(C, 1)
    # mirror: (i+k, j-k). Outtake shadow 002: smoothing every fold forward smeared out the ones
    # that return reversed (the scale up and down showed no mirror).
    Mx = np.zeros_like(S); Cm = np.zeros_like(S)
    for k in range(L):
        Mx[:n - k, k:] += S[k:, :n - k]; Cm[:n - k, k:] += 1
    return S, E, Mx / np.maximum(Cm, 1)


def folds(E, active, mirror=False, min_lag=8, min_len=6, thr=0.75, contrast=0.15, Mx=None):   # 0.85 missed true returns whose notes do not sit on the 0.5 s grid
    n = len(E)
    out = []
    if not mirror:
        for lag in range(min_lag, n - min_len):
            d = np.array([E[i, i + lag] if active[i] and active[i + lag] else 0 for i in range(n - lag)])
            nb = []
            for dl in (-6, -5, -4, 4, 5, 6):        # compare with stretches 2-3 s to either side
                l2 = lag + dl
                if min_lag // 2 <= l2 < n:
                    nb.append(np.array([E[i, i + l2] if i + l2 < n else 0 for i in range(n - lag)]))
            ctx = np.median(np.vstack(nb), axis=0) if nb else np.zeros_like(d)
            ok = (d >= thr) & (d - ctx >= contrast)
            i = 0
            while i < len(ok):
                if ok[i]:
                    j = i
                    while j < len(ok) and ok[j]:
                        j += 1
                    if j - i >= min_len:
                        out.append({'a': [i * HOP, (j + 5) * HOP], 'b': [(i + lag) * HOP, (j + lag + 5) * HOP], 'lag_s': lag * HOP,
                                    'affinity': round(float(d[i:j].mean()), 2), 'len': j - i})
                    i = j
                else:
                    i += 1
    else:
        for s in range(min_lag, 2 * n - min_lag):            # anti-diagonals i + j = s, i < j
            cells = [(i, s - i) for i in range(max(0, s - n + 1), n) if s - i > i + min_lag // 2 and s - i < n]
            if len(cells) < min_len:
                continue
            cells = cells[::-1]                                # from the centre outwards
            d = np.array([Mx[i, j] if active[i] and active[j] else 0 for i, j in cells])
            # Same rule as forward folds: stand out from the anti-diagonals 2-3 s to either side.
            # (Without it, one E sounding every bar "mirrored" itself everywhere.)
            ctx = np.median(np.vstack([np.array([Mx[i + dl, j] if 0 <= i + dl < n else 0 for i, j in cells]) for dl in (-6, -5, -4, 4, 5, 6)]), axis=0)
            ok = (d >= thr) & (d - ctx >= contrast)
            k = 0
            while k < len(ok):
                if ok[k]:
                    m = k
                    while m < len(ok) and ok[m]:
                        m += 1
                    if m - k >= min_len:
                        (i0, j0), (i1, j1) = cells[k], cells[m - 1]
                        out.append({'a': [i1 * HOP, (i0 + 1) * HOP], 'b': [j0 * HOP, (j1 + 1) * HOP], 'affinity': round(float(d[k:m].mean()), 2), 'len': m - k})
                    k = m
                else:
                    k += 1
    # keep the strongest of overlapping finds
    out.sort(key=lambda f: -(f['affinity'] * f['len']))
    kept = []
    for f in out:
        if all(not (f['a'][0] < g['a'][1] and g['a'][0] < f['a'][1] and f['b'][0] < g['b'][1] and g['b'][0] < f['b'][1]) for g in kept):
            kept.append(f)
    return sorted(kept, key=lambda f: f['a'][0])


def direction(P, keyroot, keymode):
    if keyroot is None:
        return np.zeros(len(P)), np.zeros(len(P))
    triad = {keyroot, (keyroot + (3 if keymode == 'minor' else 4)) % 12, (keyroot + 7) % 12}
    tot = P.sum(axis=1)
    inside = P[:, sorted(triad)].sum(axis=1)
    T = np.where(tot > 0, 1 - inside / np.maximum(tot, 1e-12), np.nan)
    Ts = np.array([np.nanmean(T[max(0, i - 2):i + 3]) if not np.all(np.isnan(T[max(0, i - 2):i + 3])) else np.nan for i in range(len(T))])
    dT = np.gradient(np.nan_to_num(Ts, nan=np.nanmean(Ts) if np.any(~np.isnan(Ts)) else 0)) / HOP
    return Ts, dT


def fmt(t):
    return f"{int(t // 60)}:{t % 60:04.1f}"


def run(path, prefix, title):
    dur, sounds, groups = rm.listen(path, title)
    R = rm.analyse(dur, sounds, groups, title)
    P, lvl = profiles(dur, sounds)
    active = lvl > lvl.max() * 10 ** (-40 / 20) if lvl.max() > 0 else lvl > 0
    S, E, Mx = shadow(P)
    n = len(E)
    F = folds(E, active)
    M = folds(E, active, mirror=True, Mx=Mx)
    far = np.abs(np.subtract.outer(np.arange(n), np.arange(n))) >= 8
    dens = np.array([E[i][far[i] & active].mean() if active[i] and (far[i] & active).any() else np.nan for i in range(n)])
    offd = E[far & np.outer(active, active)]
    uniform = float(np.mean(offd >= 0.5)) if offd.size else 0.0
    kr = rm.PC.index(R['key'][0]['key'].split()[0]) if R['key'] else None
    km = R['key'][0]['key'].split()[1] if R['key'] else None
    T, dT = direction(P, kr, km)
    # spans of direction
    lab = np.where(~active, '', np.where(dT < -0.03, 'inbound', np.where(dT > 0.03, 'outbound', 'balanced')))
    spans = []
    i = 0
    while i < n:
        j = i
        while j < n and lab[j] == lab[i]:
            j += 1
        if lab[i] and (j - i) * HOP >= 2:
            spans.append({'kind': str(lab[i]), 'from_s': i * HOP, 'to_s': j * HOP})
        i = j
    # data, then the picture (ear/pictures.py, v2: one map, folds labelled with the fold equation)
    meta = {'title': title, 'folds': F, 'mirrors': M, 'key': R['key'][0]['key'] if R['key'] else None}
    np.savez(prefix + '.shadow.npz', E=E.astype(np.float32), dT=dT, active=active, dens=dens, hop=HOP, dur=dur, meta=json.dumps(meta))
    import pictures
    pictures.shadow_picture(prefix, title)
    # text
    Lx = [f"SHADOWMAP: {title}", f"{fmt(dur)} in {n} moments of {HOP} s. Shadowmap v0.1. Operational definitions are in the file's header; nothing here is a reading.", '']
    if offd.size:
        Lx.append(f"Overall: {round(100 * uniform)}% of moment pairs (more than 4 s apart) fall in the black band (affinity >= 0.5)." +
                  (' The piece is nearly uniform: almost everything resembles everything, one fold the length of the piece rather than folds within it.' if uniform > 0.85 else ''))
    if F:
        Lx.append(f"Folds ({len(F)}): stretches that return.")
        for f in F[:12]:
            Lx.append(f"  {fmt(f['a'][0])}-{fmt(f['a'][1])} folds onto {fmt(f['b'][0])}-{fmt(f['b'][1])} ({f['lag_s']:g} s later, affinity {f['affinity']})")
    else:
        Lx.append('Folds: none (no stretch of 3 s returns with affinity >= 0.75 standing 0.15 above its surroundings).')
    if M:
        Lx.append(f"Mirror folds ({len(M)}): stretches that return reversed.")
        for f in M[:6]:
            Lx.append(f"  {fmt(f['a'][0])}-{fmt(f['a'][1])} mirrors {fmt(f['b'][0])}-{fmt(f['b'][1])} (affinity {f['affinity']})")
    if np.any(~np.isnan(dens)):
        order = [i for i in np.argsort(-np.nan_to_num(dens, nan=-1)) if active[i]]
        hi = sorted(order[:max(1, n // 10)]); lo = sorted([i for i in np.argsort(np.nan_to_num(dens, nan=9)) if active[i]][:max(1, n // 10)])
        def runs(ix):
            out, s0, prev = [], None, None
            for i in ix:
                if s0 is None: s0 = prev = i
                elif i == prev + 1: prev = i
                else: out.append((s0, prev)); s0 = prev = i
            if s0 is not None: out.append((s0, prev))
            return ', '.join(f"{fmt(a * HOP)}-{fmt((b + 1) * HOP)}" for a, b in out[:6])
        Lx.append(f"Most compressed time (resembles most of the rest): {runs(hi)}")
        Lx.append(f"Most open time (resembles least): {runs(lo)}")
    if kr is not None:
        Lx.append(f"Direction, relative to {R['key'][0]['key']}'s tonic triad: " + ('; '.join(f"{s['kind']} {fmt(s['from_s'])}-{fmt(s['to_s'])}" for s in spans[:14]) or 'no span of 2 s or more'))
    else:
        Lx.append('Direction: none (no key to converge toward).')
    txt = '\n'.join(Lx)
    open(prefix + '.shadow.txt', 'w').write(txt)
    json.dump({'folds': F, 'mirror_folds': M, 'uniform': uniform, 'direction': spans}, open(prefix + '.shadow.json', 'w'), indent=1)
    return txt


if __name__ == '__main__':
    print(run(*sys.argv[1:4]))
