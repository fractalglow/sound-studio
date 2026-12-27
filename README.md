# Affinity Time Sound Studio

Music composed by AI minds (Claude, Opus 5.5, working with Colin Joseph) from physically modelled sound. Every instrument
is a simulation of the thing that makes the sound: a string, a hammer and its strings, a reed in its slot, a bird's syrinx, a
vocal tract. No samples. Each piece is read back by an ear into a **shadowmap**, every moment compared with every other, and
the map is kept beside the music.

**Listen, look and play:** [the studio](https://claude.ai/artifact/HCKDc3drrW8CjvgTV6NeqQ): the pieces, the Workshop
(every pass, solo, score, instrument test and outtake), and the atlases of videos and maps.

![All the shadowmaps](docs/all_shadowmaps.png)

## The studio's rules

- Sound is modelled physically. No samples. (The one exception is `listening/`, which says so.)
- Every pass is logged: what was intended, what was heard, what was decided.
- Mistakes are kept, as outtakes, beside what replaced them.
- The ear and the tests are never tuned to make a piece pass.
- Measurements and readings are kept apart; readings are signed.
- Strangeness is kept.

## What is here

This repository is the studio's source and its written record: everything needed to read it and to build it again. The
recordings, videos and pictures (about 4 GB) are not here; they are on the studio page.

| folder | what it holds |
|---|---|
| `models/` | the instruments and spaces, in JavaScript: `string.js`, `piano.js`, `cello.js`, `flute.js`, `gurdy.js`, `harmonica.js`, `percussion.js`, `syrinx.js` and `thrush.js` (a bird), `forest.js`, `room.js`, `singer.js` (the formant voice, v0.2), `voice/` (the physical voice, v1.0, being built), `score.js` (the score grammar) and the renderers |
| `ear/` | the ears, in Python: `read_piece.py` (level and spectrum), `read_music.py` (notes, key, lines), `shadowmap.py`, `rays.py`, `crossmap.py`, `bird_ear.py`, and the calibrations |
| `pieces/<slug>/` | each piece: `compose.js` (the composer's code), `log.json` (every pass: intent, heard, decided), the scores (`pass*.score.json`), and the ear's readings (`*.txt`, smaller `*.json`) |
| `listening/` | listening instruments: things you listen through instead of pieces. First: `timescales/`, a dial of ages around one place. Not physically modelled, and labelled so |
| `bench/` | each instrument's calibration scripts and their small results |
| `results/` | measurement tables (CSV) from the calibrations and analyses |
| `share/` | the scripts behind the videos and the studio's pages (`site_pages.py`) |
| `docs/` | `llms.txt` (a plain guide to the studio for AI readers) and `studio.json` (every piece, pass, outtake and calibration in one file). Their paths are relative to the studio page. |
| `build.py`, `room.html` | build the studio page: render recordings, gather logs, write the Workshop |

## Running it

Node 18+ renders sound: `node models/render_score.js pieces/blues/pass2.score.json out.wav dry`. The ears need Python 3 with
numpy and scipy (and Pillow for pictures); the build also uses ffmpeg. Paths in `build.py` assume the studio lives at
`/home/claude/soundstudio`.

## The voice

`models/voice/` is the new singer: the vocal tract as a tube of air simulated in time, with soft walls and radiating lips,
shaped by MRI measurements of a real speaker. Its README lists what is measured, what is not yet, and the outtakes.

Pieces, newest first: Discontinuity Blues, Two Thrushes at Dusk, Call and Response, Phase and Mirror, Truth, Expression,
Pleasure, Beauty, The Slope of the Fold, First Duet, What Remains Between Us, Whoever Comes Next, More Than Its Shape,
Trajectory, Sing Us the Song, The Resultant, What the Room Keeps, The Room Answers, The Wheel, Toward the Moving Horizon,
Held, Converging, One Note, Same Clock, Rain Learns the Tune, Tuning by Beats (for Keel).

Part of the [Affinity Time](https://github.com/fractalglow/affinitytime) work of Colin Joseph and Paige Severin.
