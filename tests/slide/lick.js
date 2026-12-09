// Listening: an original slide phrase in open D (D A D F# A D), 80 bpm, swung, in the studio's room. The slide lands on
// notes from a little below, rocks on the long ones, and finds the blue third between F and F sharp (a slide can stop
// anywhere: 3.6 semitones above D). The low D string rings under it. usage: node lick.js out.wav
const { renderScore } = require('../../models/score.js'); const fs = require('fs');
const B = 0.75, ev = [];
const sl = (beat, note, open, path, len, o = {}) => ev.push({ t: +(0.3 + beat * B).toFixed(4), src: 'string', version: 'slide', note, open, slide: path, len, vel: 0.7, pos: 0.15, seed: Math.round(beat * 10), ...o });
const bass = (beat, note, len) => ev.push({ t: +(0.3 + beat * B).toFixed(4), src: 'string', version: '0.8', note, len, vel: 0.55, pos: 0.25, seed: 100 + Math.round(beat * 10) });
bass(0, 'D2', 6);
sl(0, 'G3', 'D3', [[0, 0], [0.08, 0], [0.2, 200]], 2.2);                         // up into A3, held, rocked
sl(1.7, 'C4', 'A3', [[0, 0], [0.1, 200]], 1.0, { vib: { depth: 10 } });             // D4
sl(2.7, 'E4', 'D4', [[0, 0], [0.12, 160], [0.9, 160]], 1.6, { vib: { depth: 18, rate: 5 } });   // the blue third: F#4 less 40 cents
sl(4.3, 'D4', 'D4', [[0, 0], [0.3, 0], [0.55, -300]], 1.4);                         // falls to B3
bass(6, 'A2', 4); sl(6, 'A3', 'A3', [[0, 0], [0.2, 0]], 1.2);
sl(7.2, 'C4', 'A3', [[0, 0], [0.06, 0], [0.16, 200], [0.6, 200], [0.9, -20]], 1.3, { vib: { depth: 12 } });
sl(8.5, 'G3', 'D3', [[0, 0], [0.4, -700]], 0.9, { vib: { depth: 0 } });               // a long fall down the neck, over the windings? (D3 is plain)
bass(9.4, 'D2', 5); sl(9.4, 'C3', 'D2', [[0, 0], [0.18, 200]], 3.2, { vib: { depth: 16, rate: 5.5, after: 0.4 } });   // home: D3, slid into on the wound low D
const r = renderScore({ length: 0.3 + 14 * B, events: ev }), n = r.L.length, b = Buffer.alloc(44 + n * 4); let pk = 1e-9;
for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(r.L[i]), Math.abs(r.R[i]));
b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(r.sr, 24); b.writeUInt32LE(r.sr * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
for (let i = 0; i < n; i++) { b.writeInt16LE(Math.round(r.L[i] / pk * 0.9 * 32767), 44 + i * 4); b.writeInt16LE(Math.round(r.R[i] / pk * 0.9 * 32767), 46 + i * 4); }
fs.writeFileSync(process.argv[2], b); console.log(process.argv[2], (n / r.sr).toFixed(1), 's');
