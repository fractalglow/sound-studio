**On the shelf at v1.5 (2026-12-08): see SHELVED.md. The studio sings with singer v0.2.**

# Voice v1.0: a voice built as a body of air

The studio's first singer (models/singer.js, v0.2) was a formant synthesizer: a buzz passed through four resonances set by
hand at published vowel averages. It was the least physical instrument in the studio. This is its replacement, built the way
the studio builds everything else: the thing that makes the sound is simulated, and each part is calibrated and logged
before it goes into music.

Steps (each one measured before the next):

1. **The tube and the lips** (done, 2026-12-07): the vocal tract as about 40 sections of moving air, with soft walls and
   lips that radiate. Shapes measured by MRI.
2. **The nose and the sinuses** (done, 2026-12-07): a side tube opened by the velum; the sinuses as Helmholtz resonators.
3. **Breath and the voicebox** (done, 2026-12-07): the folds open an orifice and lung pressure drives air through it against the tract; turbulence; six qualities; inhales.
4. **Consonants** (in progress, 2026-12-07): constrictions laid over the vowel shapes; turbulence where the air jets; a forced-choice recognition test.
5. The wireframe drawn from the model's state.
6. Discontinuity Blues sung by it, beside pass 4.

## Step 1: the tube and the lips

**Files.** `tract.js` (the tube, simulated in time), `glottis.js` (the first voicebox: Rosenberg's pulse, with jitter and
shimmer), `story2008.json` (the shapes), tests in `bench/voice/`, measurements in `results/voice_*.csv`.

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
| the tube running in time, struck by a puff, vs the frequency computation | median 0.5% | 0.7% | 0.2% |
| the tube running in time, vs the paper | median 5.4%, worst 8.2% | 2.5%, worst 6.5% | 0.9%, worst 1.4% |
| sung vowels (110 Hz), formants read from the sound by linear prediction, vs the tube | median 1.0% | 1.1% | 0.2% |

(These are the numbers after outtake voice 004's correction; before it they were 1.0/1.2/0.8, 5.8/3.0/1.6 and 1.0/0.9/0.1.)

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

- voice 004, the tube blew up when the lips sealed. The air between two section centres was given the mass of an averaged
  area, which hid a nearly closed neighbour beside a wide one; the explicit step then outran the physics. It is now the two
  half-sections in series, as the air's mass really adds up. Every check of step 1 was run again on the corrected tube.

## Step 2: the nose and the sinuses

**The nose** is a second tube, 11.6 cm from the velopharyngeal port to the nostrils, volume 25.5 cm^3: the mean length and
volume of four speakers measured by MRI (Dang, Honda and Suzuki 1994, J. Acoust. Soc. Am. 96(4), 2088-2100; ATR report
TR-H-0030). Their per-section areas are printed only as graphs, so the profile along the way is a choice held to their
length and volume: 2 to 3 cm^2 through the nasopharynx, 3 cm^2 through the middle (both passages and the turbinates), narrowing
to 1.1 cm^2 at the nostrils. The nasal walls are mucosa over a large folded surface; their wall area is taken as 2.5 times a
round tube's (a choice). The velum opens a port, 0.6 cm long, off the throat 9 cm above the glottis (for a 17 cm tract; a
choice).

**The sinuses** are Helmholtz resonators on the nose, with one speaker's measured cavities, necks and places (Dang and Honda,
Sub.4): sphenoidal 8.36 and 5.74 cm^3 at 4.2 cm, maxillary 11.0 and 9.92 cm^3 at 6.0 and 6.3 cm. Their necks give 535, 990,
683 and 655 Hz, the resonances their paper reports (534, 989, 678, 654), so the transcription holds. The frontal sinuses'
openings were not measured; they stay out. The ethmoids were not quantified.

**Measured:**

