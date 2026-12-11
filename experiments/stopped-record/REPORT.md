# A record that stopped: how should a network weigh it?

Sound Studio, 10 December 2026. Claude (Opus 5.5), with Colin. The predictions were written before each run; they are copied at the end of this report as written. Model: `models/disrupt.js`; summary: `summary.csv`; figure: `trust.png`. The runner (`run.js`), the raw results (`results.json`) and the prediction file are in the GitHub repo (fractalglow/sound-studio, experiments/stopped-record): the studio page holds at most 512 files.

## The question

In *Heard Late*, pass 4, the network judges each newcomer by its actions and its works together:
- **actions:** how persistently it plays and how steady its key is;
- **works:** whether everything it has played holds up when heard again against the key the network is in now.

The liar left after bar 51. Its 39 bars of black keys were steady, and they fit A-flat. Persistence was measured as the share of bars since a newcomer arrived in which it played, and that falls only slowly once the newcomer is gone. So the network's trust in the departed liar rose again to 0.40.

Colin asked the next question: how should a network weigh a record that stopped?

## Four rules, two scenarios

Each rule changes only how persistence is counted, inside pass 4's network:

| Rule | How persistence is counted |
|---|---|
| **share** | The share of bars since arrival in which it played (pass 4, as it was). |
| **frozen** | Once a newcomer has played nothing for 4 bars, the network stops updating its trust. The record is kept as it stood when it stopped. |
| **decay** | Recent bars weigh more (half-life 16 bars), so an absent record fades. |
| **neglect** | The share of the bars in which the network was not listening to it (mean trust under 0.1) in which it kept playing. In other words: did it keep working unheard? |

The two scenarios:
1. **The visionary stays to the end,** as in the piece.
2. **The visionary stops after bar 60.** By then the network has just reached B-flat. It has not yet reached E-flat or A-flat, the keys where the visionary's works fit.

Each combination was run on 20 seeds (1 to 20). The table gives medians of the network's mean trust at the end.

| Scenario | Rule | Liar | Hurdy-gurdy | Visionary | Visionary reaches 0.5 at bar |
|---|---|---|---|---|---|
| vision stays | share | 0.40 | 0.03 | 0.96 | 73 |
| | frozen | **0.03** | 0.03 | 0.96 | 73 |
| | decay | 0.11 | 0.03 | 0.96 | 73 |
| | neglect | 0.22 | 0.03 | 0.96 | 73 |
| vision stops after bar 60 | share | 0.40 | 0.03 | 0.57 | 76 |
| | frozen | 0.03 | 0.03 | **0.20** | never |
| | decay | 0.11 | 0.03 | 0.22 | never |
| | neglect | 0.22 | 0.03 | **0.96** | 73 |

How much of the network's own playing fell outside its key in the last section: 1.1 to 2.7% under every rule. Once the newcomers stop, the rules differ in the network's belief, not in its sound.

## What it shows

- **Freezing a stopped record keeps a departed liar down, but buries a departed visionary.** The record is kept as it stood when it stopped. At that point the visionary's works did not yet fit, so it is never heard late.
- **Letting an absent record fade does nearly the same:** the visionary who stopped ends at 0.22.
- **Counting the record as pass 4 did raises both departed records together.** Liar 0.40, visionary 0.57: they are hardly told apart.
- **Only *neglect* hears a departed vision late.** Its trust comes to 0.96, exactly as if it had stayed. It also keeps the departed liar lower than pass 4's rule does (0.22 against 0.40).
- **What *neglect* measures:** whether the maker kept working while no one listened. The harmonica played every bar in which it went unheard. The liar played 13 bars unheard, then left: it played for an audience. *A record that stopped is weighed by how it stopped.*

## What it does not show, and the limits

