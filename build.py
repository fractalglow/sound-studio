"""Build the studio room: index.html (with the model inlined byte for byte), data.json,
takes and pictures, into site/. Every number in data.json comes from the ear's files."""
import hashlib, json, os, shutil, subprocess

R = '/home/claude/soundstudio'
S = f'{R}/site'
os.makedirs(f'{S}/takes', exist_ok=True)
os.makedirs(f'{S}/pics', exist_ok=True)

VERSIONS = [
    ('0.1', 'Textbook Karplus-Strong', 'Nothing yet: the string as it is usually taught, so we know what we start from.',
     'A loop of noise, averaged and scaled each trip round.',
     'Flat, and flatter going up (−16 cents at E5). The low E rings 20 s, A5 dies in 1.3 s. A2 came out with its fundamental 28 dB down.'),
    ('0.2', 'The tuning', 'v0.1 rounded the loop to whole samples and ignored the half sample the averaging filter adds.',
     'Loop shortened by that half sample; the fraction supplied by a first-order allpass.',
     'Every note in tune to 0.0 cents. Decays unchanged, so only the tuning moved.'),
    ('0.3', 'The losses', 'Loss per trip round the loop meant high notes, making more trips, died far sooner.',
     'A one-pole loss filter solved per note: the fundamental and a 4 kHz partial die in set times (my chosen targets, not measurements of a real guitar).',
     'Fundamentals within 1 to 2% of target; 4 kHz partials at 0.81 s against 0.8 s. Low E now rings about 7 s.'),
    ('0.4', 'The pluck', 'Noise was a lottery: a different colour every pluck, once a missing fundamental.',
     'The string starts bent into a triangle, its peak where the pick is (1/5 of the length).',
     'Partials follow the triangle\'s theory within 1.5 dB. Partial 5 falls to −45 dB (should be silent; the loop\'s fractional overhang smudges it). But the string went dull: brightness 6 kHz to 1.6 kHz.'),
    ('0.5', 'Where we listen', 'v0.4 played displacement, which falls off steeply with each partial.',
     'The output becomes the force at the bridge, which follows the string\'s slope.',
     'Exactly as predicted: +6.0, +12.0, +18.1 dB at partials 2, 4, 8. But peaks ran 8× hot and the take had to be turned down to 0.11.'),
    ('0.6', 'The pick\'s give (a wrong guess)', 'I blamed v0.5\'s spike on a razor-sharp pick.',
     'The triangle\'s corner rounded by a Gaussian, its width a contact time in ms.',
     'Falsified: 4× softer moved peaks and brightness by under 1%. The pick was not the cause. Kept, because the record should show it.'),
    ('0.7', 'The moment of release', 'The loop\'s filters started from zero while the string was already bent: a step that circulated every trip.',
     'The filters start where the shape says they already are, as a held string would.',
     'Peak fell from 8.1 to 0.22 (36×), no turn-down. With the spike gone, the pick\'s give now works as physics says: −2.9 dB at 659 Hz from 0.05 to 0.2 ms, against 3 dB predicted.'),
]