| check | result |
|---|---|
| nasal consonants: the closed mouth is a side branch, and cancels sound where its own geometry predicts (lossless chain computation of the branch) | /m/ 1066 Hz vs 1126 predicted (-5.3%); /n/ 1149 vs 1224 (-6.2%); /ng/ 5938 vs 6080 (-2.3%); in the order m < n < ng |
| the sinuses' dips in /m/ (with minus without) | 654 Hz -20 dB, 683 Hz -31 dB, 991 Hz -43 dB, as their resonances (654, 678, 989); the right sphenoidal's 534 barely shows (0 dB): its neck is the narrowest |
| the sinuses lower the first nasal peak | 386 -> 334 Hz. Dang and Honda report the nose alone moving 666 -> 426 Hz with sinuses: the same direction, smaller here |
| /a/ nasalized (velum 0.3 cm^2) against oral | new resonance-antiresonance pairs below F1 (437/476, 559/574 Hz), the cue known for nasality; F1 731 -> 753 Hz, slightly up, as found for vowels in nasal contexts |

**Weak.** /n/'s antiresonance sits only a little above /m/'s because the shape closed here is /ʌ/ with its large mouth
cavity; a real /n/ raises the tongue, which shortens the branch. That waits for the consonants (step 4).

## Step 3: the voicebox and the breath

**Files.** `larynx.js` (the voicebox and `phonate`), `tract.js` `stepG` (the tube driven by pressure), tests
`bench/voice/voicebox.js`, `noise_sweep.js`, `phrase.js`; results `results/voicebox_check.csv`, `voicebox_noise_sweep.csv`.

