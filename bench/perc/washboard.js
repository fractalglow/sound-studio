// Washboard v0.2 calibration: scrapes at 30, 60 and 90 ribs a second, taps at three strengths, one scrape at three speeds
// of hand, and the piano C3 for level; v0.1's same scrape and tap beside them. Writes washboard.wav (the take) and
// washboard.json (events, the board's lowest modes, the Hertz contact times). Read by washboard_read.py.
const { renderScore } = require('../../models/score.js'); const P = require('../../models/percussion.js'); const fs = require('fs');
function wav(file, L, sr) { const n = L.length, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  let pk = 1e-9; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(L[i])); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(L[i] / pk * 0.9 * 32767), 44 + i * 2); fs.writeFileSync(file, b); return pk; }
const ev = [], parts = [];
let t = 0.2; const add = (e, what) => { ev.push({ t, ...e }); parts.push({ t, what, ...e }); };
for (const rate of [30, 60, 90]) { add({ src: 'washboard', version: '0.2', act: 'scrape', len: 0.5, rate, vel: 0.6, seed: 3 }, `scrape ${rate}/s`); t += 0.9; }
for (const vel of [0.3, 0.6, 1.0]) { add({ src: 'washboard', version: '0.2', act: 'tap', vel, seed: 4 }, `tap vel ${vel}`); t += 0.6; }
add({ src: 'washboard', version: '0.2', act: 'scrape', len: 0.09, rate: 75, vel: 0.42, seed: 5 }, 'scrape as in the blues (0.09 s, 75/s)'); t += 0.5;
add({ src: 'washboard', act: 'scrape', len: 0.5, rate: 60, vel: 0.6, seed: 3 }, 'v0.1 scrape 60/s'); t += 0.9;
add({ src: 'washboard', act: 'tap', vel: 0.6, seed: 4 }, 'v0.1 tap vel 0.6'); t += 0.6;
add({ src: 'piano', note: 'C3', vel: 0.6, len: 0.6 }, 'piano C3'); t += 1.0;
const r = renderScore({ length: t, room: false, events: ev }); const pk = wav('washboard.wav', r.L, r.sr);
fs.writeFileSync('washboard.json', JSON.stringify({ sr: r.sr, peak: pk, parts, modes: P.WASHBOARD.modes.slice(0, 30).map(m => ({ m: m.m, n: m.n, f: +m.f.toFixed(1) })),
  modeCount: P.WASHBOARD.modes.length, hertz_us: { tap_v0_32: +(P.hertzTau(0.32 * 0.6) * 1e6).toFixed(1), scrape_60: +(P.hertzTau(60 * 0.012 * Math.PI * 0.004 / 0.012 * 0.5 * 1.2) * 1e6).toFixed(1) } }, null, 1));
console.log('washboard.wav', t.toFixed(1), 's');