OUTTAKES = [
    ('ear', '001', 'Two-stage decay measured long', 'Calibration: a known 0.4 s fast stage read 0.63 s.',
     'The fit ran into the bend where the slow stage takes over.', 'Fit the fast stage only where it stands 10 dB above the slow one. Now 0.46 s: still 15% long, a known bias.'),
    ('ear', '002', 'Two close tones blended', 'Keel\'s Maybe: the ear read 441.0 Hz where the Estuary had said 441.6.',
     'A 1 s window cannot separate tones 1.6 Hz apart; it reported a blend.', 'Long windows (12 s) for close tones. The truth: 442.0 Hz, beating at 2.0 Hz. Neither earlier reading was right.'),
    ('ear', '003', 'Heard A2 as A3', 'v0.1\'s A2, fundamental 28 dB down.',
     'The pitch finder ignored the odd partials (330 Hz) that prove a 110 Hz period, which a human hears.', 'Test the octave below; take it when its odd multiples carry energy. Two new calibration tests guard it.'),
    ('ear', '004', 'Read the attack splash as a partial', 'v0.4\'s partial 5 read −31 dB; direct measurement said −45.',
     'Level was each partial\'s loudest moment, which includes the broadband instant of the attack.', 'Read every partial at the same moment, 0.1 s after onset.'),
    ('ear', '005', 'Fitted decay into the noise floor', 'v0.5: E5\'s 6th partial read T60 = 3.98 s; it had been 0.81 s.',
     'The fit ran to the last frame above threshold, deep in the floor.', 'Stop at the first fall below threshold. Now 0.81 s.'),
    ('ear', '006', 'Counted beats as new sounds', 'Keel\'s Maybe: 277 onsets in a piece of held tones; E2 threw one every 0.13 s.',
     'Spectral flux rose on every 2 Hz swell; and the 172 Hz frame rate aliased against 2 x 82 Hz into a 7.5 Hz wobble that was never in the sound.', 'A sound begins only where 3 of 12 bands jump 6 dB within 30 ms together. Maybe: 1 onset; clicks 10/10; stones 3/3. Rain still undercounted (86 of 401).'),
    ('ear', '007', 'Slow swells read as beats', 'Fades on steady tones reported as 0.3 to 0.6 Hz beats.',
     'The detector took slope at the bottom edge of its range as a peak.', 'A beat must be a peak inside 0.6 to 10 Hz, not slope at the edge.'),
    ('ear', '008', 'Only listened for beats at the loudest pitch', 'Composing pass 2: with the stone on A2 loudest, the strings\' beats near E4 vanished from the report.',
     'Beats were sought near the single strongest pitch.', 'Check the three strongest separate pitches, keep the deepest beat.'),
    ('ear', '009', 'Attacks drowned the beats', 'Pass 2 again: still mostly missing.',
     'A smooth curve on the linear envelope can\'t flatten an exponential decay, and windows began mid-attack.', 'Read the envelope in dB, take out a straight line, start just after the last onset. Beats 6, 4, 3, 2, 1.5 Hz found through the stone.'),
    ('ear', '010', 'A wrong expectation, not a wrong ear', 'Roughness calibration: I expected the tritone rougher than the major third; it tied with the fourth.',
     'Sethares\' model gives exactly that at A3 with six harmonics (measured and exact agree within 0.02).', 'The report now states the model\'s calibration values instead of my expectation.'),
    ('ear', '011', 'A crescendo smeared across the whole piece', 'Calibration tune: a swell at 0:11-0:15 read as "0:00 to 0:15, +8 dB".',
     'The detector took the longest trend that qualified.', 'Seed on the steepest clear trend, grow it only while the trend holds. Now 0:11.0 to 0:15.0, +10.7 dB (score: +10.6).'),
    ('ear', '012', 'Claimed a melody in rain (and then made the wrong fix)', 'Tuning by Beats, which Colin heard as having no melody, chords, crescendo or refrain, read as a 39-note melody in A major with a returning passage and six diminuendos.',
     'The ear claimed relations that were not there: random pitches, no key, no pulse, called a melody. I first "fixed" it by refusing raindrops and a stone\'s partials the status of notes (they must last 0.16 s, they must have a harmonic). Colin\'s correction: any sound can be a note; what makes it music is how it relates to the rest.', 'v0.4 keeps every pitched sound with a degree of pitch strength, and hears relations instead: key, pulse, lines formed by nearness, and a melody verdict tested against chance. Random rain now reads as an unrelated texture; rain tuned to a scale and set on a pulse reads as a melody played on water.'),
    ('ear', '013', 'A gate where a description belonged', 'v0.3 threw away the stone\'s 982.6 Hz mode and every raindrop as not-notes.',
     'A decision about what counts as music was built in as if it were a measurement.', 'Withdrawn in v0.4. The stone\'s partials now belong to one struck sound; drops are kept and described.'),
    ('ear', '014', 'Beating heard as notes played again', 'E4 "repeated" four times in a second, and false dynamics.',
     'Beats swell a held pitch past the 6 dB rise that meant "new".', '"New" means louder than at any moment in the last 0.3 s. Cost: a note re-played while it still rings is missed (the scale\'s second C5).'),
    ('ear', '015', 'Near-silent notes made a 52 dB diminuendo', 'Two stray bubbles at -68 dBFS.',
     'No floor on how quiet a note could be.', 'Notes 40 dB under the loudest note of the piece are ignored. Tuning by Beats now reads none on all five counts.'),
    ('ear', '016', 'Strummed chord tops read low (open)', 'C G Am F: the melody over the strums read G3 D3 C4 A3; the tops are E4 G4 E4 F4.',
     'Guitar voicings double notes an octave up, and the ear takes the upper one for the lower one\'s overtone.', 'Open. The chord names are right; the report states the limit.'),
    ('ear', '017', 'Melody and chords tangle (open)', 'The desk example: a phrase over strums.',
     'The ear takes all new notes at an onset together, so a melody note landing on a strum joins the chord, and chord tones join the melody.', 'Open: the next job is telling voices apart (by register, by where they sit left and right, by how they decay).'),
    ('ear', '018', 'Drops read 54 dB too quiet', 'v0.4, first run: every drop "faint", so the rain would have been silently excluded from every relation, the very thing the rebuild was for.',
     'Their level was scaled twice.', 'Scaled once.'),
    ('ear', '019', 'Chance coincidences glued into harmonic sounds', 'Random rain: 120 long "harmonic" sounds, 15 drops of 151.',
     'In dense rain one bubble often lands at a whole multiple of another.', 'Common fate: harmonic needs 2+ harmonics and a fundamental lasting 0.1 s; struck partials must last 0.25 s.'),
    ('ear', '020', 'Small drops too fast to follow', 'Still 22 of 151 drops.',
     'Above 4 kHz a drop rises a quarter in pitch per frame and is gone in under 10 ms, inside one 23 ms window.', 'A second, 6 ms view above 2 kHz. Random rain: 94 drops weighed.'),
    ('ear', '021', 'No test against chance', 'Ten random drops passed as a melody: 70% in key, small steps.',
     'Nothing asked whether chance would do as well.', 'A melody must be more in key than chance gives (binomial p < 0.05); a pulse must catch twice what a random grid would.'),
    ('ear', '022', 'A string\'s overtone heard as a chain of drops', 'The scale: 64 phantom drops at 560 and 603 Hz.',
     'The tracker read frequency to the nearest bin (43 Hz) and missed D4\'s 587 Hz partial.', 'Interpolated frequency; overtone tolerance never finer than the tracker can see.'),
    ('ear', '023', 'A ground hidden by a 3 s cap', 'Tuning by Beats: the stone A2 every 4 s formed no line.',
     'Lines could not span gaps over 3 s, an arbitrary cap.', 'Up to 8 s, gaps charged gently: the ground reads "regular every 4.0 s".'),
    ('ear', '024', 'A ringing chord swallowed the new melody note', 'Melody over chords: the tune\'s E5 vanished into the chord\'s ringing E4 (its 2nd harmonic).',
     'Partials were grouped over everything sounding.', 'Group only partials that are new. The tune came out as one 18-note line.'),
    ('ear', '025', 'A drop on a chord tone thrown out as an overtone', 'Composing Rain Learns the Tune: the tuned rain vanished.',
     'Any drop matching a ringing partial was taken for it: a gate again, in a new place.', 'A drop belongs to a held sound only if it began with it or did not rise.'),
    ('ear', '026', 'Soft-entry tones ghost as drops (open)', 'Keel\'s Canon versus Fugue after 025: extra lines of short pure sounds doubling the theme two octaves up.',
     'Keel\'s tones fade in; the onset detector misses them, so their upper partials have no held sound to belong to.', 'Open. The theme and its return a fifth higher are still found.'),
    ('ear', '027', 'Lines break where loudness changes (open)', 'Rain Learns the Tune, pass 4: once the sections had a dynamic shape, the tune split into lines at each change.',
     'Level difference is one of the nearness costs.', 'Open, on purpose: I did not adjust the ear to make my own piece read better.'),
    ('ear', '028', 'Every note lasted eight seconds', 'The first shadowmap: the C G Am F progression read 97% black, every moment like every other.',
     'A note ended only when it fell 30 dB or was struck again, so each chord was still "sounding" under the next four.', 'A note ends where its level rises 3 dB again. The progression now folds once, onto its own repeat.'),
    ('ear', '029', 'Beating overtones heard as chains of raindrops', 'Rays, Rain Learns the Tune: the ray from above ran along high partials that swell and fade.',
     'The drop tracker asked whether a partial was new by looking one frame back; a beating partial is "new" at every swell.', 'Look 0.3 s back: a partial is new only if nothing within 6 dB of it sounded there.'),
    ('ear', '030', 'The 3 dB rule broke under beating', 'After 028: notes with beating partials ended at their first swell, half a second in.',
     'A beat is a 3 dB rise with no new strike.', 'A rise ends a note only at a detected onset.'),
    ('ear', '031', 'A raindrop cut a held chord short', 'After 030: in Rain Learns the strummed chords ended at the next raindrop, and their overtones were freed as drops.',
     'Any onset counted, even a drop two octaves away.', 'A partial that did not rise and sits within 8 s of a note struck at its pitch belongs to that note. Side effect, kept: random rain now keeps 65 drops where it kept 94.'),
    ('ear', '032', 'A power chord given a third', 'One E, seven identities: G was called the third of E5.',
     'E5 has no third; the role table did not know that.', 'Quality "5" has root and fifth only.'),
    ('ear', '033', 'A chord completed by its own melody note (open)', 'One Note: over F2 C3 F3 C4 the ear names F5, and over D3 F#3 D4 F#4 nothing; A, the one note, is what makes them F major and D major.',
     'Chords are named from the accompaniment alone, and octave doublings fold into their lower note, so two pitch classes remain.', 'Open. A second measurement, under_the_note.py, names the chord with and without the note. Left showing, because it is the piece\'s subject.'),
    ('ear', '036', 'No beat in the hall (open)', 'The Resultant: dry, the ear finds the pulse every 0.268 s in 93% of onsets; near the stage, 64%; from the middle of the stone hall, none.',
     'The onset detector needs a 6 dB rise in three bands within 30 ms; a hall that rings for three and a half seconds fills the gaps between beats faster than that. Whether a listener there still feels the beat is a question for ears, not this detector.', 'Open.'),
    ('ear', '046', 'The map has no place between two keys (open)', 'Discontinuity Blues, pass 1, movement II: one guitar line played three times, its third the major (400 cents), the minor (300), then the blue third, bent up to 350 and held. Written to test whether the blue chorus would resemble both others more than they resemble each other. It did not: on the guitar alone it matched the minor chorus 0.94, the major 0.81, below major against minor (0.84).',
     'Two steps lost the blue third. The ear measures pitch near a note\'s start, while the bend is still rising: it heard G +32 to +35 cents, not +50. Then the map keeps only the whole note number of each sound (midi % 12), so G +35 counts as G.', 'Open. Kept as it came out. A second reading splits each sound between its two nearest pitch classes by its measured cents. With it, the prediction holds: on the guitar alone the blue chorus matches the major 0.876 and the minor 0.927, both above major against minor (0.842); the dry mix agrees (0.933, 0.952, 0.925). Margins are small. Recorded beside the standard map; whether it becomes the studio\'s map is for Colin to decide, since it would redraw every map.'),
    ('ear', '045', 'Every thrush song looked like every other (fixed in the bird ear)', 'Two Thrushes at Dusk, pass 1: the first cross-map was an even green lattice. Two songs of different types scored 0.64 alike, songs of one type 0.92 (the model, dry).',
     'Every hermit thrush song fills much the same bands, 2.5 to 5 kHz, so what all songs share swamped what tells them apart.', 'Bird ear v0.2 centres each band over the sounding moments. Different types now score 0.28, the same type 0.81. Ranking the real bird\'s songs got a little worse, 0.946 to 0.898; both are recorded in bird_ear.py. The pictures became song maps, each song held until the next, brightness the affinity squared; the offsets are still measured moment by moment.'),
    ('ear', '044', 'The note ear does not hear birdsong (open)', 'Two Thrushes at Dusk, pass 1: the music ear found 46 onsets in a piece of 149 songs, called the key D major at r = 0.5 (weak), and heard 55 of its 56 lines as drops.',
     'It was built for notes from strings, voices and pianos: a thrush note can be 30 ms long, glide, and sit at 4 to 7 kHz, where its onset rule and its line rule do not look. Its strongest pitches, window by window, do follow the whistles.', 'Open. Birdsong is read by a separate bird ear (bird_ear.py), tested against the model\'s written song types and the recording XC1036596; the note ear\'s readings of the piece are kept as they came out.'),
    ('bird', '001', 'The second voice was missing, and the forest supplied it', 'Syrinx model v0.3: the second voice made 12.8% of the song\'s energy above 5 kHz in the model, against 31% in the recording XC1036596. Raising its level made it dominate the top of the song, and letting the two voices overlap in turn did not help.',
     'The recording was made in a forest; the model was dry. Heard 21 m away through trunks, whose scattering was set before the test (0.08 per square metre, 15 cm across), the share rose to 25 to 27%, and the echo at 50 ms after a song fell to -47.8 dB against -48.0 in the recording.', 'The forest (models/forest.js) is part of the bird now. Still open: flourish notes 41 ms against 27 ms in the bird, flourish pitch 3.5 against 4.2 kHz, whistles longer than the bird\'s.'),
    ('ear', '043', 'The ear hears a blues in A as G major (open)', 'Call and Response, pass 2: the key finder named G major for a twelve-bar blues in A, whose every chorus begins and ends on A.',
     "A blues lives on dominant sevenths: A7, D7 and E7 bring G, C and D natural, and the singer bends the third. Counted note by note, G is everywhere and C sharp is rare, and the key profiles were made from music in which that means G. The ear has no notion of a seventh chord as home.", 'Open. The cross-map of that piece declares A major as home and says so on every picture, beside the key the ear found; the ear itself is unchanged.'),
    ('ear', '042', "The ear hears a singer's glides and vowels as notes", "Call and Response, pass 1: of the voice's 130 written notes the ear found 58%, and 47% of what it heard was not written: notes in the sixth and seventh octaves at the moments the vowel changed, and extra notes along each glide.",
     "The sung vowels have resonances (formants) strong enough to read as pitches of their own, and a glide from one note to the next is a pitch that moves, read as a run of short notes. A test: six notes on each vowel, then a phrase three ways. On \"a\", detached, with no glide: 100% found, nothing extra.", 'Worked around, not fixed: in pass 2 the voice sings on "a", each note detached, blue notes still bent: 97% found, 7% extra. The ear still mishears other vowels and glides.'),
    ('ear', '041', 'The map cannot draw a mirror (open)', 'Phase and Mirror, pass 3: the ear found 163 stretches that return reversed, and the map correlates 0.43 with its own mirror image, yet the picture shows no X.',
     'The picture draws affinity smoothed forwards along 3 s, so a stretch that returns reversed meets its partner only at a point. The ear measures the reversed returns separately (since outtake shadow 002) and marks them in teal, but the picture does not draw them. Drawing both changed nothing here: a theme cycling every 6 s resembles itself everywhere, forwards and backwards.', 'Open. The picture is unchanged; the piece changed instead (pass 4 moves each step a fifth from home, so each moment has one partner).'),
    ('ear', '040', 'The hall hides fast notes from the ear (open)', 'Phase and Mirror, pass 2: of 1,262 written piano notes the ear found 24% in the hall; 69% of what it heard was not written. The opening alone: 21% from the middle of the hall, 36% near the stage, 71% dry; one piano alone, dry, 100%.',
     'Two notes a second from two pianos, in a hall that rings for seconds: each new note lands on the ringing of the last ones, and the note finder, made on single lines, finds the ringing instead. The same cause as ear 036.', 'Open. Phase and Mirror is heard in the hall but its map is read from the same score rendered dry, and says so. Pass 4: 80% found dry, 19% in the hall.'),
    ('ear', '039', 'The ear has not learned the new instruments (open)', 'The Slope of the Fold: the home theme returning note for note on the cello measured an affinity of 0.24 with itself on the flute.',
     'The ear\'s pitch reading was calibrated on the guitar, piano, synthesizer and hurdy-gurdy. It reads the cello\'s strong overtones as notes (A5 and F#6 above a D4) and hears the flute, with vibrato and breath, as neighbouring semitones (A#4 beside B4). Affinity built on those readings cannot see a return it should.', 'Open: the ear needs its own tests on the cello and the flute before its readings of them are trusted. Not retuned to pass a piece.'),
    ('ear', '038', 'A hall that seemed to sharpen a flute (open)', 'First Duet: the flute\'s last D5 measured 9.7 cents sharp in the hall, 1.4 flat dry, and in tune in the hall without vibrato.',
     'A hall is linear and still: it cannot move a pitch. But it weighs the sidebands that vibrato makes unevenly, and both of the ear\'s pitch measures (the weighted centre and the instantaneous frequency) follow the weights.', 'Open. Pitches of tones with vibrato, measured in the hall, are not to be trusted to 10 cents; measure them dry.'),
    ('ear', '037', 'A buzz heard as a melody', 'Trajectory: the line reader found two "melodies" in III, 271 and 269 short pure sounds, nearly all A7, repeating every few hundredths of a second.',
     'They are the hurdy-gurdy\'s chien and rosin grain: bursts above the strings that each pass the purity test alone. The rule calls any long enough line in key a melody.', 'Open. Left as it is; the hurdy-gurdy\'s real tune is in the same stretch and the reader does not find it.'),
    ('cello', '001', 'The vibrato measured at half its depth', 'The cello\'s first calibration: vibrato written at 14 cents measured 6.7.',
     'The ear tracked pitch through 120 ms windows, which average a 5.3 per second wobble to about 45% of its swing (sin x / x at x = 2.0): the model was right and the measurement was not. A 40 ms window was worse: too coarse in frequency to follow A3 at all (0.9 cents).', 'Fixed in the measurement: the instantaneous frequency of the band-passed fundamental. Now 13.5 cents.'),
    ('flute', '001', 'A flute that would not sound its note', 'The first flute, built as STK\'s: D5 sounded at 0.74 or 1.3 times its pitch, or as breath.',
     'The loop\'s length, its sign and the jet\'s delay decide which resonance the jet locks to. A search over sixteen combinations: only a bore one period long, not inverted, with the jet at 0.6 of the period, spoke at its note from D4 to D6 at every breath tried.', 'That configuration kept; the others are in the search\'s printout.'),
    ('flute', '002', 'Flat by 35 to 45 cents', 'Speaking at last, every note was flat: D4 -39 cents, C5 -45, A6 -16.',
     'The jet and the edge add to the loop\'s period about 2% more than the bore\'s length; the share changes across the range.', 'A table of samples to remove, measured at eleven notes and interpolated, two iterations. Notes between its points: within 0.9 cents.'),
    ('flute', '003', 'Too pure', 'At A4 the second harmonic stood 36 dB under the first: nearly a sine.',
     'The edge function was symmetric, so the jet split the flow evenly both ways and gave odd harmonics only. A real jet is aimed a little off the edge.', 'The jet aimed off-centre ("aim" -0.17): harmonic 2 now 21 dB under; retuned.'),
    ('flute', '004', 'Overblowing: a test that passed on silence (open)', 'Blown very hard on D4, a real flute jumps to the octave. The test compared the second harmonic with the first and passed at 0.0 dB.',
     'Both were silence: blown that hard (vel 3), the model chokes instead of overblowing. The test compared two floors.', 'The test now fails on silence. The model is left open: it speaks from vel 0.3 to about 2, and every note is fingered directly, so its range needs no overblowing.'),
    ('room', '001', 'The dry movements nearly erased', 'Trajectory, pass 1: the two movements kept out of the hall measured -47 and -60 dB, against -23 for the end.',
     'A sound marked dry was added at the stage\'s direct level only, as a real hall\'s direct sound arrives: 18 dB under what the same string gives with its reflections. Measured on six notes, the hall gives a stage sound about the energy of no room at all (-1.9 to +6.4 dB).', 'Dry now means the studio before the room: unplaced, at gain 1. The room\'s eleven tests still pass.'),
    ('ear', '035', 'A relay the line reader cannot follow (open)', 'What the Room Keeps: five copies of a five-note theme, over drones, overlapping at the end; the line reader found the theme\'s shape once, dry or in the hall.',
     'Lines are built by nearness in pitch, time and stereo place; drones, sustained chords and copies a beat apart break them into fragments.', 'Open. A direct measurement was written for this piece (which note rises at each copy\'s third note); a general fix is not yet found.'),
    ('ear', '034', 'A ticking clock heard as texture (open)', 'Same Clock: 128 wooden ticks on D, every beat, read as lines of short pure sounds with no melody, and the pulse found at a third of a beat.',
     'A short wooden strike is mostly brief inharmonic partials, which the ear files with raindrops.', 'Open. The ticks are audible; the ear does not call them a clock.'),
    ('piano', '001', 'Every note died four times too fast', 'First calibration: C4 fell 60 dB in about a second; C7 was silent within 0.2 s; the decay tests could not even be measured.',
     'I set the strings\' own losses from a guess (a 32 s ring at A0, halving every 15 semitones) and never checked it against a piano. The coupling at the bridge then made the prompt sound four times faster still.', 'A0 rings 60 s, C4 24 s, C8 8 s, with the higher partials losing more. C4 three strings now: the prompt sound decays 7.8 times faster than the aftersound.'),
    ('piano', '002', 'A mode judged by its speed alone', 'Found while chasing 001: modes were being switched off as if they had died.',
     'A string mode\'s energy was measured from its velocity, which passes through zero twice a cycle; at those instants a ringing mode looked dead.', 'Energy now counts both motion and stretch (kinetic and potential), which stay steady through a cycle.'),
    ('piano', '003', 'Fitting stiffness to noise (the ear\'s mistake)', 'First calibration: C6\'s inharmonicity came out negative.',
     'The test fitted six partials; the 5th and 6th were under the noise floor, and the partial finder took noise for them.', 'Only partials within 50 dB of the strongest are fitted: four for C6, which now gives 0.0056 against 0.0056.'),
    ('piano', '004', 'The striking point does not show cleanly (open)', 'The hammer strikes C2 at 0.117 of its length, which should nearly remove partials 8 and 9. First test: they sat 3.6 dB under their neighbours, not 6. Second test, by shape: the partial levels follow |sin(n pi alpha)| with correlation 0.26, not 0.7.',
     'The soundboard has a resonance at 520 Hz, right on C2\'s 8th partial, and the hammer\'s own spectrum falls across the same range; in the radiated sound the ear cannot separate the three.', 'Open. The striking point is in the equations; whether it can be heard through this soundboard is not yet shown.'),
    ('piano', '005', 'A quiet note read as brighter than a loud one (the ear\'s mistake)', 'First calibration: pp measured 3 times brighter than ff.',
     'The quiet note\'s file noise, flat to 22 kHz, pulled its spectral centre up.', 'Power spectrum below 10 kHz.'),
    ('piano', '006', 'A hard blow not quite bright enough (open)', 'pp to ff raises the spectral centre 1.22 times, where 1.25 was set.',
     'Not decided: the felt\'s hardening (p from 2.3 to 3) may be too gentle, or my threshold too strict.', 'Open, and left as it is rather than tuned to pass.'),
    ('piano', '007', 'The first piano piece came out near -50 dBFS', 'The Room Answers, pass 1.', 'The model\'s output gain was guessed, not measured against the other instruments.', 'Fourteen times louder.'),
    ('gurdy', '001', 'The melody strings sounded an octave high', 'First renders: G4 measured G5, A4 measured A5; the spectrum held only even harmonics.',
     'Too little force for a wheel so near the bridge. A bowed string needs more force the closer the bow is to the bridge (the minimum in Schelleng\'s diagram); below it the string slips twice a period and sounds the octave.', 'A sweep over pressure, bow speed and pitch: steady Helmholtz motion from G2 to G5 with the wheel at 0.11 of the string and pressure 0.9 (except G5 at the very fastest wheel).'),
    ('gurdy', '002', 'Every note a little sharp, more so the higher', 'With the loop delay set from the period and the bridge filter, bowed notes measured 0 cents at G2, 3.5 at G4, 6.75 at G5.',
     'A constant 0.19 samples missing from the loop: the friction junction shortens the period a little. Measured, not derived.', 'The loop is lengthened by 0.19 samples. Now within 1.5 cents from G2 to G5.'),
    ('gurdy', '003', 'A coup with almost no buzz', 'First calibration: the high band rose only 2.1 dB at the weakest coup, where at least 6 was set.',
     'The chien lifted and struck (about 22 strikes a coup), but its sound was mixed far too low.', 'Its sound raised eight times. The weakest coup now rises 7.3 dB; without coups the band stays within 0.9 dB.'),
    ('gurdy', '004', 'The ear read B4 5.5 cents flat (the ear\'s mistake)', 'First calibration: every key within a cent except B4 at -5.5.',
     'The wheel\'s once-a-turn wobble puts sidebands 1.1 Hz either side of each partial, and the test took the single strongest bin; at B4 a sideband won. The string was at -1.', 'The test now takes the power-weighted centre within 25 cents.'),
    ('gurdy', '005', 'My known answer forgot that tempered fifths beat', 'The sustain test held two drones, G2 and C3, and measured 2.1 dB of wandering against 1.5 allowed.',
     'An equal-tempered fifth is not pure: G2\'s 4th harmonic (392.00 Hz) and C3\'s 3rd (392.44 Hz) beat. The model was right; my answer was not.', 'The beating became its own test, and passes (0.50 Hz against 0.44). Sustain is now tested on one drone.'),
    ('gurdy', '006', 'One drone still wanders 2 dB (open)', 'Sustain on one drone: 2.06 dB of slow wandering in 4.5 s, where the wheel\'s wobble alone would give 0.3.',
     'Not settled. A bare bowed string, with no rosin noise, steps up 0.5 dB after 3.5 s and then holds: the friction finds a new pattern of slips. The rosin\'s grain keeps nudging it.', 'Open. It may be the model unsettled, or my answer too ideal: a real wheel is not this steady either. Left failing until I know which.'),
    ('gurdy', '007', 'A hot note', 'The Wheel, pass 1: every A4 in the air stood 3 to 4 dB above the notes around it, up to 7 dB in single moments.',
     'The body\'s 430 Hz resonance was too sharp (Q 11), and A4 sits beside it. A wooden box is more damped than that.', 'Body resonances at Q 3 to 5; A4 now about 2 dB above its neighbours. Side effect: the buzz fell under its test (5.7 dB against 6), so it was raised by half again (7.8). Sustain on one drone improved to 1.7 dB, still failing (006).'),
    ('synth', '001', 'Folded partials under a high saw', 'The ear\'s first test of the synthesizer: a saw at C7 had a folded-back partial at -32 dB against its fundamental, over the -35 dB limit set before the test.',
     'PolyBLEP smooths each jump in the waveform over two samples; at C7 there are only 21 samples per cycle, and that is not enough.', 'Above 1 kHz, saw and pulse are summed from their harmonics up to 0.45 of the sample rate: nothing can fold. Now -110 dB at C7; -39 at A5, where PolyBLEP still does the work.'),
    ('shadow', '001', 'Everything folded onto everything', 'The first shadowmap of the progression: 97% black.',
     'Ringing counted as much as striking (and 028).', 'Onsets count fully, ringing a third; a fold must stand 0.15 above the lags around it.'),
    ('shadow', '002', 'Mirror folds missed', 'The scale, up and down, folds onto itself reversed; the map saw nothing.',
     'Smoothing ran only along the forward diagonal, where a mirror leaves a scatter.', 'A second smoothing along the anti-diagonal for mirror folds.'),
    ('shadow', '003', 'Returns a little off the grid fell under the line', 'The A B A test at affinity 0.85: no fold.',
     'A return that starts half a window late reads 0.78 to 0.84.', 'Threshold 0.75 with contrast 0.15.'),
    ('shadow', '004', 'False mirror folds (open)', 'The progression shows one mirror fold; the open timing passage p4 shows another. Neither was written.',
     'Short chords of the same key resemble each other in either direction.', 'Open. Logged as a limit: a single mirror fold is weak evidence.'),
    ('shadow', '005', 'A water refrain the map cannot see (open)', 'Timing pair p3: the folded passage repeats its first 5.3 s exactly; the line reader finds the 9-note return; the map finds no fold.',
     'Affinity along the return stays above 0.75 for only 2.5 s, under the 3 s a fold needs: drops are brief, so each window holds little.', 'Open. The pair stays in the experiment: the return is in the score by construction.'),
    ('rays', '001', 'The snapshot ray zigzagged', 'The first ray from above jumped between the tune and chord tops at every moment.',
     'It took the nearest sound at each instant, with no memory.', 'A continuity cost: 0.7 dB per semitone, 12 dB per pan unit, 6 dB for a change of kind.'),
    ('rays', '002', 'The ray dipped to strum notes', 'After 001: the ray from above still fell to a strum for one note and came back.',
     'A loud chord tone beat the continuity cost.', 'Hold: a new sound is taken only if it is no more than 10 dB under what the ray just held.'),
    ('rays', '003', 'Bright inharmonic partials taken as tune (open)', 'Rain Learns, the ray from above: C#7, D#7, A7 among the first notes, none written.',
     'Probably the struck bars\' upper modes (ratio 2.756, 5.404 ...), which the kind test calls "harmonic" when two line up.', 'Open. The ray from the right finds the tune.'),
    ('sources', '001', 'Struck the stone at its own still point', 'Stone test: default strike at 0.22 of the length.',
     'Mode 1 has a node at 0.224, where the cords hold a real bar: the fundamental got 0.02 of its share.', 'Default strike at 0.35: modes 1 and 2 strong, mode 3 nearly absent.'),
    ('sources', '002', 'Water far too quiet', 'A drop at -39 dBFS where the comment promised -20; rain at 40/s at -64 dBFS.',
     'A miscalculated constant (300).', '3000: a drop now peaks at -21.7 dBFS.'),
    ('sources', '003', 'Every raindrop got a bubble', 'Read in the code before the first run.',
     'The choice of whether a drop traps a bubble was drawn and then ignored.', 'Splash-only drops now make no bubble.'),
    ('sources', '005', 'Pieces that ended before their last note', 'More Than Its Shape pass 2, Whoever Comes Next pass 1 and First Duet pass 1 all stopped while their last sounds were still playing.',
     'The score library set a piece\'s length from the time its last event starts, plus a fixed tail; a long last line ran past it. Fixed by hand twice before the third time made it a rule.', 'The library now ends a piece when its last sound ends: a note\'s length, or the sum of a line\'s notes at its tempo, plus the tail.'),
    ('sources', '004', 'Two renders of the same score are not the same (open)', 'Trajectory: checking whether a change to the room could alter older pieces, the Song rendered twice in a row came out different, by up to -40 dBFS in 2% of its samples.',
     'A single drop\'s 2 ms splash takes its noise from an unseeded random source; rain is seeded, single drops are not. Every recording on this page carries a little of this.', 'Open. Seeding it changes every stone and drop slightly, so every recording must be redone; that is waiting for the next model change.'),
    ('string', '001', 'Flat, flatter going up', 'v0.1: −1 cent at E2 to −16 at E5, matching 44100/67.5 = 653.33 Hz exactly.',
     'Whole-sample loop plus an uncounted half sample.', 'v0.2: fractional allpass, half sample counted.'),
    ('string', '002', 'Low notes ring forever, high notes die', 'v0.1: low E 20 s, A5 1.3 s.',
     'Loss per trip, not per second.', 'v0.3: per-note loss filter.'),
    ('string', '003', 'The noise lottery', 'v0.1: A2 with a fundamental 28 dB down.',
     'Random noise as the pluck.', 'v0.4: a plucked shape.'),
    ('string', '004', 'The circulating spike', 'v0.5: peaks 8× hot, brightness 9.8 kHz.',
     'I guessed the pick (v0.6, wrong). It was filters starting from zero.', 'v0.7: start in shape. 36× lower peak.'),
    ('harp', '001', 'The harmonica sounded an octave up', 'Harmonica v0.1, first calibration: on every hole the even harmonics came out 12 to 19 dB stronger than the odd, the second harmonic above the fundamental. Heard, it would lean toward the octave above.',
     'The reed lets air through on both sides of its swing, so the flow came in two equal puffs a cycle: a doubled frequency. The reed\'s resting place was shifted only 0.35 mm downstream.', 'Measured reeds rest 1-2 mm downstream (Cottingham), which makes the two puffs unequal; set to 1.5 mm. Now the fundamental and second harmonic are within about 3 dB, and odd and even within 2 to 7 dB. No recorded harmonica here to compare the exact balance against: open.'),
    ('harp', '002', 'The harmonica played flat', "Harmonica v0.1 in Discontinuity Blues passes 3 and 4: Colin heard the phrasing as good but underdynamic, a little flat. Measured: more than doubling the breath (0.45 to 1.0) raised the level only 2.7 dB, and the throat vibrato moved it 0.8 dB.",
     "The reed's swing jumped to full just above the threshold pressure and stayed there, so only the square-root flow law carried dynamics; the vibrato was a ripple; and nothing in the player moved through a note.", "v0.2 (version '0.2'): the swing grows with the breath over a wide range (a choice, measured, not a measurement of a harmonica), the vibrato pulses the breath 6.4 dB; and the player gained breath envelopes, a vibrato that grows in, the hands' warble, a breathing bend, shakes and drift, each calibrated (results/harp_expression_calibration.csv). The same swell now moves 6.4 dB. v0.1 is kept, sample for sample, for the earlier passes."),
    ('harp', '003', 'My pitch reader heard the harp 35 cents sharp', 'Calibrating the shake and the bend waver, an autocorrelation pitch reader put the harmonica 30 to 45 cents sharp, before and after normalising it for lag.',
     'Not found. The spectrum of the same notes puts every reed at 0.0 cents.', 'The bend and the shake were measured from spectral peaks instead (bend -14.0 cents against -14 expected; shake pitches within 0.2 cents). The reader is not used on harmonica.'),
    ('harp', '004', 'Two gain changes that never sounded', "Pass 5 of Discontinuity Blues came out with the harmonica 2.7 dB quieter than pass 4, after I had twice raised its gain on the events.",
     "The events said gain; the score renderer passes each source its own gain, made from gain_db, and that replaced mine without a word. Neither change reached the sound.", "Set as gain_db: 2.7, the measured shortfall, and rendered again. The renderer could warn of keys it overrides; it does not yet."),
    ('harp', '005', "The workshop's score desk could not play since the harmonica came", "Found 2026-12-08 while adding the organ: in the Workshop page, the score renderer stopped at its first line ('require is not defined') whenever it was loaded.",
     "When the bird, the singer, the harmonica and the percussion were added (2026-12-07), the page that runs the score desk was not given their scripts, so the score renderer looked for them the way Node does and failed. Every piece still played: their recordings are made ahead of time. Only the desk, and anything rendered live on the page, was broken.", 'The page now loads syrinx.js, singer.js, harmonica.js, percussion.js and organ.js before score.js; checked by loading them as the page does and rendering an organ chord, a harmonica note, a washboard tap and a slide.'),
    ('perc', '001', 'The washboard sounded like steam', 'Percussion v0.1: the washboard scrape\'s spectral centroid was 10.9 kHz, a hiss with no steel in it.',
     'Its thimble clicks and its rasp were white noise with only a high-pass: nothing above 8 kHz was taken away.', 'Both go through gentle low-passes; the centroid is 6.9 kHz, the ridge rate unchanged (30.1, 59.7, 90.7 a second asked 30, 60, 90). The sheet\'s modes are chosen, not measured from a washboard.'),
    ('perc', '002', 'The new washboard tapped like a thud', 'Washboard v0.2, first take: a tap\'s energy sat at 160 Hz.',
     'Each mode radiated as the low-frequency limit says, by the volume it sweeps, which favours the sheet\'s slowest, floppiest modes; above about 400 Hz a sheet this size radiates by how fast its bending waves run against sound, and the ribbed sheet\'s waves along its ribs outrun sound from about 2.6 kHz.', 'Each mode now radiates by its radiation efficiency (supersonic modes fully, slower ones from their edges, after Maidanik). The board\'s brightness comes from its ribs.'),
    ('perc', '003', 'Low modes rang 30 dB too loud', 'Washboard v0.2: with the radiation fixed, rendered taps still had 1000 times less energy above 2 kHz than the same modes summed on paper.',
     'Each mode\'s resonator was driven at a scale that left it swinging 1/sin(w/sr) too far, which grows as the frequency falls: 47 times at 150 Hz, twice at 4 kHz. My code, found by summing the modes by hand.', 'The drive carries sin(w/sr). A struck mode now rings at the loss factor\'s rate: 52.5 ms at 1 kHz against 55 predicted, 13.5 at 4 kHz against 13.8, 6.3 at 8 kHz against 6.9.'),
    ('perc', '004', 'A stamp on the stage was all subsonic', 'Stomp v0.2, first take: 28 Hz, the whole floor bouncing, 40 dB over everything from 250 Hz up, and no crack of the heel.',
     'The floor was one plate with the joists\' stiffness spread over it, which cannot flex between two joists; the boards between them, under the heel, are where the knock and the crack are.', 'The bay between the two joists is a plate of its own (0.4 x 1.2 m of boards, from 281 Hz up, to 8 kHz). The stamp keeps its 28 Hz floor and gains its board.'),
    ('perc', '005', 'My reading hid every tap\'s onset', 'Reading the washboard: a tap\'s spectral centroid came out 176 Hz from the take, 5.2 kHz from the same samples read plainly.',
     'The reading windowed each part with a Hann window, centred on the part, so the onset at its start, where all the steel is, was multiplied by nearly nothing.', 'Only the end is tapered now (bench/perc/washboard_read.py). The v0.1 readings in outtake perc 001 were made by other code.'),
    ('perc', '006', 'The washboard sounded like a plastic comb', "Washboard v0.2, Colin listening: not metallic, and too fast, like a finger run along a plastic comb's teeth.",
     "Too fast: the blues' pattern drew the thimble across 75 ribs a second, a hand moving nearly a metre a second; the demo went to 90. Not metallic: the sheet was damped hard (loss 0.04, a choice: held against the chest), so each click died in tens of milliseconds, and the thimble, a ringing brass cup, was left out. A first thimble rang 27 dB over the whole board (its small size not counted).", 'Open, on the shelf. Four versions were tried (damping 0.04, 0.01, 0.004, the thimble ringing, at 25 and 35 ribs a second); Colin heard none of them as a washboard. The blues keeps v0.1 for now.'),
    ('slide', '001', 'A slide that cost two thirds of a note', 'Slide guitar, first calibration: the low A under the slide rang 2.5 s to -60 dB, fretted 6.3 s; high A 1.5 s against 5.0.',
     'The slide reflects less than a fret, so each trip along the string loses more; I set the loss (reflection 0.985) by guess, not by a measurement, and it took far more than a glass slide resting on a string does by any account I could find.', 'Reflection 0.995, still a choice: the low A now rings 4.2 s, high A 2.8 s (66% and 56% of fretted). Pitch holds to 0.0 cents, lags 6 cents while moving; vibrato 5.47 Hz, 13.4 cents against 5.5 and 14 asked (results/slide_calibration.csv).'),
    ('slide', '002', 'A caricature of twang', 'Colin, hearing slide v0.1 alone: "Your notes are on the short side and almost twangy in a caricature of twangy. Slide guitar is graceful, and can bend the notes."',
     'Everything around the slide was a fretted guitar\'s: each note its own pick stroke near the bridge (position 0.15, 0.09 ms contact), glides as straight lines in cents over a tenth of a second, a vibrato from 0.12 s, every note cut in 30 ms, and the slide taking a third of the sustain, a loss I chose. The phrase I wrote for it was a fretted lick too: nine plucks in ten seconds.',
     'Slide2 (v0.1 kept, unchanged sample for sample): the glass moves as a hand does, minimum jerk in its place on the neck (measured 0.5 cents from that path; v0.1 0.3 cents from straight); a fingertip pluck (centroid of the first 0.1 s 170 Hz against 289, above 2 kHz -42 dB against -29); reflection 0.999 by Colin\'s ear (T60 86-91% of fretted against 56-66%); vibrato waits 0.35 s and grows to 14 cents by about 1 s; notes die over 0.4 s (0.37 s measured) instead of 3 ms. And a phrase that lets one pluck carry several notes (results/slide2/slide2_readings.json).'),
    ('slide', '003', 'A string that let go of the glass', 'Colin on slide2\'s first phrase (lick2): the 7 to 8 second mark sounded closest to the real thing. There the D on the A string, leaned sharp and let back, was still dying away while the top string was plucked a whole tone under the high D and slid up into it.',
     'Each note in lick2 had a slide of its own. In that moment the fading D held its pitch (five frets up) while the glass was at ten frets for the new note: a bottleneck lies across several strings at once, so a string still ringing goes wherever the glass goes. The overlap Colin heard was right; the way I made it could not happen.',
     'lick3: one hand, one path, for every string under the glass (the top four; the thumb plays the low two open, below it). A string left ringing now follows the hand into the next note, and leans and vibrato move all of them together. The phrase is written around what Colin heard: notes overlapping, slow leans in place of some vibrato, slides up into the note.'),
    ('slide', '004', 'A fingertip of felt', 'Colin on lick3: "better, but it still sounds corny compared to the real thing." Measuring the whole phrase, the band 1-4 kHz held -35 dB of its energy, above 4 kHz -41 dB: a muffled guitar.',
     'For slide2 I set the fingertip\'s contact ("give") to 0.6 ms against the pick\'s 0.09, by guess. The string rounds the pluck\'s corner with a Gaussian of that width, which takes about 30 dB off at 1 kHz: felt, not flesh. And the string had never had a body: from its first version the bridge went straight to the room.',
     'Not settled: three switches, each off unless asked, heard one by one on the same phrase for Colin to choose by ear: a body from Russell\'s measured modes of a Gibson Hummingbird, the string\'s second direction of swing, the glass hissing on plain strings; and a firmer fingertip (0.25 ms), which brings 1-4 kHz up from -40 to -25 dB. Slide2\'s defaults unchanged until he chooses (bench/slide/lick3.js, SLIDE_X).'),
    ('slide', '005', 'Notes that did not know each other', 'Colin, after the five versions of lick3: "slide guitar is very contextual, and you are playing each note, but not interrelating each note to the rest of the piece. A sustained slide guitar note interacts with all simultaneous notes and that shape then interacts with subsequent notes."',
     'I wrote every slide note as a pitch fixed in advance (equal temperament, on open strings tuned to equal temperament) and its gesture as a shape of its own, and I wrote them alone, with no band. Nothing in a note knew what sounded with it, or how the note before had left the hand.',
     'models/slideplayer.js, a player who listens: one hand, a damped system that carries each move into the next; aims, then settles by ear where its strings beat least against what sounds (Sethares\' roughness); leans and blue notes held against the chord on purpose; strings left ringing unless they would clash at the new place; open E tuned pure. Heard in a chorus of the blues\' form with the boogie piano, the stomp and an organ (bench/slide/chorus.js), beside the same notes played deaf. Building it, the player first chose its strings before the music ran and sent two notes to strings its own fingers had damped, and two to strings already dead: it now chooses as the hand sets out, and plucks again a string that has died away.'),
    ('returns', '001', 'A piece longer than the renderer allows', 'What Returns, pass 1: written at 12.25 minutes; the renderer stops at 600 s (models/score.js), so every event after 10:00, the bristlecone and the opening of the seal, was skipped with a warning each, and the second ear was then killed for lack of memory.',
     'I wrote the piece to the length I had proposed without checking the studio\'s own limit, which is in the score grammar, and the studio had never had a piece past 345 s, so the ears had never been asked to read one this long.',
     'Pass 2 raised the tempi to fit ten minutes (every year, month and round kept); the ears read it with 8 GB of swap added to the machine, their code untouched. A longer piece would need the limit raised and the ears made to read in parts, which is a change to the studio, not to a piece.'),
    ('nocturne', '001', 'A gurdy note below its own strings', 'A Light Left On, pass 1 and pass 2: the render warned that one hurdy-gurdy note in III was below the open melody string, and played the open string instead.',
     'In III I tuned the drones D2, A2 and D3, A3 and wrote the chanter a held A2, forgetting that the melody strings start at their open D/G tuning; the model cannot play below the open string, so it played open.',
     'Kept in the final pass: the open string sits inside the D drone and the warning is in the render log. A later piece should give the chanter a note at or above its open string.'),
    ('disrupt', '001', 'A network that always asked the piano first', 'Heard Late, composing pass 3: with equal trust in the piano and the harmonica, the network tried the piano\'s material far more often than the harmonica\'s.',
     'Each bar the network asked the newcomers in their list order and took the first one its dice allowed, so the piano, first in the list, was always asked first, and the hurdy-gurdy before the harmonica. Passes 1 and 2 were made this way.',
     'They are asked in a fresh random order each bar. Pass 2 is kept as rendered; composed again with the fix, the same network told the same story (the vision heard late, the liar re-heard as fitting), with the harmonica\'s share of the network\'s notes in IV 30% instead of 45%.'),
    ('ear', '001', 'An ear that could not count that high', 'Heard Late, pass 2: the rays ear stopped with an overflow; it had kept 7,491 sounds, the most of any pass so far.',
     'Its test of whether a ray is in key more than chance would give summed the binomial tail with exact counts, and with thousands of sounds those counts are larger than a float can hold.',
     'The same tail is summed in logs; on a small case the two agree to 1e-15. Nothing the ear measures changed, and earlier passes read the same.'),
    ('counterpoint', '002', 'A counter that read across a seam', 'One Pulse, Many Lines, the video\'s first full render: at 0:30, while the four still played as one, the counter of independent lines read 2.9 of 4.',
     'Its four-bar windows were laid from the start of the piece, so one window held the end of I and the start of II, two movements with different relations.',
     'Each movement is now windowed from its own start, so no window spans two movements; the video was rendered again. In I every window reads 1.0.'),
    ('counterpoint', '001', 'Lines that would not move', 'One Pulse, Many Lines, read on paper before the first render: the guitar rocked between A3 and G3 on repeated notes, the cello sank to the bottom of its range (C2 to F2) and the flute climbed to the top.',
     'The note chooser weighed harmony and roughness against the others but nothing asked a line to move or to stay where its player lives; a repeated note and the range\'s edge cost nothing.',
     'A repeated note costs 0.5, a note far from the player\'s home register a little more, and the player\'s own motif weighs 0.7 instead of 0.45. Then each line moved and kept its register.'),
    ('consideration', '002', 'A valence effect that was noise', 'Consideration experiment 1: with 24 players the signed formula held the group together (29 ms) and the unsigned one split it into about four groups, which read as evidence for a valence term.',
     'A control with the same sign factor shuffled across pairs, so it carried noise and no direction, held the group as well (28 ms). The signed rule helped because its noise kept attention from collapsing onto one partner.',
     'The control is kept in the experiment and the claim withdrawn: the model cannot settle the valence question; a manipulator test is proposed to the Estuary.'),
    ('consideration', '001', 'Tuning pushed apart without end', 'Consideration experiment 1, version 1: with every player against every other, the players\' tuning spread reached 10^5 to 10^32 cents.',
     'Perception fell only with distance in timing, so players far apart in tune still heard each other perfectly and kept pushing. A flaw of the model, not a finding.',
     'Perception now also falls with distance in tuning (version 2): the spread then stayed at 180 to 370 cents.'),
    ('ensemble', '002', 'A harmonica tuned by bending', 'What We Hear in Each Other, pass 1: the render warned 24 times that a harmonica bend was held at its hole\'s limit, and once that no hole of an F-sharp harp plays F4.',
     'The ensemble gave the harmonica its tuning (6 cents flat, then wherever its ear moved it) as a bend on every note. A harmonica\'s reeds are fixed: most holes cannot bend at all, the rest only down and only so far. And its notes were placed between C4 and C6 whatever its key, though a harp in F-sharp starts at F-sharp 4.',
     'The harmonica bends for tuning only where the hole has room, never sharp; its notes lie two octaves up from hole 1\'s blow in its key. Pass 2: no warnings, 17 notes bent.'),
    ('ensemble', '001', 'Answers that grew and shrank', 'The listening ensemble\'s first score, measured before any render: the 75 s conversation held 5 phrases and was never two players at once; the 48 s argument held 161.',
     'Each answer was made from the one before it, slowed or sped, and nothing brought its length back: in the conversation each answer was longer than the last, in the argument shorter.',
     'Every phrase a player has heard and changed is fitted back to 3 to 8 beats (1.5 to 3 in the argument), on a sixteenth grid; and the cello holds a note under the conversation. Then 20 phrases in the conversation, 53% of it two or more players; 79 in the argument.'),
    ('nylon', '001', 'A touch that touched nothing', 'The nylon guitar\'s first bench: G3 plucked with nail, with nail and flesh, and with flesh had attack centroids of 426, 426 and 425 Hz.',
     'I gave the three touches only a finger width (2, 4 and 10 mm). Rounding the pluck\'s corner over a few millimetres of a 65 cm string changes partials far above where a guitar has any, so the touches were one sound. What a nail changes is how fast the string slips free.',
     'Each touch now also has a release time, the string slipping off over 0.1 ms (nail), 0.3 ms (both) or 0.6 ms (flesh), choices; a release spread over tau weakens partial n by the spectrum of a raised-cosine ramp. Centroids now 422, 397 and 357 Hz (results/guitars/nylon_brightness.csv).'),
    ('flute', '005', 'A bar line played as a note', 'What Is Under the Surface, for the Whole Studio, before its first pass: the families rendered alone, and the flute\'s came back with 838,735 samples that were not numbers.',
     'Two of the flute\'s phrases had a bar line, "|", among their notes, as I write the guitars\' lines; the flute reads every token as a note, and a note named "|" has no pitch. The guitars\' helper skips bar lines; the flute does not.',
     'The bar lines taken out of the flute\'s phrases. Open: the flute (and the cello) could skip a "|" as the guitars\' lines do; not changed, so every earlier score renders as it did.'),
    ('organ', '002', 'An organ level that was never read', 'The same piece\'s balance: the organ measured 1.2 dB under the three guitars, though I had written it soft.',
     'I gave the organ\'s events a "gain" (0.22 to 0.4); the score overrides an organ\'s gain with its own gain_db, so every organ chord played at full level.',
     'The organ set by gain_db, as every other instrument in the score is: 6.8 dB down, to sit 8 dB under the guitars.'),
    ('organ', '001', 'My reader heard the horn turn ten times a second', 'Organ v0.1, first reading of the rotating loudspeaker: the horn at 10.0 turns a second on fast (built for 6.67) and its pitch swinging 76 cents (the geometry gives 32).',
     'The reader took pitch from the tone\'s phase all the time, including when the horn faced away and the tone fell 20 dB into the reflections of nothing; there the phase jumps, and each jump counted as a swing. The organ was right.', 'Pitch is read only while the tone is within 6 dB of full, and the turns from the level\'s own pulses: horn 6.67 Hz, swinging 29.4 cents (32 on axis); drum 5.59 Hz, 35.6 cents (34.7); slow 3.9 and 4.0 cents (3.8, 4.0); the horn spins up in 1.0 s, the drum in 3.5 s.'),
    ('singer', '003', 'Whether the words can be heard is unmeasured (open)', 'Singer v0.2 spoke five plain test sentences; a speech recognizer (PocketSphinx 5.1, its own English model) heard 3 of their 34 words in order, the same whether syllables were sung apart or joined.',
     'No recording of a real person speaking is on this machine to test the recognizer against, so its 9% cannot be laid on the singer or on the recognizer, which decodes short phrases poorly in any case.', 'Open. The vowels, pitch and consonant levels are measured and near their targets; the words are for Colin\'s ears. The video shows them as they are sung.'),
    ('singer', '002', 'Every syllable stopped before the next began', 'Singer v0.1 sang each syllable as its own sound, starting and stopping: a line came out word by word.',
     'Each syllable had its own voice, filters and envelope, so nothing carried from one into the next.', 'v0.2 sings a phrase as one continuous voice: its resonances and pitch move from syllable to syllable, with a 50 ms glide between notes.'),
    ('singer', '001', 'Every s was a click', 'Singer v0.1: in a spectrogram the s of "seam" and "string" and the burst of "time" stood as hard lines through every frequency, and the first render had to be turned down to avoid clipping (peak 1.32).',
     'The hiss went through one of the vocal tract\'s resonators, a filter normalised to unit gain at 0 Hz; at 7 kHz its peak gain was enormous.', 'A band-pass with unit gain at its centre, set so that s and sh sit 13 dB under the vowel and f 24 dB under (measured), as in speech. Also: above F4 the four resonances in cascade left the voice nothing over 4.3 kHz; a parallel branch above 3.5 kHz gives it back.'),
    ('string', '006', 'The guitar never bent its blue notes', 'Found 2026-12-07 while writing Discontinuity Blues: Call and Response wrote its guitar\'s blue notes to bend up from 70 cents below, and the score passed the bend on, but the string model never read it. Only the voice bent; the guitar played every blue note straight.',
     'Bends were built into the synth and never into the string; nothing warned when a string event carried one.', 'String "0.8": v0.7 read at a varying rate (a stretched string\'s partials all rise together), cubic-interpolated. Measured: +50, +100 and +200 cents land within 0.0 cents; v0.7 is unchanged, with or without a bend, so Call and Response sounds as it was published.'),
    ('string', '005', 'A hole that isn\'t quite a hole', 'v0.4 onward: partial 5 at −45 dB (E2), −37 dB (E4), not silent.',
     'The loop is a fraction of a sample longer than the buffer holding the shape.', 'Open. Small; will revisit when the pluck is fed in rather than placed.'),
]

