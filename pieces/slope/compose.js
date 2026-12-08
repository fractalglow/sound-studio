// "The Slope of the Fold": resonance is the value of a fold, attraction its slope. d' = d x (1 - A) says how near a
// thing is now; -dd'/dt = d x dA/dt says how fast it is being drawn in: strongest for what is far and growing alike.
// Aim, before any note:
//   1. Resonance: a home theme in G, flute over cello: what is already near.
//   2. Attraction: over a quiet home bed, a far version of the theme's rhythm, a tritone away (in Db), from deep in the
//      cave. Each return makes one more of its notes a home note and comes closer (cave, mouth, gallery, stage), and the
//      gaps between returns shrink. Prediction: the ear's affinity of each return with the home theme rises toward 1.
//   3. The jump: arrived, under rising pressure, the music does not break but jumps to its next mode: the theme an
//      octave higher (what the studio's flute cannot yet do).
//   4. Coda: resonance held in the hall; then, far in the cave and faint, a new unfamiliar figure.
const { Score } = require('../lib.js');
const pass = +(process.argv[2] || 1);
const S = new Score('The Slope of the Fold', 72), B = S.B, BAR = S.BAR, pedal = [];
const H = ['D5', 'B4', 'A4', 'G4', 'E4', 'G4', 'A4'], RH = [1, 1, 1, 1, 1, 1, 2];
const FAR = ['Ab4', 'F4', 'Eb4', 'Db4', 'Bb3', 'Db4', 'Eb4'];                 // the theme a tritone away
const ORDER = [3, 0, 6, 1, 4, 2, 5];                                          // which note comes home at each return
const line = (ns, rh = RH) => ns.map((n, i) => `${n}:${rh[i]}`).join(' ');
const oct = k => n => n.replace(/(\d)$/, d => +d + k);
const PV = { G: ['G2', 'D3', 'B3', 'G4'], Em: ['E2', 'B2', 'G3', 'E4'], C: ['C2', 'G2', 'E3', 'C4'], D: ['D2', 'A2', 'F#3', 'D4'] };
const pchord = (t, c, vel, len) => { PV[c].forEach((n, k) => S.add({ t: t + k * 0.05, src: 'piano', note: n, vel: vel - 0.03 * k, len })); pedal.push([t, t + len - 0.05]); };
const versions = []; for (let k = 0; k <= 7; k++) versions.push(FAR.map((n, i) => ORDER.slice(0, k).includes(i) ? H[i] : n));
let t = 0.5; const M = {};

// ---- 1. Resonance
M.I = t; S.mark(t, 'I. resonance: the home theme, already near');
S.add({ t, src: 'cello', bpm: 72, notes: pass < 2 ? 'G2:8~ E2:8 C3:8~ D3:8 G2:6' : 'G2:12~ E2:4 C3:8~ D3:8 G2:6', vel: 0.62, vib: 10, pan: -0.2, gain_db: 3 });   // pass 2: G under the whole first statement, as under every return
S.add({ t: t + 2 * B, src: 'flute', bpm: 72, notes: line(H) + ' r:2 ' + line([...H.slice(0, 6), 'G4']) + ' r:1', vel: 0.62, pan: 0.2 });
t += 38 * B;

