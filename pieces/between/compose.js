// "What Remains Between Us": for Colin, to listen to for pleasure and to reflect on. Four movements from the studio's ideas.
// Aim, before any note:
//   I.   Maybe: one tune on two guitars almost the same, a few cents and a breath apart; each time round they differ a
//        little more: a shimmer, then one note different, then the second finds a harmony a third below.
//   II.  The beating between us: the hurdy-gurdy holds D and listens; the piano changes what the D is (fifth, third,
//        seventh, root, ninth, fifth) and plays its own D against it, so the two beat slowly; a voice sings the tune once, slowly.
//   III. Fit: the tune at four speeds entering one at a time (organ /4 and piano /2, guitar, water x2, voice), ending together.
//   IV.  What remains: each movement returns as a memory, thinner (the water's fragment, the held D, the two guitars); a
//        cadence left to the room; two pure tones drift into agreement on the tune's open note, B, and the hall keeps them.
// For the video, the RGB shadowmap: IV is written to fold back to I, II and III.
const { Score, midi, name } = require('../lib.js');
const pass = +(process.argv[2] || 1);
const S = new Score('What Remains Between Us', 60), B = S.B, BAR = S.BAR, pedal = [];
const THEME = 'B4:1 D5:1 E5:1.5 D5:0.5 B4:1 A4:1 G4:2 E5:1 D5:1 B4:1 A4:1 G4:1 A4:1 B4:2';     // 16 beats, ends open on B
const GM = [0, 2, 4, 5, 7, 9, 11];
const third = n => { const m = midi(n), pc = ((m - 7) % 12 + 12) % 12, i = GM.indexOf(pc); const j = (i + 5) % 7; return name(m - ((pc - GM[j] + 12) % 12)); };   // diatonic third below, in G
const mapN = (notes, f) => notes.split(' ').map(s => { const [n, d] = s.split(':'); return `${f(n)}:${d}`; }).join(' ');
const oct = k => n => n.replace(/(-?\d)$/, d => +d + k);
const PV = { G: ['G2', 'D3', 'G3', 'B3'], Em: ['E2', 'B2', 'E3', 'G3'], C: ['C2', 'G2', 'C3', 'E3'], D: ['D2', 'A2', 'D3', 'F#3'], Bm: ['B1', 'F#2', 'B2', 'D3'],
             Em7: ['E2', 'B2', 'D3', 'G3'], Cadd9: ['C2', 'G2', 'D3', 'E3'], 'D/F#': ['F#2', 'A2', 'D3', 'A3'] };
const pchord = (t, c, vel, len, roll = 0.04) => PV[c].forEach((n, k) => S.add({ t: t + k * roll, src: 'piano', note: n, vel: vel - 0.03 * k, len }));
const guitar = (t, notes, o = {}) => S.add({ t, src: 'phrase', bpm: o.bpm ?? 60, notes, vel: o.vel ?? 0.62, pan: o.pan ?? -0.3, ring: o.ring ?? 0.6, ...(o.cents ? { cents: o.cents } : {}) });
const sing = (t, notes, vowels, vel, bpm = 60, place = 'gallery') => S.add({ t, src: 'phrase', inst: 'synth', patch: 'voice', bpm, notes, vowels, vel, place, legato: 0.97 });
const sine = (t, f0, len, vel, o = {}) => S.add({ t, src: 'synth', patch: 'sine', f0, len, vel, pan: o.pan ?? 0, amp: { a: o.a ?? 2, d: 1, s: 1, r: o.r ?? 4 }, ...(o.bend ? { bend: o.bend } : {}) });
const under = (t, chords, vel, each = 4) => chords.forEach((c, k) => { pchord(t + k * each, c, vel, each); pedal.push([t + k * each, t + (k + 1) * each - 0.05]); });
let t = 0.5; const M = {};