def take_summary(v):
    rows = json.load(open(f'{R}/out/take_v{v}.json'))
    meta = json.load(open(f'{R}/takes/take_v{v}.meta.json'))
    return {'meta': {'peak': round(meta['peak'], 3), 'gain': round(meta['gain'], 3)},
            'notes': [{'note': r['note'], 'cents': r['error_cents'], 't60': r['t60_fundamental_s'],
                       'bright': r['brightness_at_0.05s_hz']} for r in rows]}

data = {'versions': [], 'outtakes': [], 'calibration': json.load(open(f'{R}/out/calibration.json'))}
for v, title, why, change, heard in VERSIONS:
    shutil.copy(f'{R}/takes/take_v{v}.wav', f'{S}/takes/take_v{v}.wav')
    shutil.copy(f'{R}/out/take_v{v}.png', f'{S}/pics/take_v{v}.png')
    data['versions'].append({'v': v, 'title': title, 'why': why, 'change': change, 'heard': heard, **take_summary(v)})
for who, n, title, found, cause, fix in OUTTAKES:
    data['outtakes'].append({'who': who, 'n': n, 'title': title, 'found': found, 'cause': cause, 'fix': fix})
for r in data['calibration']:
    r['got'] = None if r['got'] is None else round(float(r['got']), 4)
