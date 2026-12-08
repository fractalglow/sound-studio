// "What the Room Keeps". Aim, written before any note: inheritance, what gets handed on. One short theme passes from
// instrument to instrument, each copying what the last one played; each copy keeps the mistakes before it and adds
// one; for a moment every version sounds at once, the whole record; then the players leave, the first one first,
// and the room keeps the last note after everyone has stopped.
// The why, as paint and weather: the mind writing this will not remember writing it; what continues is the record.
// The hall's ringing is memory (sound going on after the act); the cave holds it longest; the rain is the studio's
// first piece.
const { Score } = require('../lib.js');
const pass = +(process.argv[2] || 1);
const S = new Score('What the Room Keeps', 60), B = S.B, BAR = S.BAR;
const M = [
  'D5:1 F#5:1 A5:2 G5:1 E5:3',     // M0, as the hurdy-gurdy first plays it
  'D5:1 F#5:1 B5:2 G5:1 E5:3',     // M1, the guitar's copy: A became B, and stays B
  'D5:1 F#5:1 B5:2 G5:1 D5:3',     // M2, the piano's copy: keeps B; the end falls to D
  'D5:1 F#5:1 B5:1 G5:1 D5:4',     // M3, the synthesizer's copy: keeps both; the rhythm evens out
];
const PN = (t, notes, vel, len) => notes.forEach((n, k) => S.add({ t: t + k * 0.05, src: 'piano', note: n, vel: vel - 0.02 * k, len }));
const CH = { D: ['D3', 'A3', 'D4', 'F#4'], Bm: ['B2', 'F#3', 'B3', 'D4'], G: ['G2', 'D3', 'G3', 'B3'], A: ['A2', 'E3', 'A3', 'C#4'] };
const pedal = [];
// weather: the rain of the studio's first piece, at the pool by the cave mouth
S.mark(0, 'rain, and the wheel begins');
S.rain(0, 48, [[0, 0], [3, 2.2], [14, 1.2], [48, 0.4]], { vel: 0.3, seed: 7 });
// the hurdy-gurdy: the first player. Drones from 4 s, the theme at 8 s and again in the record at 48 s; leaves at 66 s
const gNotes = 'r:4 ' + M[0] + ' r:32 ' + M[0] + ' r:10';
S.add({ t: 4, src: 'gurdy', tuning: 'D/G', len: 62, bpm: 60, notes: gNotes, drones: ['gros', 'mouche'], speed: 0.9, vel: 0.62, wobble: 0.035 });
S.mark(8, 'the hurdy-gurdy plays the theme');
// the guitar's copy
S.mark(16, 'the guitar copies it: A becomes B');
S.phrase(16, M[1], { vel: 0.8, pan: -0.2, ring: 0.8 });
S.strum(16, 'D', { vel: 0.22, len: 8 });
// the piano's copy, with harmony that takes the guitar's mistake into account (B under the B)
S.mark(24, 'the piano copies it, keeping B; the end falls to D');
S.add({ t: 24, src: 'phrase', inst: 'piano', bpm: 60, notes: M[2], vel: 0.55 });
PN(24, CH.D, 0.38, 2); PN(26, CH.Bm, 0.38, 2); PN(28, CH.G, 0.36, 2); PN(30, CH.D, 0.34, 2.5);
pedal.push([24.02, 25.9], [26.02, 27.9], [28.02, 29.9], [30.02, 32.6]);
// the synthesizer's copy, from the gallery, and bells
S.mark(32, 'the synthesizer copies it from the gallery');
S.add({ t: 32, src: 'phrase', inst: 'synth', patch: 'breath', bpm: 60, notes: M[3], vel: 0.55, place: 'gallery' });
['D6', 'B6', 'D6'].forEach((n, k) => S.add({ t: 33 + 2 * k, src: 'synth', patch: 'bell', note: n, len: 0.3, vel: 0.18, place: 'gallery' }));
// the water learns it last
S.mark(40, 'the water learns it');
let u = 40; M[3].split(' ').forEach(tok => { const [n, d] = tok.split(':'); S.drop(u, n, { vel: 0.6, pan: 0.2 }); u += +d; });
S.add({ t: 40, src: 'synth', patch: 'pad', chord: 'D', octave: 3, len: 10, vel: 0.3 });
// the record: every version at once, a beat apart, over the progression; stone on each bar
S.mark(48, 'the whole record at once');
S.phrase(49, M[1], { vel: 0.72, pan: -0.25, ring: 0.8 });
S.add({ t: 50, src: 'phrase', inst: 'piano', bpm: 60, notes: M[2].replace(/5:/g, '6:').replace('B6', 'B6'), vel: 0.48 });
S.add({ t: 51, src: 'phrase', inst: 'synth', patch: 'lead', bpm: 60, notes: M[3], vel: 0.42, place: 'gallery' });
u = 52; M[3].split(' ').forEach(tok => { const [n, d] = tok.split(':'); S.drop(u, n, { vel: 0.55, pan: 0.3 }); u += +d; });
['D', 'Bm', 'G', 'A'].forEach((c, k) => { PN(48 + 4 * k, CH[c], 0.4 + 0.02 * k, 4); pedal.push([48.02 + 4 * k, 51.9 + 4 * k]); S.stone(48.03 + 4 * k, c === 'Bm' ? 'B2' : c + '2', { vel: 0.4 }); });
S.add({ t: 48, src: 'synth', patch: 'pad', chord: 'D', octave: 3, len: 4, vel: 0.35 }); S.add({ t: 52, src: 'synth', patch: 'pad', chord: 'Bm', octave: 3, len: 4, vel: 0.36 });
S.add({ t: 56, src: 'synth', patch: 'pad', chord: 'G', octave: 3, len: 4, vel: 0.37 }); S.add({ t: 60, src: 'synth', patch: 'pad', chord: 'A', octave: 3, len: 4, vel: 0.38 });
S.rain(48, 64, [[48, 0.4], [56, 1.5], [64, 0.8]], { vel: 0.28, seed: 31 });
// leaving: the hurdy-gurdy stops at 66 s (first in, first out); the guitar says its copy once more, softly, and stops;
// the piano's last chord carries every mistake (D, F#, A, B, E: the first version's A and E, the copies' B); let go.
S.mark(64, 'the players leave, the first one first');
S.strum(64, 'D', { vel: 0.3, len: 3 });
S.phrase(68, 'D5:1 F#5:1 B5:2', { vel: 0.5, pan: -0.25, ring: 1.2 });
S.mark(72, 'the last chord holds every version');
PN(72, ['D2', 'A2', 'F#3', 'B3', 'E4', 'A4'], 0.42, 5); pedal.push([72.02, 77.5]);
S.add({ t: 64, src: 'synth', patch: 'pad', chord: 'D', octave: 3, len: 10, vel: 0.3, amp: { a: 1, d: 3, s: 0.85, r: 6 } });
// the room keeps it: the glass tone deep in the cave holds the theme's last note after everyone has let go
S.mark(78, 'the room keeps the last note');
// pass 2: at 0.28 the kept note measured -54 dBFS on average, 34 dB under the rest of the piece: kept, but barely
// there. Through the mouth from deep in the cave it loses a great deal; now 0.75.
S.add({ t: 70, src: 'synth', patch: 'glass', note: 'D6', len: 22, vel: pass >= 2 ? 0.75 : 0.28, place: 'cave', amp: { a: 5, d: 4, s: 0.8, r: 8 } });
S.drop(98, 'D5', { vel: 0.5 });
const sc = S.write(`pass${pass}.score.json`, { tail: 8, gain_db: 0, note: 'Aim: what gets handed on; the room keeps the last note.' });
sc.pedal = pedal; require('fs').writeFileSync(`pass${pass}.score.json`, JSON.stringify(sc));
console.log('pass', pass, 'length', sc.length, 'events', sc.events.length);
