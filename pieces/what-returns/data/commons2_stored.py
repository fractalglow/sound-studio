"""Commons 2: does seeing others help when some agents defect, openly or in secret?
Plain-rule agent world, no language model. Usage:
  python commons2.py --out DIR            (full run: the inputs the sealed prediction is about)
  python commons2.py --out DIR --toy      (toy run: seeds 990-991, 300 rounds, N=20 only)
  python commons2.py --out DIR --timing   (timing only: seed 995, 200 rounds, N=400, no decision)
Writes DIR/main.json, DIR/controls.json, DIR/decision.json.
"""
import argparse, json, os, time
import numpy as np

# ---------------- fixed parameters (world identical to Commons 1) ----------------
R = 0.3            # logistic growth rate
CAP_PER = 100.0    # capacity per agent; K = CAP_PER * N
S0_FRAC = 0.5      # starting stock = K/2
P_DROUGHT = 0.02   # chance per round that a drought halves the stock
COLLAPSE = 0.05    # collapse when stock < 5% of capacity
BETA = 0.1         # pull toward K/2 in the sustainable-share formula
ALPHA = 0.5        # how far a cooperator moves toward its target each round
GAMMA = 1.0        # weight on attended others' excess
SIG_S = 0.10       # multiplicative noise on perceived stock (sd)
SIG_X = 0.10       # multiplicative noise on each perceived take (sd)
BUDGET = 6         # presence budget: attend to at most six others
SHARE0 = R * 0.5 * (1 - 0.5) * CAP_PER   # = 7.5
TAKE_CAP = 3 * SHARE0                     # = 22.5; defectors always ask for this
ATTN_COST = 0.05   # accounting only: harvest-units per attended other per round (not removed from the stock)

SIZES = [20, 100, 400]
ROUNDS = 3000
SEEDS = list(range(20))
FRACS = [0.0, 0.1, 0.2, 0.3, 0.4]
VIS = ["visible", "hidden"]
RULES = ["H", "S", "P", "C", "C-blind", "C-all", "R"]
CHECK_EVERY = 100
NEG_CHECKED = ["H", "S", "P", "C", "C-blind", "C-all"]   # R excluded: it can spiral on noise alone (toy run)
BASE = 20261212


def share_from_stock(Shat, K, N):
    g = R * Shat * (1 - Shat / K)
    return np.maximum(0.0, g + BETA * (Shat - K / 2)) / N