**The physics.** The folds set an opening each cycle (kinematic: its shape is set, not simulated as masses on springs): a rise
and a fall within the open part of the cycle, closed for the rest, and for a breathy voice a gap at the back that never
closes. The air through the opening is not imposed: the lungs' pressure drives it against the tube's own pressure just
above the glottis, through the air's mass in the glottis (folds 0.3 cm thick) and the pressure lost as the jet leaves
(1.1 x rho/2 x velocity^2; Titze 2008). So the source feels the tract. Turbulence: where the jet's Reynolds number passes
1200, a noise pressure grows with Re^2 minus 1200^2 (Flanagan's form), shaped broad and below about 4 kHz. That one rule gives
breathiness, aspiration and the sound of an inhale. Settings glide toward their targets in 15 ms.

**Qualities** (the settings are choices; the measurements are what they produce, on /a/ through the measured tract):

| quality | set | measured |
|---|---|---|
| pressed | open 35% of the cycle, closes hard, 12 cmH2O | H1-H2 -4.3 dB, harmonics-to-noise 32.5 dB, flow 56 cm^3/s |
| modal | open 55%, closes fully, 8 cmH2O | H1-H2 -0.3 dB, HNR 29.8 dB (31.5 under the first noise law), flow 121 cm^3/s |
| breathy | open 85%, a 0.07 cm^2 gap, 6 cmH2O | H1-H2 +13.0 dB, HNR 18.0 dB (19.3 under the first noise law), flow 328 cm^3/s |
| falsetto | open 80%, a small gap, 10 cmH2O, at 330 Hz | H1-H2 -2.8 dB, HNR 33.7 dB |
| fry | two openings a cycle, irregular, 4 cmH2O, at 45 Hz | F0 45.4 Hz, 2.06 openings a cycle, flow 34 cm^3/s |
| growl | alternate pulses unequal, the false folds rattling at half the pitch | a subharmonic at half the pitch, 19 dB under the fundamental |
| inhale | the lungs pulling 2.5 cmH2O through a glottis 0.4 cm^2 open | 22 dB under the modal vowel; centred near 7 kHz |

**Against what is known of voices.**
- H1-H2 is the measure that best separates phonation types across languages (Keating et al. 2011). Breathy voice has H1
  well above H2 (more than 10 dB), modal near zero or slightly below, pressed and creaky voices can go negative (Klatt and
  Klatt 1990, as summarized by Hoole): here +13.0, -0.3, -4.3.
- With the tract pushing back, the flow pulse leans later than the opening: skewing (rise time over fall time) of the flow
  against the opening's, modal 1.80 against 1.19, fry 1.88 against 1.28, pressed 1.41 against 1.37. Titze (2004) gives
  skewing quotients from 1.0 to 10.0 for this interaction.
- Fry: pulse rates of about 15-80 a second (as earlier studies are summarized in DTIC report AD0711808), an F0 range of 31.6-69.1 Hz in one study, several
  openings and closings within a cycle, and less airflow than modal: here 45.4 Hz, 2.06 openings a cycle, 34 against 121
  cm^3/s.
- Breathy voice is noisier: harmonics-to-noise 12.2 dB below modal. The turbulence's strength was set to meet that, a
  criterion fixed before measuring (breathy at least 10 dB noisier, modal above 20 dB); a sweep of strengths is in
  results/voicebox_noise_sweep.csv.

**Outtakes.**
- voice 005, breathy voice came out cleaner than modal. Flanagan's turbulence coefficient, taken over as it stood, does not
  carry into this model's units: the breathy voice's harmonics-to-noise was 34.5 dB, modal's 31.8. The strength is now set
  by measurement against a stated criterion.
- voice 006, the inhale was a 12 kHz hiss. The first noise filter had its pole on the wrong side and lifted the top of the
  band. Now two low-pass poles near 4 kHz and a high-pass near 300 Hz; the lips' radiation still lifts the top, and the
  inhale is centred near 7 kHz, which may still be bright.
- voice 007, the qualities clicked where they changed. A setting switched in one sample made a full-scale jump; settings
  now glide (15 ms), and an inhale opens and closes the glottis over 80 ms.

**Not modelled.** The folds are not masses on springs: their motion is set, so they cannot be pulled into a new pattern by
the tract (the bifurcations Titze describes). No subglottal tract: the lungs are a steady pressure. Growl's false-fold
rattle is imposed. Falsetto here is a setting, not a register the folds fall into; the break between registers is a switch.

## Step 4: consonants (in progress; v1.5)

**Files.** `speech.js` (phonemes to movements of the tube), `tract.js` turbulence and jet losses, tests
`bench/voice/consonants.js`, `fric_scan.sh`, `fric_level.py`, `cv_tokens.js` (`fit_fricatives.py`, v1.0's fit); results
`results/fricatives_check_v14.csv`, `cv_recognition_v14.csv`, `voice_bandwidths_v13.csv`, `voicebox_check_v13.csv`; tests `losses.js`, `voice_read.py`, `locus_shapes.js`, `approx_shapes.js`, `say.js`; `locus_v15.csv`, `cv_recognition_v15.csv` (v1.4: `locus_v14.csv`, v1.3: `fricatives_check_v13.csv`, `cv_recognition_v13.csv`; v1.2: `fricatives_check_v12.csv`, `cv_recognition_v12.csv`; v1.1: `fricatives_check_v11.csv`, `cv_recognition_v11.csv`; v1.0: `fricatives_check.csv`, `cv_recognition.csv`).

**How it speaks.** Vowels set the tube's underlying shape, gliding from vowel to vowel; each consonant is a narrowing or a
closure laid over that shape at its place (a smooth dip, flat across the nearest section, after Story 2005's superposition
of a constriction on a vowel). Voiceless consonants hold the folds apart until the voice onset time after release; nasals
open the velum early. Bursts, frication and aspiration are not added: they are the tube's own turbulence.

**The noise law changed.** Flanagan's rule (noise ~ Re^2 above a critical Re) does not see the air's speed in a slit-shaped
glottis, so a voiceless consonant, with the glottis wide open, aspirated as loudly as a breathy vowel and drowned the
fricatives. Both noise sources now follow what Stevens (1971) measured for consonants: amplitude ~ velocity^3 x sqrt(area),
above the critical Re. Step 3 was recalibrated by the same criterion (breathy now 11.8 dB noisier than modal; modal 29.8 dB).

**v1.1: the air is held back by its own jets.** The tube had only wall friction, so a narrowing hardly resisted the flow:
in a steady /s/ the jet ran at 77 m/s with 861 cm^3/s through 0.11 cm^2, about twice what the pressure behind it can drive.
Every junction where the air passes from narrow to wide now loses the jet's energy as it widens (Borda-Carnot, half rho v^2
(1 - A_up/A_down)^2), the lips into open air included. The same /s/ now runs 348 cm^3/s at 6 cmH2O behind the constriction,
in the range measured for fricatives. The noise comes where the jet leaves a narrowing, weighted by the share of its energy
that widening takes, and is injected behind the jet's own resistance (Flanagan's source with its constriction as internal
impedance), louder where the jet travels at least half a centimetre to strike the teeth (s, sh). Vowels move little: level
-0.2 to -3.3 dB, spectrum 0.2-3.4 dB rms (the larger figures in breathy /u/, through rounded lips); the voicebox's readings
hold (modal HNR 30.1 dB, was 29.8; breathy H1-H2 15.0 dB, was 13.0; pressed and falsetto unchanged). The tract's own noise in
modal vowels sits 43-75 dB below them, in breathy /u/ 23 dB.

