// "The Fold Test": a listening experiment on d' = d x (1 - A), the fold equation from "A Fabric of Affinities".
// Two trials with identical clock time. Each: an opening melody (8 s) over a G chord, 30 s of rain, then a closing passage (8 s)
// over the same chord. Trial 1 (LOW): the closing passage is a different melody, same instrument, rhythm, key, chord and level.
// Trial 2 (HIGH): the closing passage is the opening melody itself, returning. Listeners are told in advance they will be asked how
// many seconds ago the opening melody ended; the low trial comes first, so heightened attention in trial 2 works against the prediction.
const { Score } = require('../lib.js');
const RH = [1, 1, 1.5, 0.5, 1, 1, 2];
const mel = ns => ns.map((n, i) => `${n}:${RH[i]}`).join(' ');
const TRIALS = {
  trial1_low:  { open: mel(['G4', 'B4', 'D5', 'C5', 'B4', 'A4', 'G4']), close: mel(['A4', 'F#4', 'E4', 'F#4', 'A4', 'C5', 'E5']), seed: 41 },
  trial2_high: { open: mel(['E5', 'D5', 'B4', 'A4', 'G4', 'A4', 'B4']), close: mel(['E5', 'D5', 'B4', 'A4', 'G4', 'A4', 'B4']), seed: 57 },
};
const info = {};
for (const [k, T] of Object.entries(TRIALS)) {
  const S = new Score('The Fold Test: ' + k, 60), pedal = [];
  const t0 = 1.0, oEnd = t0 + 8, c0 = oEnd + 30, cEnd = c0 + 8;
  const chord = t => ['G2', 'D3', 'G3', 'B3'].forEach((n, j) => S.add({ t: t + j * 0.04, src: 'piano', note: n, vel: 0.3 - 0.03 * j, len: 8 }));
  S.mark(t0, 'opening melody'); chord(t0); pedal.push([t0, oEnd]);
  S.add({ t: t0, src: 'phrase', bpm: 60, notes: T.open, vel: 0.68, pan: -0.15, ring: 0.5 });
  S.mark(oEnd, 'rain');
  S.rain(oEnd - 0.5, c0 + 0.5, [[oEnd - 0.5, 0], [oEnd + 2, 2.2], [oEnd + 12, 1.4], [oEnd + 21, 2.4], [c0 - 1, 1.2], [c0 + 0.5, 0]], { vel: 0.3, seed: T.seed });
  S.mark(c0, 'closing passage'); chord(c0); pedal.push([c0, cEnd]);
  S.add({ t: c0, src: 'phrase', bpm: 60, notes: T.close, vel: 0.68, pan: -0.15, ring: 0.5 });
  const sc = S.write(`${k}.score.json`, { tail: 3, gain_db: 0, note: 'Fold test stimulus' });
  sc.length = cEnd + 3; sc.pedal = pedal; require('fs').writeFileSync(`${k}.score.json`, JSON.stringify(sc));
  info[k] = { opening: [t0, oEnd], closing: [c0, cEnd], question_at: cEnd + 2, clock_d_s: cEnd + 2 - oEnd, open: T.open, close: T.close };
}
require('fs').writeFileSync('design.json', JSON.stringify(info, null, 1)); console.log(JSON.stringify(info));
