# The physical voice: on the shelf at v1.5 (2026-12-08)

Set aside by Colin's choice, to get back to the music. Nothing is deleted and nothing in the music depends on it: every
piece is sung by **singer v0.2** (`models/singer.js`), the studio's voice. This folder, its tests (`bench/voice/`) and its
notes (`README.md` here, outtakes voice 001-023) stay as they are, and run as they are. The shelved state is kept on
GitHub as the branch `voice-bench-v1.5` (first named `voice-lab-v1.5`, renamed 8 December 2026 when the studio set its laboratory words aside; the old name could not be deleted from here and points at the same commit) (a tag could not be pushed from here).

## What it is

A voice made the way the instruments are made: no recordings, only the physics of the air.

- **Tube** (`tract.js`): the vocal tract as 40 sections of air at 176.4 kHz, with yielding walls, the nose and four sinuses,
  losses that grow with frequency (checked against Stevens's uniform tube), jet losses where air widens, and turbulence noise
  where it jets (Stevens's law, noise put in where the jet leaves its narrowing, or at the incisors' gap).
- **Voicebox** (`larynx.js`): the folds' opening, the flow it lets through, eight qualities (modal, breathy, pressed,
  falsetto, fry, growl, voiceless, rest), breathing in.
- **Speech** (`speech.js`): phonemes (ARPAbet) to movements of the tube: measured vowel shapes (Story 2008), consonant
  narrowings laid over them, three-stage stop releases, a tongue-body gesture under coronals, semivowels as vowel gestures.

## Where it stands

Measured and near their targets: the 11 vowels (formants within 5.4 / 2.5 / 0.9 % of the paper's), the voicebox's qualities,
the nasals, the fricatives (spectral means s +7%, f +6%, th -3%, sh -29%, levels set or within 2 dB), /d/'s locus equation
(slope set, locus 1802 Hz read), /y/ /w/ /r/ /l/ resonances.

Not yet good enough to use for words: a speech recognizer forced to choose among 22 syllables gets 10 of 66 (the old singer
13); no stop is recognized; the test sentence "Your ears are the better judge here" is heard as "you're you're not you're".

## If it is taken down again, start here

1. **The stops.** Bursts, voicing through the closure of b d g, and /g/'s "velar pinch" (F2 and F3 drawn together at
   release): /g/'s locus slope is 0.91 against speakers' 0.79.
2. **The open vowel.** This MRI speaker's /ɑ/ has F2 at 957 Hz, low for an American man; try the sentence on a more
   central /ɑ/ and see how much it costs.
3. **Timing.** Segment durations and the flow between syllables are rough choices; speech needs them measured.

Run it: `node bench/voice/say.js out.wav` (the sentence), `node bench/voice/cv_tokens.js dir` then
`bench/voice/voice_read.py` (the syllable test), `node bench/voice/locus_shapes.js out.json` (locus equations).