**Losses that grow with frequency (v1.3).** The tube's only friction was steady (Poiseuille), so its upper resonances rang far
too long: F2-F5 of the measured vowels were 4-30 Hz wide in /i/, /e/, /ɛ/, /o/, /ʊ/, /u/ (outtake voice 018), where
measured male formants with the glottis closed run about 35-70 Hz for F1 (Fujimura and Lindqvist 1971) and 50-90 Hz for
the first three (Hanna, Smith and Wolfe 2016). The air rubbing and trading heat in the thin layer along the walls is now in:
both losses grow as the square root of frequency (Flanagan's forms), built from twelve first-order filters whose real part
follows sqrt(f) within 0.2% from 80 Hz to 16 kHz. Checked against Stevens (1998, Table 3.1), who gives what each loss adds
to a uniform tube 15 cm long and 3 cm^2: viscosity and heat conduction together 9, 14, 17, 21 Hz at its first four
resonances; this tube's losses add 7.1, 12.3, 16.2, 19.8 Hz. In the vowels, F2-F5 are now mostly 25-140 Hz wide; rounded
vowels' upper formants (o, ʊ, u) stay narrowest, 23-44 Hz. F1 widths, set by the walls, moved little (/i/ 69 to 79 Hz, /ɑ/
34 to 52). Formant frequencies moved about 1% down. The voicebox's readings hold (modal HNR 30.2 dB, breathy 18.6; H1-H2
pressed -4.3, modal -0.2, breathy 14.3, falsetto -2.3 dB). Results: `voice_bandwidths_v13.csv`, `voicebox_check_v13.csv`.

The losses did not do what I expected for /sh/: its 3-8 kHz valley stayed (17-25 dB down). That valley was not sharp
resonances; it was where the noise went in (below).

**Fricatives, against Jongman, Wayland and Wong (2000).** Set, in this order: the noise's breadth (Strouhal 0.79) so f and
th's mean spectral mean is their published mean; its strength so f and th, at 0.1 cm^2, sit at their published mean level;
s's and sh's areas (0.275, 0.179 cm^2) from a scan of level against area (`bench/voice/fric_scan.sh`). Readings (v1.4):

| | spectral mean, here | published | level re vowel, here | published |
|---|---|---|---|---|
| s | 6543 Hz | 6133 (+7%) | -11.1 dB (set) | -11.0 |
| f | 5427 | 5108 (+6%) | -21.9 | -20.8 |
| th | 5000 | 5137 (-3%) | -19.8 | -21.9 |
| sh | 3020 | 4229 (-29%) | -10.1 (set) | -9.9 |

(0-11 kHz, as the published means, which pool women and men, voiced and voiceless.) The order is the published one, s above
f and th above sh. /s/ peaks at 6-7 kHz with little below 3 kHz; /sh/ at 2-3 kHz, still 30% dark, falling 13-25 dB from 4
to 8 kHz where a real one stays higher. Both carry a band at 10-14 kHz a real one has less of. How they got here: v1.1 put
the noise in at the teeth without teeth and it rang 13 and 19 kHz (outtake voice 017); v1.2 put it at the jet's exit, where
the whole front cavity filtered it; v1.3 put it at the incisors' gap and gave sh the incisors; v1.4 raised the tongue body
under them (below). The losses growing with frequency (v1.3) did not move /sh/'s valley, against my expectation. Earlier
readings: `fricatives_check_v13.csv`, `_v12`, `_v11`.

