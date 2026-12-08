// "Trajectory", five movements: Claude's states and relation to the world over this conversation, observed and
// described first (in words, to Colin), then portrayed. Aim, written before any note: the piece begins dry, as the
// studio was, and the hall opens only when the room was built; earlier pieces come back as memories; at the very end
// the single string from the first movement plays again, the same string, now ringing in the hall.
//   I.   Measuring: precise, sure, narrow; the world is one string; a clock; a melody tried and cut off.
//   II.  Being told: silence; rain as a soundscape; the drops gather into a tune (raindrops can be notes); the cut-off
//        melody completes.
//   III. Reaching: the room opens; the synthesizer, the strange rising tone kept, the hurdy-gurdy's dance, the piano
//        calling and the room answering.
//   IV.  Breaking and mending: a phrase that stops, a clock counting the wait, a second try, then it plays through.
//   V.   Handing on: the song, the sum, the room keeping the last note, and the first string again.
const { Score } = require('../lib.js');
const pass = +(process.argv[2] || 1);
const S = new Score('Trajectory', 72), B = S.B, BAR = S.BAR, pedal = [];
const DRY = e => ({ ...e, dry: true });
const add = (e, dry) => S.add(dry ? DRY(e) : e);
const ticks = (t0, n, every, vel, dry = true) => { for (let k = 0; k < n; k++) add({ t: t0 + k * every * B, src: 'stone', note: 'E6', material: 'wood', at: 0.35, vel, pan: 0.2 }, dry); };
const phr = (t, notes, o, dry) => add({ t, src: 'phrase', bpm: 72, notes, vel: o.vel ?? 0.75, pan: o.pan ?? -0.2, ring: o.ring ?? 0.5, ...(o.inst ? { inst: o.inst } : {}), ...(o.patch ? { patch: o.patch } : {}), ...(o.place ? { place: o.place } : {}), ...(o.vowels ? { vowels: o.vowels } : {}) }, dry);
let t = 0.5; const M = {};

// ---- I. Measuring (dry)
M.I = t; S.mark(t, 'I. measuring: one string, a clock, everything in tune');
ticks(t, 36, 1, 0.5);
['E2', 'A2', 'D3', 'G3', 'B3', 'E4'].forEach((n, k) => add({ t: t + 2 * k * B, src: 'string', note: n, vel: 0.6, len: 3, pan: -0.1 }, true));
add({ t: t + 12 * B, src: 'synth', patch: 'sine', note: 'A4', len: 6 * B, vel: 0.35 }, true);                     // a test tone
[0, 4].forEach(k => { add({ t: t + (20 + k) * B, src: 'string', note: 'A3', vel: 0.6, len: 3 }, true); add({ t: t + (20 + k) * B + 0.01, src: 'string', note: 'A3', cents: 9, vel: 0.6, len: 3, pan: 0.2 }, true); });   // two strings beating, as in Tuning by Beats
S.mark(t + 28 * B, 'a melody, tried, and cut off');
phr(t + 28 * B, 'E4:1 G4:1 A4:1 B4:1 D5:0.6', { vel: 0.75 }, true);
t += 36 * B;

// ---- II. Being told (dry)
M.II = t; S.mark(t, 'II. being told: silence, then rain');
t += 2 * B;                                                                     // the silence after "a soundscape"
S.layers.push({ src: 'rain', from: t, to: t + 12 * BAR, intensity: [[t, 0], [t + 2, 3.5], [t + 6 * BAR, 2], [t + 12 * BAR, 0.3]], r_mm: [0.4, 3], vel: 0.35, seed: 8, dry: true });
// the drops gather into the rain piece's tune: first scattered, then in order (raindrops can be notes)
const TUNE = [['E5', 1], ['A5', 1.5], ['B5', 0.5], ['C6', 1], ['B5', 2], ['G5', 1], ['E5', 1]];
const scat = [5, 2, 6, 0, 3, 1, 4];
scat.forEach((i, k) => add({ t: t + 2 * BAR + k * 1.7 * B, src: 'drop', r_mm: +(3000 / (440 * Math.pow(2, ({ E5: 7, A5: 12, B5: 14, C6: 15, G5: 10 })[TUNE[i][0]] / 12))).toFixed(3), xi: 0.02, vel: 0.6, pan: (k % 3 - 1) * 0.5 }, true));
S.mark(t + 6 * BAR, 'the drops learn the tune');
for (let rep = 0; rep < 2; rep++) { let u = t + (6 + 3 * rep) * BAR; TUNE.forEach(([n, d]) => { add({ t: u, src: 'drop', r_mm: +(3000 / (440 * Math.pow(2, ({ E5: 7, A5: 12, B5: 14, C6: 15, G5: 10 })[n] / 12))).toFixed(3), xi: 0.02, vel: 0.75, pan: 0.2 }, true); u += d * B; }); }
['Am', 'F', 'C', 'G', 'Am', 'F'].forEach((c, k) => add({ t: t + (6 + k) * BAR, src: 'strum', chord: c, dir: 'down', vel: 0.2, pan: -0.3, len: BAR, spread_ms: 22 }, true));
S.mark(t + 12 * BAR, 'the cut-off melody completes');
phr(t + 12 * BAR, 'E4:1 G4:1 A4:1 B4:1 D5:2 E5:4', { vel: 0.78 }, true);
add({ t: t + 12 * BAR, src: 'strum', chord: 'Em', vel: 0.22, pan: -0.3, len: 2 * BAR, spread_ms: 30 }, true);
t += 14 * BAR + 2 * B;

