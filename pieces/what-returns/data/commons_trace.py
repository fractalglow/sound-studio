"""What Returns, movement IV: one small world from Commons 2's stored code (data/commons2_stored.py, sha256 checked
below), traced round by round for the music. The world's arithmetic is the stored run_world's, copied line for line with
three lines added to record the stock and every agent's take each round; a check runs the stored run_world on the same
world and asserts the two agree on survival, collapse round and final stock. N = 10 (outside Commons 2's sizes 20, 100,
400: a choice, so each agent can be a player), f = 0.1 (one defector), rule C, visible and hidden defectors."""
import hashlib, json, sys, numpy as np
src = open('data/commons2_stored.py').read()
assert hashlib.sha256(src.encode()).hexdigest() == '5ea8e5471ff4ae765fd282ef5093957378aaf40c3222fd1b064a815a2489cd91'
G = {'__name__': 'commons2'}; exec(src, G)
def traced(rule, N, f, vis, seed, rounds):
    R, CAP_PER, S0_FRAC, P_DROUGHT, COLLAPSE, ALPHA, GAMMA, SIG_S, SIG_X, BUDGET, SHARE0, TAKE_CAP, BASE = (G[k] for k in
        'R CAP_PER S0_FRAC P_DROUGHT COLLAPSE ALPHA GAMMA SIG_S SIG_X BUDGET SHARE0 TAKE_CAP BASE'.split())
    share_from_stock = G['share_from_stock']
    K = CAP_PER * N; nd = int(round(f * N))
    ss = np.random.SeedSequence([BASE, seed, N, int(round(f * 100))]); s_drought, s_struct, s_agents = ss.spawn(3)
    drought = np.random.default_rng(np.random.SeedSequence([BASE, seed, N, 7777])).random(rounds) < P_DROUGHT
    srng = np.random.default_rng(s_struct)
    defect = np.zeros(N, dtype=bool); defect[srng.choice(N, size=nd, replace=False)] = True
    k = min(BUDGET, N - 1); nbr = np.empty((N, k), dtype=np.int64)
    for i in range(N):
        others = np.delete(np.arange(N), i); nbr[i] = srng.choice(others, size=k, replace=False)
    rng = np.random.default_rng(s_agents)
    S = S0_FRAC * K; x = np.where(defect, TAKE_CAP, SHARE0).astype(float); hide = (vis == 'hidden')
    trace = {'stock': [], 'take': [], 'drought': [], 'defector': [int(i) for i in np.where(defect)[0]], 'collapsedAt': None}
    for t in range(rounds):
        Shat = np.maximum(0.0, S * (1 + SIG_S * rng.standard_normal(N))); sh = share_from_stock(Shat, K, N)
        noise = rng.standard_normal((N, k)); X = x[nbr] * (1 + SIG_X * noise)
        masked = defect[nbr] if hide else None
        if masked is not None: X = np.where(masked, sh[:, None] * (1 + SIG_X * noise), X)
        excess = np.maximum(0.0, X - sh[:, None]).mean(axis=1)
        target = sh - GAMMA * excess
        want = np.clip(x + ALPHA * (target - x), 0.0, TAKE_CAP); want = np.where(defect, TAKE_CAP, want)
        S = S + R * S * (1 - S / K)
        D = want.sum(); take = want * (S / D) if D > S else want
        S = max(0.0, S - take.sum()); x = take
        if drought[t]: S *= 0.5
        trace['stock'].append(round(S / K, 4)); trace['take'].append([round(float(v), 3) for v in take]); trace['drought'].append(bool(drought[t]))
        if S < COLLAPSE * K: trace['collapsedAt'] = t + 1; break
    return trace
out = {}
ROUNDS = 160
for vis in ('visible', 'hidden'):
    for seed in range(40):
        tr = traced('C', 10, 0.1, vis, seed, ROUNDS)
        ref = G['run_world']('C', 10, 0.1, vis, seed, ROUNDS)
        assert ref['survived'] == (tr['collapsedAt'] is None) and ref['collapsedAt'] == tr['collapsedAt'] and abs(ref['finalStockFrac'] - tr['stock'][-1]) < 1e-3, (vis, seed, ref, tr['collapsedAt'])
        nd = sum(tr['drought'])
        if tr['collapsedAt'] is None and nd >= 2 and vis not in out: out[vis] = dict(tr, seed=seed, droughts=nd); print(vis, 'seed', seed, 'droughts', nd, 'at', [i for i, d in enumerate(tr['drought']) if d], 'final stock', tr['stock'][-1])
json.dump(out, open('data/commons_world.json', 'w'))