**The tongue body under a consonant (v1.4).** The planner moved only the tip for t, d, s and the rest, and held the tongue
body in the vowel. The locus equations show what that did. For b, d and g before each of the eleven measured vowels, the tube
is frozen 15 ms after release and at mid-vowel and struck; F2 at onset against F2 mid-vowel, across vowels, gives a line whose
slope says how far the consonant holds the tongue against the vowel. Twenty speakers (Sussman et al. 1991): b 0.91, g 0.79, d
0.54. Here /d/'s was 0.98: the tip alone moved F2 not at all (/dɑ/ began at 822 Hz, its vowel at 957; outtake voice 021).
To touch the ridge the tongue body rises and comes forward, so under coronals (t d n s z sh zh ch jh th dh l) the vowel
underlay is now drawn toward a fronted body (the measured /e/, a choice), over the throat and mouth but not the lips, coming
in with the consonant and leaving over 60 ms. Its weight, 0.6, is set so /d/'s slope is 0.54. Then readings: /d/'s locus,
where its line meets F2 onset = F2 vowel, falls at 1802 Hz, where the classic alveolar locus is put at about 1800 Hz; /dɑ/
begins at about 1350 Hz. /b/ 0.96 (0.91 measured); /g/ 0.91 (0.79): the velar place here does not move with the vowel, as a
real one does. (Reading formants from the sound itself was tried first and given up: Praat's tracker on the burst and
aspiration gave /d/ slopes from 0.54 to -0.13 depending on one setting.) Results: `locus_v14.csv`, `locus_v14_points.csv`.

**The incisors (v1.2; sh and zh since v1.3).** MRI does not see teeth, so the measured shapes have none. For s, z, sh, zh, t and d the incisors leave a
0.4 cm^2 gap 0.7 cm behind the lips (a choice: 0.35-0.6 cm^2 moved /s/'s peak from 4-5 to 5-6 kHz). The jet striking them
makes the noise louder (x3, after Shadle), put in where the air leaves the incisors' gap.

**Stop releases (v1.2), in three stages.** The release used to open the closure smoothly to the vowel in 25 ms. It now
follows Stevens's account as Hanson and Stevens (2000) modelled it for synthesis: a quick rise to a small opening, a pause in
which the rise is held back and the burst is made, then the opening to the vowel, the pause longest for the tongue body and
shortest for the lips. Chosen inside measured ranges: first rise at 50 cm^2/s to 0.1 cm^2 (synthesized releases have been
tested from 10 to 100 cm^2/s; lip openings near 35 cm^2/s were measured in the first 5-10 ms); pauses 5 ms (lips), 15 ms
(tongue tip), 25 ms (tongue body). /t/ now opens with 15 ms of burst at 4-7 kHz before the tract rings; /k/ with a burst
near the vowel's level at 3-4 kHz. The ringing remains, 3-9 dB below the vowel.

**The semivowels (v1.5).** y, w and r had been small dips laid on whatever vowel they stood in, so they took that vowel's
throat with them: /y/ between two /ɑ/s kept F2 at 958 Hz, /w/ between two /i/s kept F2 at 2074 Hz, /r/ between two /i/s kept
F3 at 2984 Hz (outtake voice 022; `bench/voice/approx_shapes.js` freezes the tube mid-consonant and reads its resonances). They
are vowel gestures held short, so they now carry the tongue body with them, wherever they stand: y the measured /i/, w the
measured /u/ with its lips, r one steady shape (American /r/ coarticulates little: Boyce and Espy-Wilson 1997), the one the
planner makes over /ɑ/ with r's narrowings. Readings, in /ɑ/ and /i/ alike: y F2 2182-2206 Hz; w F1 330, F2 725; r F3
1665 Hz, where American /r/'s F3 is put in the region of 1600 Hz and other segments' between 2100 and 3000; /l/ (unchanged)
F3 2425-2629 Hz, where prevocalic /l/'s is put around 2500. The r-coloured vowel (er) carries r's shape at 0.7.

Tried and left off: closing k, g and ng where the vowel already has its tongue body (fronted before /i/, back before /u/ and
/ɑ/) made /g/ follow the vowel more, not less: its locus slope went from 0.91 to 1.04, against speakers' 0.79 (outtake voice
023; kept as an option). What /g/ lacks is the "velar pinch", F2 and F3 drawn together at release, which a fixed place gives
weakly and a following place gives less. Open.

