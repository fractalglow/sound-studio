// Harmonica v0.2, expression calibration: each new control alone, on an A harp, written as dry wavs for the ear.
// usage: node expression.js outdir [version]
const { harpInto } = require('../../models/harmonica.js'); const fs = require('fs'); const SR = 44100, out = process.argv[2];
const CASES = {
  swell:  { hole: 4, dir: 'draw', len: 2.0, vel: 0.7, breath: [[0, 0.45], [1.6, 1.0], [2.0, 0.9]] },
  accent: { hole: 4, dir: 'draw', len: 1.5, vel: 0.7, breath: [[0, 1.3], [0.12, 0.7], [1.5, 0.75]] },
  vib:    { hole: 4, dir: 'draw', len: 2.5, vel: 0.6, vib: 0.8, vibOn: 0.4, vibRate: 5.6 },
  warble: { hole: 4, dir: 'draw', len: 2.5, vel: 0.6, warble: 0.8, warbleRate: 5.0 },
  bendvib:{ hole: 3, dir: 'draw', len: 2.5, vel: 0.6, bend: [[0, -100]], vib: 0.6, vibOn: 0.3, bendVib: 35 },
  shake:  { holes: [4, 5], dir: 'draw', len: 2.0, vel: 0.6, shake: 6.5 },
  drift:  { hole: 4, dir: 'draw', len: 3.0, vel: 0.6, drift: 1.0 },
  plain:  { hole: 4, dir: 'draw', len: 2.5, vel: 0.6 } };
for (const [k, o] of Object.entries(CASES)) {
  const n = Math.round((o.len + 0.4) * SR), L = new Float32Array(n), R = new Float32Array(n);
  harpInto(L, R, SR, 0.05, { key: 'A', seed: 11, ...(process.argv[3] ? { version: process.argv[3] } : {}), ...o });
  const buf = Buffer.alloc(44 + 2 * n); buf.write('RIFF', 0); buf.writeUInt32LE(36 + 2 * n, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(2 * n, 40);
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, (L[i] + R[i]) * 0.7)) * 32767), 44 + 2 * i);
  fs.writeFileSync(`${out}/harp_expr${process.argv[3] ? '_v' + process.argv[3] : ''}_${k}.wav`, buf);
}
fs.writeFileSync(`${out}/harp_expr_cases.json`, JSON.stringify(CASES)); console.log('done');