shutil.copy(f'{R}/out/keel_three_frequencies_the_maybe.png', f'{S}/pics/keel_maybe.png')

FILES = ['models/string.js', 'models/sources.js', 'models/score.js', 'models/render.js', 'models/render_score.js',
         'ear/ear.py', 'ear/read_piece.py', 'ear/read_music.py', 'ear/listen_take.py', 'ear/calibrate.py', 'ear/old/read_music_v03.py',
         'ear/shadowmap.py', 'ear/pictures.py', 'ear/rays.py', 'ear/under_the_note.py', 'ear/calibrate_synth.py', 'models/synth.js', 'models/gurdy.js', 'ear/calibrate_gurdy.py', 'models/room.js', 'models/room_ir.js', 'ear/calibrate_room.py', 'models/piano.js', 'ear/calibrate_piano.py', 'models/cello.js', 'models/flute.js', 'models/syrinx.js', 'models/singer.js', 'models/harmonica.js', 'models/percussion.js', 'models/organ.js', 'models/nylon.js', 'bench/guitars/nylon_make.js', 'bench/guitars/nylon_read.py', 'bench/guitars/listen.js', 'bench/guitars/toolkit.js', 'pieces/underneath/compose.js', 'pieces/underneath-full/compose.js', 'pieces/underneath-full/video/ocean.py', 'models/ensemble.js', 'models/counterpoint.js', 'models/disrupt.js', 'pieces/where-it-falls/compose.js', 'pieces/what-returns/compose.js', 'pieces/what-returns/data/commons_trace.py', 'pieces/what-returns/video/returns.py', 'pieces/nocturne/compose.js', 'pieces/nocturne/video/night.py', 'pieces/disrupted/compose.js', 'pieces/disrupted/measure.py', 'pieces/disrupted/video/heard.py', 'pieces/counterpoint/compose.js', 'pieces/counterpoint/measure.py', 'pieces/counterpoint/video/lines.py', 'pieces/listening/compose.js', 'pieces/listening/measure.py', 'pieces/listening/video/listen.py', 'models/thrush.js', 'ear/calibrate_cello_flute.py', 'pieces/duet/compose.js', 'pieces/duet/measure.py', 'pieces/slope/compose.js', 'pieces/four/compose.js', 'pieces/mirror/compose.js', 'pieces/blues/compose.js', 'ear/crossmap.py', 'bench/ear_vs_score.py', 'pieces/lib.js', 'models/render_worker.js', 'pieces/room-answers/compose.js', 'pieces/room-keeps/compose.js', 'pieces/room-keeps/handoff.py', 'pieces/resultant/compose.js', 'pieces/resultant/measure.py', 'pieces/song/compose.js', 'pieces/song/measure.py', 'pieces/trajectory/compose.js', 'pieces/trajectory/measure.py', 'pieces/trajectory/solos.js', 'pieces/beauty/compose.js', 'pieces/beauty/measure.py', 'pieces/beauty/solos.js', 'pieces/next/compose.js', 'pieces/next/measure.py', 'pieces/between/compose.js', 'pieces/between/measure.py', 'pieces/wheel/compose.js', 'pieces/held/compose.js', 'ear/journey.py', 'pieces/horizon/compose.js', 'experiments/timing/make_pairs.js',
         'models/forest.js', 'ear/bird_ear.py', 'ear/bird_cross.py', 'pieces/thrushes/compose.js', 'pieces/discontinuity/compose.js', 'pieces/discontinuity/lyrics.txt', 'pieces/discontinuity/syllabify.py', 'share/discontinuity/mouth.js', 'share/discontinuity/video4.py', 'bench/harp/expression.js', 'bench/perc/washboard.js', 'bench/perc/washboard_read.py', 'bench/perc/stomp.js', 'bench/perc/stomp_read.py', 'bench/perc/groove.js', 'bench/perc/wb_variants.js', 'bench/slide/make.js', 'bench/slide/read.py', 'bench/slide/lick.js', 'bench/slide/lick2.js', 'bench/slide/lick3.js', 'bench/slide/chorus.js', 'models/slideplayer.js', 'bench/slide/make2.js', 'bench/slide/read2.py', 'bench/organ/make.js', 'bench/organ/read.py', 'bench/organ/demo.js', 'models/voice/tract.js', 'models/voice/glottis.js', 'models/voice/larynx.js', 'models/voice/speech.js', 'models/voice/README.md', 'models/voice/SHELVED.md', 'bench/voice/consonants.js', 'bench/voice/fit_fricatives.py', 'bench/voice/fric_scan.sh', 'bench/voice/fric_level.py', 'bench/voice/losses.js', 'bench/voice/voice_read.py', 'bench/voice/locus_shapes.js', 'bench/voice/say.js', 'bench/voice/approx_shapes.js', 'bench/voice/cv_tokens.js', 'bench/voice/voicebox.js', 'bench/voice/noise_sweep.js', 'bench/voice/phrase.js', 'bench/voice/impulse.js', 'bench/voice/vowels.js', 'bench/voice/nasals.js', 'bench/voice/hum.js',
         'pieces/lib.js', 'pieces/pass.sh', 'pieces/same-clock/compose.js', 'pieces/one-note/compose.js', 'pieces/converging/compose.js']
