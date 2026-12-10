"""Consideration experiment 1 (Sound Studio, 10 Dec 2026). The listening ensemble's rules (models/ensemble.js) as a model:
timing, tuning and each player's phrase as a point in an 8-dim material space; one step = one phrase.
mode: 'fixed' (hand-set weights, relation names which), 'uniform' (even attention, no learning), 'C_unsigned' / 'C_signed'
(attention moves toward the encounters giving the most Consideration), and the controls 'C_shuffled', 'C_unsigned_noisy'.
Consideration of i toward j: C = presence x perception x new structure (x, signed, whether i's step went with or against j).
Version 1 had perception fall only with timing distance; version 2 (this) also with tuning distance (outtake consideration 001)."""
import numpy as np, pandas as pd
D = 8
def run(n, T, mode, seed, start='with', relation=None, drift=False):
    """mode: 'fixed' (the piece's weights; relation names which), 'C_unsigned', 'C_signed' (weights grow from Consideration)."""
    rng = np.random.default_rng(seed)
    home = rng.normal(size=(n, D)); home /= np.linalg.norm(home, axis=1, keepdims=True)    # each player's own voice
    x = home.copy()                                   # what each is playing now
    o = rng.normal(0, 20, n)                          # timing offset, ms
    c = rng.normal(0, 8, n)                           # tuning, cents
    m = np.ones((n, n))                               # stance: +1 with, -1 against
    if start == 'one_pair': m[0, 1] = m[1, 0] = -1
    if start == 'all_against': m[:] = -1
    np.fill_diagonal(m, 0)
    pr = np.ones((n, n)) - np.eye(n); pr /= pr.sum(1, keepdims=True)          # presence: a budget of 1 shared over the others
    eye = np.eye(n, dtype=bool)
    out = []
    for t in range(T):
        # perception: how accurately i hears j: falls with how far apart in time they are, and with how many are sounding (masking)
        pe = np.exp(-np.abs(o[:, None] - o[None, :]) / 80.0) * np.exp(-np.abs(c[:, None] - c[None, :]) / 50.0) / (1 + 0.05 * (n - 1))
        if mode == 'fixed':
            if relation == 'strangers': W = np.zeros((n, n))
            elif relation == 'follow': W = np.zeros((n, n)); W[1:, 0] = 0.5
            else: W = np.full((n, n), {'conversation': 0.15, 'argument': -0.08, 'agreement': 0.35}[relation]); W[eye] = 0
            Wm = W
        else:
            W = pr * pe * m; W[eye] = 0; Wm = W
        # timing and tuning: each corrects toward (or, against, away from) those it hears, plus its own noise
        k = 0.5 if mode != 'fixed' else 1.0
        o = o - k * (Wm * (o[:, None] - o[None, :])).sum(1) + rng.normal(0, 12, n)
        c = c - k * (Wm * (c[:, None] - c[None, :])).sum(1) + rng.normal(0, 1.0, n)
        # material: a phrase made from what it heard (toward it if with, turned away if against), its own voice, and invention
        if mode == 'fixed': infl = (np.sign(Wm)[:, :, None] * np.minimum(np.abs(Wm), 1)[:, :, None] * (x[None] - x[:, None])).sum(1)
        else: infl = (Wm[:, :, None] * (x[None] - x[:, None])).sum(1)
        xn = x + 0.6 * infl + 0.05 * (home - x) + rng.normal(0, 0.05, (n, D))
        xn /= np.linalg.norm(xn, axis=1, keepdims=True)
        # new structure from i's encounter with j: how far i's new phrase is from BOTH its old one and j's (an echo or ignoring both give ~0)
        dF = np.minimum(np.linalg.norm(xn - x, axis=1)[:, None], np.linalg.norm(xn[:, None] - x[None], axis=2))
        step = xn - x; toward = x[None] - x[:, None]
        cos = (step[:, None, :] * toward).sum(2) / (np.linalg.norm(step, axis=1)[:, None] * np.linalg.norm(toward, axis=2) + 1e-12)
        dF[eye] = 0; cos[eye] = 0
        C_u = pr * pe * dF; C_s = pr * pe * dF * cos            # unsigned, and signed by whether the step went with or against j
        if mode not in ('fixed', 'uniform'):
            if mode == 'C_unsigned': Cd = C_u
            elif mode == 'C_signed': Cd = C_s
            elif mode == 'C_shuffled':     # control: the signed formula's sign factor, but shuffled across pairs (same noise, no direction)
                cs = cos[~eye].copy(); rng.shuffle(cs); cosr = np.zeros_like(cos); cosr[~eye] = cs; Cd = pr * pe * dF * cosr
            elif mode == 'C_unsigned_noisy':   # control: unsigned plus noise as large as what the sign factor adds
                Cd = C_u + np.abs(C_s - C_u * cos.mean()).mean() * rng.normal(size=C_u.shape) * 2
            # presence follows consideration: attention moves toward the encounters that give the most of it (budget stays 1)
            g = pr * np.exp(8.0 * (Cd - Cd.mean(1, keepdims=True)) / (np.abs(Cd).mean() + 1e-9) * 0.05)
            g[eye] = 0; g = 0.98 * g / g.sum(1, keepdims=True) + 0.02 / (n - 1); g[eye] = 0; pr = g / g.sum(1, keepdims=True)
            # stance: reciprocity (i drifts toward how j treats i) and how i is treated by everyone
            recv = m.T
            if not drift: recv = None
            if recv is not None: m = m + 0.02 * (recv - m) + 0.005 * (recv.sum(0)[:, None] / (n - 1) - m); np.fill_diagonal(m, 0); m = np.clip(m, -1, 1)
        x = xn
        if not np.all(np.isfinite(o)) or np.abs(o).max() > 1e7: out.append(dict(t=t, timing_sd=np.inf)); break
        if t % 10 == 0 or t == T - 1:
            iu = np.triu_indices(n, 1)
            out.append(dict(t=t, timing_sd=float(np.std(o)), tuning_sd=float(np.std(c)),
                            diversity=float(np.linalg.norm(x[:, None] - x[None], axis=2)[iu].mean()),
                            new_structure=float(dF[~eye].mean()), C_unsigned=float(C_u[~eye].sum() / n), C_signed=float(C_s[~eye].sum() / n),
                            against=float((m[iu] < 0).mean()), attention_on_against=float((pr * (m < 0)).sum() / n),
                            partners=float(np.exp(-(np.where(pr > 0, pr * np.log(pr + 1e-300), 0)).sum(1)).mean()),
                            clusters=int(1 + (np.diff(np.sort(o)) > 60).sum())))
    return pd.DataFrame(out)
