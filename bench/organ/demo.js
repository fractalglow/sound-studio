// Listening: the organ in the studio's room. A shuffle comp in D, 80 bpm: D9, G9, D9, A9 (two bars each), drawbars
// 888000000, the rotors slow, brought up to fast for bars 5-6 and let back down. Then the same bars under the slide phrase
// (bench/slide/lick.js's notes), organ at 808000000, rotors slow. usage: node demo.js organ.wav duet.wav
const { renderScore } = require('../../models/score.js'); const fs = require('fs');
const B = 0.75, BAR = 4 * B, SW = 2.5 / 3.5;
const CH = { D9: ['D3', 'F#3', 'C4', 'E4'], G9: ['D3', 'F3', 'A3', 'B3'], A9: ['C#3', 'G3', 'B3', 'E4'] };
const comp = (t0, reg, bars) => { const ev = []; bars.forEach((c, b) => { const t = t0 + b * BAR;
  ev.push({ t, src: 'organ', notes: CH[c], len: 1.2 * B, drawbars: reg });                         // long on 1
  ev.push({ t: t + (1 + SW) * B, src: 'organ', notes: CH[c], len: 0.35 * B, drawbars: reg });       // a swung stab
  ev.push({ t: t + 2 * B, src: 'organ', notes: CH[c], len: 1.0 * B, drawbars: reg });
  ev.push({ t: t + (3 + SW) * B, src: 'organ', notes: CH[c], len: 0.3 * B, drawbars: reg }); }); return ev; };
const out = (file, ev, len) => { const r = renderScore({ length: len, events: ev }), n = r.L.length, b = Buffer.alloc(44 + n * 4); let pk = 1e-9;
  for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(r.L[i]), Math.abs(r.R[i]));
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(r.sr, 24); b.writeUInt32LE(r.sr * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) { b.writeInt16LE(Math.round(r.L[i] / pk * 0.9 * 32767), 44 + i * 4); b.writeInt16LE(Math.round(r.R[i] / pk * 0.9 * 32767), 46 + i * 4); }
  fs.writeFileSync(file, b); console.log(file, (n / r.sr).toFixed(1), 's |', r.said[0]); };
const bars = ['D9', 'D9', 'G9', 'G9', 'D9', 'D9', 'A9', 'A9'];
out(process.argv[2], [...comp(0.3, '888000000', bars), { t: 0.3 + 4 * BAR, src: 'leslie', speed: 'fast' }, { t: 0.3 + 6 * BAR, src: 'leslie', speed: 'slow' }], 0.3 + 8 * BAR + 2);
// the duet: the slide phrase from bench/slide/lick.js over four bars of comp
const sl = (beat, note, open, path, len, o = {}) => ({ t: +(0.3 + beat * B).toFixed(4), src: 'string', version: 'slide', note, open, slide: path, len, vel: 0.75, pos: 0.15, seed: Math.round(beat * 10), ...o });
const lick = [sl(0, 'G3', 'D3', [[0, 0], [0.08, 0], [0.2, 200]], 2.2), sl(1.7, 'C4', 'A3', [[0, 0], [0.1, 200]], 1.0, { vib: { depth: 10 } }),
  sl(2.7, 'E4', 'D4', [[0, 0], [0.12, 160], [0.9, 160]], 1.6, { vib: { depth: 18, rate: 5 } }), sl(4.3, 'D4', 'D4', [[0, 0], [0.3, 0], [0.55, -300]], 1.4),
  sl(6, 'A3', 'A3', [[0, 0], [0.2, 0]], 1.2), sl(7.2, 'C4', 'A3', [[0, 0], [0.06, 0], [0.16, 200], [0.6, 200], [0.9, -20]], 1.3, { vib: { depth: 12 } }),
  sl(8.5, 'G3', 'D3', [[0, 0], [0.4, -700]], 0.9, { vib: { depth: 0 } }), sl(9.4, 'C3', 'D2', [[0, 0], [0.18, 200]], 3.2, { vib: { depth: 16, rate: 5.5, after: 0.4 } })];
out(process.argv[3], [...comp(0.3, '808000000', ['D9', 'D9', 'G9', 'D9']).map(e => ({ ...e, gain_db: -6 })), ...lick], 0.3 + 4 * BAR + 2);