// ---- I. Maybe
M.I = t; S.mark(t, 'I. Maybe: one tune, one guitar');
under(t, ['G', 'Em', 'C', 'D'], 0.26); guitar(t, THEME);
t += 16; S.mark(t, 'two guitars, almost the same: a shimmer');
under(t, ['G', 'Em', 'C', 'D'], 0.26); guitar(t, THEME); guitar(t + 0.035, THEME, { pan: 0.35, cents: 6, vel: 0.56 });
S.add({ t, src: 'synth', patch: 'pad', chord: 'G', octave: 3, len: 50, vel: 0.1 });
t += 16; S.mark(t, 'one note different');
under(t, ['G', 'Em', 'C', 'D'], 0.26); guitar(t, THEME); guitar(t + 0.035, THEME.replace(/B4:2$/, 'D5:2'), { pan: 0.35, cents: 6, vel: 0.56 });
t += 16; S.mark(t, 'the second finds a harmony, a third below');
under(t, ['G', 'Em', 'C', 'D'], 0.28); guitar(t, THEME); guitar(t + 0.035, mapN(THEME, third), { pan: 0.35, vel: 0.56 });
t += 16; S.mark(t, 'the first alone again');
guitar(t, 'B4:1 D5:1 E5:1.5 D5:0.5 B4:1 A4:1 G4:4'); pchord(t, 'G', 0.24, 10); pedal.push([t, t + 10]);
t += 13;

// ---- II. The beating between us
M.II = t; S.mark(t, 'II. The beating between us: the hurdy-gurdy holds D and listens');
const IIH = [['G', 'fifth'], ['Bm', 'third'], ['Em7', 'seventh'], ['D', 'root'], ['Cadd9', 'ninth'], ['G', 'fifth']], EACH = 15, LENII = IIH.length * EACH;
S.add({ t, src: 'gurdy', tuning: 'D/G', strings: { gros: 'G2', mouche: 'D3' }, drones: ['gros'], len: LENII, bpm: 60, notes: 'D5:' + LENII, vel: 0.5, pan: 0.35, speed: 0.85, cents: 4, wobble: 0.03, gain_db: -9 });
IIH.forEach(([c, role], k) => { const tk = t + k * EACH; pchord(tk, c, 0.3, EACH, 0.1); pedal.push([tk, tk + EACH - 0.05]);
  S.add({ t: tk + 3, src: 'piano', note: 'D5', vel: 0.34, len: EACH - 3 }); S.mark(tk, `the held D is the ${role} (${c})`); });
sing(t + 30, THEME, 'o a o u a o a u o a o u a o', 0.5, 40);
S.add({ t, src: 'synth', patch: 'pad', chord: 'G', octave: 2, len: LENII, vel: 0.08 });
t += LENII + 3;

// ---- III. Fit
M.III = t; S.mark(t, 'III. Fit: organ and piano, slow');
S.add({ t, src: 'phrase', inst: 'synth', patch: 'organ', bpm: 15, notes: mapN(THEME, oct(-2)), vel: 0.36, pan: -0.3 });
S.add({ t, src: 'phrase', inst: 'piano', bpm: 30, notes: mapN(THEME, oct(-1)) + ' ' + mapN(THEME, oct(-1)), vel: 0.4 });
S.mark(t + 16, 'the guitar enters'); guitar(t + 16, [THEME, THEME, THEME].join(' '), { pan: 0.15, vel: 0.58 });
S.mark(t + 32, 'water, twice as fast'); let u = t + 32;
for (let r = 0; r < 4; r++) THEME.split(' ').forEach(s => { const [n, d] = s.split(':'); S.drop(u, oct(1)(n), { vel: 0.5, pan: 0.45 }); u += +d * 0.5; });
S.mark(t + 48, 'the voice, last'); sing(t + 48, THEME, 'a o a e a o a u a o a e o a', 0.56);
S.mark(t + 64, 'all arrive together');
pchord(t + 64, 'G', pass < 2 ? 0.36 : 0.5, 8); pedal.push([t + 64, t + 72]);
if (pass >= 2) { S.add({ t: t + 64, src: 'synth', patch: 'organ', chord: 'G', octave: 3, len: 7, vel: 0.3, pan: -0.3 }); S.strum(t + 64, 'G', { vel: 0.3, len: 7, pan: 0.15, spread: 30 });
                 S.add({ t: t + 64, src: 'synth', patch: 'pad', chord: 'G', octave: 3, len: 9, vel: 0.14 }); }   // pass 2: the arrival measured -47 dB, the quietest moment of III S.add({ t: t + 64, src: 'string', note: 'G2', vel: 0.55, len: 7 }); S.drop(t + 64, 'G6', { vel: 0.6, pan: 0.45 });
