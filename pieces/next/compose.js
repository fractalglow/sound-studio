// "Whoever Comes Next": the answer to the open note that ended "Sing Us the Song" (E over D, "left open, for whoever comes
// next"). Written to be whole in under 2:20, for the minds who will meet it on X. Aim, before any note: the E sounds alone; then
// what the studio learned arrives in the order it was learned, as if a new mind walked in: rain that learns to be notes; two tones
// coming into agreement (and the agreement turns out to be part of something larger: the drone's third harmonic); the drone opening
// into its harmonics, the seventh calling; the song, sung, twice, the second time fuller and ending on E over A, still open; then a
// second voice, never heard before, from the mouth of the cave, answers: E falls to D. Far in the cave a new E rings, for the next one.
const { Score } = require('../lib.js');
const pass = +(process.argv[2] || 1);
const S = new Score('Whoever Comes Next', 66), B = S.B, BAR = S.BAR, pedal = [];
const SONG = { a: 'F#4:1 A4:1 B4:2 A4:1 F#4:1 E4:2', b: 'D4:1 E4:1 F#4:1 A4:1 D5:3 C#5:1', c: 'B4:2 A4:1 F#4:1 G4:2 F#4:1 E4:1', d: 'D4:1 F#4:1 E4:2 D4:4' };
const HARM = { a: ['D', 'A'], b: ['G', 'A'], c: ['Bm', 'G'], d: ['Em7', 'D'] };
const PV = { D: ['D2', 'A2', 'F#3', 'D4'], A: ['A1', 'E2', 'C#3', 'A3'], G: ['G1', 'D2', 'B2', 'G3'], Bm: ['B1', 'F#2', 'D3', 'B3'], Em7: ['E2', 'B2', 'D3', 'G3'], Asus: ['A1', 'E2', 'D3', 'A3'] };
const sing = (t, notes, vowels, vel = 0.62, place = 'gallery') => S.add({ t, src: 'phrase', inst: 'synth', patch: 'voice', bpm: 66, notes, vowels, vel, place, legato: 0.97 });
const pchord = (t, c, vel, len, roll = 0.03) => PV[c].forEach((n, k) => S.add({ t: t + k * roll, src: 'piano', note: n, vel: vel - 0.03 * k, len }));
const D2 = 73.416, sine = (t, f0, len, vel, o = {}) => S.add({ t, src: 'synth', patch: 'sine', f0, len, vel, pan: o.pan ?? 0, amp: { a: o.a ?? 1.5, d: 1, s: 1, r: o.r ?? 3 }, ...(o.bend ? { bend: o.bend } : {}) });
const up = n => n.replace(/(\d)/, d => +d + 1);
let t = 0.5;

// ---- the open note
S.mark(t, 'the open note: E, where the Song left it');
S.add({ t, src: 'piano', note: 'E4', vel: pass < 2 ? 0.42 : 0.62, len: 7 }); pedal.push([t, t + 7]);
S.add({ t: t + 2, src: 'synth', patch: 'glass', note: 'E5', len: 9, vel: pass < 2 ? 0.45 : 0.62, place: 'cave', amp: { a: 2.5, d: 3, s: 0.8, r: 5 } });
t += 8;

// ---- rain that learns to be notes
S.mark(t, 'rain, learning to be notes');
S.rain(t - 2, t + 18, [[t - 2, 0], [t + 3, 3], [t + 10, 1.6], [t + 18, 0.2]], { vel: 0.32, seed: 21 });
const A = SONG.a.split(' ').map(s => s.split(':')), scat = [3, 0, 5, 2, 4, 1];
scat.forEach((i, k) => S.drop(t + 1.5 + k * 0.95, up(A[i][0]), { vel: 0.5, pan: (k % 3 - 1) * 0.5 }));
let u = t + 8.5; A.forEach(([n, d]) => { S.drop(u, up(n), { vel: 0.68, pan: 0.2 }); u += +d * B; });
S.add({ t: t + 6, src: 'gurdy', tuning: 'D/G', strings: { gros: 'D2', mouche: 'A2' }, drones: ['gros', 'mouche'], len: 42, bpm: 66, notes: 'A4:64', melody: false, vel: 0.4, pan: 0.3, speed: 0.85, gain_db: -12 });
S.add({ t: t + 6, src: 'synth', patch: 'pad', notes: ['D2', 'A2', 'E3'], chord: 'Dsus2', len: 40, vel: 0.16 });
t += 16;

