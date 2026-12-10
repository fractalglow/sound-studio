"""One Pulse, Many Lines: the bench. From a pass's lines (TAG.lines.json), per movement:
  lines_independent: the effective number of independent lines (Seeing Far From Near: (sum lambda)^2 / sum lambda^2 of
      the correlation matrix of the players' pitch paths, each sampled every quarter beat around its own mean, over the
      players who play throughout the movement)
  with_organ: of the other players' notes that sound while the organ sounds, the share on the organ's pitch class
  parallels: consecutive fifths or octaves between two voices moving the same way, per 100 note pairs
  same_pc: share of moments where two players sound the same pitch class (doublings)
  timing_ms: spread (sd) of the players' timing offsets
usage: python3 measure.py TAG"""
import json, sys, os
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
def measure(tag):
    J = json.load(open(f'{HERE}/{tag}.lines.json')); names = J['players']; out = []
    for M in [l for l in J['log'] if 'movement' in l]:
        mv = M['movement']; L = [[q for q in line if q['mv'] == mv] for line in J['lines']]
        act = [j for j in range(len(L)) if L[j]]
        if not act: continue
        b0 = min(q['b'] for j in act for q in L[j]); b1 = max(q['b'] + q['len'] for j in act for q in L[j])
        grid = np.arange(b0, b1, 0.25)
        def path(j):
            p = np.full(len(grid), np.nan)
            for q in L[j]: p[(grid >= q['b']) & (grid < q['b'] + q['len'])] = q['m']
            return p
        Pm = {j: path(j) for j in act}
        full = [j for j in act if np.isnan(Pm[j]).mean() < 0.1]
        if len(full) >= 2:
            X = np.array([np.nan_to_num(Pm[j] - np.nanmean(Pm[j])) for j in full]); C = np.nan_to_num(np.corrcoef(X)); lam = np.clip(np.linalg.eigvalsh(C), 0, None)
            neff = float(lam.sum() ** 2 / (lam ** 2).sum())
        else: neff = None
        same = []
        for g in range(len(grid)):
            pcs = [int(Pm[j][g]) % 12 for j in act if not np.isnan(Pm[j][g])]
            if len(pcs) >= 2: same.append(len(pcs) - len(set(pcs)) > 0)
        org = names.index('organ') if 'organ' in names else None; wo = None
        if org is not None and org in act:
            hits = tot = 0
            for g in range(len(grid)):
                if np.isnan(Pm[org][g]): continue
                for j in act:
                    if j != org and not np.isnan(Pm[j][g]): tot += 1; hits += int(Pm[j][g]) % 12 == int(Pm[org][g]) % 12
            wo = round(hits / tot, 3) if tot else None
        par = pairs = 0
        for a in act:
            for c in act:
                if c <= a: continue
                for g in range(1, len(grid)):
                    x0, x1, y0, y1 = Pm[a][g - 1], Pm[a][g], Pm[c][g - 1], Pm[c][g]
                    if np.isnan([x0, x1, y0, y1]).any() or (x0 == x1 and y0 == y1): continue
                    pairs += 1
                    iv0, iv1 = (x0 - y0) % 12, (x1 - y1) % 12
                    if iv0 == iv1 and iv1 in (0, 7) and np.sign(x1 - x0) == np.sign(y1 - y0) and x1 != x0: par += 1
        offs = [q['off'] for j in act for q in L[j]]
        by = {}
        for j in act:
            for q in L[j]: by.setdefault(round(q['b'] / 4), {})[j] = q['off']
        sds = [np.std(list(v.values())) for v in by.values() if len(v) >= 2]
        out.append(dict(movement=mv, t=round(M['t'], 1), players=[names[j] for j in act], lines_independent=None if neff is None else round(neff, 2),
                        of=len(full), same_pc=round(float(np.mean(same)), 3) if same else None, with_organ=wo,
                        parallels_per_100=round(100 * par / pairs, 2) if pairs else None, timing_ms=round(float(np.median(sds)), 1) if sds else None))
    return out
def windows(tag, bars=4):
    """the effective number of independent lines in windows of `bars` bars, each movement windowed from its own start
    (a window never spans two movements), by time (s)"""
    J = json.load(open(f'{HERE}/{tag}.lines.json')); out = []
    for M in [l for l in J['log'] if 'movement' in l]:
        L = [[q for q in line if q['mv'] == M['movement']] for line in J['lines']]
        qs = [q for line in L for q in line]
        if not qs: continue
        B0 = min(q['b'] for q in qs); B1 = max(q['b'] + q['len'] for q in qs)
        for w0 in np.arange(B0, B1, bars * 4):
            grid = np.arange(w0, min(B1, w0 + bars * 4), 0.25); paths = []; ts = []
            for line in L:
                p = np.full(len(grid), np.nan)
                for q in line:
                    if q['b'] + q['len'] > w0 and q['b'] < w0 + bars * 4: p[(grid >= q['b']) & (grid < q['b'] + q['len'])] = q['m']; ts.append(q['t'])
                if np.isnan(p).mean() < 0.1 and np.nanstd(p) > 0: paths.append(np.nan_to_num(p - np.nanmean(p)))
            if len(paths) >= 2 and ts:
                C = np.nan_to_num(np.corrcoef(np.array(paths))); lam = np.clip(np.linalg.eigvalsh(C), 0, None)
                out.append(dict(t=round(min(ts), 2), movement=M['movement'], players=len(paths), lines_independent=round(float(lam.sum() ** 2 / (lam ** 2).sum()), 2)))
    return out
if __name__ == '__main__':
    for r in windows(sys.argv[1]): print(r)
    for r in measure(sys.argv[1]): print(r)