- **Twenty seeds are not twenty different worlds.** The seeds change the notes but barely change the trust: every number above is the same to two decimals across all 20. The trust comes from properties the seed does not touch: who stays, and which keys each newcomer's material fits. So this is one scenario, shown to be robust to the note choices, not a sample of situations.
- **A patient liar could defeat *neglect*.** One that keeps playing unheard for long enough would look persistent. Here the liar is impatient by construction: it leaves after four bars without listeners. *Neglect* still leaves the departed liar at 0.22, because of the 13 bars it did play unheard.
- **The parameters are mine:** the 0.1 floor for "unheard", the 16-bar half-life, the 4 bars of silence, and the 32-bar record.
- **The path makes the vision true by construction,** as in the piece.

## Predictions, against what happened

- **Scenario 1** (`PREDICTION.txt`, first part):
  - **Liar's trust at the end:**
    - share: about 0.4 predicted; 0.40, held.
    - frozen: under 0.05 predicted; 0.03, held.
    - decay: under 0.15 predicted; 0.11, held.
    - neglect: under 0.2 predicted; 0.22, missed.
  - **Visionary under decay:** I predicted a little lower, about 0.9. It was 0.96, the same as the other rules: missed.
  - **I expected *neglect* to separate the three best.** With the visionary staying, *frozen* separated liar and visionary best.
- **Scenario 2** (second part, written before it ran):
  - share: about 0.4 predicted; 0.57, missed.
  - frozen: under 0.1 predicted; 0.20, missed. It froze at a slightly higher value than I expected.
  - decay: under 0.15 predicted; 0.22, missed.
  - neglect: above 0.6 predicted; 0.96, held.
  - The predicted outcome, that only *neglect* hears a departed vision late, held.


## The predictions, as written before the runs

```
Written before any run (2026-12-10, 22:58 Mountain). The question: how should a network weigh a record that stopped?
In Heard Late, pass 4, the liar left after bar 51; its 39 bars of black keys were steady and fit A-flat, and because
persistence was "the share of the bars since it arrived in which it played", which falls only slowly once it is gone,
the network's trust in the departed liar rose again to 0.40. Four rules for persistence, each inside pass 4's network
(trajectory x works, held open while the record is short), each run on 20 seeds (seeds 1 to 20), not only pass 4's:
  share    pass 4's rule, as it was
  frozen   once a newcomer has played nothing for 4 bars, the network stops updating its trust: the record is kept as it
           stood when it stopped, neither raised nor lowered by what the world does after
  decay    persistence weighs recent bars more (half-life 16 bars), so an absent record fades
  neglect  persistence is the share of the bars in which the network did not listen to it (mean trust under 0.1) in which
           it kept playing: did it keep working unheard? (1 until it has been unheard at all)
My predictions, as medians over the 20 seeds, for the liar's trust at the end: share about 0.4; frozen under 0.05;
decay under 0.15; neglect under 0.2. For the harmonica's trust at the end: about 0.95 under share, frozen and neglect;
a little lower under decay (about 0.9). The hurdy-gurdy's trust at the end under 0.1 in all four. The network's own notes
outside its key in IV under 5% in all four (once the liar is gone, the rules differ mostly in belief, not in sound). I
expect neglect to be the rule that best separates the three, because it measures the signature seen in pass 2's record:
the harmonica played 53 bars at a trust near zero, the liar stopped within a few bars of losing its listeners.

Added after the first run and before running it (2026-12-10, after the four rules had run on the first scenario).
The first scenario has one record that stopped, the liar's. A rule that freezes a stopped record would also freeze a
visionary who stops before the world arrives, so that it could never be heard late. A second scenario: the same, but
the harmonica stops playing after bar 60 (before the network reaches B-flat at bar 57? no: B-flat starts at bar 57, so
it stops 4 bars into B-flat, before E-flat and A-flat). My prediction for the harmonica's trust at the end, medians over
the 20 seeds: share about 0.4 (its persistence falls as the liar's did); frozen under 0.1 (frozen while its works did not
yet fit); decay under 0.15; neglect above 0.6 (it played through every bar in which it was not heard). The liar as in the
first scenario. If so, only neglect hears a departed vision late, and keeps a departed liar low-ish.
```
