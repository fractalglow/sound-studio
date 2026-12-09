// Listening, washboard v0.2 after Colin heard it as "a plastic comb, too fast": the same strokes with the sheet's damping at
// three settings and the thimble's ring off or on, at hand speeds of 25 and 35 ribs a second, then a bar of the blues pattern
// with each. Writes wb_variants.wav and wb_variants.json (what plays when).
// usage: node wb_variants.js out.wav
const { renderScore } = require('../../models/score.js'); const fs = require('fs');
const V = [['A: as published (damping 0.04, no thimble ring)', { eta: 0.04, thimble: false }], ['B: damping 0.04, thimble rings', { eta: 0.04 }], ['C: damping 0.01, thimble rings', { eta: 0.01 }], ['D: damping 0.004, thimble rings', { eta: 0.004 }]];
const ev = [], parts = []; let t = 0.3; const B = 0.75, SW = 2.5 / 3.5;
for (const [name, o] of V) {
  parts.push({ t, what: name });
  for (const rate of [25, 35]) { ev.push({ t, src: 'washboard', version: '0.2', act: 'scrape', len: 0.4, rate, vel: 0.6, seed: 3, ...o }); t += 0.9; }
  ev.push({ t, src: 'washboard', version: '0.2', act: 'tap', vel: 0.6, seed: 4, ...o }); t += 0.9;
  for (let b = 0; b < 4; b++) ev.push({ t: +(t + (b + SW) * B).toFixed(4), src: 'washboard', version: '0.2', act: 'scrape', len: 0.12, rate: 35, vel: 0.42 * 0.8, pan: 0.35, seed: 1800 + b, ...o });
  for (const b of [1, 3]) ev.push({ t: +(t + b * B).toFixed(4), src: 'washboard', version: '0.2', act: 'tap', vel: 0.4, pan: 0.35, seed: 1900 + b, ...o });
  for (const b of [0, 2]) ev.push({ t: +(t + b * B).toFixed(4), src: 'stomp', version: '0.2', vel: 0.6, pan: -0.1, seed: 1700 + b });
  t += 4 * B + 1.2;
}
const r = renderScore({ length: t, events: ev }), n = r.L.length, b = Buffer.alloc(44 + n * 4); let pk = 1e-9; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(r.L[i]), Math.abs(r.R[i]));
b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(r.sr, 24); b.writeUInt32LE(r.sr * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
for (let i = 0; i < n; i++) { b.writeInt16LE(Math.round(r.L[i] / pk * 0.9 * 32767), 44 + i * 4); b.writeInt16LE(Math.round(r.R[i] / pk * 0.9 * 32767), 46 + i * 4); }
fs.writeFileSync(process.argv[2], b); fs.writeFileSync(process.argv[2].replace(/\.wav$/, '.json'), JSON.stringify(parts)); console.log((n / r.sr).toFixed(1), 's', parts.map(p => p.t.toFixed(1) + ' ' + p.what).join(' | '));
