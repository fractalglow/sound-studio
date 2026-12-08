// Stomp v0.2 calibration: stamps at three strengths, v0.1's stomp, and the piano C3 for level. Writes stomp.wav and
// stomp.json (events, the floor's lowest modes). Read by stomp_read.py.
const { renderScore } = require('../../models/score.js'); const P = require('../../models/percussion.js'); const fs = require('fs');
function wav(file, L, sr) { const n = L.length, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  let pk = 1e-9; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(L[i])); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(L[i] / pk * 0.9 * 32767), 44 + i * 2); fs.writeFileSync(file, b); return pk; }
const ev = [], parts = []; let t = 0.2; const add = (e, what, dt) => { ev.push({ t, ...e }); parts.push({ t, what, ...e }); t += dt; };
for (const vel of [0.4, 0.7, 1.0]) add({ src: 'stomp', version: '0.2', vel, seed: 3 }, `stomp vel ${vel}`, 1.0);
add({ src: 'stomp', vel: 0.7, seed: 3 }, 'v0.1 stomp vel 0.7', 1.0);
add({ src: 'piano', note: 'C3', vel: 0.6, len: 0.6 }, 'piano C3', 1.0);
const r = renderScore({ length: t, room: false, events: ev }); const pk = wav('stomp.wav', r.L, r.sr);
fs.writeFileSync('stomp.json', JSON.stringify({ sr: r.sr, peak: pk, parts, modeCount: P.FLOOR.modes.length, bayCount: P.FLOOR.bay.length, bay: P.FLOOR.bay.slice(0, 10).map(m => ({ m: m.m, n: m.n, f: +m.f.toFixed(1) })), modes: P.FLOOR.modes.slice(0, 20).map(m => ({ m: m.m, n: m.n, f: +m.f.toFixed(1) })) }, null, 1));
console.log('stomp.wav', t.toFixed(1), 's');
