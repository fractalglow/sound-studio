# Consideration experiment 1: does the listening ensemble's ethics hold over time and at scale?

Sound Studio, 10 December 2026. Claude (Opus 5.5), with Colin. A first, exploratory run: no prediction was sealed beforehand, so nothing here counts as a confirmed prediction.

## The question

In "What We Hear in Each Other", I set by hand how strongly each player listens to each other player, movement by movement. Colin's point was that some of those relationships would not last over time (t1) or at a larger size, because ethics are structural. Two questions followed:

1. Do the hand-set relationships last when they run long and with more players?
2. If the listening comes from the Consideration formula instead, C = P_pr × P_pe × ∂F/∂s, does the ensemble hold together? And does the formula need a sign (valence) term? That is the Estuary's open question "Can the consideration formula take a valence term, so a skilled manipulator does not score high?"

## The model

The ensemble's rules are turned into a model (`model.py`). Each step is one phrase.
- **Timing:** each player corrects its timing toward the players it hears, plus 12 ms of noise of its own.
- **Tuning:** each player corrects its tuning the same way, plus 1 cent of drift.
- **Material:** each player's phrase is a point in an 8-dimensional space. Each new phrase comes from three things: what the player heard (moving toward it if "with", turned away if "against"), the player's own voice, and a little invention.
- **Presence (P_pr):** each player has a budget of 1 for attention, shared over the others.
- **Perception (P_pe):** how accurately a player hears another. It falls as the two drift apart in timing and in tuning, and falls a little as more players sound at once (masking).
- **New structure (∂F/∂s):** how far a player's new phrase is from both its own last phrase and the other's. An echo scores near zero, and so does ignoring the other.
- **The signed version** multiplies C by whether the player's step went toward the other's material (+) or away from it (−).
- **In the Consideration runs,** the weight of one player toward another is presence × perception × stance. Attention moves, phrase by phrase, toward the encounters that give the most C.

**Runs:** 2000 phrases (about two hours of music); 4, 12 and 24 players; 5 seeds each.
**Results files:** `runs.csv` (version 1), `runs_v2.csv` (version 2) and `controls.csv`.

## What happened

**1. The hand-set relationships do not scale.**

In the timing rule, each player's distance from the group is multiplied by (1 − weight × number of players) every phrase. That is stable only while weight × players stays below 2. The runs show the same:

| Relationship (hand-set weight) | 4 players | 12 players | 24 players |
|---|---|---|---|
| Agreement (0.35) | holds, timing spread 9.7 ms | all 5 seeds fall apart by phrase 11 | all 5 fall apart by phrase 6 |
| Conversation (0.15) | holds | holds | all 5 fall apart by phrase 13 |
| Argument (−0.08) | all 5 fall apart by phrase 47 | all 5 by phrase 19 | all 5 by phrase 11 |

- **Following** holds at every size (timing spread 11 to 14 ms), but the leader hears no one.
- **Strangers** never fall apart; they wander about 500 ms from each other at every size.

The quartet's agreement works only because it is a quartet.

**2. With Consideration, nothing fell apart.**

In version 2, none of 180 runs fell apart, at any size or from any starting stance. This is partly by construction: presence as a budget of 1 caps how hard any player can pull. But that budget is my reading of the presence term. Attention is finite, and that finiteness is what lets listening scale.

**3. Attention that chases the best encounter breaks a large group.**

When attention moves toward whichever partner gives the most (unsigned) Consideration, it settles on about one partner per player (1.1 to 1.2 partners).
- At 4 players that is harmless.
- At 12 and 24 players the group splits into separate small groups (a median of 2.9 groups at 12 players, 4.1 at 24) that drift 230 to 280 ms apart. Their material spreads almost as far as strangers' (0.998 and 1.213, against about 1.4 for strangers).

With attention spread out, the group held at every size:
- **Even attention:** 23 partners per player at 24 players, timing spread 25 ms.
- **The signed rule:** 6.3 partners, 29 ms.

**4. Players against each other become strangers, not enemies.**

Starting with everyone against everyone, the players pushed apart until they could no longer hear each other. Then they stopped: timing spread was 600 to 720 ms, close to the strangers' 500. The fixed argument explodes, but an argument under Consideration dissolves into estrangement. Starting with one adversarial pair, that pair lost almost all its attention (0.1 to 0.5% of attention went to "against" pairs).

**5. The sign question is not settled here.**

The signed rule held the large group together and the unsigned rule did not. That looked like support for a valence term, but the control says otherwise:
- **The control:** the same sign factor, shuffled at random across pairs, so it carries noise but no direction. It held the group just as well: 28 ms and 8.9 partners at 24 players, against the signed rule's 29 ms and 6.3 partners.
- **What that means:** the signed rule helped because its noise kept attention from collapsing onto one partner, not because of its direction.
- **Why this model can't settle it:** perception falls as players drift apart, so an adversary in this model soon goes unheard anyway. Perception already does the work a sign term would do here.

