// Organ v0.1 calibration: tonewheel tuning, the drawbars' taper, the key click, and the rotating loudspeaker's Doppler swing
// and speed changes. Dry (no room). Writes organ.wav and organ.json; read by read.py.
const { renderScore } = require('../../models/score.js'); const fs = require('fs');
function wav(file, L, sr) { const n = L.length, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  let pk = 1e-9; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(L[i])); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(L[i] / pk * 0.9 * 32767), 44 + i * 2); fs.writeFileSync(file, b); }
const ev = [], parts = []; let t = 0.2;
const part = (what, dur, evs) => { parts.push({ t, what, dur, events: evs.map(e => ({ ...e })) }); for (const e of evs) ev.push({ ...e, t: +(t + (e.t || 0)).toFixed(4) }); t += dur; };
// 1. tuning: each pitch class C4..B4 on the 8' alone, 1.5 s, the rotors stopped (no Doppler)
part('stop', 0.05, [{ src: 'leslie', speed: 'stop' }]); t += 2.5;            // let the rotors stop
for (const nm of ['C4', 'C#4', 'D4', 'D#4', 'E4', 'F4', 'F#4', 'G4', 'G#4', 'A4', 'A#4', 'B4']) part(`tune ${nm}`, 1.7, [{ src: 'organ', note: nm, len: 1.5, drawbars: '008000000' }]);
// 2. the taper: the 8' at 8, 6, 4, 2
for (const d of [8, 6, 4, 2]) part(`drawbar 8' at ${d}`, 1.2, [{ src: 'organ', note: 'A4', len: 1.0, drawbars: `00${d}000000` }]);
// 3. the rotors: a high A (horn) and a low A (drum) held while the speed goes slow, then fast, then slow
part('rotors slow', 0.05, [{ src: 'leslie', speed: 'slow' }]); t += 4;
part('rotors held through slow, fast, slow', 22, [{ src: 'organ', notes: ['A5', 'A2'], len: 21.5, drawbars: '008000000' }, { t: 6, src: 'leslie', speed: 'fast' }, { t: 14, src: 'leslie', speed: 'slow' }]);
const r = renderScore({ length: t + 0.5, room: false, events: ev }); wav('organ.wav', r.L, r.sr);
fs.writeFileSync('organ.json', JSON.stringify({ sr: r.sr, parts }, null, 1)); console.log('organ.wav', t.toFixed(1), 's', r.said[0]);
