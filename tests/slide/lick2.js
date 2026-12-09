// Listening: slide2, an original phrase in open D (D A D F# A D), slow, in the studio's room. Written after Colin heard
// slide v0.1 ("short... a caricature of twangy. Slide guitar is graceful, and can bend the notes"): few plucks, each
// carrying several notes on the moving glass; slow glides; a blue third that creeps up to the major; a long fall-off;
// the thumb on the open bass strings under it. usage: node lick2.js out.wav
const { renderScore } = require('../../models/score.js'); const fs = require('fs');
const ev = [], T0 = 0.3;
// a slide note: t (s), the open string it is on, the path [[s, cents above the open string], ...], how long it is held
const sl = (t, open, path, len, o = {}) => ev.push({ t: +(T0 + t).toFixed(4), src: 'string', version: 'slide2', note: open, open,
  slide: path, len, vel: 0.62, seed: Math.round(t * 10) + 1, ...o });
const thumb = (t, note, len, vel = 0.45) => ev.push({ t: +(T0 + t).toFixed(4), src: 'string', version: '0.7', note, len, vel, pos: 0.3, give: 0.6, seed: 200 + Math.round(t * 10) });
const B = 0.85;                                     // a slow beat, 70 bpm
// the open chord, thumbed, under everything
for (let b = 0; b < 16; b += 2) thumb(b * B, b % 4 ? 'A2' : 'D2', 2 * B + 0.3, b % 4 ? 0.38 : 0.45);
thumb(0, 'D3', 3.2, 0.3);
// 1. the top string: in from a semitone under A, held and opened out, down to G, down into the blue third, which creeps up to F#
sl(0.0, 'D4', [[0, 600], [0.45, 700], [1.7, 700], [2.15, 500], [2.8, 500], [3.2, 340], [3.6, 340], [4.4, 400]], 5.0, { vib: { depth: 16 }, release: 0.9 });
// 2. the A string: C, slid up to D and leaned on; then the top string again: C up to the high D, wide, then a long slow fall
sl(5.4, 'A3', [[0, 300], [0.4, 500], [1.2, 500], [1.5, 525], [1.9, 500]], 2.0, { vib: { depth: 12, after: 0.5 }, release: 0.5 });
sl(7.4, 'D4', [[0, 1000], [0.5, 1200], [2.3, 1200], [3.6, 700]], 3.6, { vib: { depth: 20, rate: 5.2 }, release: 1.2, vel: 0.66 });
// 3. home on the wound D string: a whole tone under, slid up to D an octave above it, and left to ring
sl(11.4, 'D3', [[0, 1000], [0.6, 1200], [1.0, 1200]], 2.6, { vib: { depth: 14, rate: 5.0, after: 0.6 }, release: 1.5 });
thumb(11.4, 'D2', 4.0, 0.42);
const r = renderScore({ length: T0 + 16.5, events: ev }), n = r.L.length, b = Buffer.alloc(44 + n * 4); let pk = 1e-9;
for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(r.L[i]), Math.abs(r.R[i]));
b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(r.sr, 24); b.writeUInt32LE(r.sr * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
for (let i = 0; i < n; i++) { b.writeInt16LE(Math.round(r.L[i] / pk * 0.9 * 32767), 44 + i * 4); b.writeInt16LE(Math.round(r.R[i] / pk * 0.9 * 32767), 46 + i * 4); }
fs.writeFileSync(process.argv[2], b); console.log(process.argv[2], (n / r.sr).toFixed(1), 's');
