// "Held", a first study on the synthesizer. Aim, written before any note: what the strings in Converging could only
// do in steps and in plucks that die away, done continuously: two held tones a quarter-tone apart, and one long
// slowing of their beating, until they are one tone. The world (rain, a low pad) is there at the start and stays
// quietly underneath.
const { Score } = require('../lib.js');
const pass = +(process.argv[2] || 1);
const S = new Score('Held', 60);
const TONE = { osc: [{ wave: 'add', partials: [1, 0.35, 0.12, 0.05] }], amp: { a: 2.5, d: 1, s: 1, r: 4 } };
const halve = 6;                                        // seconds for the beating to halve
// pass 2: pass 1 wrote the bend's times from the start of the piece (u + 3), but a bend counts from its note's onset,
// which is already at 3 s. The ear's beat rates came out 1.39 to 1.41 times what the aim predicts in every window:
// 2^(3/6), a 3 s lag exactly. The synthesizer did what the score said; the score was wrong.
const off = pass >= 2 ? 0 : 3;
const bend = []; for (let u = 0; u <= 40; u += 1) bend.push([u + off, +(45 * Math.pow(2, -u / halve)).toFixed(3)]);
bend.push([41 + off, 0]);
S.mark(0, 'the world: rain and a low G');
S.rain(0, 20, [[0, 0], [2, 4], [20, 0.5]], { vel: 0.3 });
// pass 2: the pad voiced from G1 read roughness 1.5 to 1.6 alone (low thirds); voiced from G2 and softer
S.add({ t: 0, src: 'synth', patch: 'pad', chord: 'G', octave: pass >= 2 ? 3 : 2, len: 52, vel: pass >= 2 ? 0.4 : 0.6, filter: { cutoff: 450 } });
S.mark(3, 'two tones, a quarter-tone apart');
S.add({ t: 3, src: 'synth', patch: 'tone', note: 'D5', len: 50, vel: 0.55, pan: -0.4 });
S.add({ t: 3, src: 'synth', patch: 'tone', note: 'D5', len: 50, vel: 0.55, pan: 0.4, bend });
S.mark(23, 'slower');
S.mark(44, 'one tone');
// the tune of Converging, one bell note at a time, far apart: it marks time without crowding the beating
const tune = ['G5', 'B5', 'D6', 'C6', 'B5', 'A5', 'G5'];
tune.forEach((n, k) => S.add({ t: 6 + k * 6, src: 'synth', patch: 'bell', note: n, len: 0.3, vel: pass >= 2 ? 0.25 : 0.35, pan: k % 2 ? 0.5 : -0.5 }));
const sc = S.write(`pass${pass}.score.json`, { tail: 8, note: 'Aim: one long slowing of the beating, until one tone.' });
sc.patches = { tone: TONE }; require('fs').writeFileSync(`pass${pass}.score.json`, JSON.stringify(sc));
console.log('pass', pass, 'length', sc.length);
