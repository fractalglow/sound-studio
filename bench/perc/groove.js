// Listening: four bars of Discontinuity Blues' rhythm section (washboard: a scrape on each swung off-beat, taps on 2 and 4;
// stomps on 1 and 3), at 80 bpm, first with percussion v0.1, then the same bars with v0.2, in the studio's room.
// usage: node groove.js out.wav
const { renderScore } = require('../../models/score.js'); const fs = require('fs');
const B = 60 / 80, BAR = 4 * B, SW = 2.5 / 3.5, ev = [];
for (const [k, version] of [[0, undefined], [1, '0.2']]) for (let bar = 0; bar < 4; bar++) {
  const t = 0.3 + k * (4 * BAR + 1.2) + bar * BAR, v = version ? { version } : {};
  for (const b of [0, 2]) ev.push({ t: +(t + b * B).toFixed(4), src: 'stomp', vel: 0.55 * (b === 0 ? 1.1 : 1), pan: -0.1, seed: 1700 + b, ...v });
  for (let b = 0; b < 4; b++) ev.push({ t: +(t + (b + SW) * B).toFixed(4), src: 'washboard', act: 'scrape', len: 0.09, rate: 75, vel: 0.42 * 0.8, pan: 0.35, seed: 1800 + b, ...v });
  for (const b of [1, 3]) ev.push({ t: +(t + b * B).toFixed(4), src: 'washboard', act: 'tap', vel: 0.5 * 0.8, pan: 0.35, seed: 1900 + b, ...v });
}
const r = renderScore({ length: 0.3 + 2 * (4 * BAR + 1.2), events: ev });
const n = r.L.length, b = Buffer.alloc(44 + n * 4); let pk = 1e-9; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(r.L[i]), Math.abs(r.R[i]));
b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(r.sr, 24); b.writeUInt32LE(r.sr * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
for (let i = 0; i < n; i++) { b.writeInt16LE(Math.round(r.L[i] / pk * 0.9 * 32767), 44 + i * 4); b.writeInt16LE(Math.round(r.R[i] / pk * 0.9 * 32767), 46 + i * 4); }
fs.writeFileSync(process.argv[2], b); console.log(process.argv[2], (n / r.sr).toFixed(1), 's');
