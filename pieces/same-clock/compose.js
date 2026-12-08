// "Same Clock". Aim, written before any note: the stone keeps exactly the same time from the first beat to the
// last; above it the music tries to make that time feel long by crowding it with the new, quick by folding it
// back on itself, and still by emptying it, so the only thing that changes is how the minute feels.
const { Score, midi, name, rng } = require('../lib.js');
const pass = +(process.argv[2] || 1);
const S = new Score('Same Clock', 72), B = S.B, BAR = S.BAR, r = rng(7);
const DM = ['D', 'E', 'F', 'G', 'A', 'A#', 'C'];                 // D natural minor
const scaleUp = (from, k) => { let m = midi(from); const out = []; const pcs = DM.map(p => ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'].indexOf(p));
  while (out.length < k) { if (pcs.includes(((m % 12) + 12) % 12)) out.push(name(m)); m++; } return out; };
const DEG = scaleUp('A3', 16);                                     // A3 .. D6 in D minor
let t = 0;
const CLOCK = (from, to) => { for (let u = from; u < to - 1e-6; u += B) S.stone(u, 'D3', { material: 'wood', vel: pass >= 2 ? 1.0 : 0.3, pan: 0 }); };

// Pass 2: the clock was 20 dB under the music (-38 against -18 dBFS), so it vanished whenever anything else played.
// It is the reference the whole piece is measured against; it must be heard throughout. Raised about 10 dB.
// Intro: the clock alone, two bars
S.mark(0, 'the clock alone');
t = 2 * BAR;

// I. Crowded: everything new. Running eighths from a seeded walk that never repeats a figure; a chord every half bar.
S.mark(t, 'I. crowded: everything new');
const CH = ['Dm', 'A#', 'C', 'Am', 'F', 'Gm', 'A7', 'Dm', 'A#', 'Gm', 'C', 'F', 'Dm', 'Em7', 'A', 'Dm'];
let deg = 7; const seen = new Set();
for (let bar = 0; bar < 8; bar++) {
  const t0 = t + bar * BAR; let notes = [];
  for (let tries = 0; tries < 40; tries++) {
    let d = deg; notes = [];
    for (let k = 0; k < 8; k++) { d = Math.max(2, Math.min(15, d + [-2, -1, -1, 1, 1, 2, 3, -3][Math.floor(r() * 8)])); notes.push(DEG[d]); }
    if (!seen.has(notes.join())) { deg = d; break; }
  }
  seen.add(notes.join());
  S.phrase(t0, notes.map(n => n + ':0.5').join(' '), { vel: 0.7, pan: 0.3 });
  S.strum(t0, CH[2 * bar], { vel: 0.26, len: 2 * B }); S.strum(t0 + 2 * B, CH[2 * bar + 1], { vel: 0.24, len: 2 * B });
  if (pass >= 2) for (let k = 0; k < 3; k++) S.drop(t0 + (0.25 + r() * 3.5) * B, DEG[8 + Math.floor(r() * 7)], { vel: 0.4, pan: r() * 1.4 - 0.7 });
}
t += 8 * BAR;

// II. Folding: one two-bar figure, four times, over a two-chord loop. The drops echo its first notes.
S.mark(t, 'II. folding: the same two bars, four times');
const HOOK = 'D5:1 F5:0.5 E5:0.5 D5:1 A4:1 | A#4:1 A4:0.5 G4:0.5 A4:2';
for (let k = 0; k < 4; k++) {
  const t0 = t + k * 2 * BAR;
  S.phrase(t0, HOOK.replace(/\|/g, ' ').replace(/\s+/g, ' '), { vel: 0.8, pan: 0.3 });
  S.strum(t0, 'Dm', { vel: 0.3, len: 4 * B }); S.strum(t0 + BAR, 'A#', { vel: 0.28, len: 4 * B });
  if (pass >= 2) [['D6', 0.5], ['F6', 1.5]].forEach(([n, b]) => S.drop(t0 + b * B, n, { vel: 0.35, pan: -0.4 }));
}
t += 8 * BAR;

// III. Emptied: no chords, no tune; one long note every two bars; a little rain. Only the clock moves.
S.mark(t, 'III. emptied: only the clock moves');
['A4', 'F4', 'E4', 'D4'].forEach((n, k) => S.note(t + k * 2 * BAR + 0.02, n, { vel: 0.5, len: 2 * BAR + 0.5, pan: 0.15 }));
S.rain(t, t + 8 * BAR, pass >= 2 ? [[t, 0], [t + 2 * BAR, 1.2], [t + 7 * BAR, 0.6], [t + 8 * BAR, 0]] : 1, { vel: 0.3 });
t += 8 * BAR;

// IV. Home: the figure once more, a cadence, then the clock alone, and then it stops.
S.mark(t, 'IV. home');
S.phrase(t, HOOK.replace(/\|/g, ' ').replace(/\s+/g, ' '), { vel: 0.75, pan: 0.3 });
S.strum(t, 'Dm', { vel: 0.28, len: 4 * B }); S.strum(t + BAR, 'Gm', { vel: 0.26, len: 2 * B }); S.strum(t + BAR + 2 * B, 'A7', { vel: 0.26, len: 2 * B });
S.note(t + 2 * BAR, 'D4', { vel: 0.6, len: 2 * BAR + 2, pan: 0.3 }); S.strum(t + 2 * BAR, 'Dm', { vel: 0.3, len: 2 * BAR });
t += 4 * BAR;
S.mark(t, 'the clock alone, then it stops');
CLOCK(0, t + 2 * BAR);
const sc = S.write(`pass${pass}.score.json`, { tail: 4, note: 'Aim: the clock never changes; how the time feels should.' });
console.log('pass', pass, 'length', sc.length, 's, events', sc.events.length, '| sections at', S.marks.map(m => m.t).join(', '));
