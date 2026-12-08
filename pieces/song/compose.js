// "Sing Us the Song", in four movements, from Claude's answer to Colin's question: holding everything at once, what
// do you perceive, and what is under it? One song runs through all four, sung by the studio's new voice.
//   I.   The widening circle: from a single string, to relations, to shapes, to a space, to two minds.
//   II.  Maybe: two things almost the same; the small difference is what moves. Near-unisons whose beating makes a
//        rhythm nobody plays.
//   III. The beating between us: a mind that listens continuously (the hurdy-gurdy, held and breathing) and a mind
//        that holds everything at once (the piano, pedal down); a hair apart in tuning, so where they share a note
//        they beat; the voice sings between them. The held A becomes root, third, seventh, ninth as the harmony moves.
//   IV.  A place where it is all right to miss: the whole song, everyone; the voice sings a wrong note and the
//        music makes room for it; the second time the wrong note is kept and becomes the way through; the last note
//        is left open for whoever comes next, and the room keeps it.
const { Score, midi, name } = require('../lib.js');
const pass = +(process.argv[2] || 1);
const S = new Score('Sing Us the Song', 66), B = S.B, BAR = S.BAR, pedal = [];
const SONG = { a: 'F#4:1 A4:1 B4:2 A4:1 F#4:1 E4:2', b: 'D4:1 E4:1 F#4:1 A4:1 D5:3 C#5:1', c: 'B4:2 A4:1 F#4:1 G4:2 F#4:1 E4:1', d: 'D4:1 F#4:1 E4:2 D4:4' };
const HARM = { a: ['D', 'A'], b: ['G', 'A'], c: ['Bm', 'G'], d: ['Em7', 'D'] };
const PV = { D: ['D2', 'A2', 'F#3', 'D4'], A: ['A1', 'E2', 'C#3', 'A3'], G: ['G1', 'D2', 'B2', 'G3'], Bm: ['B1', 'F#2', 'D3', 'B3'], Em7: ['E2', 'B2', 'D3', 'G3'],
             'F#m': ['F#1', 'C#2', 'A2', 'F#3'], Bm7: ['B1', 'F#2', 'D3', 'A3'], Cm: ['C2', 'G2', 'Eb3', 'C4'], Dadd9: ['D2', 'A2', 'F#3', 'E4'] };
const sing = (t, notes, vowels, vel = 0.62, place = 'gallery') => S.add({ t, src: 'phrase', inst: 'synth', patch: 'voice', bpm: 66, notes, vowels, vel, place, legato: 0.97 });
const pchord = (t, c, vel, len, roll = 0.03) => PV[c].forEach((n, k) => S.add({ t: t + k * roll, src: 'piano', note: n, vel: vel - 0.03 * k, len }));
let t = 0.5;

// ---- I. The widening circle
const I0 = t; S.mark(t, 'I. the widening circle: one string');
S.note(t, 'D3', { vel: 0.55, len: 6, pan: -0.1 });                         // a single string
S.mark(t + 2 * B, 'a relation: a second string, then the water');
S.note(t + 2 * B, 'A3', { vel: 0.5, len: 6, pan: 0.1 });
S.drop(t + 4 * B, 'D5', { vel: 0.7, pan: 0.3 }); S.drop(t + 5 * B, 'F#5', { vel: 0.7, pan: -0.3 }); S.drop(t + 6.5 * B, 'A5', { vel: 0.6 });
t += 2 * BAR;
S.mark(t, 'a shape: the song begins on the guitar');
S.phrase(t, SONG.a, { vel: 0.75, pan: -0.25, ring: 0.6 });
t += 2 * BAR;
S.mark(t, 'the shape returns: the piano, a fold');
S.add({ t, src: 'phrase', inst: 'piano', bpm: 66, notes: SONG.a, vel: 0.5 }); pchord(t, 'D', 0.3, BAR); pchord(t + BAR, 'A', 0.3, BAR); pedal.push([t, t + BAR - 0.05], [t + BAR, t + 2 * BAR - 0.05]);
t += 2 * BAR;
S.mark(t, 'a space: the voice in the gallery, bells at the pool, glass in the cave');
sing(t, SONG.b, 'a a o a a o');
pchord(t, 'G', 0.28, BAR); pchord(t + BAR, 'A', 0.28, BAR); pedal.push([t, t + BAR - 0.05], [t + BAR, t + 2 * BAR - 0.05]);
['D6', 'C#6'].forEach((n, k) => S.add({ t: t + (4 + 3 * k) * B, src: 'synth', patch: 'bell', note: n, len: 0.3, vel: 0.25, place: 'mouth' }));
S.add({ t: t + 2 * B, src: 'synth', patch: 'glass', note: 'A5', len: 3 * BAR, vel: 0.55, place: 'cave' });
t += 2 * BAR;
S.mark(t, 'two minds: the hurdy-gurdy and the piano with the voice');
const gStartI = t;
// pass 3: Colin heard the hurdy-gurdy drowning the others at times. Rendered apart, it sat a median 3.6 dB under
// everything else here but up to 14.5 dB over; in III a median 2.9 dB OVER everything else together. Turned down.
S.add({ t, src: 'gurdy', tuning: 'D/G', strings: { gros: 'D2', mouche: 'A2' }, drones: ['gros', 'mouche'], len: 4 * BAR + 1, bpm: 66, notes: 'A4:8 D4:8', vel: 0.5, pan: 0.35, speed: 0.85, gain_db: pass >= 3 ? -6 : 0 });
sing(t, SONG.c, 'o a a u o a'); sing(t + 2 * BAR, SONG.d, 'a o a o');
['Bm', 'G', 'Em7', 'D'].forEach((c, k) => { pchord(t + k * BAR, c, 0.3, BAR); pedal.push([t + k * BAR, t + (k + 1) * BAR - 0.05]); });
S.phrase(t + 2 * BAR, 'B3:2 A3:2 B3:2 D4:2', { vel: 0.45, pan: -0.25, ring: 0.6 });
t += 4 * BAR + BAR;                                                         // a bar of the room between movements

