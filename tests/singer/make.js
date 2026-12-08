const { renderScore } = require('../../models/score.js'); const fs = require('fs');
function wav(file, L, R, sr) { const n = L.length, b = Buffer.alloc(44 + n * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
  let pk = 1e-9; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i])); const s = 0.9 / pk;
  for (let i = 0; i < n; i++) { b.writeInt16LE(Math.round(L[i] * s * 32767), 44 + i * 4); b.writeInt16LE(Math.round(R[i] * s * 32767), 46 + i * 4); } fs.writeFileSync(file, b); }
const V = ['iy', 'ih', 'ey', 'eh', 'ae', 'aa', 'ao', 'ow', 'uh', 'uw', 'ah', 'er'];
let ev = V.map((v, k) => ({ t: 0.3 + k * 1.6, src: 'sing', ph: v, note: 'E4', len: 1.2, vel: 0.5 }));
let r = renderScore({ length: 0.3 + V.length * 1.6 + 0.5, room: false, events: ev }); wav('vowels.wav', r.L, r.R, r.sr);
fs.writeFileSync('vowels.json', JSON.stringify(ev));
const W = [['blue', 'b l uw'], ['time', 't ay m'], ['seam', 's iy m'], ['home', 'h ow m'], ['one', 'w ah n'], ['two', 't uw'], ['band', 'b ae n d'],
           ['quiet', 'k w ay'], ['kept', 'k eh p t'], ['glad', 'g l ae d'], ['low', 'l ow'], ['now', 'n aw'], ['four', 'f ao r'], ['string', 's t r ih ng'], ['bend', 'b eh n d'], ['twelve', 't w eh l v']];
ev = W.map(([w, p], k) => ({ t: 0.4 + k * 1.1, src: 'sing', ph: p, note: 'E4', len: 0.7, vel: 0.5, word: w }));
r = renderScore({ length: 0.4 + W.length * 1.1 + 0.5, room: false, events: ev }); wav('words.wav', r.L, r.R, r.sr);
fs.writeFileSync('words.json', JSON.stringify(ev)); console.log('sr', r.sr, r.said && r.said.slice(0, 200));
// loudness against the old voice: the same note, sung "aa" and the synth voice on "a"
r = renderScore({ length: 3.5, room: false, events: [{ t: 0.2, src: 'sing', ph: 'aa', note: 'E4', len: 1.2, vel: 0.5 }, { t: 1.9, src: 'synth', patch: 'voice', vowel: 'a', note: 'E4', len: 1.2, vel: 0.5 }] });
let e1 = 0, e2 = 0; const a = Math.round(0.5 * r.sr), m = Math.round(1.7 * r.sr);
for (let i = a; i < a + r.sr; i++) e1 += r.L[i] ** 2; for (let i = m + Math.round(0.3 * r.sr); i < m + Math.round(1.3 * r.sr); i++) e2 += r.L[i] ** 2;
console.log('singer vs synth voice, dB:', (10 * Math.log10(e1 / e2)).toFixed(1));
ev = V.map((v, k) => ({ t: 0.3 + k * 1.6, src: 'sing', ph: v, note: 'E3', len: 1.2, vel: 0.5 }));
r = renderScore({ length: 0.3 + V.length * 1.6 + 0.5, room: false, events: ev }); wav('vowels_low.wav', r.L, r.R, r.sr); fs.writeFileSync('vowels_low.json', JSON.stringify(ev));
