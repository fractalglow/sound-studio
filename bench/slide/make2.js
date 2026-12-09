// Slide2 calibration: what slide2 changed against slide v0.1, part by part. Writes slide2.wav and slide2.json; read by
// read2.py. Each comparison plays the same note both ways, dry.
const { renderScore } = require('../../models/score.js'); const fs = require('fs');
function wav(file, L, sr) { const n = L.length, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  let pk = 1e-9; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(L[i])); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(L[i] / pk * 0.9 * 32767), 44 + i * 2); fs.writeFileSync(file, b); }
const ev = [], parts = []; let t = 0.2;
const add = (e, what, dur) => { ev.push({ t, src: 'string', vel: 0.7, seed: 5, ...e }); parts.push({ t, what, dur, ...e }); t += dur; };
// 1. a glide: D3 on the D2 string, held 0.4 s, up a fourth to G3 over 0.6 s, held; both versions, no vibrato
for (const v of ['slide', 'slide2'])
  add({ version: v, note: 'D3', open: 'D2', len: 2.2, slide: [[0, 0], [0.4, 0], [1.0, 500], [2.0, 500]], vib: { depth: 0 } }, `glide ${v}`, 2.8);
// 2. sustain: A2, E3, A3 on the A2 string held 6 s, no vibrato: fretted, slide, slide2
for (const [note, open] of [['A2', 'A2'], ['E3', 'A2'], ['A3', 'A2']]) {
  add({ version: '0.8', note, len: 6 }, `sustain fretted ${note}`, 6.3);
  add({ version: 'slide', note, open, len: 6, slide: [[0, 0]], vib: { depth: 0 } }, `sustain slide ${note}`, 6.3);
  add({ version: 'slide2', note, open, len: 6, slide: [[0, 0]], vib: { depth: 0 } }, `sustain slide2 ${note}`, 6.3);
}
// 3. vibrato as it grows, by default, on G3 (G2 string) and on G4 (same string, an octave up the neck): slide2
for (const [note, open] of [['G3', 'G2'], ['G4', 'G2']])
  add({ version: 'slide2', note, open, len: 3, slide: [[0, 0]] }, `vibrato slide2 ${note}`, 3.6);
// 4. the attack: D3 plucked, held, no vibrato: slide v0.1's pick against slide2's fingertip
for (const v of ['slide', 'slide2'])
  add({ version: v, note: 'D3', open: 'D2', len: 1.5, slide: [[0, 0]], vib: { depth: 0 } }, `attack ${v}`, 2.2);
// 5. the end of a note: 1.0 s held then let go, default release
for (const v of ['slide', 'slide2'])
  add({ version: v, note: 'A3', open: 'A2', len: 1.0, slide: [[0, 0]], vib: { depth: 0 } }, `release ${v}`, 2.0);
const r = renderScore({ length: t + 0.3, room: false, events: ev }); wav('slide2.wav', r.L, r.sr);
fs.writeFileSync('slide2.json', JSON.stringify({ sr: r.sr, parts }, null, 1)); console.log('slide2.wav', t.toFixed(1), 's');
