const { renderScore } = require('../../models/score.js'); const fs = require('fs');
function wav(file, L, sr) { const n = L.length, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  let pk = 1e-9; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(L[i])); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(L[i] / pk * 0.9 * 32767), 44 + i * 2); fs.writeFileSync(file, b); return pk; }
const rms = (r, a, b) => { let e = 0; for (let i = Math.round(a * r.sr); i < Math.round(b * r.sr); i++) e += r.L[i] ** 2; return Math.sqrt(e / ((b - a) * r.sr)); };
const pk = (r, a, b) => { let m = 0; for (let i = Math.round(a * r.sr); i < Math.round(b * r.sr); i++) m = Math.max(m, Math.abs(r.L[i])); return m; };
// scrapes at 30, 60, 90 ridges a second, 0.5 s each; a tap; a stomp; a piano C3 for level
const ev = [30, 60, 90].map((rate, k) => ({ t: 0.2 + k * 0.8, src: 'washboard', act: 'scrape', len: 0.5, rate, vel: 0.6 }));
ev.push({ t: 2.8, src: 'washboard', act: 'tap', vel: 0.6 }, { t: 3.4, src: 'stomp', vel: 0.7 }, { t: 4.4, src: 'piano', note: 'C3', vel: 0.6, len: 0.6 });
const r = renderScore({ length: 5.4, room: false, events: ev }); wav('perc.wav', r.L, r.sr); fs.writeFileSync('perc.json', JSON.stringify(ev));
console.log('peaks against the piano C3 (dB): scrape', (20 * Math.log10(pk(r, 1.0, 1.5) / pk(r, 4.4, 5.0))).toFixed(1), '| tap', (20 * Math.log10(pk(r, 2.8, 3.2) / pk(r, 4.4, 5.0))).toFixed(1), '| stomp', (20 * Math.log10(pk(r, 3.4, 4.0) / pk(r, 4.4, 5.0))).toFixed(1));
// honky-tonk: C4 plain and with the unisons pulled 12 cents apart, 3 s each
const h = renderScore({ length: 7, room: false, events: [{ t: 0.1, src: 'piano', note: 'C4', vel: 0.6, len: 3 }, { t: 3.6, src: 'piano', note: 'C4', vel: 0.6, len: 3, mistune: 12, felt: 2 }] });
wav('honky.wav', h.L, h.sr); console.log('sr', r.sr);
