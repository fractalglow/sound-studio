# Voice v1.0: a voice built as a body of air

The studio's first singer (models/singer.js, v0.2) was a formant synthesizer: a buzz passed through four resonances set by
hand at published vowel averages. It was the least physical instrument in the studio. This is its replacement, built the way
the studio builds everything else: the thing that makes the sound is simulated, and each part is calibrated and logged
before it goes into music.

Steps (each one measured before the next):

1. **The tube and the lips** (done, 2026-12-07): the vocal tract as about 40 sections of moving air, with soft walls and
   lips that radiate. Shapes measured by MRI.
2. The nose and the sinuses: side branches opened by the velum; the sinuses as Helmholtz resonators (Dang and Honda 1996).
3. Breath: inhales, breathiness, pressed and breathy phonation, growl, fry, a falsetto break; a voicebox that feels the tract.
4. Consonants: closures, bursts and hiss made by the tube itself.
5. The wireframe drawn from the model's state.
6. Discontinuity Blues sung by it, beside pass 4.

## Step 1: the tube and the lips

**Files.** `tract.js` (the tube, simulated in time), `glottis.js` (the first voicebox: Rosenberg's pulse, with jitter and
shimmer), `story2008.json` (the shapes), tests in `tests/voice/`, measurements in `results/voice_*.csv`.

**The shapes** are one adult man's vocal tract, imaged by MRI for eleven vowels, 44 sections from glottis to lips: Story,
B. H. (2008), J. Acoust. Soc. Am. 123(1), 327-335, doi:10.1121/1.2805683, Table I. They were transcribed through a page
reader one column at a time, so they were checked: each vowel's formants were computed from the transcribed numbers and set
against the paper's own computed formants (its Table II).

**The physics.** Each section holds a pressure, each boundary a volume flow: air's mass drives the flows, its springiness
the pressures (the wave equation for a tube of varying area, on a staggered grid, leapfrog in time, at 176.4 kHz, filtered
down to 44.1 kHz). Friction at the walls (Poiseuille). Soft walls: each section's wall a mass on a spring with damping, with
soft-tissue values per square centimetre (Ishizaka, French and Flanagan 1975: 1.5 g, 1600 dyn s/cm, 3e5 dyn/cm). Lips: a
piston's radiation load (Flanagan 1972). What is heard is the lips' flow, differentiated.

**Measured** (all eleven vowels):

| check | F1 | F2 | F3 |
|---|---|---|---|
| tube computed in frequency, rigid walls, vs the paper | median 8.1%, worst 22.6% (low) | 0.6%, worst 2.4% | 0.1%, worst 0.3% |
| the same with soft walls, vs the paper | median 4.7%, worst 7.1% | 1.8%, worst 5.4% | 0.8%, worst 1.0% |
| the tube running in time, struck by a puff, vs the frequency computation | median 1.0% | 1.2% | 0.8% |
| the tube running in time, vs the paper | median 5.8%, worst 9.3% | 3.0%, worst 8.2% | 1.6%, worst 2.0% |
| sung vowels (110 Hz), formants read from the sound by linear prediction, vs the tube | median 1.0% | 0.9% | 0.1% |

F2 and F3 matching the paper's computation to within a few per cent on all eleven vowels is what shows the transcription is
right: wrong numbers would not reproduce them. F1 bandwidths of the running tube: 27-78 Hz.

**Not yet a woman.** The studio's singer has been an alto. One length dial was tried: the measured man's tract shortened to
0.80 of its length has no average bias against women's average vowels (Hillenbrand et al. 1995, the targets of singer v0.2),
but leaves median errors of 12% (F1), 12% (F2), 8% (F3), and large ones on single vowels (/ae/ F1 +52%; the back vowels' F2
20-26% low and F3 29-41% high). A woman's tract is not a shrunken man's: the pharynx is proportionally shorter. Until a
woman's measured shapes are in hand, the honest instrument is the man as measured; the 0.80 tube is a preview of a size dial,
not a woman.

**Outtakes.**
- voice 001, the tube blew up on /u/. Its lips are 0.16 cm^2; the radiation load then reacts faster than one step, and the
  first, explicit update overshot until the numbers ran to 1e28. The lips are now solved implicitly.
- voice 002, rigid walls put the closed vowels' F1 20% low. Real walls give; with soft walls /i/ went from -19.7% to +0.9%.
- voice 003, the first reading of the struck tube found "formants" near 100 Hz for the closed vowels. They were the
  measurement's: the puff's air left by the lips as a slow flow, and cutting it off at 0.25 s rippled the spectrum. Read from
  the radiated pressure, with a tapered end, the peaks are the tube's.

**Open.** Intelligibility of words is still unmeasured (outtake singer 003). The voicebox does not yet feel the tract
pushing back. No nose, no sinuses, no consonants yet.