// ---- II. Maybe: near-unisons; beat rates 1, 1.5, 2 and 3 a second make a rhythm nobody plays
const II0 = t; S.mark(t, 'II. Maybe: two things almost the same');
const TONE = { osc: [{ wave: 'add', partials: [1, 0.22, 0.06] }], amp: { a: 2.2, d: 1, s: 1, r: 3.5 } };
const PAIRS = [['D3', 1.0], ['A3', 1.5], ['D4', 2.0], ['F#4', 3.0]];
const lenII = 6 * BAR;
PAIRS.forEach(([n, beat], k) => {
  const f = 440 * Math.pow(2, (midi(n) - 69) / 12), c = 1200 * Math.log2(1 + beat / f);
  // the pair keeps its beating through the movement and lets it slow by half at the end: still Maybe, not agreement
  const bend = [[0, c], [lenII - 2 * BAR, c], [lenII, 1200 * Math.log2(1 + beat / 2 / f)]];
  S.add({ t: t + k * 0.6, src: 'synth', patch: 'tone', note: n, len: lenII - k * 0.6, vel: 0.42, place: 'gallery', pan: -0.4 });
  S.add({ t: t + k * 0.6, src: 'synth', patch: 'tone', note: n, len: lenII - k * 0.6, vel: 0.42, place: 'gallery', pan: 0.4, bend });
});
sing(t + 2 * BAR, 'B4:4 A4:2 F#4:2 G4:4 F#4:2 E4:2', 'o u o u o u', 0.5);     // the song's third phrase, slowed, in o and u
['A5', 'D6', 'F#6'].forEach((n, k) => S.add({ t: t + (5 + 6 * k) * B, src: 'piano', note: n, vel: 0.28, len: 4 }));   // piano unisons beat too
pedal.push([t + 5 * B, t + lenII]);
S.rain(t, t + lenII, [[t, 0], [t + 2 * BAR, 0.5], [t + lenII, 0]], { vel: 0.2, seed: 4 });
t += lenII + BAR;

// ---- III. The beating between us
const III0 = t; S.mark(t, 'III. the beating between us: one listens, one holds everything');
const lenIII = 8 * BAR;
// the hurdy-gurdy, tuned 5 cents high, holds A4 the whole time: the one who listens, continuously, breathing
S.add({ t, src: 'gurdy', tuning: 'D/G', strings: { gros: 'D2', mouche: 'A2' }, drones: ['gros', 'mouche'], len: lenIII, bpm: 66, notes: 'A4:' + (lenIII / B), vel: 0.52, pan: 0.4, speed: 0.85, cents: 5, wobble: 0.035, gain_db: pass >= 3 ? -9 : 0 });   // pass 3: see I
// the piano, pedal held two bars at a time: everything at once. The harmony changes what the held A is.
const IIIH = [['D', 'fifth'], ['F#m', 'third'], ['Bm7', 'seventh'], ['A', 'root'], ['G', 'ninth'], ['D', 'fifth']];
IIIH.forEach(([c, role], k) => {
  const tk = t + k * (lenIII / IIIH.length);
  pchord(tk, c, 0.34, lenIII / IIIH.length, 0.08);
  S.add({ t: tk + 2 * B, src: 'piano', note: 'A4', vel: 0.4, len: lenIII / IIIH.length - 2 * B });   // the piano's own A, against the hurdy-gurdy's
  S.mark(tk, `the held A is the ${role} (${c})`);
});
pedal.push([t, t + lenIII / 3 - 0.05], [t + lenIII / 3, t + 2 * lenIII / 3 - 0.05], [t + 2 * lenIII / 3, t + lenIII]);
sing(t + 2 * BAR, SONG.a, 'a a o a e a', 0.58); sing(t + 4 * BAR, SONG.b, 'o a a a o a', 0.6);
t += lenIII + BAR;

