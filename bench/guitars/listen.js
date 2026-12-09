// Listening for the nylon guitar and unison (2026-12-09). usage: node listen.js study.wav unison.wav
//   study: an original arpeggio study in A minor for one nylon guitar, thumb on the bass, fingers p i m a m i, 72 bpm in
//     3/4, notes left to ring; in the stone hall from near.
//   unison: an original melody, four times: one nylon guitar; two in unison; three in unison; three with the third a
//     steel-string guitar (string v0.7). Same written notes each time.
const { renderScore } = require('../../models/score.js'), fs = require('fs');
function wav(file, r) { const n = r.L.length, b = Buffer.alloc(44 + n * 4); let pk = 1e-9; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(r.L[i]), Math.abs(r.R[i]));
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(r.sr, 24); b.writeUInt32LE(r.sr * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) { b.writeInt16LE(Math.round(r.L[i] / pk * 0.9 * 32767), 44 + i * 4); b.writeInt16LE(Math.round(r.R[i] / pk * 0.9 * 32767), 46 + i * 4); } fs.writeFileSync(file, b); }
// the study
const Q = 60 / 72, E8 = Q / 2, BAR = 3 * Q, ev = [];
const bars = [['A2', 'A3', 'C4', 'E4'], ['F2', 'A3', 'D4', 'F4'], ['E2', 'G#3', 'D4', 'E4'], ['A2', 'A3', 'C4', 'A4'],
              ['F2', 'A3', 'C4', 'F4'], ['G2', 'B3', 'D4', 'G4'], ['E2', 'G3', 'C4', 'E4'], ['E2', 'G#3', 'B3', 'E4']];
bars.forEach(([p, i, m, a], b) => { const t0 = 0.4 + b * BAR, sw = b % 2 ? 0.012 : 0;
  ev.push({ t: t0, src: 'nylon', note: p, len: BAR + 0.6, vel: 0.62, touch: 'flesh', guitar: 'g1' });
  [i, m, a, m, i].forEach((n, k) => ev.push({ t: +(t0 + (k + 1) * E8 + (k % 2 ? sw : 0)).toFixed(4), src: 'nylon', note: n, len: (k === 2 ? 1.6 : 1.1), vel: k === 2 ? 0.6 : 0.45, guitar: 'g1' })); });
const tEnd = 0.4 + bars.length * BAR;
['A2', 'E3', 'A3', 'C4', 'E4'].forEach((n, k) => ev.push({ t: +(tEnd + k * 0.045).toFixed(4), src: 'nylon', note: n, len: 5, vel: 0.55 - k * 0.02, guitar: 'g1' }));
wav(process.argv[2], renderScore({ length: tEnd + 6, room: { listener: 'near' }, events: ev }));
// the melody, four times
const mel = 'E4:1 G4:0.5 A4:0.5 B4:1 A4:0.5 G4:0.5 E4:1.5 D4:0.5 E4:2 G4:1 A4:0.5 B4:0.5 D5:1 B4:0.5 A4:0.5 G4:1 E4:1 D4:1 E4:2'.split(' ');
const QB = 60 / 96, U = []; let t = 0.4;
const takes = [{ unison: 0 }, { unison: 2 }, { unison: 3 }, { unison: 3, players: [{}, {}, { src: 'string', version: '0.7', pos: 0.18 }] }];
takes.forEach((tk, j) => { let u = t;
  for (const tok of mel) { const [n, d] = tok.split(':'), dur = +d * QB;
    U.push({ t: +u.toFixed(4), src: 'nylon', note: n, len: dur + 0.25, vel: 0.6, part: `take${j}`, guitar: `take${j}`, ...(tk.unison ? { unison: tk.unison, unison_seed: 3 + j } : {}), ...(tk.players ? { players: tk.players } : {}) }); u += dur; }
  t = u + 2.0; });
wav(process.argv[3], renderScore({ length: t + 1, room: { listener: 'near' }, events: U }));
console.log('takes start at', [0, 1, 2, 3].map(j => (0.4 + j * (mel.reduce((s, x) => s + +x.split(':')[1], 0) * QB + 2)).toFixed(1)).join(', '), 's');