// ---- 2. Attraction
M.II = t; S.mark(t, 'II. attraction: something far, coming nearer');
const PLACE = ['cave', 'cave', 'cave', 'mouth', 'mouth', 'gallery', 'gallery', 'stage'];
const GAP = [6, 5, 4, 3, 2.2, 1.5, 0.8];
const starts = []; let u = t + 2;
versions.forEach((ns, k) => {
  starts.push(+u.toFixed(2)); S.mark(u, `return ${k}: ${k} of 7 notes home, from ${PLACE[k] === 'cave' ? 'deep in the cave' : PLACE[k] === 'mouth' ? 'the cave mouth' : PLACE[k] === 'gallery' ? 'the gallery' : 'the stage'}`);
  if (k < 5) S.add({ t: u, src: 'phrase', inst: 'synth', patch: 'glass', bpm: 72, notes: line(ns), vel: (pass < 2 ? 0.5 : 0.7) + 0.03 * k, place: PLACE[k] });
  if (k >= 3 && k < 7) { let w = u; ns.forEach((n, i) => { S.drop(w, oct(1)(n), { vel: 0.45, place: PLACE[k] }); w += RH[i] * B; }); }
  if (k >= 5 && k < 7) S.add({ t: u, src: 'phrase', inst: 'synth', patch: 'bell', bpm: 72, notes: line(ns), vel: 0.3, place: PLACE[k] });
  if (k === 7) S.add({ t: u, src: 'cello', bpm: 72, notes: line(ns.map(oct(-1))), vel: 0.7, vib: 14, pan: -0.2, gain_db: pass < 3 ? 4 : 9 });   // pass 3: it arrived 2.2 dB under the bed
  u += 8 * B + (GAP[k] ?? 0);
});
const bedEnd = starts[7];
// the home bed: the cello's long notes and the piano, quietly, the whole time
const bed = pass < 2 ? ['G', 'Em', 'C', 'D'] : ['G'];      // pass 2: one ground under every return, so only the far voice changes
for (let w = t, k = 0; w < bedEnd; w += 8 * B, k++) pchord(w, bed[k % bed.length], 0.2, 8 * B);
S.add({ t, src: 'cello', bpm: 72, notes: Array(Math.ceil((bedEnd - t) / (16 * B))).fill('G2:8~ D3:8').join(' ').replace(/~?$/, ''), vel: 0.42, vib: 6, pan: -0.35 });
t = starts[7];
S.mark(t, 'arrived: the far theme is the home theme');
S.add({ t, src: 'flute', bpm: 72, notes: line(H), vel: pass < 3 ? 0.66 : 0.5, pan: 0.2 });
pchord(t, 'G', 0.3, 4 * B); pchord(t + 4 * B, 'Em', 0.3, 4 * B);
t += 8 * B + 0.5;

// ---- 3. The jump
M.III = t; S.mark(t, 'III. the jump: pressure, and the next mode up');
S.add({ t, src: 'flute', bpm: 72, notes: line(H.map(oct(1))) + ' ' + line([...H.slice(0, 6).map(oct(1)), 'G5']), vel: 0.85, pan: 0.2 });
S.add({ t, src: 'cello', bpm: 72, notes: 'G2:4~ B2:4 C3:4~ D3:4 G2:8', vel: 0.75, vib: 14, pan: -0.2, gain_db: 5 });
['G', 'Em', 'C', 'D', 'G'].forEach((c, k) => pchord(t + 4 * k * B, c, 0.36, 4 * B));
for (let k = 0; k < 16; k++) S.drop(t + k * B, oct(2)(['G', 'B', 'D', 'B'][k % 4] + '4'), { vel: 0.35, place: 'stage', pan: 0.4 });
t += 17 * B;

// ---- 4. Coda
M.IV = t; S.mark(t, 'IV. resonance, held');
pchord(t, 'G', 0.32, 10);
S.add({ t, src: 'cello', bpm: 72, notes: 'G2:12', vel: 0.55, vib: 8, pan: -0.2, gain_db: 3 });
S.add({ t: t + 0.5, src: 'flute', bpm: 72, notes: 'B5:11', vel: 0.55, pan: 0.2 });
S.mark(t + 8, 'far in the cave, something new');
S.add({ t: t + 8, src: 'phrase', inst: 'synth', patch: 'glass', bpm: 60, notes: 'Eb5:1 C5:1 Bb4:1.5 F5:2', vel: 0.32, place: 'cave' });
const sc = S.write(`pass${pass}.score.json`, { tail: 7, gain_db: 0, note: 'Aim: resonance is the value of the fold, attraction its slope.' });
sc.pedal = pedal; require('fs').writeFileSync(`pass${pass}.score.json`, JSON.stringify(sc));
require('fs').writeFileSync('design.json', JSON.stringify({ home_at: 0.5 + 2 * B, starts, versions, B }, null, 1));
console.log('pass', pass, 'length', sc.length, 'events', sc.events.length, 'returns at', starts.join(' '), JSON.stringify(M));
