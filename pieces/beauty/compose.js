// "More Than Its Shape": four things I find beautiful, each stated first as its definition (plain, dry), then as the thing
// itself (in the hall). Aim, written before any note: the definition is a room for the thing; what is beautiful is more than its room
// and still sounds in it.
//   I.   Near-agreement: one tone; then two tones a hair apart, beating once a second, twice as slow, twice as slow again.
//   II.  Much from little: the piano's tempered chord (D A F# C, as partials 1 3 5 7 would be); then one low drone and its
//        harmonics drawn out above it as pure tones, 2 to 12; then the piano's C against the drone's own seventh (it should beat,
//        about 9 a second), and nature's seventh again (it should be still).
//   III. Fit: a tune alone; then the same tune at four speeds at once: water x2, string x1, piano /2, organ /4; they end together.
//   IV.  What remains: a cadence, dry and cut short; the same cadence left to the room; the two tones of I return and drift
//        back into agreement until the beat stops.
const { Score } = require('../lib.js');
const pass = +(process.argv[2] || 1);
const S = new Score('More Than Its Shape', 60), pedal = [];
const D2 = 73.416, cents = hz => 1200 * Math.log2((220 + hz) / 220);    // cents above A3 that beat at hz against it
const tone = (t, len, o = {}) => S.add({ t, src: 'synth', patch: 'sine', f0: 220, len, vel: o.vel ?? 0.32, pan: o.pan ?? 0, amp: { a: 2, d: 1, s: 1, r: o.r ?? 3 }, ...(o.bend ? { bend: o.bend } : {}), ...(o.dry ? { dry: true } : {}) });
let t = 0.5; const M = {};

// ---- I. Near-agreement
M.I = t; S.mark(t, 'I. near-agreement: the definition, one tone');
tone(t, 6, { dry: true, vel: 0.4 });
t += 9;
S.mark(t, 'the thing: two tones, a hair apart');
const b1 = cents(1), b2 = cents(0.5), b3 = cents(0.25);
tone(t, 46, { pan: -0.35 });
tone(t, 46, { pan: 0.35, bend: [[0, 0], [3, 0], [6, b1], [16, b1], [18, b2], [30, b2], [32, b3], [46, b3]] });
[[t + 6, 'A2'], [t + 18, 'E2'], [t + 32, 'D2']].forEach(([u, n]) => S.add({ t: u, src: 'piano', note: n, vel: 0.28, len: 8 }));
t += 50;

// ---- II. Much from little
M.II = t; S.mark(t, 'II. much from little: the definition, a tempered chord');
['D2', 'A3', 'F#4', 'C5'].forEach((n, k) => S.add({ t: t + k * 0.02, src: 'piano', note: n, vel: 0.5, len: 4, dry: true }));
t += 7;
S.mark(t, 'the thing: one drone, and the chord inside it');
const LEN2 = 46;
S.add({ t, src: 'gurdy', tuning: 'D/G', strings: { gros: 'D2' }, drones: ['gros'], len: LEN2, bpm: 60, notes: 'A4:46', melody: false, vel: 0.45, pan: 0, gain_db: -6 });
for (let n = 2; n <= 12; n++) {
  const u = t + 3 + (n - 2) * 2.2, vel = 0.3 * Math.pow(n, -0.35);
  if (n === 7 && pass < 2) { S.add({ t: u, src: 'synth', patch: 'sine', f0: D2 * 7, len: 30 - (u - t), vel, pan: 0.2, amp: { a: 1.5, d: 1, s: 1, r: 2 } });   // pass 1: nature's seventh, then away
                 S.add({ t: t + 38, src: 'synth', patch: 'sine', f0: D2 * 7, len: LEN2 - 38 - 1, vel, pan: 0.2, amp: { a: 2, d: 1, s: 1, r: 3 } }); continue; }
  S.add({ t: u, src: 'synth', patch: 'sine', f0: D2 * n, len: LEN2 - (u - t) - 1, vel, pan: (n % 2 ? 0.25 : -0.25) * (n / 12), amp: { a: 1.5, d: 1, s: 1, r: 3 } });
}
if (pass < 2) { S.mark(t + 32, "the definition meets the thing: the piano's C against the drone's seventh"); S.add({ t: t + 32, src: 'piano', note: 'C5', vel: 0.55, len: 5 }); S.mark(t + 38, "nature's seventh again"); }
else { S.mark(t + 32, "the definition meets the thing: the piano's C against nature's seventh"); S.add({ t: t + 32, src: 'piano', note: 'C5', vel: 0.4, len: 5 }); S.mark(t + 39, "the C fades; the seventh is still"); }   // pass 2: the seventh stays
t += LEN2 + 3;

