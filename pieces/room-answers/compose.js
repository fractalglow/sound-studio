// "The Room Answers", a first piece for the piano, written for the stone hall. Aim, written before any note: write
// the silences for the room. A short phrase, then rest, and the hall answers, and after the hall the cave; the calls
// grow and the rests shorten until the room's answers sound under the next call and become part of the harmony;
// one deep note for the cave; then a quiet chord high up, and the room has the last word.
const { Score } = require('../lib.js');
const pass = +(process.argv[2] || 1);
const S = new Score('The Room Answers', 56), B = S.B, BAR = S.BAR, pedal = [];
const P = (t, notes, o = {}) => S.add({ t, src: 'phrase', inst: 'piano', bpm: 56, notes, vel: o.vel ?? 0.5, legato: o.legato ?? 1 });
const N = (t, note, vel, len) => S.add({ t, src: 'piano', note, vel, len });
const C = (t, notes, vel, len, spread = 0) => notes.forEach((n, k) => N(t + k * spread, n, vel - 0.03 * k, len));
let t = 0.5;
// I. calls and answers: each call a bar, then a bar and a half of rest for the room
S.mark(t, 'I. a call, and the room answers');
const CALLS = [
  ['Bb4:1 G4:1 Ab4:1 Eb4:1', ['Eb2', 'Bb2'], 0.45],
  ['C5:1 Bb4:1 G4:1 F4:1', ['Ab1', 'Eb2'], 0.48],
  ['Eb5:1 D5:1 C5:1 Bb4:0.5 G4:0.5', ['C2', 'G2'], 0.52],
  ['F5:1 Eb5:0.5 D5:0.5 C5:1 Bb4:1', ['Bb1', 'F2'], 0.55],
];
const REST = pass >= 2 ? 6 : 6;
CALLS.forEach(([mel, bass, v], k) => {
  P(t, mel, { vel: v }); C(t, bass, v - 0.1, BAR);
  // pass 3: in pass 2 the pedal stayed down through the rest, and the measured rests were the piano's own strings
  // still ringing: a dry render was as loud there as the hall (within 2 to 4 dB). The room cannot answer while the
  // piano is still talking. Now keys and pedal let go as the call ends, and what sounds in the rest is the room.
  pedal.push([t - 0.02, pass >= 3 ? t + 4 * B - 0.02 : t + (4 + REST) * B - 0.12]);
  t += (4 + REST) * B;
});
// II. the calls lengthen, the rests close: the room's answer sounds under the next phrase
S.mark(t, 'II. the answers sound under the calls');
const LH = [['Eb2', 'Bb2', 'D3', 'G3'], ['Ab1', 'Eb2', 'C3', 'G3'], ['C2', 'G2', 'D3', 'Eb3'], ['Bb1', 'F2', 'D3', 'Ab3']];
const MEL2 = ['G4:1 Bb4:1 Eb5:1 D5:1', 'C5:1.5 Bb4:0.5 Ab4:1 G4:1', 'F4:1 G4:1 Bb4:1 C5:1', 'D5:2 Bb4:1 Ab4:1'];
MEL2.forEach((m, k) => {
  const tb = t + k * BAR;
  C(tb, LH[k], 0.4, BAR, 0.06); P(tb, m, { vel: 0.5 + 0.03 * k });
  pedal.push([tb + 0.03, tb + BAR - 0.08]);                    // change the pedal each bar, just after the bass
});
t += 4 * BAR;
// III. one deep note for the cave
S.mark(t, 'III. one deep note, for the cave');
C(t, ['Eb1', 'Eb2'], 0.85, 3 * BAR); C(t + 0.5 * B, ['Bb2', 'G3', 'D4', 'F4'], 0.42, 3 * BAR, 0.09);
P(t + 2 * B, 'Bb4:2 G4:2 Ab4:2 F4:2 G4:4', { vel: 0.42 });
pedal.push([t - 0.02, t + 3 * BAR]);
t += 3 * BAR;
// IV. a quiet chord high up; the room has the last word
S.mark(t, 'IV. a quiet chord high up, and the room\'s last word');
C(t, ['Eb4', 'G5', 'Bb5', 'D6', 'F6'], pass >= 2 ? 0.4 : 0.3, pass >= 3 ? 1.5 * BAR : 2 * BAR, 0.11);   // pass 2: 0.3 measured 15 dB under the rest
pedal.push([t - 0.02, pass >= 3 ? t + 1.5 * BAR : t + 3 * BAR]);   // pass 3: let go, and leave the last word to the room
const sc = S.write(`pass${pass}.score.json`, { tail: 3 * BAR, gain_db: 0, note: 'Aim: write the silences for the room.' });
sc.pedal = pedal; require('fs').writeFileSync(`pass${pass}.score.json`, JSON.stringify(sc));
console.log('pass', pass, 'length', sc.length, 'notes', sc.events.length, 'marks', S.marks.map(m => m.t.toFixed(1)).join(' '));
