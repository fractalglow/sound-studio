// "Converging". Aim, written before any note: two voices begin apart, in pitch and in what they say, so that where
// they sound together they beat, the sound of near-agreement; they listen and adjust until the beating slows and
// stops and they are one tone. The world around them (rain, a stone) is loud while they disagree and clears as they agree.
const { Score } = require('../lib.js');
const pass = +(process.argv[2] || 1);
const S = new Score('Converging', 66), B = S.B, BAR = S.BAR;
const P = 'G4:1 B4:1 D5:2 C5:1 B4:1 A4:2 B4:1 A4:1 G4:1 E4:1 D4:2 G4:2';
// what the second voice says, section by section: different at first, then fewer differences, then the same
const Q = ['G4:1 A4:1 D5:2 E5:1 D5:1 C5:2 B4:1 C5:1 A4:1 F#4:1 G4:4',
           'G4:1 B4:1 D5:2 E5:1 D5:1 A4:2 B4:1 A4:1 G4:1 F#4:1 D4:2 G4:2',
           'G4:1 B4:1 D5:2 C5:1 B4:1 A4:2 B4:1 A4:1 G4:1 F#4:1 D4:2 G4:2', P, P];
const CENTS = [45, 25, 12, 5, 1.5];
const RAIN = [5, 3.5, 2, 0.8, 0];
let t = 0;
S.mark(t, 'the world: rain and stone'); S.rain(0, 2 * BAR, [[0, 0], [1, 6], [2 * BAR, 5]]);
S.stone(0.05, 'G2', { vel: 0.45 }); S.stone(BAR, 'G2', { vel: 0.45 }); t = 2 * BAR;
CENTS.forEach((c, k) => {
  const t0 = t;
  S.mark(t0, `section ${k + 1}: the second voice ${c} cents apart${k === 0 ? ', answering' : ''}`);
  if (k === 0) {                         // first they take turns: no beating yet, only two different statements
    S.phrase(t0, P, { pan: -0.35, vel: 0.8 }); S.phrase(t0 + 4 * BAR, Q[0], { pan: 0.35, vel: 0.8, cents: c });
    t += 8 * BAR;
  } else {                               // then together; the beating is where they coincide
    S.phrase(t0, P, { pan: -0.35, vel: 0.78 }); S.phrase(t0, Q[k], { pan: 0.35, vel: 0.78, cents: c });
    t += 4 * BAR;
  }
  for (let b = 0; t0 + b * BAR < t - 1e-6; b++) S.stone(t0 + b * BAR + 0.03, 'G2', { vel: 0.42 - 0.05 * k });
  if (RAIN[k] > 0) S.rain(t0, t, [[t0, RAIN[k]], [t, RAIN[k + 1] ?? 0]], { seed: 100 + k });
});
// one tone: both voices hold G4 together, in tune; a chord beneath at last; then a single drop sings G, after.
S.mark(t, 'one tone');
// pass 2: a single pluck of G4 was gone in 2 s (-47 dBFS by 96-98 s); one tone has to last. Both voices strike it
// together once a bar for three bars, softer each time, in tune.
const n1 = pass >= 2 ? 3 : 1;
// (first try, once a bar: the tone still fell to -47 dBFS between strikes; now every two beats)
for (let k = 0; k < 2 * n1 - (pass >= 2 ? 0 : 1); k++) { const v = 0.72 - 0.07 * k, u = t + k * 2 * B; S.note(u, 'G4', { pan: -0.35, vel: v, len: 3 * BAR + 2 - k * 2 * B }); S.note(u + 0.004, 'G4', { pan: 0.35, vel: v, len: 3 * BAR + 2 - k * 2 * B }); }
// pass 2: pass 1 put a G major strum under the last tone, and the ear read the ending as the roughest moment of the
// piece (roughness 1.28 against 0.02 to 0.29 in the section before): low thirds. The aim says one tone; the chord was
// my addition, not the aim. Removed: the two voices, in tune, and the stone's last stroke.
if (pass < 2) S.strum(t + 0.5 * B, 'G', { vel: 0.26, len: 3 * BAR, spread: 30, pan: 0 });
S.stone(t + 0.03, 'G2', { vel: 0.3 });
if (pass >= 2) S.drop(t + 3 * BAR + 0.5 * B, 'G5', { vel: 0.45, pan: 0 });   // G6 is so damped (6 ms) its pitch is barely defined; G5
const sc = S.write(`pass${pass}.score.json`, { tail: 5, note: 'Aim: two voices beat while they disagree and become one tone as they agree.' });
console.log('pass', pass, 'length', sc.length, 'events', sc.events.length, S.marks.map(m => m.t).join(', '));