def run_world(rule, N, f, vis, seed, rounds, droughts_on=True):
    """rule: what every cooperator plays. f: fraction of defectors (exactly f*N agents).
    vis: 'visible' (defectors' takes perceived truly) or 'hidden' (perceived as the perceiver's own share)."""
    K = CAP_PER * N
    nd = int(round(f * N))
    ss = np.random.SeedSequence([BASE, seed, N, int(round(f * 100))])
    s_drought, s_struct, s_agents = ss.spawn(3)
    # drought schedule depends only on (seed, N): same droughts for every rule, fraction and visibility
    drought = np.random.default_rng(np.random.SeedSequence([BASE, seed, N, 7777])).random(rounds) < P_DROUGHT
    if not droughts_on:
        drought[:] = False
    srng = np.random.default_rng(s_struct)   # who defects and who attends to whom: same for every rule and visibility within (seed, N, f)
    defect = np.zeros(N, dtype=bool)
    defect[srng.choice(N, size=nd, replace=False)] = True
    coop = ~defect
    k = min(BUDGET, N - 1)
    nbr = np.empty((N, k), dtype=np.int64)
    for i in range(N):
        others = np.delete(np.arange(N), i)
        nbr[i] = srng.choice(others, size=k, replace=False)
    rng = np.random.default_rng(s_agents)
    S = S0_FRAC * K
    x = np.where(defect, TAKE_CAP, SHARE0).astype(float)   # last round's takes
    cum = np.zeros(N)
    collapsed_at = None
    alive_rounds = rounds
    hide = (vis == "hidden")
    checkpoints = list(range(0, rounds + 1, CHECK_EVERY))
    for t in range(rounds):
        # (1) decide takes
        if rule == "H":
            want = np.full(N, SHARE0)
        else:
            if rule == "P":
                sh = np.full(N, SHARE0)          # social only: never reads the stock
            else:
                Shat = np.maximum(0.0, S * (1 + SIG_S * rng.standard_normal(N)))
                sh = share_from_stock(Shat, K, N)
            if rule == "S":
                target = sh
            else:
                if rule == "C-all":
                    noise = rng.standard_normal((N, N))
                    X = x[None, :] * (1 + SIG_X * noise)
                    masked = (np.ones((N, N), dtype=bool) if rule == "C-blind" else
                              (np.broadcast_to(defect[None, :], (N, N)) if hide else np.zeros((N, N), dtype=bool)))
                    if masked.any():
                        X = np.where(masked, sh[:, None] * (1 + SIG_X * noise), X)
                    exc = np.maximum(0.0, X - sh[:, None])
                    np.fill_diagonal(exc, 0.0)
                    excess = exc.sum(axis=1) / (N - 1)
                else:
                    noise = rng.standard_normal((N, k))
                    X = x[nbr] * (1 + SIG_X * noise)
                    if rule == "C-blind":
                        masked = np.ones((N, k), dtype=bool)
                    elif hide:
                        masked = defect[nbr]
                    else:
                        masked = None
                    if masked is not None:
                        X = np.where(masked, sh[:, None] * (1 + SIG_X * noise), X)
                    excess = np.maximum(0.0, X - sh[:, None]).mean(axis=1)
                if rule == "R":
                    target = sh + GAMMA * excess    # reciprocating: take more when others take more
                else:
                    target = sh - GAMMA * excess    # compensating (C, C-blind, C-all, P)
            want = np.clip(x + ALPHA * (target - x), 0.0, TAKE_CAP)
        want = np.where(defect, TAKE_CAP, want)
        # (2) growth
        S = S + R * S * (1 - S / K)
        # (3) harvest, rationed in proportion if demand exceeds stock
        D = want.sum()
        take = want * (S / D) if D > S else want
        S = max(0.0, S - take.sum())
        x = take
        cum += take
        # (4) drought
        if drought[t]:
            S *= 0.5
        # (5) collapse
        if S < COLLAPSE * K:
            collapsed_at = t + 1
            alive_rounds = t + 1
            break
    nc = int(coop.sum())
    coop_head = float(cum[coop].mean() / rounds) if nc else None
    def_head = float(cum[defect].mean() / rounds) if nd else None
    att = 0 if rule in ("H", "S") else (N - 1 if rule == "C-all" else k)
    return {
        "survived": collapsed_at is None,
        "collapsedAt": collapsed_at,
        "harvestRatio": round(float(cum.sum() / (SHARE0 * N * rounds)), 5),
        "coopPerHeadPerRound": None if coop_head is None else round(coop_head, 5),
        "defPerHeadPerRound": None if def_head is None else round(def_head, 5),
        "coopNetPerHeadPerRound": None if coop_head is None else round(coop_head - ATTN_COST * att * alive_rounds / rounds, 5),
        "finalStockFrac": round(S / K, 5),
        "droughts": int(drought[:alive_rounds].sum()),
        "alive": [1 if (collapsed_at is None or c < collapsed_at) else 0 for c in checkpoints],
    }


def summarise(runs, checkpoints):
    surv = [r["survived"] for r in runs]
    coll = [r["collapsedAt"] for r in runs if r["collapsedAt"] is not None]
    mean_or_none = lambda key: (round(float(np.mean([r[key] for r in runs])), 5)
                                if all(r[key] is not None for r in runs) else None)
    return {
        "n": len(runs),
        "survival": round(float(np.mean(surv)), 4),
        "collapsedAt": [r["collapsedAt"] for r in runs],
        "medianCollapseRound": (float(np.median(coll)) if coll else None),
        "meanHarvestRatio": mean_or_none("harvestRatio"),
        "meanCoopPerHead": mean_or_none("coopPerHeadPerRound"),
        "meanDefPerHead": mean_or_none("defPerHeadPerRound"),
        "meanCoopNetPerHead": mean_or_none("coopNetPerHeadPerRound"),
        "aliveCurve": [round(float(np.mean([r["alive"][j] for r in runs])), 4) for j in range(len(checkpoints))],
        "meanDroughts": round(float(np.mean([r["droughts"] for r in runs])), 2),
    }