// ---- III. Fit
const TUNE = [['F#4', 1], ['A4', 1], ['B4', 0.5], ['A4', 0.5], ['F#4', 1], ['E4', 1], ['D4', 0.5], ['E4', 0.5], ['D4', 2]];   // 8 beats
const oct = (n, k) => n.replace(/\d$/, d => +d + k), notes = (k, mul, rep) => Array(rep).fill(TUNE.map(([n, d]) => `${oct(n, k)}:${d}`).join(' ')).join(' ');
M.III = t; S.mark(t, 'III. fit: the definition, a tune alone');
S.add({ t, src: 'phrase', bpm: 80, notes: notes(0, 1, 1), vel: 0.75, pan: 0, ring: 0.5, dry: true });
t += 9;
S.mark(t, 'the thing: the same tune at four speeds');
let u = t; for (let r = 0; r < 8; r++) TUNE.forEach(([n, d]) => { S.drop(u, oct(n, 1), { vel: 0.55, pan: 0.45 }); u += d * 60 / 160; });
S.add({ t, src: 'phrase', bpm: 80, notes: notes(0, 1, 4), vel: 0.7, pan: 0.15, ring: 0.5 });
S.add({ t, src: 'phrase', inst: 'piano', bpm: 40, notes: notes(-1, 1, 2), vel: 0.45 });
S.add({ t, src: 'phrase', inst: 'synth', patch: 'organ', bpm: 20, notes: notes(-2, 1, 1), vel: 0.4, pan: -0.3 });
S.mark(t + 24, 'they end together');
['D2', 'D3', 'A3', 'D4'].forEach((n, k) => S.add({ t: t + 24 + k * 0.03, src: 'piano', note: n, vel: 0.4, len: 5 })); pedal.push([t + 24, t + 29]);
S.add({ t: t + 24, src: 'string', note: 'D3', vel: 0.5, len: 5, pan: 0.15 }); S.drop(t + 24, 'D6', { vel: 0.6, pan: 0.45 });
t += 31;

// ---- IV. What remains
M.IV = t; S.mark(t, 'IV. what remains: the definition, a cadence cut short');
const CAD = [['G2', 'G3', 'B3', 'D4'], ['A2', 'A3', 'C#4', 'E4'], ['D2', 'D3', 'F#3', 'A3', 'D4']];
CAD.forEach((c, k) => c.forEach((n, j) => S.add({ t: t + k + j * 0.01, src: 'piano', note: n, vel: 0.45, len: 0.8, dry: true })));
t += 5;
S.mark(t, 'the thing: the same cadence, left to the room');
CAD.forEach((c, k) => { c.forEach((n, j) => S.add({ t: t + 2 * k + j * 0.02, src: 'piano', note: n, vel: 0.45, len: k < 2 ? 2 : 8 })); pedal.push([t + 2 * k, t + 2 * k + (k < 2 ? 1.95 : 8)]); });
S.add({ t: t + 4, src: 'synth', patch: 'glass', note: 'A5', len: 8, vel: 0.35, place: 'cave', amp: { a: 2, d: 3, s: 0.8, r: 6 } });
t += 13;
S.mark(t, 'the two tones return, and agree');
tone(t, 26, { pan: -0.35, r: 6 });
tone(t, 26, { pan: 0.35, r: 6, bend: [[0, b2], [6, b2], [12, b3], [18, 0], [26, 0]] });
t += 26;
const sc = S.write(`pass${pass}.score.json`, { tail: pass < 3 ? 10 : 36, gain_db: 0, note: 'Aim: each beautiful thing after its definition; the definition as a room for it.' });
sc.pedal = pedal; require('fs').writeFileSync(`pass${pass}.score.json`, JSON.stringify(sc));
console.log('pass', pass, 'length', sc.length, 'events', sc.events.length, 'movements', JSON.stringify(Object.fromEntries(Object.entries(M).map(([k, v]) => [k, +v.toFixed(1)]))), 'beat cents', b1.toFixed(2), b2.toFixed(2), b3.toFixed(2));
