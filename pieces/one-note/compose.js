// "One Note". Aim, written before any note: A never moves. The world beneath it changes what it is: home, then
// warmth, then openness, longing, suspense, estrangement, and home again: the same note, heard after everything it
// has been. Every voicing leaves A out, so the only A is the one note, and what it is comes from what is under it.
const { Score, rng } = require('../lib.js');
const pass = +(process.argv[2] || 1);
const S = new Score('One Note', 60), B = S.B, BAR = S.BAR, r = rng(5);
const ARC = [   // chord, voicing without A, what A becomes, the feeling aimed at
  ['Am',    ['A2', 'E3', 'C4', 'E4'],          'root',            'home'],      // A2 in the bass: the one exception, home is A itself
  ['F',     ['F2', 'C3', 'F3', 'C4'],          'third',           'warmth'],
  ['D',     ['D3', 'F#3', 'D4', 'F#4'],        'fifth',           'openness'],
  ['B7',    ['B2', 'D#3', 'F#3', 'B3', 'D#4'], 'seventh',         'longing'],
  ['Esus4', ['E2', 'B2', 'E3', 'B3'],          'fourth',          'suspense'],
  ['Eb',    ['D#3', 'G3', 'A#3', 'D#4'],       'outside the chord (#11)',   'estrangement'],
  ['Dm',    ['D3', 'F3', 'D4', 'F4'],          'fifth',           'turning back'],
  ['Am',    ['A2', 'E3', 'C4', 'E4'],          'root',            'home, after everything'],
];
let t = 0;
const BARS = 2;                                                    // two bars of 4 s each per chord
ARC.forEach(([ch, v, role, feel], i) => {
  const t0 = t; S.mark(t0, `${ch}: A is ${role.startsWith('outside') ? role : 'the ' + role} (${feel})`);
  const last = i === ARC.length - 1, nb = last ? 3 : BARS;
  for (let b = 0; b < nb; b++) {
    const tb = t0 + b * BAR;
    S.strum(tb, ch, { notes: v, vel: b === 0 ? 0.3 : 0.2, len: 2 * B, spread: 40, pan: -0.25 });     // a slow, soft roll
    // fingerpicked: the voicing again, one note per beat, bottom to top and back
    const pick = [v[0], v[1], v[2], v[3] ?? v[2]];
    pick.forEach((n, k) => k && S.note(tb + k * B, n, { vel: 0.32, len: 2.5 * B, pan: -0.2 }));
    // the one note: struck at the start of every bar, a little softer as it rings on
    // pass 2: the ear took A, struck with the bass, for the bass's own overtone (5th harmonic of F2, 3rd of D3):
    // physically A is inside those chords. Now the chord speaks first and A answers into it half a beat later.
    const lag = pass >= 2 ? 0.5 * B : 0.01;
    S.note(tb + lag, 'A4', { vel: b === 0 ? 0.62 : 0.5, len: BAR + 0.3, pan: 0.15, pos: 0.18 });
  }
  if (pass >= 2) {
    if (feel.startsWith('home')) [1.5, 2.5, 5.5].forEach((bt, k) => S.drop(t0 + bt * B, k === 1 ? 'A5' : 'A6', { vel: 0.35, pan: k % 2 ? 0.6 : -0.6 }));   // water sings A at home
    if (feel === 'estrangement') S.rain(t0 - 1, t0 + BARS * BAR + 1, [[t0 - 1, 0], [t0 + 1, 3], [t0 + BARS * BAR + 1, 0]], { vel: 0.33 });     // weather of the stranger
  }
  t += nb * BAR;
});
const sc = S.write(`pass${pass}.score.json`, { tail: 5, note: 'Aim: A never moves; what it is changes with what is under it.' });
console.log('pass', pass, 'length', sc.length, 'events', sc.events.length);