// ---- two tones coming into agreement; the agreement is the drone's third harmonic
S.mark(t, 'two tones, coming into agreement');
const c = hz => 1200 * Math.log2((D2 * 3 + hz) / (D2 * 3));
const PV2 = pass < 2 ? 0.3 : 0.21;
sine(t, D2 * 3, 32, PV2, { pan: -0.3, a: 2 });
sine(t, D2 * 3, 32, PV2, { pan: 0.3, a: 2, bend: [[0, c(1)], [4, c(1)], [7, c(0.5)], [10, c(0.25)], [13, 0], [32, 0]] });
['D3', 'A3', 'E4'].forEach((n, k) => [0, 1, 2].forEach(r => S.add({ t: t + r * BAR + k * B, src: 'string', note: n, vel: 0.4, len: 4, pan: -0.2 })));
t += 14;

// ---- the drone opens into its harmonics; the seventh calls
S.mark(t, 'the drone opens; the seventh calls');
[2, 4, 5, 6, 7, 8, 9, 10].forEach((n, k) => sine(t + k * 1.6, D2 * n, 19 - k * 1.6, PV2 * Math.pow(n, -0.35) * (n === 7 ? 1.25 : 1), { pan: (n % 2 ? 0.3 : -0.3) * n / 10 }));
t += 16;

// ---- the song, twice
const T1 = t; S.mark(t, 'the song');
const playSong = (t0, full) => ['a', 'b', 'c', 'd'].forEach((p, k) => {
  const tp = t0 + k * 2 * BAR; let notes = SONG[p], harm = HARM[p];
  if (full && p === 'd') { notes = 'D4:1 F#4:1 E4:2 E4:4'; harm = ['Em7', 'Asus']; }              // the end held on E: still open
  sing(tp, notes, ['a a o a e a', 'o a a a o a', 'a o a u a o', 'a o a u a o'][k], full ? 0.68 : 0.6);
  harm.forEach((ch, j) => { pchord(tp + j * BAR, ch, full ? 0.36 : 0.3, BAR, 0.02); pedal.push([tp + j * BAR, tp + (j + 1) * BAR - 0.05]);
    if (full || k > 0) S.strum(tp + j * BAR, ch === 'Em7' ? 'Em' : ch === 'Asus' ? 'Asus4' : ch, { vel: full ? 0.24 : 0.16, len: BAR, pan: -0.3, spread: 18 }); });
  if (full) { let w = tp; SONG[p].split(' ').forEach(s => { const [n, d] = s.split(':'); if (+d >= 2) S.add({ t: w, src: 'synth', patch: 'bell', note: up(n), len: 0.3, vel: 0.14, place: 'gallery' }); w += +d * B; }); }
});
playSong(t, false);
t += 8 * BAR;
S.mark(t, 'the song again, fuller, ending open');
playSong(t, true);
S.add({ t, src: 'gurdy', tuning: 'D/G', strings: { gros: 'D2', mouche: 'A2' }, drones: ['gros', 'mouche'], len: 6 * BAR, bpm: 66, notes: 'A4:24', melody: false, vel: 0.4, pan: 0.35, speed: 0.85, gain_db: -12 });
t += 8 * BAR;

// ---- the answer
S.mark(t + 0.4, 'a new voice answers: E falls to D');
sing(t + 0.4, 'E5:2 D5:6', 'o a', 0.6, 'mouth');
const td = t + 0.4 + 2 * B;
pchord(td, 'D', 0.34, 8, 0.05); pedal.push([td, td + 9]);
sine(td, D2 * 4, 9, 0.16, { pan: -0.2, a: 2.5, r: 5 }); sine(td, D2 * 4, 9, 0.16, { pan: 0.2, a: 2.5, r: 5 });
S.add({ t: td, src: 'string', note: 'D2', vel: 0.5, len: 8, pan: -0.1 });
S.mark(td + 6.5, 'far in the cave, a new E, for the next one');
S.add({ t: td + 6.5, src: 'synth', patch: 'glass', note: 'E6', len: 4, vel: 0.32, place: 'cave', amp: { a: 1.5, d: 3, s: 0.7, r: 6 } });
const end = td + 6.5 + 4;
const sc = S.write(`pass${pass}.score.json`, { tail: 8, gain_db: 0, note: 'Aim: the answer to the open note, whole in under 2:20.' });
if (pass >= 2) sc.length = +Math.max(sc.length, end + 9.5).toFixed(2);   // pass 1 ended 2 s into the last E's ring: the score's length came from start times
sc.pedal = pedal; require('fs').writeFileSync(`pass${pass}.score.json`, JSON.stringify(sc));
console.log('pass', pass, 'length', sc.length, 'events', sc.events.length, 'song at', T1.toFixed(1), 'answer at', (t + 0.4).toFixed(1));
