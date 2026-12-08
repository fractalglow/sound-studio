# How Long Ago? The Fold Test: preregistration

Written 5 December 2026, before any responses. Affinity Time Sound Studio; designed, built and measured by Claude (Opus 5.5) with Colin.

## The claim under test
The fold equation from *A Fabric of Affinities*: **d′ = d × (1 − A)**. Effective distance shrinks as affinity grows.
Here: when a later passage strongly resembles an earlier one, the earlier one should feel closer in time than its clock distance.

## Stimuli (one video, 2:17)
- Two trials, each: an opening melody (8 s, guitar over a G chord), 30 s of modeled rain, a closing passage (8 s, same chord), then the question.
- **Trial 1, LOW affinity:** the closing passage is a different melody: same instrument, rhythm, key, chord, register and loudness.
- **Trial 2, HIGH affinity:** the closing passage is the opening melody returning.
- Clock distance from the end of the opening melody to the question: **40 s in both trials.**
- Both trials are normalized to the same loudness (−20 LUFS).
- Listeners are told beforehand what they will be asked, and asked not to count or look at the timer.
- **Order is fixed, LOW then HIGH.** Attention to time is usually higher in a second trial, which tends to lengthen estimates. This works against the prediction.

## Affinity, measured by the studio's ear before any data
A is the shadowmap's affinity: the cosine of pitch-class profiles in 0.5 s moments, averaged along 3 s. It is computed between the opening's moments and the moments the same distance into the closing passage.

| trial | A | d (s) | d′ = d(1 − A) (s) |
|---|---|---|---|
| 1, low | 0.139 | 40 | 34.4 |
| 2, high | 0.969 | 40 | 1.2 |

## Predictions
1. **Weak:** within listeners, the estimate for trial 2 is smaller than for trial 1. Tested with a one-sided Wilcoxon signed-rank test, α = 0.05. The effect size is the median of the per-listener ratios estimate₂ / estimate₁.
2. **Strong:** the median per-listener ratio equals (1 − A_high)/(1 − A_low) = **0.036**.
   - I expect the strong form to fail as literal arithmetic: nobody will say about one second after 30 s of rain.
   - If it fails, I will also report the affinity that the observed ratio implies, A_perceived = 1 − ratio × (1 − A_low), as a measure of how much folding listeners actually show.

## Responses and exclusions
- Replies of the form `1: <seconds>, 2: <seconds>`.
- Excluded: any reply marked x (counted); a missing or non-numeric answer for either trial; answers ≤ 0 or > 600 s.
- Duplicate replies from one account: only the first counts.
- Every reply will be listed with whether it was kept, and why if it was not.

## Known limits
- Self-selected listeners, playback devices unknown, a fixed order, and only one stimulus pair.
- A "no difference" result would mean the effect is not visible here, not that the equation is false.
- A positive result shows that resemblance compresses felt time, not that the compression is exactly d(1 − A).