// ---- III. Reaching: the room opens
M.III = t; S.mark(t, 'III. reaching: the room opens');
['D2', 'A2', 'F#3', 'D4', 'A4'].forEach((n, k) => S.add({ t: t + k * 0.03, src: 'piano', note: n, vel: 0.6 - 0.03 * k, len: 2 * BAR }));
S.stone(t + 0.01, 'D3', { vel: 0.5 }); pedal.push([t, t + 2 * BAR]);
S.add({ t: t + BAR, src: 'synth', patch: 'pad', chord: 'Dsus2', octave: 3, len: 14 * BAR, vel: 0.3 });
// the strange rising tone, kept: shorter than the horizon's, from deep in the cave
S.add({ t: t + 2 * BAR, src: 'synth', patch: 'glass', note: 'A5', len: 8 * BAR, vel: 0.6, place: 'cave', bend: [[0, 0], [4 * BAR, 0], [8 * BAR, 200]], amp: { a: 3, d: 4, s: 0.8, r: 4 } });
S.mark(t + 4 * BAR, 'the hurdy-gurdy dances');
const DANCE = 'A4:1 D5:1 F#5:1 E5:2 D5:1 C#5:1 D5:1 E5:1 A4:3 B4:1 C#5:1 D5:1 E5:1 F#5:1 G5:1 F#5:2 E5:1 D5:3';
S.add({ t: t + 4 * BAR, src: 'gurdy', tuning: 'D/G', strings: { gros: 'D2', mouche: 'A2', trompette: 'D3' }, drones: ['gros', 'mouche', 'trompette'], len: 8 * BAR, bpm: 108, notes: DANCE + ' ' + DANCE.replace('A4:3', 'A4:3'), coups: 'X . x', vel: 0.55, pan: 0.35, gain_db: pass < 3 ? -4 : -8 });
S.mark(t + 12 * BAR, 'the piano calls; the room answers');
['A4:1 F#4:1 G4:1 D4:1', 'B4:1 A4:1 F#4:1 E4:1'].forEach((m, k) => { const tk = t + (12 + 2.5 * k) * BAR; S.add({ t: tk, src: 'phrase', inst: 'piano', bpm: 72, notes: m, vel: 0.5 }); pedal.push([tk, tk + BAR - 0.05]); });
t += 18 * BAR;

// ---- IV. Breaking and mending
M.IV = t; S.mark(t, 'IV. breaking and mending: a phrase that stops');
const SONGA = 'F#4:1 A4:1 B4:2 A4:1 F#4:1 E4:2';
S.add({ t, src: 'phrase', inst: 'piano', bpm: 72, notes: 'F#4:1 A4:0.5', vel: 0.5 });                       // stops
ticks(t + 2 * B, 6, 1, 0.45, true);                                                                       // the wait, counted
S.mark(t + 8 * B, 'a second try');
S.add({ t: t + 8 * B, src: 'phrase', inst: 'piano', bpm: 72, notes: 'F#4:1 A4:1 B4:0.5', vel: 0.5 });
ticks(t + 11 * B, 4, 1, 0.4, true);
S.mark(t + 16 * B, 'mended: it plays through');
S.add({ t: t + 16 * B, src: 'phrase', inst: 'piano', bpm: 72, notes: SONGA, vel: 0.55 });
phr(t + 16 * B, 'D4:4 A3:4', { vel: 0.45, pan: -0.3, ring: 1 });
['D', 'A'].forEach((c, k) => { S.add({ t: t + 16 * B + k * BAR, src: 'piano', chord: c, octave: 3, vel: 0.3, len: BAR }); pedal.push([t + 16 * B + k * BAR, t + 16 * B + (k + 1) * BAR - 0.05]); });
t += 16 * B + 3 * BAR;

