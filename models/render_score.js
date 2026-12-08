// usage: node render_score.js score.json out.wav [dry|near|middle|mouth]   (stereo 16-bit; the last puts it in the space)
const fs = require('fs');
const { renderScore } = require('./score.js');
const [, , inp, out, where] = process.argv;
const score = JSON.parse(fs.readFileSync(inp, 'utf8'));
const opts = where === 'dry' ? { room: null } : where ? { room: { listener: where } } : {};
// a score whose "space" is "forest" (models/forest.js): each group of events sharing a position "at": [x, y, height]
// is rendered dry, then heard from "listener" in the forest; the nearest source's direct sound keeps its dry level
let L, R, sr, said;
if (score.space === 'forest' && where !== 'dry') {
  const { forestRender } = require('./forest.js');
  const groups = {}; for (const e of score.events) { const k = JSON.stringify(e.at || [0, 10, 5]); (groups[k] = groups[k] || []).push(e); }
  const stems = []; said = [];
  for (const [k, evs] of Object.entries(groups)) {
    const r = renderScore({ ...score, events: evs }, score.sr || 44100, { room: null }); sr = r.sr; said.push(...r.said);
    const mono = new Float32Array(r.L.length); for (let i = 0; i < mono.length; i++) mono[i] = 0.5 * (r.L[i] + r.R[i]);
    stems.push({ mono, at: JSON.parse(k) });
  }
  const lis = score.listener || [0, 0, 1.6];
  const out = forestRender(stems, sr, { listener: lis, seed: score.forest_seed ?? 11 });
  // level_at_m: a solo from a piece keeps the piece's level (the far bird alone still sounds far), not its own nearest source's
  const near = score.level_at_m ?? Math.min(...out.info.map(i => i.distance_m)), n0 = Math.round((+score.length || 60) * sr);
  L = out.L.subarray(0, n0).map(v => v * near); R = out.R.subarray(0, n0).map(v => v * near);
  said.push('in the forest, heard from ' + JSON.stringify(lis) + ': ' + out.info.map(i => `a source at ${i.distance_m} m (${i.taps} paths)`).join(', '));
} else ({ L, R, sr, said } = renderScore(score, score.sr || 44100, opts));
const n = L.length, buf = Buffer.alloc(44 + n * 4);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write('WAVEfmt ', 8);
buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
buf.write('data', 36); buf.writeUInt32LE(n * 4, 40);
const q = v => Math.max(-32768, Math.min(32767, Math.round(v * 32767)));
for (let k = 0; k < n; k++) { buf.writeInt16LE(q(L[k]), 44 + 4 * k); buf.writeInt16LE(q(R[k]), 46 + 4 * k); }
fs.writeFileSync(out, buf);
console.log(said.join('\n'));
