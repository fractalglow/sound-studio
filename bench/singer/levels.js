// level of each consonant's noise against the vowel beside it, to set FRIC
const { renderScore } = require('../../models/score.js');
const W = [['s', 's aa'], ['sh', 'sh aa'], ['f', 'f aa'], ['t', 't aa'], ['k', 'k aa']];
for (const [c, p] of W) {
  const r = renderScore({ length: 2, room: false, events: [{ t: 0.5, src: 'sing', ph: p, note: 'E4', len: 1, vel: 0.5 }] });
  const { singPlan } = require('../../models/singer.js'); const pl = singPlan(p, 1), sr = r.sr;
  const rms = (a, b) => { let e = 0; for (let i = Math.round(a * sr); i < Math.round(b * sr); i++) e += r.L[i] ** 2; return Math.sqrt(e / ((b - a) * sr)); };
  const cs = 0.5 + pl.start, ce = 0.5 + pl.seg[pl.seg.length - 2][1];
  console.log(c, 'noise vs vowel, dB:', (20 * Math.log10(rms(cs + 0.01, 0.5 - 0.005) / rms(0.7, 1.2))).toFixed(1));
}