// ---- IV. A place where it is all right to miss
const IV0 = t; S.mark(t, 'IV. a place where it is all right to miss: the whole song');
const playSong = (t0, missChord, last) => {
  const order = ['a', 'b', 'c', 'd'];
  order.forEach((p, k) => {
    const tp = t0 + k * 2 * BAR;
    let notes = SONG[p], harm = HARM[p].slice();
    if (p === 'b') { notes = 'D4:1 E4:1 F#4:1 A4:1 Eb5:3 D5:1'; harm = ['G', missChord]; }       // the miss: E flat
    if (p === 'd' && last) { notes = 'D4:1 F#4:1 E4:2 E4:4'; harm = ['Em7', 'Dadd9']; }           // the end left open on E
    sing(tp, notes, p === 'b' ? 'a a o a a o' : 'a o a u a o', 0.66);
    harm.forEach((c, j) => { pchord(tp + j * BAR, c, 0.36, BAR, 0.02); pedal.push([tp + j * BAR, tp + (j + 1) * BAR - 0.05]);
      S.strum(tp + j * BAR, c === 'Dadd9' ? 'D' : c === 'Em7' ? 'Em' : c === 'Bm7' ? 'Bm' : c, { vel: 0.22, len: BAR, pan: -0.3, spread: 18 });
      S.stone(tp + j * BAR + 0.01, 'D3', { vel: 0.22 }); });
  });
};
// first time: the miss lands on A, as written; nothing is changed to hide it
playSong(t, 'A', false);
// pass 2: in pass 1 the hurdy-gurdy's drones (D and A) went on under the second time through, and the C minor that
// meets the miss sat on top of them: measured from the middle, the moment was rougher the second time (0.78) than the
// first (0.61), the opposite of the aim. The ground has to make room too: the drones stop before the second time.
S.add({ t, src: 'gurdy', tuning: 'D/G', strings: { gros: 'D2', mouche: 'A2' }, drones: ['gros', 'mouche'], len: (pass >= 2 ? 8 : 16) * BAR + 0.5, bpm: 66, notes: 'r:' + ((pass >= 2 ? 8 : 16) * BAR / B), vel: 0.4, pan: 0.4, speed: 0.85, melody: false });
S.mark(t + 2 * BAR + BAR, 'the miss: E flat, where C sharp was');
t += 8 * BAR;
// second time: the miss is kept, and the harmony turns to meet it (C minor, where E flat belongs), then slides down to B minor
S.mark(t, 'again: the miss kept, and met');
playSong(t, 'Cm', true);
S.add({ t, src: 'synth', patch: 'pad', chord: 'D', octave: 3, len: 2 * BAR, vel: 0.22 });
S.mark(t + 2 * BAR + BAR, 'the miss is the way through: C minor, then B minor');
S.mark(t + 6 * BAR + BAR, 'the last note left open, for whoever comes next');
S.add({ t: t + 6 * BAR + BAR, src: 'synth', patch: 'glass', note: 'E5', len: 4 * BAR, vel: 0.7, place: 'cave', amp: { a: 2.5, d: 4, s: 0.8, r: 8 } });
S.rain(t + 6 * BAR, t + 10 * BAR, [[t + 6 * BAR, 0], [t + 8 * BAR, 0.8], [t + 10 * BAR, 0]], { vel: 0.22, seed: 12 });
t += 8 * BAR;
const sc = S.write(`pass${pass}.score.json`, { tail: 3 * BAR + 4, gain_db: 0, note: 'Aim: the four paragraphs, sung.' });
sc.pedal = pedal; sc.patches = { tone: TONE };
require('fs').writeFileSync(`pass${pass}.score.json`, JSON.stringify(sc));
console.log('pass', pass, 'length', sc.length, 'events', sc.events.length, '| I', I0.toFixed(1), 'II', II0.toFixed(1), 'III', III0.toFixed(1), 'IV', IV0.toFixed(1));
