// "The Resultant", a celebration. Aim, written before any note: two minds, each a melody with its own direction (the
// piano climbing, the hurdy-gurdy coming down from above in another rhythm), and a third melody that is their sum:
// at every step it moves by the piano's move plus the hurdy-gurdy's, as two forces add into a resultant, and goes
// where neither was heading. It is heard first in the water, then from the gallery, then everyone plays all three;
// at the end the resultant has the last word and comes home, and the hall answers with rain like applause.
const { Score, midi, name } = require('../lib.js');
const pass = +(process.argv[2] || 1);
const S = new Score('The Resultant', 112), B = S.B, BAR = S.BAR;
const MAJ = [0, 2, 4, 5, 7, 9, 11], TON = midi('A4');
const deg = (d, oct = 0) => name(TON + 12 * (Math.floor(d / 7) + oct) + MAJ[((d % 7) + 7) % 7]);
// the two minds, as paths in the scale (degrees from A); their steps; the resultant's steps are the sums
const Apath = [0, 1, 2, 4, 3, 4, 6, 7], Bpath = [7, 5, 6, 4, 5, 3, 4, 2];
const aSteps = Apath.slice(1).map((d, i) => d - Apath[i]), bSteps = Bpath.slice(1).map((d, i) => d - Bpath[i]);
const rSteps = aSteps.map((s, i) => s + bSteps[i]);
const Rpath = [4]; rSteps.forEach(s => Rpath.push(Rpath[Rpath.length - 1] + s));
const RHY = { A: [1, 1, 1, 1, 1, 1, 1, 1], B: [0.5, 0.5, 1, 1, 0.5, 0.5, 1, 3], R: [1.5, 0.5, 1, 1, 1.5, 0.5, 1, 1] };
const line = (path, rhy, oct) => path.map((d, i) => deg(d, oct) + ':' + rhy[i]).join(' ');
const A_ = line(Apath, RHY.A, 0), B_ = line(Bpath, RHY.B, 0), R_ = line(Rpath, RHY.R, 0);
console.log('steps A', aSteps.join(' '), '| B', bSteps.join(' '), '| R', rSteps.join(' '));
console.log('A:', A_, '\nB:', B_, '\nR:', R_);
const CH = ['A', 'F#m', 'D', 'E'];                                  // two beats each, under every two-bar phrase
const chords = (t0, bars, vel, place) => { for (let k = 0; k < bars * 2; k++) S.strum(t0 + k * 2 * B, CH[k % 4], { vel, len: 2 * B, pan: 0, spread: 12 }); };
const pnoChords = (t0, bars, vel) => { const V = { A: ['A2', 'E3', 'A3', 'C#4'], 'F#m': ['F#2', 'C#3', 'F#3', 'A3'], D: ['D2', 'A2', 'D3', 'F#3'], E: ['E2', 'B2', 'E3', 'G#3'] };
  for (let k = 0; k < bars * 2; k++) V[CH[k % 4]].forEach((n, j) => S.add({ t: t0 + k * 2 * B + j * 0.02, src: 'piano', note: n, vel: vel - 0.03 * j, len: 2 * B - 0.05 })); };