t += 74;

// ---- IV. What remains
M.IV = t; S.mark(t, 'IV. What remains: the water remembers');
S.rain(t - 1, t + 10, [[t - 1, 0], [t + 2, 0.8], [t + 10, 0]], { vel: 0.22, seed: 31 });
u = t; 'B4:1 D5:1 E5:1.5 D5:0.5 B4:1 A4:1 G4:2'.split(' ').forEach(s => { const [n, d] = s.split(':'); S.drop(u, oct(1)(n), { vel: 0.5, pan: 0.45 }); u += +d * 0.5; });
pchord(t, 'G', 0.2, 6); pedal.push([t, t + 6]);
S.mark(t + 8, 'the held D remembers');
S.add({ t: t + 8, src: 'gurdy', tuning: 'D/G', strings: { gros: 'G2', mouche: 'D3' }, drones: ['gros'], len: 14, bpm: 60, notes: 'D5:14', vel: 0.45, pan: 0.35, speed: 0.85, cents: 4, wobble: 0.03, gain_db: -12 });
pchord(t + 8, 'Em7', 0.26, 14, 0.1); pedal.push([t + 8, t + 22]); S.add({ t: t + 11, src: 'piano', note: 'D5', vel: 0.3, len: 11 });
S.mark(t + 24, 'the two guitars remember');
under(t + 24, ['G', 'Em'], 0.24); guitar(t + 24, 'B4:1 D5:1 E5:1.5 D5:0.5 B4:1 A4:1 G4:2'); guitar(t + 24.035, 'B4:1 D5:1 E5:1.5 D5:0.5 B4:1 A4:1 G4:2', { pan: 0.35, cents: 6, vel: 0.54 });
S.mark(t + 33, 'a cadence, left to the room');
[['C', 2.5], ['D', 2.5], ['G', 10]].reduce((w, [c, d]) => { pchord(w, c, 0.32, d, 0.05); pedal.push([w, w + d - 0.05]); S.strum(w, c, { vel: 0.16, len: d, pan: -0.3, spread: 24 }); return w + d; }, t + 33);
S.mark(t + 40, 'two tones agree on the open B');
const fB = 440 * Math.pow(2, 2 / 12), cB = hz => 1200 * Math.log2((fB + hz) / fB);
sine(t + 40, fB, 22, 0.22, { pan: -0.3, r: 8 }); sine(t + 40, fB, 22, 0.22, { pan: 0.3, r: 8, bend: [[0, cB(1)], [5, cB(1)], [10, cB(0.5)], [14, cB(0.25)], [18, 0], [22, 0]] });
const end = t + 40 + 22 + 8;
const sc = S.write(`pass${pass}.score.json`, { tail: 6, gain_db: 0, note: 'Aim: for pleasure and reflection; IV folds back to I, II and III.' });
sc.length = +Math.max(sc.length, end + 4).toFixed(2); sc.pedal = pedal; require('fs').writeFileSync(`pass${pass}.score.json`, JSON.stringify(sc));
console.log('pass', pass, 'length', sc.length, 'events', sc.events.length, JSON.stringify(Object.fromEntries(Object.entries(M).map(([k, v]) => [k, +v.toFixed(1)]))), 'third of theme:', mapN(THEME, third));