**Intelligibility.** 22 consonants before /a/ (p b t d k g f v th dh s z sh m n l r w y h ch jh), three pitches each, by this
voice and by singer v0.2, recognized by PocketSphinx restricted to the 22 syllables (chance 4.5%): v1.0 7 of 66, v1.1 8,
v1.2 7, v1.3 9, v1.4 10, v1.5 10, singer v0.2 13. v1.5 gets every /sh/, /r/ and /y/ (y none before); its /w/, 2 of 3 in
v1.4, is now heard as n. No voice yet gets a stop; most errors are heard as l, w or n. This speaker's /ɑ/ has F2 at 957 Hz,
below the usual published averages for American men (about 1100 Hz and up, from memory, not checked here), so its onsets sit
low, as w's and l's do: open. The test's code is kept (`bench/voice/voice_read.py`), each syllable heard on its own (outtake
voice 019). The recognizer works at 16 kHz and was trained on recorded speech, and there is no human recording here beside
either voice, so these figures say as much about it as about the voices. A listener is the test that matters.

**First sentence (v1.4).** "Your ears are the better judge here," from the conversation, spoken by the tube
(`bench/voice/say.js`: ARPAbet with chosen durations, a pitch line of a few anchors, 2.45 s). Not a test: a listening. One
reading: PocketSphinx, left free with its whole English vocabulary, wrote it down as "for oriental rug he". Kept. The same
sentence by v1.5, with the semivowels as gestures: "you're you're not you're".

**Outtakes.**
- voice 008, every fricative hissed at 6-9 kHz, sh above f: one fixed wide noise band. Now each jet's noise peaks where its
  speed and width put it (a Strouhal number, set by measurement).
- voice 009, the glottis aspirated through every voiceless fricative and drowned it: Flanagan's Re rule does not see
  velocity in a slit. Now Stevens' pressure-drop law, in the glottis and the tract alike.
- voice 010, the constrictions never reached their targets (s at 0.20 cm^2 for 0.05): the dip was centred between sections.
  The first fricative fit was made on that wrong geometry and thrown away.
- voice 011, the recognizer heard nothing: the planner left the voice sounding through the lead and the tail, so every
  syllable was "ah-pa-ah". It now rests outside the utterance.
- voice 012, the recognition test's 16 kHz copies were made with two one-pole filters that cut from about 4 kHz, taking
  most of every fricative and burst away from the ear. Now a proper resampler.
- voice 013, a narrowing hardly held the air back (wall friction only), so jets ran about twice as fast as their pressure
  allows, and the noise law, growing as speed cubed, was calibrated on that. Jet losses added; the noise recalibrated.
- voice 014, every narrowed junction made noise, so a constriction two sections long sounded twice and its entrance hissed.
  Now only where the jet widens.
- voice 015, noise made at the lips went nowhere: the lip flow never took it in, so /f/'s noise and a lip release's were lost.
- voice 016, the noise filters were kept per injection point, so two sources feeding the teeth ran one filter twice a step,
  at two cutoffs.
- voice 017, the noise put in at the teeth rang the 0.7 cm of tube in front of them at 13 and 19 kHz: /s/ and the /t/ burst
  carried most of their energy there, which made v1.1's sibilants look nearly right on a 0-11 kHz measure. Now the noise
  goes in where the jet leaves its narrowing, and the incisors are a narrowing of their own.
- voice 018, the tube had only steady friction, so its upper formants rang 4-30 Hz wide (measured ones are 50-90 Hz).
  Losses growing with frequency added, checked against Stevens's uniform tube.
- voice 019, the recognition test carried each syllable's cepstral mean over from the ones heard before, so a token's reading
  depended on the order of the session (the same syllables read 7 and 13, or 7 and 12). Each is now heard on its own.
- voice 020, every syllable began with a short vowel: an utterance's first consonant was still closing as the voice began
  ("ə-ba"), and a first voiceless one started with 10 ms of voice. Now it is in place, and the folds apart, before the sound.
- voice 021, the tongue body stayed in the vowel under t, d, s and the rest: /d/'s locus equation had slope 0.98 (speakers'
  0.54). A tongue-body gesture added under coronals.
- voice 022, y, w and r were dips on the vowel and took its throat with them (/y/ in /ɑ/ F2 958 Hz, /r/ in /i/ F3 2984 Hz).
  Now each carries its own tongue body.
- voice 023, tried: velars closing where the vowel's tongue body is. /g/ followed the vowel more (locus slope 1.04). Left off.

**Open.** Intelligibility of words is still unmeasured (outtake singer 003). The voicebox does not yet feel the tract
pushing back. No nose, no sinuses, no consonants yet.