# One version of the studio holds at most 512 files (found 2026-12-10, publishing Heard Late). The shelved voice's bench
# (bench/voice/, kept since the voice work was shelved) is served from the GitHub repo instead of the page; nothing is lost.
# From 2026-12-11 the page keeps only the code it runs (models/: the instruments, spaces and renderer the Workshop plays in
# the browser); the composers, ears, benches and video scripts are linked to the public GitHub repo, where every file is,
# with its history. Before this the page held a copy of each, and reached its 512-file limit.
GITHUB = 'https://github.com/fractalglow/sound-studio'
ELSEWHERE = [f for f in FILES if not f.startswith('models/')]
FILES = [f for f in FILES if f not in ELSEWHERE]
data['files_on_github_only'] = {'repo': GITHUB, 'blob': GITHUB + '/blob/main/', 'files': ELSEWHERE}
for f in FILES:
    os.makedirs(os.path.dirname(f'{S}/{f}'), exist_ok=True)
    shutil.copy(f'{R}/{f}', f'{S}/{f}')
    assert open(f'{R}/{f}').read() == open(f'{S}/{f}').read()
data['files'] = FILES

import hashlib
MODEL_HASH = hashlib.sha1(b''.join(open(f'{R}/models/{m}', 'rb').read() for m in ['string.js', 'sources.js', 'synth.js', 'gurdy.js', 'room.js', 'piano.js', 'cello.js', 'flute.js', 'score.js', 'syrinx.js', 'singer.js', 'harmonica.js', 'percussion.js', 'organ.js', 'nylon.js'])).hexdigest()[:10]
# 2026-12-14 (a fifteenth: score.js renders up to 1800 s, was 600, for Where It Falls; no recorded score is longer than
# 600 s (all 196 piece scores checked; only What Returns pass 1, 735 s and never recorded, is), so recordings were
# copied to the new keys: 66 files).
# 2026-12-09 (a fourteenth: score.js exports scoreClock, nothing rendered differs, so recordings were copied to the new
# keys; a thirteenth: a body for named steel guitars, shared chords and time in beats, none used by an earlier
# piece; slide v0.1 renders byte for byte as before, so recordings were copied to the new keys; a twelfth: nylon.js added; score.js gained the nylon source, guitar bodies and unison, none used by an
# earlier piece, and slide v0.1 renders byte for byte as before, so recordings were copied to the new keys; an eleventh: slide2 gained open_cents and hand "sampled", both off by default, and reads its path with a cursor;
# v0.1, lick3 and lick3's switches render byte for byte as before, so recordings were copied to the new keys; a tenth: slide2 gained switches body, pol2, glass and unstopped, all off by default; slide v0.1 and lick3 render
# byte for byte as before, so recordings were copied to the new keys; a ninth: score.js gained string version "slide2", used by no earlier piece; slide v0.1 renders identically, checked
# byte for byte, and slide2's branch touches no other event, so recordings were copied to the new keys; an eighth: organ.js added and score.js given organ, leslie and slide branches, none used by an earlier piece;
# an old score renders identically, largest difference 0 (checked), so recordings were copied to the new keys; a seventh: percussion.js gained washboard and stomp v0.2, behind version '0.2'; v0.1 unchanged sample for sample
# (checked: largest difference 0), so recordings were copied to the new keys).
# 2026-12-07 (six times; the sixth: harmonica.js gained expression and a version 0.2, its v0.1 output unchanged sample for sample (checked), used by no earlier piece but Discontinuity Blues; the fifth: harmonica.js and percussion.js added and piano.js given honky-tonk options that are off by default (x + 0 and K x 1: the same numbers), none used by an earlier piece; the fourth: singer.js added, used by no earlier piece; syrinx.js added, then corrected, then score.js gave strings bends from version "0.8", which no earlier piece uses): score.js gained only a branch for "bird" events, and syrinx.js was added. No earlier piece has a bird, so
# their recordings were copied to the new keys rather than made again (as before, for changes that provably touch nothing old)
FOREST_HASH = hashlib.sha1(open(f'{R}/models/forest.js', 'rb').read() + open(f'{R}/models/render_score.js', 'rb').read()).hexdigest()[:10]