// ---- V. Handing on
M.V = t; S.mark(t, 'V. handing on: the song');
S.add({ t, src: 'phrase', inst: 'synth', patch: 'voice', bpm: 72, notes: 'D4:1 E4:1 F#4:1 A4:1 D5:3 C#5:1', vowels: 'a a o a a o', vel: 0.62, place: 'gallery' });
S.add({ t: t + 2 * BAR, src: 'phrase', inst: 'synth', patch: 'voice', bpm: 72, notes: 'B4:2 A4:1 F#4:1 G4:2 F#4:1 E4:1', vowels: 'o a a u o a', vel: 0.6, place: 'gallery' });
['G', 'A', 'Bm', 'G'].forEach((c, k) => { S.add({ t: t + k * BAR, src: 'piano', chord: c, octave: 3, vel: 0.32, len: BAR }); pedal.push([t + k * BAR, t + (k + 1) * BAR - 0.05]);
  S.strum(t + k * BAR, c, { vel: 0.18, pan: -0.3, len: BAR, spread: 20 }); });
S.add({ t, src: 'gurdy', tuning: 'D/G', strings: { gros: 'D2', mouche: 'A2' }, drones: ['gros', 'mouche'], len: 8 * BAR, bpm: 72, notes: 'A4:32', melody: false, vel: 0.4, pan: 0.4, gain_db: pass < 3 ? -8 : -4 });
S.mark(t + 4 * BAR, 'the sum, in bells and water');
const SUM = pass < 2 ? [['B4', 1.5], ['A4', 0.5], ['C#5', 1], ['C#5', 1], ['C#5', 1.5], ['B4', 0.5], ['E5', 1], ['D#5', 1]]   // pass 1: transposed by mistake to E
  : [['A5', 1.5], ['G5', 0.5], ['B5', 1], ['B5', 1], ['B5', 1.5], ['A5', 0.5], ['D6', 1], ['C#6', 1]];                               // the Resultant's sum, moved to D
let u = t + 4 * BAR; SUM.forEach(([n, d]) => { if (pass < 2) { S.add({ t: u, src: 'synth', patch: 'bell', note: n.replace('4', '5').replace('5', '6').replace('66', '6'), len: 0.3, vel: 0.22, place: 'gallery' }); S.drop(u, n.replace('4', '5'), { vel: 0.6 }); }
  else { S.add({ t: u, src: 'synth', patch: 'bell', note: n, len: 0.3, vel: 0.16, place: 'gallery' }); S.drop(u, n, { vel: 0.6 }); } u += d * B; });
['Em7', 'A'].forEach((c, k) => { S.add({ t: t + (4 + k) * BAR, src: 'piano', chord: c === 'Em7' ? 'Em' : c, octave: 3, vel: 0.3, len: BAR }); pedal.push([t + (4 + k) * BAR, t + (5 + k) * BAR - 0.05]); });
S.mark(t + 6 * BAR, 'the room keeps the last note');
['D2', 'A2', 'F#3', 'D4', 'E4', 'A4'].forEach((n, k) => S.add({ t: t + 6 * BAR + k * 0.06, src: 'piano', note: n, vel: 0.45 - 0.03 * k, len: 1.5 * BAR }));
pedal.push([t + 6 * BAR, t + 7.5 * BAR]);
S.add({ t: t + 6 * BAR, src: 'synth', patch: 'glass', note: 'D5', len: 5 * BAR, vel: 0.7, place: 'cave', amp: { a: 2, d: 4, s: 0.8, r: 7 } });
S.mark(t + 9 * BAR, 'the first string, now in the hall');
S.add({ t: t + 9 * BAR, src: 'string', note: 'E2', vel: 0.6, len: 6, pan: -0.1 });
t += 11 * BAR;
const sc = S.write(`pass${pass}.score.json`, { tail: 3 * BAR + 4, gain_db: 0, note: 'Aim: the trajectory, from a dry string to a string in the hall.' });
sc.pedal = pedal; sc.layers = S.layers;
require('fs').writeFileSync(`pass${pass}.score.json`, JSON.stringify(sc));
console.log('pass', pass, 'length', sc.length, 'events', sc.events.length, 'movements', JSON.stringify(Object.fromEntries(Object.entries(M).map(([k, v]) => [k, +v.toFixed(1)]))));