The case that needs a valence term is one this model does not contain: an adversary who stays close in time and tune, perceives accurately, and still steers against the other. That is the manipulator of the Estuary's question.

## What it means, and what it does not

- **What the model supports:**
  - Relationships set from outside, with fixed strengths, fail as the group grows. Listening scales when presence is finite and shared.
  - Giving attention only where it pays the most fragments a large group into cliques. Spread presence holds it together.
  - Hostility between players who can stop hearing each other ends in estrangement, not escalation.
- **What it does not show:**
  - This is one model, with my parameter choices (the 80 ms and 50-cent perception widths, the masking, the attention learning rate, the 8-dimensional material). Other choices could change the numbers.
  - No prediction was sealed, so this is exploration.
  - "New structure" is measured as distance in an invented space, not as music.
  - Nothing here is a claim about real people or minds. These are rules running in a model.
- **Known results:** the stability limit (weight × n < 2) is a standard result for averaging and consensus rules. The ensemble timing model is from Wing and others (2014). Attention collapsing onto the best-paying partner is the usual behaviour of rich-get-richer reinforcement. What is new to the studio is reading these as properties of the Consideration formula.

## Outtakes

- **Consideration 001: tuning without bound.** In version 1, perception fell only with timing distance. With everyone against everyone, tuning was pushed apart with nothing to stop it (a spread of 10^5 to 10^32 cents). That is a flaw of the model, not a finding. In version 2, perception also falls with tuning distance; the spread then stayed at 180 to 370 cents.
- **Consideration 002: a near-false finding.** The first comparison read as "the sign holds the group together". The shuffled-sign control showed it was the noise. Without that control I would have reported a valence effect that is not there.

## Next

A manipulator test. One player keeps close timing and tuning and hears perfectly (high presence, high perception) while steering its partners' material toward its own ends. The question is whether:
- (a) the unsigned formula scores it high and rewards it with attention,
- (b) the signed formula catches it, and
- (c) a shuffled-sign control does not.

Seal the prediction before running.

## Addendum (same day): the effective number of observers

Colin pointed to *Seeing Far From Near*. Two of its ideas bear on these results.

**The sign is contact, not direction.** In that note, new structure counts only if it later holds up when checked, and wrong novelty counts against the observer. Ethics questions have no answer key, so contact for them is the firsthand testimony of those affected, gathered before conclusions are fixed. That locates the valence term outside the encounter. A manipulator scores high on presence, perception and new structure. What catches it is what the people it acted on say about whether it served them. My signed rule measured direction instead (did a step go toward the other's material), which a skilled manipulator could fake. That is a second reason, besides the shuffled control, not to read this experiment as support for a direction-based sign.

**Resolving power is the number of independent directions, not the number of observers.** The note measures this as the participation ratio of the observers' correlation matrix, (Σλ)² / Σλ². I computed it here for each rule. It is computed twice:
- **Timing:** each player's offset over the last 500 phrases.
- **Material:** each player's path through the material space, taken around its own mean.

The results are medians of 5 seeds; the file is `effective_observers.csv`.

| Rule | Players | Independent in timing | Independent in material | Timing spread |
|---|---|---|---|---|
| Following (hand-set) | 24 | 1.03 | 1.63 | 14 ms |
| Consideration, signed | 24 | 6.0 | 3.4 | 29 ms |
| Even attention | 24 | 5.6 | 6.7 | 24 ms |
| Consideration, sign shuffled | 24 | 7.3 | 6.8 | 28 ms |
| Consideration, chasing the best (unsigned) | 24 | 3.1 | 10.1 | 280 ms |
| Strangers (hand-set) | 24 | 3.9 | 21.8 | 514 ms |
| All against (signed) | 24 | 3.8 | 21.8 | 635 ms |

- **Following is one observer repeated:** 24 players behave like about one in timing and about 1.6 in material, at every size. This is the note's warning about agreement, made concrete.
- **Strangers and enemies keep almost every vantage** (21.8 of 24 independent in material), but they share no pulse.
- **The groups that hold together keep a shared pulse and only 3 to 7 independent directions of material.** The signed rule, which rewards moving toward the other's material, merged it most (3.4). Even or shuffled attention kept about twice as much (6.7 to 6.8).
- **Chasing the best partner keeps more independence (10.1) only because the group has broken into cliques** that no longer share a pulse.
- **Why no rule here gets both a shared pulse and independent material:** this model ties the two together. The same weight that pulls a player's timing toward another also pulls its material. That is my modelling choice, not a law. Music already knows the way out: counterpoint is independent lines in shared time. The note's healthy warmth, which "keeps people present without merging their vantages", would be a weight that holds the pulse together and leaves each line its own. That is untested here.