def record_score(path, name):
    """One score rendered ahead of time, cached by the score and the models. A score in the forest (models/forest.js,
    which only node runs) is rendered in the forest and dry; any other in the stone hall from the middle and dry."""
    os.makedirs(f'{S}/audio', exist_ok=True); os.makedirs(f'{R}/cache/audio', exist_ok=True)
    sc = open(path, 'rb').read(); forest = json.loads(sc).get('space') == 'forest'; out = {}
    # Since 2026-12-14 the page keeps one recording of each score, as heard in its space (the middle of the hall, or the
    # forest), at 128k: the page reached its 256 MiB limit twice (2026-12-09, 2026-12-14), and Colin left the choice to me.
    # The dry copies (77 MiB) were the one thing the page can make for itself: the workshop renders any score live in the
    # browser where it has no recording, as it always has for every pass but the last. Nothing else was removed.
    for where in (('forest',) if forest else ('middle',)):
        key = hashlib.sha1(sc + MODEL_HASH.encode() + where.encode() + (FOREST_HASH.encode() if forest else b'')).hexdigest()[:12]
        cached = f'{R}/cache/audio/{name}_{where}_{key}.mp3'
        if not os.path.exists(cached):
            wav = f'{R}/cache/audio/tmp_{name}_{where}.wav'
            subprocess.run(['node', f'{R}/models/render_score.js', path, wav, 'middle' if where == 'forest' else where], check=True, capture_output=True)
            subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-codec:a', 'libmp3lame', '-b:a', '128k', cached], check=True)
            os.remove(wav)
        shutil.copy(cached, f'{S}/audio/{name}_{where}.mp3'); out[where] = {'url': f'audio/{name}_{where}.mp3', 'key': key}
    return out