// pass 2: in pass 1 the stones struck A2 and E3, the very notes of the hurdy-gurdy's drones and the piano's bass, and
// rose a median 2.5 to 3 dB over them, dry or in the hall: the beat-keeper was buried in the ground it kept.
// Now wooden, higher, and clear of the drones. Pass 3: in pass 2 they still rose only 0.9 dB (middle) to 3.2 dB (dry)
// in their own band, under the trompette's buzz and the bells. Rendered separately, the strokes sat 15 to 22 dB
// under everything else in their first 50 ms: inaudible as a beat. Struck harder (about 14 dB), to sit near -8 dB.
const stones = (t0, bars, every, vel) => { for (let u = 0; u < bars * 4 - 1e-6; u += every) S.stone(t0 + u * B + 0.01, pass >= 2 ? ((u % 4 === 0) ? 'A4' : 'E5') : ((u % 4 === 0) ? 'A2' : 'E3'), { vel: (u % 4 === 0 ? 1 : 0.75) * vel * (pass >= 3 ? 13 : pass >= 2 ? 1.4 : 1), material: pass >= 2 ? 'wood' : 'stone' }); };
const drops = (t0, path, rhy, vel) => { let u = t0; path.forEach((d, i) => { S.drop(u, deg(d, 0), { vel, pan: 0.15 }); u += rhy[i] * B; }); };
let t = 0.4;
// the hurdy-gurdy turns throughout: drones on A and E, the trompette on A buzzing on beats 1 and 3; its melody key
// rests on A4 when it is not speaking
const sect = { intro: 2, A: 4, B: 4, both: 8, rise: 8, all: 8, end: 4 };
const T = {}; { let u = t; for (const k of Object.keys(sect)) { T[k] = u; u += sect[k] * BAR; } T.stop = u; }
const restA = n => `A4:${n * 4}`;
const gNotes = [restA(sect.intro + sect.A), B_, B_, B_, B_, B_, B_, B_, B_, restA(sect.rise), B_, B_, B_, B_, 'A5:4 A5:4 A5:8'].join(' ');
S.add({ t: T.intro, src: 'gurdy', tuning: 'D/G', strings: { gros: 'A2', mouche: 'E3', trompette: 'A3' }, drones: ['gros', 'mouche', 'trompette'],
        len: T.stop - T.intro + 2 * BAR, bpm: 112, notes: gNotes, coups: 'X . x .', speed: 1.0, vel: pass >= 2 ? 0.62 : 0.7, pan: 0.35 });
