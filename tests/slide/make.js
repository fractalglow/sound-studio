// Slide guitar calibration (string version "slide"): what the slide does to pitch, decay, vibrato and the windings.
// Writes slide.wav and slide.json (each part: its time, the path asked, what to read). Read by read.py.
const { renderScore } = require('../../models/score.js'); const fs = require('fs');
function wav(file, L, sr) { const n = L.length, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  let pk = 1e-9; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(L[i])); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(L[i] / pk * 0.9 * 32767), 44 + i * 2); fs.writeFileSync(file, b); }
const ev = [], parts = []; let t = 0.2;
const add = (e, what, dur) => { ev.push({ t, src: 'string', len: dur - 0.1, vel: 0.7, seed: 5, ...e }); parts.push({ t, what, dur, ...e }); t += dur; };
// 1. pitch: from D3 up a fourth to G3 in 0.25 s, held still (no vibrato), then down to E3
add({ version: 'slide', note: 'D3', open: 'D2', slide: [[0, 0], [0.4, 0], [0.65, 500], [1.6, 500], [1.85, 200], [2.6, 200]], vib: { depth: 0 } }, 'pitch path', 2.8);
// 2. decay: the same notes fretted (string 0.8, no bend) and under the slide, at three heights
for (const [note, open] of [['A2', 'A2'], ['E3', 'A2'], ['A3', 'A2']]) {
  add({ version: '0.8', note }, `fretted ${note}`, 3.0);
  add({ version: 'slide', note, open, slide: [[0, 0]], vib: { depth: 0 } }, `slide ${note}`, 3.0);
}
// 3. vibrato as asked by default, on G3
add({ version: 'slide', note: 'G3', open: 'G2', slide: [[0, 0]] }, 'vibrato default (5.5 Hz, 14 cents)', 2.5);
// 4. the windings: a fast slide on the low E (wound) from E2 up an octave in 0.4 s, and the same on a plain string
add({ version: 'slide', note: 'E2', open: 'E2', slide: [[0, 0], [0.3, 0], [0.7, 1200], [1.6, 1200]], vib: { depth: 0 } }, 'fast slide, wound string', 2.0);
add({ version: 'slide', note: 'E2', open: 'E2', wound: false, slide: [[0, 0], [0.3, 0], [0.7, 1200], [1.6, 1200]], vib: { depth: 0 } }, 'fast slide, same string without the windings', 2.0);
const r = renderScore({ length: t + 0.3, room: false, events: ev }); wav('slide.wav', r.L, r.sr);
fs.writeFileSync('slide.json', JSON.stringify({ sr: r.sr, parts }, null, 1)); console.log('slide.wav', t.toFixed(1), 's');