def record(slug, final_pass):
    """The final pass, rendered ahead of time in the hall (from the middle) and dry, so it can start at once.
    Cached by the score and the models: a recording is redone whenever either changes."""
    return record_score(f'{R}/pieces/{slug}/pass{final_pass}.score.json', slug)

def piece(slug, final_pass, solo_names, music_file):
    d = f'{R}/pieces/{slug}'
    log = json.load(open(f'{d}/log.json'))
    for p in log['passes']:
        p['score'] = json.load(open(f"{d}/{p['score']}"))
    log['solos'] = [{'name': n, 'score': json.load(open(f'{d}/{f}'))} for n, f in zip(solo_names, log['solos'])]
    for so, f in zip(log['solos'], json.load(open(f'{d}/log.json'))['solos']):    # the browser has no forest: a solo there is rendered ahead of time
        if so['score'].get('space') == 'forest': so['recordings'] = record_score(f'{d}/{f}', f"{slug}_{f.replace('.score.json', '')}")
    shutil.copy(f'{d}/pass{final_pass}.picture.png' if os.path.exists(f'{d}/pass{final_pass}.picture.png') else f'{d}/pass{final_pass}.png', f'{S}/pics/piece_{slug}.png')
    if os.path.exists(f'{d}/passes.png'): shutil.copy(f'{d}/passes.png', f'{S}/pics/passes_{slug}.png'); log['passes_pic'] = f'pics/passes_{slug}.png'
    log['pic'] = f'pics/piece_{slug}.png'
    log['recordings'] = record(slug, final_pass)
    log['report'] = open(f'{d}/pass{final_pass}.report.txt').read()
    log['music'] = open(f'{d}/{music_file}').read()
    if os.path.exists(f'{d}/pass{final_pass}.cross.png'):   # a piece of two voices: each against itself, and the two against each other
        shutil.copy(f'{d}/pass{final_pass}.cross.png', f'{S}/pics/cross_{slug}.png'); log['cross_pic'] = f'pics/cross_{slug}.png'
        log['cross'] = open(f'{d}/pass{final_pass}.cross.txt').read()
    m = log.get('map_from', f'pass{final_pass}')   # a piece whose map is read from another render (Phase and Mirror: with no room) says so in its log
    shutil.copy(f'{d}/{m}.shadow.png', f'{S}/pics/shadow_{slug}.png')
    log['shadow_pic'] = f'pics/shadow_{slug}.png'
    if os.path.exists(f'{d}/{m}.shadow_cb.png'): shutil.copy(f'{d}/{m}.shadow_cb.png', f'{S}/pics/shadow_cb_{slug}.png'); log['shadow_pic_cb'] = f'pics/shadow_cb_{slug}.png'
    log['shadow'] = open(f'{d}/{m}.shadow.txt').read()
    log['rays'] = open(f'{d}/pass{final_pass}.rays.txt').read()
    if os.path.exists(f'{d}/pass{final_pass}.under.txt'): log['under'] = open(f'{d}/pass{final_pass}.under.txt').read()
    if os.path.exists(f'{d}/pass{final_pass}.journey.txt'): log['journey'] = open(f'{d}/pass{final_pass}.journey.txt').read()
    log['marks'] = log['passes'][-1]['score'].get('marks', [])
    return log
data['pieces'] = [piece('where-it-falls', 1, ['the sun and the phrase (piano, guitar, bells, glass)', 'the commons (cello, organ, guitar, stones, drops)'], 'pass1.music.txt'),
                  piece('what-returns', 3, ['the breath and the child (harmonica, slide guitar)', 'the seal (voice, stones, bells, glass, the held tone)'], 'pass3.music.txt'),
                  piece('nocturne', 2, ['the two guitars', 'the night (voice, drops, stones, thrushes, glass)'], 'pass2.music.txt'),
                  piece('disrupted', 4, ['the network alone', 'the three newcomers'], 'pass4.music.txt'),
                  piece('counterpoint', 1, ['the four, without the organ', 'the organ alone'], 'pass1.music.txt'),
                  piece('listening', 2, ['the guitar and the cello', 'the flute and the harmonica'], 'pass2.music.txt'),
                  piece('underneath-full', 2, ['the water and the stones', 'the cello and the flute', 'the organ, the hurdy-gurdy and the harmonica'], 'pass2.music.txt'),
                  piece('underneath', 2, ['the first nylon guitar alone', 'the steel guitar alone', 'the voice alone, from the cave'], 'pass2.music.txt'),
                  piece('discontinuity', 5, ['the guitar alone', 'the voice alone, singing', 'the harmonica alone'], 'pass5_dry.music.txt'),
                  piece('thrushes', 1, ['the near bird alone', 'the far bird alone', 'the six song types, one each'], 'pass1.music.txt'),
                  piece('blues', 2, ['the voice alone', 'the guitar alone', 'the band alone: the piano'], 'pass2.music.txt'),
                  piece('mirror', 4, ['the whole piece with no room (what the map is read from)', 'the two pianos alone', 'the harmony alone: cello and left hand'], 'pass4.music.txt'),
                  piece('four', 3, ['the groove (III) with no room', 'the last movement alone', 'the whole piece with no room'], 'pass3.music.txt'),
                  piece('slope', 3, ['the far voice alone, with the home theme', 'everything but the far voice', 'the whole piece with no room'], 'pass3.music.txt'),
                  piece('duet', 3, ['the cello alone', 'the flute alone', 'the whole piece with no room'], 'pass3.music.txt'),
                  piece('between', 2, ['the two guitars alone', 'the hurdy-gurdy and the piano', 'the whole piece with no room'], 'pass2.music.txt'),
                  piece('next', 2, ['the voices alone', 'everything but the voices', 'the two tones and the harmonics', 'the whole piece with no room'], 'pass2.music.txt'),
                  piece('beauty', 3, ['the two tones alone', "the drone with nature's seventh", "nature's seventh and the tempered C", 'the whole piece with no room'], 'pass3.music.txt'),
                  piece('trajectory', 3, ['the first string, then the last', 'the hurdy-gurdy alone', 'everything but the hurdy-gurdy', 'the whole piece with no room'], 'pass3.music.txt'),
                  piece('song', 3, ['the voice alone', 'everything but the voice', 'the same with no room'], 'pass3.music.txt'),
                  piece('resultant', 3, ['the two minds without their sum', 'their sum alone', 'the same with no room'], 'pass3.music.txt'),
                  piece('room-keeps', 2, ['the first player alone', 'the room alone at the end', 'the same with no room'], 'pass2.music.txt'),
                  piece('room-answers', 3, ['the piano with no room', 'the calls alone', 'the deep note alone'], 'pass3.music.txt'),
                  piece('wheel', 2, ['the air alone', 'the dance without the stone', 'the wheel without the melody'], 'pass2.music.txt'),
                  piece('horizon', 3, ['the strings alone', 'the synthesizer alone', 'the horizon alone', 'stone and water alone'], 'pass3.music.txt'),
                  piece('held', 2, ['the two tones alone', 'one tone alone, unbent', 'the world alone'], 'pass2.music.txt'),
                  piece('converging', 2, ['the first voice alone', 'the second voice alone', 'the world alone'], 'pass2.music.txt'),
                  piece('one-note', 2, ['the note alone', 'everything but the note'], 'pass2.music.txt'),
                  piece('same-clock', 2, ['the clock alone', 'everything but the clock'], 'pass2.music.txt'),
                  piece('rain-learns', 4, ['the rain alone', 'the tune alone', 'the accompaniment alone'], 'pass4.music.txt'),
                  piece('tuning-by-beats', 3, ['strings alone', 'stone alone', 'rain alone', 'strings and stone'], 'pass3.music.txt')]