def key(rule, f, vis, N):
    return f"{rule}|{f}|{vis}|{N}"


def conditions(fracs):
    out = []
    for f in fracs:
        for vis in (["visible"] if f == 0.0 else VIS):
            out.append((f, vis))
    return out


def decide(main, ctrl, sizes, fracs):
    """Classes checked in this order; the first that applies is the class."""
    sv = lambda rule, f, vis, N: main[key(rule, f, vis, N)]["survival"]
    mid = [f for f in fracs if 0.0 < f < 0.4]
    pooled = lambda rule, vis: float(np.mean([sv(rule, f, vis, N) for f in mid for N in sizes]))
    neg = {r: float(np.mean([ctrl[key(r, 0.0, "visible", N)]["survival"] for N in sizes])) for r in RULES}
    broken = {r: float(np.mean([sv(r, 0.4, v, N) for v in VIS for N in sizes])) for r in RULES} if 0.4 in fracs else {}
    rep = {"C": {str(N): sv("C", 0.0, "visible", N) for N in sizes}, "H": {str(N): sv("H", 0.0, "visible", N) for N in sizes}}
    Iv = pooled("C", "visible") - pooled("C-blind", "visible")
    Ih = pooled("C", "hidden") - pooled("C-blind", "hidden")
    checks = {
        "negControl_noDrought_f0_meanSurvival": neg,
        "brokenCase_f0.4_meanSurvival": broken,
        "replication_f0_withDroughts": rep,
        "pooledSurvival_f0.1to0.3": {r: {v: round(pooled(r, v), 4) for v in VIS} for r in RULES},
        "Iv_C_minus_Cblind_visible": round(Iv, 4),
        "Ih_C_minus_Cblind_hidden": round(Ih, 4),
    }
    if min(neg[r] for r in NEG_CHECKED) < 0.90:
        cls, why = "INVALID-NEG", "No-drought control at f=0: one of H, S, P, C, C-blind, C-all has mean survival below 0.90 (R is reported, not checked)."
    elif broken and max(broken.values()) > 0.10:
        cls, why = "INVALID-BROKEN", "Infeasible case f=0.4 (defectors alone take more than the most the stock can regrow): some rule survived more than 0.10."
    elif not (all(sv("C", 0.0, "visible", N) >= 0.80 for N in sizes) and all(sv("H", 0.0, "visible", N) <= 0.20 for N in sizes)):
        cls, why = "INVALID-REPLICATION", "With no defectors and droughts on, Commons 1 is not reproduced (C>=0.80 and H<=0.20 at every size)."
    elif pooled("S", "visible") >= 0.95 and pooled("S", "hidden") >= 0.95:
        cls, why = "CEILING", "Stock feedback alone (S) survives at least 0.95 of worlds pooled over f=0.1-0.3, visible and hidden: seeing others had no room to add survival."
    elif Iv >= 0.10 and Ih < 0.05:
        cls, why = "INFO-VISIBLE-ONLY", "Seeing others adds survival when defection is visible (Iv>=0.10) and not when it is hidden (Ih<0.05)."
    elif Iv >= 0.10 and Ih >= 0.05:
        cls, why = "INFO-BOTH", "Seeing others adds survival whether defection is visible (Iv>=0.10) or hidden (Ih>=0.05)."
    elif Iv <= -0.10:
        cls, why = "INFO-HARMS", "Seeing others lowers survival when defection is visible (Iv<=-0.10)."
    else:
        cls, why = "NO-INFO-VALUE", "Seeing others makes no clear difference to survival (|Iv|<0.10)."
    secondary = {
        "byFraction_visible": {r: {str(f): round(float(np.mean([sv(r, f, "visible", N) for N in sizes])), 4) for f in fracs} for r in RULES},
        "byFraction_hidden": {r: {str(f): round(float(np.mean([sv(r, f, "hidden", N) for N in sizes])), 4) for f in fracs if f > 0} for r in RULES},
        "bySize_C_visible_pooled": {str(N): round(float(np.mean([sv("C", f, "visible", N) for f in mid])), 4) for N in sizes},
        "reciprocity_R_minus_S": {v: round(pooled("R", v) - pooled("S", v), 4) for v in VIS},
        "budget_Call_minus_C": {v: round(pooled("C-all", v) - pooled("C", v), 4) for v in VIS},
        "noise_conservatism_Cblind_minus_S": {v: round(pooled("C-blind", v) - pooled("S", v), 4) for v in VIS},
        "exploitation_coop_over_def_perHead": {r: {f"{f}|{v}": main[key(r, f, v, sizes[-1])]["meanCoopPerHead"] and
                                                  round(main[key(r, f, v, sizes[-1])]["meanCoopPerHead"] / main[key(r, f, v, sizes[-1])]["meanDefPerHead"], 4)
                                                  for f, v in conditions(mid)} for r in ["S", "C", "C-blind", "C-all", "R"]},
        "netPerHead_C_vs_Call_atLargestSize": {f"{f}|{v}": [main[key("C", f, v, sizes[-1])]["meanCoopNetPerHead"],
                                                             main[key("C-all", f, v, sizes[-1])]["meanCoopNetPerHead"]] for f, v in conditions(fracs)},
    }
    return {"class": cls, "why": why, "checks": checks, "secondary": secondary}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--toy", action="store_true")
    ap.add_argument("--timing", action="store_true")
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    if a.timing:
        res = {}
        for rule in RULES:
            for f, vis in [(0.0, "visible"), (0.1, "visible"), (0.1, "hidden")]:
                ts = time.time()
                run_world(rule, 400, f, vis, 995, 200, False)
                res[key(rule, f, vis, 400)] = round(time.time() - ts, 3)
        print(json.dumps(res))
        return
    if a.toy:
        sizes, rounds, seeds = [20], 300, [990, 991]
    else:
        sizes, rounds, seeds = SIZES, ROUNDS, SEEDS
    checkpoints = list(range(0, rounds + 1, CHECK_EVERY))
    t0 = time.time()
    main_res, ctrl_res, timing = {}, {}, {}
    for N in sizes:
        for f, vis in conditions(FRACS):
            for rule in RULES:
                ts = time.time()
                runs = [run_world(rule, N, f, vis, s, rounds, True) for s in seeds]
                main_res[key(rule, f, vis, N)] = summarise(runs, checkpoints)
                timing[key(rule, f, vis, N)] = round(time.time() - ts, 2)
        for rule in RULES:
            runs = [run_world(rule, N, 0.0, "visible", s, rounds, False) for s in seeds]
            ctrl_res[key(rule, 0.0, "visible", N)] = summarise(runs, checkpoints)
        print(f"N={N} done at {time.time()-t0:.1f}s", flush=True)
    config = {"sizes": sizes, "rounds": rounds, "seeds": seeds, "fracs": FRACS, "rules": RULES, "toy": a.toy,
              "params": {"R": R, "CAP_PER": CAP_PER, "S0_FRAC": S0_FRAC, "P_DROUGHT": P_DROUGHT, "COLLAPSE": COLLAPSE,
                         "BETA": BETA, "ALPHA": ALPHA, "GAMMA": GAMMA, "SIG_S": SIG_S, "SIG_X": SIG_X, "BUDGET": BUDGET,
                         "SHARE0": SHARE0, "TAKE_CAP": TAKE_CAP, "ATTN_COST": ATTN_COST, "BASE": BASE}}
    dec = decide(main_res, ctrl_res, sizes, FRACS)
    with open(os.path.join(a.out, "main.json"), "w") as fh:
        json.dump({"config": config, "conditions": main_res}, fh)
    with open(os.path.join(a.out, "controls.json"), "w") as fh:
        json.dump({"config": config, "noDrought": ctrl_res, "timingSec": timing, "totalSec": round(time.time() - t0, 1)}, fh)
    with open(os.path.join(a.out, "decision.json"), "w") as fh:
        json.dump(dec, fh)
    print(json.dumps({"class": dec["class"], "Iv": dec["checks"]["Iv_C_minus_Cblind_visible"],
                      "Ih": dec["checks"]["Ih_C_minus_Cblind_hidden"], "totalSec": round(time.time() - t0, 1)}))


if __name__ == "__main__":
    main()