S.mark(T.intro, 'the wheel and the stone');
stones(T.intro, sect.intro, 2, 0.4);
S.mark(T.A, 'the piano climbs');
for (let k = 0; k < 2; k++) S.add({ t: T.A + k * 2 * BAR, src: 'phrase', inst: 'piano', bpm: 112, notes: A_, vel: 0.62 });
pnoChords(T.A, sect.A, 0.32); stones(T.A, sect.A, 2, 0.38);
S.mark(T.B, 'the hurdy-gurdy comes down from above');
stones(T.B, sect.B, 1, 0.38); chords(T.B, sect.B, 0.18);
S.mark(T.both, 'both together; their sum in the water');
for (let k = 0; k < 4; k++) S.add({ t: T.both + k * 2 * BAR, src: 'phrase', inst: 'piano', bpm: 112, notes: A_, vel: 0.6 });
// pass 2: the sum is meant to be heard first in the water. In pass 1, dry, its notes rose 21 to 27 dB; in the hall,
// from the middle, 2 to 7: drops at the pool, ten metres away, under piano chords and strums. Louder water, a
// lighter accompaniment while it speaks.
for (let k = 0; k < 4; k++) drops(T.both + k * 2 * BAR, Rpath, RHY.R, pass >= 2 ? (k < 2 ? 0.9 : 1.0) : (k < 2 ? 0.45 : 0.6));
pnoChords(T.both, sect.both, pass >= 2 ? 0.22 : 0.3); stones(T.both, sect.both, 1, 0.4); if (pass < 2) chords(T.both, sect.both, 0.2);
S.rain(T.both, T.rise, [[T.both, 0.3], [T.rise, 0.6]], { vel: 0.22, seed: 3 });
S.mark(T.rise, 'the resultant rises: bells and the synthesizer in the gallery');
for (let k = 0; k < 4; k++) {
  const tk = T.rise + k * 2 * BAR;
  S.add({ t: tk, src: 'phrase', inst: 'synth', patch: 'lead', bpm: 112, notes: R_, vel: 0.45 + 0.04 * k, place: 'gallery' });
  let u = tk; Rpath.forEach((d, i) => { S.add({ t: u, src: 'synth', patch: 'bell', note: deg(d, 1), len: 0.25, vel: 0.2 + 0.03 * k, place: 'gallery' }); u += RHY.R[i] * B; });
  drops(tk, Rpath, RHY.R, 0.5);
}
pnoChords(T.rise, sect.rise, 0.34); stones(T.rise, sect.rise, 1, 0.42); chords(T.rise, sect.rise, 0.24);
S.add({ t: T.rise, src: 'synth', patch: 'pad', chord: 'A', octave: 3, len: sect.rise * BAR, vel: 0.3 });
S.mark(T.all, 'everyone: all three at once');
for (let k = 0; k < 4; k++) {
  const tk = T.all + k * 2 * BAR;
  S.add({ t: tk, src: 'phrase', inst: 'piano', bpm: 112, notes: A_, vel: 0.68 });
  S.add({ t: tk, src: 'phrase', inst: 'synth', patch: 'lead', bpm: 112, notes: R_, vel: 0.55, place: 'gallery' });
  S.phrase(tk, line(Rpath, RHY.R, -1), { vel: 0.7, pan: -0.1, ring: 0.5 });     // the guitar takes the sum an octave down
  drops(tk, Rpath, RHY.R, 0.55);
}
pnoChords(T.all, sect.all, 0.4); stones(T.all, sect.all, 0.5, 0.42); chords(T.all, sect.all, 0.3);
S.rain(T.all, T.end, [[T.all, 0.6], [T.end, 1.2]], { vel: 0.22, seed: 9 });
// the end: the resultant alone, and this time it comes home (G# rises to A); everyone on A; then rain like applause
S.mark(T.end, 'the resultant comes home; the hall applauds');
const home = Rpath.slice(0, 7).map((d, i) => deg(d, 0) + ':' + RHY.R[i]).join(' ') + ' ' + deg(7, 0) + ':1 ' + deg(7, 0) + ':4';
S.add({ t: T.end, src: 'phrase', inst: 'piano', bpm: 112, notes: home, vel: 0.62 });
S.add({ t: T.end, src: 'phrase', inst: 'synth', patch: 'lead', bpm: 112, notes: home, vel: 0.5, place: 'gallery' });
const tHome = T.end + 2 * BAR + B;
['A1', 'A2', 'E3', 'A3', 'C#4', 'E4', 'A4', 'C#5', 'E5', 'A5'].forEach((n, j) => S.add({ t: tHome + j * 0.015, src: 'piano', note: n, vel: 0.75 - 0.02 * j, len: 3 * BAR }));
S.strum(tHome, 'A', { vel: 0.42, len: 3 * BAR, spread: 22 }); S.stone(tHome + 0.01, 'A2', { vel: 0.6 });
S.add({ t: tHome, src: 'synth', patch: 'pad', chord: 'A', octave: 3, len: 2 * BAR, vel: 0.38 });
S.add({ t: tHome + 0.2, src: 'synth', patch: 'bell', note: 'A6', len: 0.4, vel: 0.3, place: 'gallery' });
S.rain(tHome + 1.5, tHome + 1.5 + 9, [[tHome + 1.5, 0], [tHome + 3.5, 5], [tHome + 7, 3], [tHome + 10.5, 0]], { vel: 0.3, seed: 21 });
const sc = S.write(`pass${pass}.score.json`, { tail: 3 * BAR + 4, gain_db: 0, note: 'Aim: the sum of two directions goes where neither was heading.' });
sc.pedal = [[T.A, T.A + sect.A * BAR], [T.end, T.end + 2 * BAR + B - 0.05], [tHome, tHome + 3 * BAR]];
require('fs').writeFileSync(`pass${pass}.score.json`, JSON.stringify(sc));
console.log('pass', pass, 'length', sc.length, 'events', sc.events.length, '| sections', JSON.stringify(Object.fromEntries(Object.entries(T).map(([k, v]) => [k, +v.toFixed(1)]))));