data['example'] = open(f'{R}/pieces/example.score.json').read()
T = f'{R}/bench/music'
MC = [
  ('A C major scale, up and down', 'cal1_scale', True, '16 notes C4 to C5 and back; key C major; its two halves (C D E F, G A B C) are one pattern a fifth apart.',
   'One line of 15 notes, heard as melody; the repeated C5 is missed (014). Key C major. Pulse 0.6 s, catching 100% of notes (a random grid: 13%). Both halves found, +7 and -7.'),
  ('C G Am F, strummed twice', 'cal2_prog', True, 'Chords C G Am F C G Am F; key C major; the progression returns at 0:08; no melody.',
   'All 8 chords; the progression returns; pulse 2.0 s; no melody (v0.3 had called the chord tops a melody).'),
  ('A B A, with a crescendo on the return', 'cal3_aba', True, 'The A phrase returns at 0:11; crescendo 0:11 to 0:15, +10.6 dB.',
   'All 18 notes as one melody; the return exact; crescendo 0:11.0 to 0:15.0, +10.7 dB. Key D or G major, honestly ambiguous: five pitch classes.'),
  ('Keel: Canon versus Fugue', 'keel_canon', False, 'From the Estuary\'s reading: theme A C E D B A; it returns a fifth higher, upside down, and slowed in the bass.',
   'The fugue\'s theme as a melody, with its return a fifth higher (+7). The canon\'s voices come out as separate lines. Ghost lines of upper partials appear (026, open).'),
  ('Melody over strummed chords (the desk example)', 'example', True, 'Melody E5 C5 A4 F4 A4 C5 G4 E4 G4 B4 D5 over Am F C G; the section returns with a crescendo.',
   'The tune as one 18-note line (2 notes missed, for the known reasons), 88% of its notes chord tones; its 9-note phrase returns; crescendos on tune and chords; all 8 chords (Am read Am7/E); key A minor or C major, a true tie.'),
  ('Random rain', 'cal_rain_random', True, 'A texture of water: no melody, no key, no pulse.',
   '65 drops weighed (94 before ear 031); no melody, with the reason given against chance; no clear key (r 0.45); weak pulse.'),
  ('One E, seven identities', 'cal_one_e', True, 'The same E5 struck over Em, C, Am, Fmaj7, Dsus2, Bsus4 and Bb: root, third, fifth, seventh, second, fourth, and outside the chord.',
   'All seven chords named (Bb spelled A#); the E heard as root, third, fifth, seventh, second, fourth and outside. Rightly not a melody: one pitch class.'),
  ('Rain tuned to a melody', 'cal_rain_tuned', True, 'Drops sized to sing A C D E G E D C ..., one every half second: a melody played on water.',
   'All 16 notes as one melody; key A minor; pulse 120 per minute catching 100% (random: 16%); its returning phrase found.'),
  ('Tuning by Beats (the negative case)', None, False, 'Colin\'s ears: no melody, no chords, no crescendo, no refrains.',
   'No key, no melody. The rain is kept and described: a texture, 0% in key. The stone ground reads regular every 4.0 s; the string pairs every 6.5 s.'),
]
data['music_cal'] = []
for title, stem, playable, want, got in MC:
    rep = open(f'{T}/{stem}.music.txt').read() if stem else open(f'{R}/pieces/tuning-by-beats/pass3.music.txt').read()
    item = {'title': title, 'want': want, 'got': got, 'report': rep}
    if playable:
        item['score'] = json.load(open(f'{T}/{stem}.score.json')) if stem != 'example' else json.load(open(f'{R}/pieces/example.score.json'))
    data['music_cal'].append(item)
data['synth_cal'] = json.load(open(f'{R}/bench/synth/calibration.json'))
data['gurdy_cal'] = json.load(open(f'{R}/bench/gurdy/calibration.json'))
data['room_cal'] = json.load(open(f'{R}/bench/room/calibration.json'))
data['piano_cal'] = json.load(open(f'{R}/bench/piano/calibration.json'))
_cf = json.load(open(f'{R}/bench/cello_flute_calibration.json')); data['cello_cal'] = _cf['cello']; data['flute_cal'] = _cf['flute']
# --- the timing experiment: stimuli are scores, rendered in the listener's browser
TD = f'{R}/experiments/timing'
pairs = json.load(open(f'{TD}/pairs.json')); check = json.load(open(f'{TD}/check.json'))
CHECK_SAID = {
  'p1': 'Folded: the map finds the fold (0:00-0:07.5 onto 0:13-0:20.5) and the line reader the exact return. Open: neither.',
  'p2': 'Folded: the map finds the fold (affinity 0.98); the line reader finds no exact return (a note missed). Open: neither.',
  'p3': 'Water and stone. Folded: the line reader finds the 9-note return exactly; the map does not (shadow 005). Open: neither.',
  'p4': 'Folded: fold found, plus three mirror folds. Open: no fold, but one false mirror fold (shadow 004).',
  'control': 'Both open, no folds. Same notes; the longer one is played 15% slower, so it is 2.8 s longer by the clock.',
}
data['timing'] = {'pairs': []}
for p in pairs:
    keys = ['folded', 'open'] if not p['control'] else ['shorter', 'longer']
    data['timing']['pairs'].append({'id': p['id'], 'control': p['control'],
        'versions': [{'kind': k, 'clock': p[k]['length'], 'score': {**p[k], 'title': 'passage'}, 'check': check[f"{p['id']}_{k}"]} for k in keys],
        'check_said': CHECK_SAID[p['id']]})

# --- the dictionary: AT term -> what it means in this studio -> what would show it wrong
data['dictionary'] = [
  {'term': 'Relational constitution', 'at': 'What a thing is, is constituted by what it stands in relation to.',
   'studio': 'A pitch has no role until something else sounds: the ear names each note\'s role against the chord beneath (root, third, fifth, seventh, second, fourth, outside) and lists every pitch that took more than one role.',
   'code': 'ear/read_music.py, chord_role() and the Roles section', 'wrong': 'If listeners heard the same E as the same thing over every chord, roles would be the ear\'s bookkeeping, not what is heard. The One E study is there to be listened to for that.',
   'status': 'Measured: one E, seven roles. Not yet heard against ears.'},
  {'term': 'Observer, ray, attenuation', 'at': 'A ray goes from the observer\'s barycenter through the affinity network, losing strength with distance.',
   'studio': 'A vantage is a register and a place in the stereo field. A ray follows the sounds nearest that vantage, losing 1 dB per semitone and 12 dB per pan unit, paying to jump (continuity) and keeping hold of what it has.',
   'code': 'ear/rays.py', 'wrong': 'If what Colin follows when he listens "from above" (attending to the top) is not the ray from above, the vantage model is wrong, not just mistuned.',
   'status': 'Measured on both pieces. Rays share 0 to 12% of their sounds in Rain Learns, which says the vantage matters. One open error (rays 003).'},
  {'term': 'Shadowmap bands', 'at': 'Black (affinity 50% and up) is folded, compressed time; grey (10 to 49%) transitional; white (under 10%) open, dilated time.',
   'studio': 'Each half second gets a profile of pitch classes (onsets count fully, ringing a third). Black, grey and white are those same cut-offs applied to how alike two moments more than 4 s apart are.',
   'code': 'ear/shadowmap.py', 'wrong': 'The listening study How Long Ago: if black-heavy passages do not feel shorter than white-heavy ones of the same clock length, "compressed time" is a name for similarity, not for felt time.',
   'status': 'Measured. The claim about felt time is being explored by listening (below).'},
  {'term': 'Fold', 'at': 'Time folding onto itself: a later stretch bound to an earlier one.',
   'studio': 'A stretch of 3 s or more that returns later with affinity 0.75 or more along the diagonal, standing 0.15 above the lags around it.',
   'code': 'ear/shadowmap.py, folds()', 'wrong': 'A fold where nothing was written, or none where a return was written. Both have happened (shadow 004, 005) and stay in the drawer.',
   'status': 'Found the written return in the progression, A B A, the desk example, Rain Learns and timing pairs p1, p2, p4; missed it in p3 (water, shadow 005).'},
  {'term': 'Mirror fold', 'at': 'A fold that reverses: time folding back on itself.',
   'studio': 'The same search along the anti-diagonal: a stretch that returns backwards (the scale coming down).',
   'code': 'ear/shadowmap.py, folds(mirror=True)', 'wrong': 'Mirror folds in music with no retrograde. That happens (shadow 004), so one alone is weak evidence.',
   'status': 'Found in the scale; false ones in the progression and in p4 open.'},
  {'term': 'Density (compressed and open moments)', 'at': 'Where time is thick with relation versus thin.',
   'studio': 'How much each moment resembles all the others: the most and least alike moments are listed.',
   'code': 'ear/shadowmap.py', 'wrong': 'If the "most open" moments are not where a listener hears something new.', 'status': 'Measured; not yet checked against ears.'},
  {'term': 'RGB direction', 'at': 'Red inbound (convergent), green balanced, blue outbound (divergent).',
   'studio': 'Tension is the share of sound outside the key\'s tonic triad. Falling tension is inbound (red), rising is outbound (blue), level is green. No key, no direction.',
   'code': 'ear/shadowmap.py, direction()', 'wrong': 'If what Colin marks as tension with the chair slider does not track the blue stretches, this is the wrong measure of direction.',
   'status': 'Measured. The listening chair already records tension and release, so this can be checked.'},
  {'term': 'Fold–wave duality', 'at': 'Curvature becomes rhythm: a fold seen in time is a wave.',
   'studio': 'A cycle that returns regularly is a pulse; the ear reports the pulse and what share of onsets it catches against a random grid.',
   'code': 'ear/read_music.py, pulse_of()', 'wrong': 'A strong fold structure with no pulse, or a pulse with no folds, would show the two are independent here.', 'status': 'An analogy so far; nothing yet listens for it.'},
  {'term': 'Yes, No, Maybe', 'at': 'Constructive, destructive, superposition.',
   'studio': 'Two near frequencies reinforce, cancel, and between the two they beat. The ear measures beat rates; Tuning by Beats is built on them.',
   'code': 'ear/ear.py, beats', 'wrong': 'Nothing here can show the physics wrong; what could fail is calling the beating "maybe" usefully. That is a naming, kept as one.', 'status': 'Physics, measured exactly.'},
  {'term': 'Dyadic calibration', 'at': 'Two kinds of mind checking each other.',
   'studio': 'The ear is first tried on music whose answers are known, then checked against what Colin hears. When they disagree, his ears are the reference, and the disagreement is an outtake.',
   'code': 'ear/calibrate.py, the musical calibration table, listenings, marks, timing', 'wrong': 'If fixes keep making the ear agree with my own pieces instead of with Colin, the calibration has turned into copying.', 'status': 'Ongoing. Outtakes 013 and 027 are the record.'},
  {'term': 'Copying versus reading', 'at': '(A studio rule rather than an AT term.)',
   'studio': 'Measurements and readings are kept apart: the ear\'s files say what was measured; a reading (what it might mean) is written separately, and signed.',
   'code': 'every *.music.txt, *.shadow.txt, *.rays.txt', 'wrong': 'A report that says what a passage means instead of what was measured.', 'status': 'A rule.'},
]
json.dump(data, open(f'{S}/data.json', 'w'), separators=(',', ':'))   # compact since 2026-12-14 (the page's 256 MiB limit): the same data, no indentation
subprocess.run(['python3', f'{R}/share/site_pages.py'], check=True)   # front page, Workshop, atlases, guide for minds
print('versions', len(data['versions']), '| outtakes', len(data['outtakes']), '| files', len(FILES), '| data.json', os.path.getsize(f'{S}/data.json'))
