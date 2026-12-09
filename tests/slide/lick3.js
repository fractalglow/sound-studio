// Listening: slide2, a third phrase in open D (D A D F# A D), written after Colin heard lick2 ("7 and 8 second mark sounded
// closest to the real thing": a note leaned sharp and let back, and one note fading while the next slid up into place).
// One glass, one hand: the slide lies across the top four strings (D3 F#3 A3 D4), so every one of them still ringing
// follows the same path, the same leans and the same vibrato; the thumb plays the two low strings (D2 A2) open, below the
// glass. Notes overlap: a string is left ringing while the hand moves on and the next is plucked. Leans (a quarter of a
// semitone sharp and back, slowly) take the place of some of the vibrato. usage: node lick3.js out.wav
const { renderScore } = require('../../models/score.js'); const fs = require('fs');
const T0 = 0.3, ev = [], X = JSON.parse(process.env.SLIDE_X || '{}');   // SLIDE_X: slide2 switches for every string (body, pol2, glass)
// the hand: [s, cents above the open strings], one path for every string under the glass
const H = [];
const to = (t, c) => H.push([t, c]);
let _r = 12345; const rnd = () => ((_r = (_r * 16807) % 2147483647) / 2147483647) * 2 - 1;
const vibrato = (t0, t1, c, depth, rate = 5.4) => {   // the hand rocking: a turning point each half cycle, growing over 0.5 s
  for (let t = t0 + 0.5 / rate, s = 1; t < t1 - 0.05; t += (0.5 / rate) * (1 + 0.06 * rnd()), s = -s)
    to(+t.toFixed(4), c + s * depth * Math.min(1, (t - t0) / 0.5) * (1 + 0.08 * rnd()));
  to(t1, c);
};
const lean = (t0, c, up = 25, dur = 1.0) => { to(t0 + dur * 0.45, c + up); to(t0 + dur, c); };   // pushed sharp, let back
to(0, 600); to(0.45, 700); lean(0.45, 700, 25, 1.1); vibrato(1.55, 2.3, 700, 9);       // A, slid into from G#; leaned on, opened
to(2.75, 500); to(3.0, 500);                                                            // both ringing strings down to G and D
to(3.45, 340); to(3.8, 340); to(4.6, 400); lean(4.6, 400, 22, 0.9); vibrato(5.5, 5.9, 400, 8);   // into the blue third; it creeps up to F#
to(6.15, 300); to(6.6, 500); lean(6.6, 500, 25, 1.0); to(7.75, 500);                  // C up to D on the A string, leaned on
to(8.15, 1000); to(8.7, 1200); lean(8.7, 1200, 25, 1.0); vibrato(9.7, 10.6, 1200, 14, 5.2);   // up the neck to the high D
to(12.0, 700);                                                                          // the long fall to A
to(12.4, 1000); to(12.9, 1200); lean(12.9, 1200, 20, 1.1); vibrato(14.0, 16.2, 1200, 12, 5.0);   // home: the D chord, high up
const path = t => H.filter((q, k) => k + 1 >= H.length || H[k + 1][0] > t).map(([s, c]) => [+(s - t).toFixed(4), +c.toFixed(1)]);
// a string plucked under the glass at t, left ringing len s, then damped over release s
const pl = (t, open, len, o = {}) => ev.push({ t: +(T0 + t).toFixed(4), src: 'string', version: 'slide2', note: open, open,
  slide: path(t), len, vel: 0.6, seed: Math.round(t * 10) + 1, vib: { depth: 0 }, ...X, ...o });
const thumb = (t, note, len, vel = 0.42) => ev.push(Object.keys(X).length   // with switches on, the thumb's strings get them too: open, below the glass
  ? { t: +(T0 + t).toFixed(4), src: 'string', version: 'slide2', note, open: note, unstopped: true, slide: [[0, 0]], vib: { depth: 0 }, release: 0.03, len, vel, pos: 0.3, give: 0.6, seed: 200 + Math.round(t * 10), ...X, glass: 0 }
  : { t: +(T0 + t).toFixed(4), src: 'string', version: '0.7', note, len, vel, pos: 0.3, give: 0.6, seed: 200 + Math.round(t * 10) });
const B = 0.85;
for (let b = 0; b < 18; b += 2) thumb(b * B, b % 4 ? 'A2' : 'D2', 2 * B + 0.4, b % 4 ? 0.36 : 0.42);
pl(0.0, 'D4', 3.6, { release: 0.8 });                 // the top string: A, then G, then the blue third
pl(2.0, 'A3', 2.0, { vel: 0.5, release: 0.9 });       // the A string joins on E, a fifth under; both slide down together
pl(3.3, 'D4', 3.4, { vel: 0.55, release: 0.9 });      // the top string again, as the hand finds the blue third
pl(6.1, 'A3', 2.4, { release: 0.9 });                 // C up to D on the A string; the top string, still ringing, goes with it
pl(8.05, 'D4', 4.4, { vel: 0.64, release: 1.0 });     // plucked as the hand rises: up to the high D, the A string under it
pl(12.35, 'D3', 3.6, { vel: 0.58, release: 1.6 });    // home: D, F# and A under the glass at the twelfth fret
pl(12.95, 'F#3', 3.1, { vel: 0.45, release: 1.6 });
pl(13.3, 'A3', 2.8, { vel: 0.42, release: 1.6 });
thumb(12.35, 'D2', 4.5, 0.42);
const r = renderScore({ length: T0 + 18.4, events: ev }), n = r.L.length, b = Buffer.alloc(44 + n * 4); let pk = 1e-9;
for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(r.L[i]), Math.abs(r.R[i]));
b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(r.sr, 24); b.writeUInt32LE(r.sr * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
for (let i = 0; i < n; i++) { b.writeInt16LE(Math.round(r.L[i] / pk * 0.9 * 32767), 44 + i * 4); b.writeInt16LE(Math.round(r.R[i] / pk * 0.9 * 32767), 46 + i * 4); }
fs.writeFileSync(process.argv[2], b); console.log(process.argv[2], (n / r.sr).toFixed(1), 's');
