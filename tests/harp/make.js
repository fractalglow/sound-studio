const { renderScore } = require('../../models/score.js'); const { harpHole, HARP_BLOW, HARP_DRAW } = require('../../models/harmonica.js'); const fs = require('fs');
function wav(file, L, sr) { const n = L.length, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  let pk = 1e-9; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(L[i])); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(L[i] / pk * 0.9 * 32767), 44 + i * 2); fs.writeFileSync(file, b); }
// every hole, blow and draw, on a C harp: 1 s each
let ev = [], meta = [], t = 0.2;
for (let h = 1; h <= 10; h++) for (const dir of ['blow', 'draw']) { ev.push({ t, src: 'harp', key: 'C', hole: h, dir, len: 0.8, vel: 0.6 }); meta.push({ t, hole: h, dir, midi: harpHole('C', h, dir).midi }); t += 1.1; }
let r = renderScore({ length: t + 0.4, room: false, events: ev }); wav('holes.wav', r.L, r.sr); fs.writeFileSync('holes.json', JSON.stringify(meta));
// bends asked to two semitones (and more) on every bending hole, held 0.6 s at the bottom
ev = []; meta = []; t = 0.2;
for (const [h, dir] of [[1, 'draw'], [2, 'draw'], [3, 'draw'], [4, 'draw'], [5, 'draw'], [6, 'draw'], [8, 'blow'], [9, 'blow'], [10, 'blow']]) {
  ev.push({ t, src: 'harp', key: 'C', hole: h, dir, len: 1.2, vel: 0.6, bend: [[0, 0], [0.3, -400], [1.2, -400]] }); meta.push({ t, hole: h, dir, midi: harpHole('C', h, dir).midi, floor: harpHole('C', h, dir).floor }); t += 1.5; }
r = renderScore({ length: t + 0.4, room: false, events: ev }); wav('bends.wav', r.L, r.sr); fs.writeFileSync('bends.json', JSON.stringify(meta)); console.log(r.said.filter(s => /limit/.test(s)).length, 'bends held at their limit');
// loudness against the piano: hole 4 blow (C5) and a piano C5 at vel 0.6
r = renderScore({ length: 3, room: false, events: [{ t: 0.1, src: 'harp', key: 'C', hole: 4, dir: 'blow', len: 1, vel: 0.6 }, { t: 1.6, src: 'piano', note: 'C5', vel: 0.6, len: 1 }] });
let e1 = 0, e2 = 0; for (let i = Math.round(0.3 * r.sr); i < Math.round(1.0 * r.sr); i++) e1 += r.L[i] ** 2; for (let i = Math.round(1.62 * r.sr); i < Math.round(2.32 * r.sr); i++) e2 += r.L[i] ** 2;
console.log('harp vs piano over 0.7 s, dB:', (10 * Math.log10(e1 / e2)).toFixed(1), '| sr', r.sr);
