// Render a take: a list of plucks through one string version, to 16-bit WAV.
// usage: node render.js <version> <out.wav> [plan.json]
const fs = require('fs');
const { STRING_VERSIONS } = require('./string.js');
const [, , ver, out, planPath] = process.argv;
const sr = 44100;
// Default plan: the six open strings of a guitar in standard tuning, then E5 and A5
// (12th and 17th fret of the high E), each alone, 3 s apart, so the ear can read each note.
const NOTES = { E2: 82.4069, A2: 110.0, D3: 146.832, G3: 195.998, B3: 246.942, E4: 329.628, E5: 659.255, A5: 880.0 };
const plan = planPath ? JSON.parse(fs.readFileSync(planPath, 'utf8'))
  : Object.entries(NOTES).map(([n, f], i) => ({ t: i * 3, note: n, f0: f, len: 3, seed: 7 + i }));
const total = Math.max(...plan.map(p => p.t + p.len));
const y = new Float32Array(Math.ceil(total * sr));
for (const p of plan) {
  const s = new STRING_VERSIONS[ver](sr);
  s.pluck(p.f0, { seed: p.seed, vel: p.vel, pos: p.pos, give: p.give });
  const a = Math.round(p.t * sr), n = Math.round(p.len * sr);
  for (let k = 0; k < n; k++) y[a + k] += s.tick();
}
let peak = 0; for (const v of y) peak = Math.max(peak, Math.abs(v));
const gain = peak > 0.89 ? 0.89 / peak : 1; // never clip; report it if we had to turn down
const buf = Buffer.alloc(44 + y.length * 2);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + y.length * 2, 4); buf.write('WAVEfmt ', 8);
buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
buf.write('data', 36); buf.writeUInt32LE(y.length * 2, 40);
for (let k = 0; k < y.length; k++) buf.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(y[k] * gain * 32767))), 44 + 2 * k);
fs.writeFileSync(out, buf);
fs.writeFileSync(out.replace(/\.wav$/, '.plan.json'), JSON.stringify(plan));
fs.writeFileSync(out.replace(/\.wav$/, '.meta.json'), JSON.stringify({ version: ver, peak, gain, sr }));
console.log(`v${ver}: ${plan.length} plucks, ${total}s, peak ${peak.toFixed(3)}, gain ${gain.toFixed(3)}`);
