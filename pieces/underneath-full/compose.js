// "What Is Under the Surface, for the Whole Studio" (2026-12-09). Colin, after hearing What Is Under the Surface:
// "Let's use that as the basis for your next piece, but use all of your instruments. Let's have a full piece, with lots
// of color and texture." So this file is that piece's score, kept as it was (its guitars and voice are pass 2's, note
// for note), with every other instrument in the studio written around it, and a prelude beneath the surface first.
// The washboard is left out: Colin heard it as no washboard at all (outtake perc 006). Below, the original's notes.
//
// "What Is Under the Surface", four movements for three guitars and a voice (2026-12-09).
// Colin: "a tender movement, a searching movement, a joyful movement, and a transcendent movement, in an order of your
// choice. The final movement holds and expresses all of them at once, before singing from under the surface about what
// is under the surface and fading to end." And before it: "Start thinking about when to use single notes, and when to
// use chords. Think in threes sometimes."
//
// What I chose:
//   The order: tender, searching, joyful, transcendent. One guitar, then two, then three, then the three holding all of it.
//   Single notes say something; chords are where a phrase arrives. Each movement keeps chords for its arrivals, and the
//   texture thickens movement by movement: a line and a bass (I), two lines answering (II), shared chords and unison
//   (III), everything at once (IV).
//   Threes: 3/4 (I, II, IV) and 6/8 (III); every melody says its motif three times, the third changed; the searching
//   answers come in twos across bars of three (three against two); chords are shared among three players; and under
//   every movement, the same figure of three notes in the bass, scale degrees 4, 3, 1, falling home: D C A in A minor
//   (I), climbing through E, F#, G and A minor in II, G F# D in D major (III), D C# A in A major (IV). It never asks to
//   be heard. At the end the guitars fall away and a voice sings it from the cave beneath the hall: first on a closed
//   "oo", then an open "ah", then three words, "al-ways here", one to a note. Then it fades.
//   The players: g1, a nylon guitar, left; g2, a nylon guitar, right; s1, a steel-string guitar, in the middle, who joins
//   at the third movement. Each guitar keeps its place and its body for the whole piece. The voice is the studio's singer.
//   Time is written in beats over a tempo that breathes (score "tempo"): each phrase slows into its arrival.
// Pass 2: the arrival in IV is touched again and left one player at a time (pass 1 went near-silent for 4 s twice as
// the chord died at 40 bpm); the voice 12 dB nearer (pass 1: 16 dB under the guitars, and the music ear found only its
// overtones, in hundreds of short pieces).
// usage: node compose.js pass out.score.json [part]   part: all | g1 | g2 | s1 | voice
const fs = require('fs'), { scoreClock, noteToHz } = require('../../models/score.js');
const fpass = +(process.argv[2] || 1), pass = 2, out = process.argv[3] || `pass${fpass}.score.json`, part = process.argv[4] || 'all';   // the guitars and the voice: What Is Under the Surface, pass 2
const ev = [], tempo = [], marks = [], dynB = [[0, 0]];
const PAN = { g1: -0.35, g2: 0.35, s1: 0.05 };
const keep = g => part === 'all' || part === g;
const add = e => ev.push(e), shareKeep = add;   // every part is written whole; a solo is cut from the expanded score at the end
// a line on one guitar: "N:d N:d | N:d ..." in beats from b0 ("|" is a bar line, ignored; "r" rests); ring: extra beats
function line(g, b0, s, o = {}) { let b = b0; const vel = o.vel ?? 0.5;
  s.split(/\s+/).filter(x => x && x !== '|').forEach((x, j) => { const [n, d] = x.split(':');
    const vv = typeof vel === 'function' ? vel(b - b0, j) : vel;
    if (n !== 'r') add({ b: +b.toFixed(4), src: g === 's1' ? 'string' : 'nylon', ...(g === 's1' ? { version: '0.7', pos: 0.2 } : { touch: o.touch ?? 'both' }), note: n, len_b: +d + (o.ring ?? 0.6), vel: +vv.toFixed(3), guitar: g, pan: PAN[g], seed: 100 + Math.round(b * 7) % 997 });
    b += +d; }); return b; }
// one note held
const hold = (g, b, n, d, vel = 0.45, o = {}) => add({ b, src: g === 's1' ? 'string' : 'nylon', ...(g === 's1' ? { version: '0.7', pos: 0.2 } : { touch: o.touch ?? 'flesh' }), note: n, len_b: d, vel, guitar: g, pan: PAN[g], seed: 300 + Math.round(b * 11) % 997 });
// a chord rolled by one guitar (low to high)
const roll = (g, b, ns, d, vel = 0.42, gap = 0.05) => ns.forEach((n, k) => add({ b: +(b + k * gap).toFixed(4), src: g === 's1' ? 'string' : 'nylon', ...(g === 's1' ? { version: '0.7', pos: 0.2 } : { touch: 'flesh' }), note: n, len_b: d - k * gap, vel: +(vel - 0.02 * k).toFixed(3), guitar: g, pan: PAN[g], seed: 500 + k + Math.round(b * 13) % 997 }));
// a chord shared by the three: notes in the order of guitars
const share = (b, ns, how, d, vel = 0.5, gs = ['g2', 'g1', 's1'], gap_b) => shareKeep({ b, src: 'share', notes: ns, guitars: gs, insts: gs.map(g => g === 's1' ? 'string' : 'nylon'), how, ...(gap_b !== undefined ? { gap_b } : {}), len_b: d, vel, pans: gs.map(g => PAN[g]), version: '0.7', touch: 'both', seed: Math.round(b) + 7 });
// a steel strum of a chord shape (dotted-quarter pulses in III)
const strum = (b, ns, d, vel = 0.32, dir = 'down') => add({ b, src: 'strum', notes: ns, dir, spread_ms: 11, len_b: d, vel, pos: 0.22, version: '0.7', guitar: 's1', pan: PAN.s1, seed: 700 + Math.round(b * 3) % 997 });
const T = (b, bpm) => tempo.push([b, bpm]);

// ---------- I. Tender (A minor, 3/4, quarter 63). One nylon guitar: a line, a thumb on the bass, chords only at arrivals.
let B0 = 0; marks.push(['I. Tender', B0]);
T(B0, 63); T(B0 + 15, 63); T(B0 + 18, 55); T(B0 + 18.01, 63); T(B0 + 30, 63); T(B0 + 36, 53); T(B0 + 36.01, 62);
T(B0 + 41, 66); T(B0 + 48, 62); T(B0 + 54, 56); T(B0 + 60, 44); T(B0 + 60.01, 52); T(B0 + 66, 44);
const swellI = (at, j) => 0.44 + 0.16 * Math.exp(-((at - 7) ** 2) / 30);
line('g1', B0, 'E4:2 A4:1 | C5:2 B4:1 | A4:3 | F4:2 A4:1 | G4:2 E4:1 | A4:3', { vel: 0.46, touch: 'flesh' });
line('g1', B0 + 18, 'E4:2 A4:1 | C5:2 D5:1 | E5:3 | D5:2 C5:1 | B4:2 G4:1 | A4:3', { vel: 0.48, touch: 'flesh' });
line('g1', B0 + 36, 'E4:2 A4:1 | C5:2 E5:1 | A5:3 | G5:2 E5:1 | F5:2 D5:1 | E5:2 C5:1 | B4:3 | A4:3', { vel: swellI, touch: 'both', ring: 0.9 });
['A2', 'E2', 'F2', 'D3', 'C3', 'A2', 'A2', 'F2', 'C3', 'D3', 'C3', 'A2', 'A2', 'E2', 'F2', 'C3', 'D3', 'C3', 'E2', 'A2']
  .forEach((n, k) => hold('g1', B0 + 3 * k, n, 3.4, k === 14 ? 0.42 : 0.36));
roll('g1', B0 + 15.5, ['E3', 'A3', 'C4'], 2.5, 0.3);               // the first arrival, home
roll('g1', B0 + 24.5, ['G3', 'C4'], 2.5, 0.28);                    // E5 over C: the second phrase opens
roll('g1', B0 + 33.5, ['E3', 'A3', 'C4'], 2.5, 0.3);
roll('g1', B0 + 54.5, ['B2', 'E3', 'G#3'], 2.5, 0.34);              // the third, held back on E: the figure waits for its last note
roll('g1', B0 + 57.3, ['E3', 'A3', 'C4', 'E4'], 5, 0.34, 0.07);     // and arrives
line('g1', B0 + 60, 'E4:3 | A3:3', { vel: 0.36, touch: 'flesh', ring: 2.5 });

// ---------- II. Searching (3/4, quarter 72). Two nylon guitars. g1 asks in single notes; g2 holds the figure in the
// bass and answers in twos across the threes. The figure climbs: E minor, F# minor, G, A minor; nothing lands.
B0 = 69; marks.push(['II. Searching', B0]);
const segs = [
  { X: ['E3', 'D3', 'B2'], call: 'B4:1 E5:1 D5:1 | F#5:2 E5:1', ans: 'G4:2 A4:2 B4:2', dy: [['G3', 'B3'], ['F#3', 'A3']] },
  { X: ['F#3', 'E3', 'C#3'], call: 'C#5:1 F#5:1 E5:1 | G#5:2 F#5:1', ans: 'A4:2 B4:2 C#5:2', dy: [['A3', 'C#4'], ['G#3', 'B3']] },
  { X: ['G3', 'F3', 'D3'], call: 'D5:1 G5:1 F5:1 | A5:2 G5:1', ans: 'Bb4:2 C5:2 D5:2', dy: [['Bb3', 'D4'], ['A3', 'C4']] },
  { X: ['A3', 'G3', 'E3'], call: 'E5:1 A5:1 G5:1 | B5:2 A5:1', ans: 'C5:2 D5:2 E5:2', ans2: 'A4:2 B4:2 B4:2', dy: [['C4', 'E4'], ['B3', 'D4']] }];
segs.forEach((S, k) => { const b = B0 + 12 * k;
  T(b, 72); T(b + 8.5, 72); T(b + 11.5, 60); T(b + 11.51, 72);
  line('g1', b, S.call, { vel: 0.5 + 0.03 * k, touch: 'both', ring: 0.8 });
  S.X.forEach((n, j) => hold('g2', b + 3 * j, n, 3.3, 0.38));
  S.dy.forEach(([x, y], j) => { hold('g2', b + 3 * j + 1, x, 1.6, 0.28); hold('g2', b + 3 * j + 1.02, y, 1.6, 0.27); });
  line('g2', b + 6, S.ans, { vel: 0.46 + 0.03 * k, touch: 'both', ring: 0.7 });
  if (S.ans2) line('g1', b + 6, S.ans2, { vel: 0.44, touch: 'both', ring: 0.7 });
});
{ const b = B0 + 48; T(b, 64); T(b + 9, 50);                          // the question left open: E against F, a semitone, beating
  hold('g2', b, 'E2', 9, 0.36); hold('g2', b + 0.02, 'E4', 9, 0.4, { touch: 'both' }); hold('g1', b + 1.5, 'F4', 7.5, 0.36, { touch: 'both' });
  hold('g1', b + 4.5, 'G#4', 4.5, 0.3, { touch: 'flesh' }); }

// ---------- III. Joyful (D major, 6/8, dotted quarter 100: quarter 150). Three guitars; the steel joins.
B0 = 69 + 57 + 3; marks.push(['III. Joyful', B0]);
const DQ = 1.5, SH = { D: ['D3', 'A3', 'D4', 'F#4'], A: ['E3', 'A3', 'C#4', 'E4'], G: ['D3', 'G3', 'B3', 'G4'], Bm: ['F#3', 'B3', 'D4', 'F#4'], 'F#m': ['F#3', 'A3', 'C#4', 'F#4'], Em7: ['E3', 'B3', 'D4', 'G4'], A7: ['E3', 'A3', 'C#4', 'G4'] };
const BASS = { D: ['D3', 'A2'], A: ['A2', 'E3'], G: ['G2', 'D3'], Bm: ['B2', 'F#3'], 'F#m': ['F#2', 'C#3'], Em7: ['E2', 'B2'], A7: ['A2', 'E3'] };
const tune1 = 'A4:0.5 D5:1 E5:0.5 F#5:1 | E5:0.5 D5:0.5 E5:0.5 F#5:1.5 | A5:1 G5:0.5 F#5:1 E5:0.5 | D5:1.5 A4:1.5 | B4:0.5 D5:1 E5:0.5 F#5:1 | G5:1 F#5:0.5 E5:1.5 | F#5:1 E5:0.5 D5:1 E5:0.5 | D5:3';
const tune3 = 'A4:0.5 D5:1 E5:0.5 F#5:1 | E5:0.5 D5:0.5 E5:0.5 F#5:1.5 | B5:1 A5:0.5 G5:1 F#5:0.5 | E5:1.5 A5:1.5 | B5:0.5 A5:1 G5:0.5 F#5:1 | G5:1 A5:0.5 B5:1.5 | A5:1 F#5:0.5 E5:1 G5:0.5 | F#5:1.5 E5:1.5';
const HA = ['D', 'A', 'D', 'D', 'G', 'A', 'A', 'D'], H3 = ['D', 'A', 'G', 'A', 'G', null, null, 'D'];
T(B0, 150); T(B0 + 6, 150);
[0, 1].forEach(k => strum(B0 + k * 3, SH.D, 1.4, 0.3), strum(B0 + 1.5, SH.D, 1.4, 0.24, 'up'), strum(B0 + 4.5, SH.D, 1.4, 0.26, 'up'));   // the steel starts the dance
let b = B0 + 6; marks.push(['III. the tune', b]);
line('g1', b, tune1, { vel: 0.55, touch: 'nail', ring: 0.4 });
HA.forEach((h, k) => { const bb = b + 3 * k; hold('g2', bb, BASS[h][0], 1.6, 0.42, { touch: 'both' }); hold('g2', bb + DQ, BASS[h][1], 1.6, 0.36, { touch: 'both' });
  strum(bb, SH[h], 1.4, 0.3); strum(bb + DQ, SH[h], 1.4, 0.22, 'up'); });
b += 24; marks.push(['III. the tune, three in unison', b]);
{ let bb = b; tune1.split(/\s+/).filter(x => x !== '|').forEach((x, j) => { const [n, d] = x.split(':');
    ev.push({ b: +bb.toFixed(4), src: 'nylon', note: n, len_b: +d + 0.4, vel: 0.56, touch: 'nail', unison: 3, guitars: ['g1', 'g2', 's1'], players: [{}, {}, { src: 'string', version: '0.7', pos: 0.2 }], part: 'joy', unison_seed: 11, pan: 0 });
    bb += +d; }); }
b += 24; marks.push(['III. the chords, shared', b]); T(b, 152);
const BCH = [['G', ['G2', 'D4', 'B4']], ['A', ['A2', 'E4', 'C#5']], ['F#m', ['F#2', 'C#4', 'A4']], ['Bm', ['B2', 'F#4', 'D5']], ['G', ['G2', 'D4', 'B4']], ['A', ['A2', 'E4', 'C#5']], ['Em7', ['E2', 'D4', 'G4']], ['A7', ['A2', 'G4', 'E5']]];
BCH.forEach(([h, ns], k) => { const bb = b + 3 * k; share(bb, ns, 'together', 1.6, 0.52); share(bb + DQ, ns, 'roll', 1.6, 0.42, ['g2', 'g1', 's1'], 0.12); });
b += 24; marks.push(['III. the tune, the third time changed', b]); T(b, 150);
line('g1', b, tune3, { vel: (at) => 0.56 + 0.1 * Math.min(1, at / 18), touch: 'nail', ring: 0.4 });
H3.forEach((h, k) => { const bb = b + 3 * k; if (!h) return; hold('g2', bb, BASS[h][0], 1.6, 0.44, { touch: 'both' }); hold('g2', bb + DQ, BASS[h][1], 1.6, 0.38, { touch: 'both' });
  strum(bb, SH[h], 1.4, 0.34); strum(bb + DQ, SH[h], 1.4, 0.26, 'up'); });
[['G3', 15], ['F#3', 18], ['D3', 21]].forEach(([n, at]) => hold('g2', b + at, n, 3.3, 0.46, { touch: 'both' }));   // the figure, under the end of the tune
strum(b + 15, SH.G, 2.8, 0.3); strum(b + 18, ['F#3', 'A3', 'D4', 'F#4'], 2.8, 0.3); strum(b + 21, SH.D, 2.8, 0.32);
b += 24; T(b, 150); T(b + 6, 104);
share(b, ['D3', 'F#4', 'D5'], 'together', 6, 0.6); strum(b + 0.02, SH.D, 6, 0.34);
const jEnd = b + 6;

// ---------- IV. Transcendent (A major, 3/4, quarter 50). All three, holding all of it at once, slowed and widened.
B0 = jEnd + 3; marks.push(['IV. Transcendent', B0]);
T(B0, 50); T(B0 + 15, 50); T(B0 + 18, 44); T(B0 + 18.01, 50); T(B0 + 51, 50); T(B0 + 57, 40); T(B0 + 57.01, 46);
// T1: the tender line, now in A major, over the figure in A major (D C# A)
line('g1', B0, 'E4:2 A4:1 | C#5:2 B4:1 | A4:3 | F#4:2 A4:1 | G#4:2 E4:1 | A4:3', { vel: 0.46, touch: 'flesh', ring: 1.2 });
['A2', 'E2', 'F#2', 'D3', 'C#3', 'A2'].forEach((n, k) => hold('g2', B0 + 3 * k, n, 3.6, 0.36));
// T2: the tender line goes on; the searching question answers above it; the steel's joy comes in as three against two
const b2 = B0 + 18;
line('g1', b2, 'E4:2 A4:1 | C#5:2 D5:1 | E5:3 | D5:2 C#5:1 | B4:2 G#4:1 | A4:3', { vel: 0.48, touch: 'flesh', ring: 1.2 });
line('g2', b2 + 3, 'E5:1 A5:1 G#5:1 | B5:2 A5:1', { vel: 0.4, touch: 'both', ring: 1.5 });
line('g2', b2 + 12, 'C#5:1 F#5:1 E5:1 | G#5:2 A5:1', { vel: 0.42, touch: 'both', ring: 1.5 });
['A2', 'F#2', 'C#3', 'D3', 'C#3', 'A2'].forEach((n, k) => hold('g2', b2 + 3 * k, n, 3.6, 0.34));
const HT = [['A3', 'E4'], ['F#3', 'C#4'], ['A3', 'E4'], ['A3', 'F#4'], ['G#3', 'E4'], ['A3', 'C#4']];
HT.forEach(([x, y], k) => { hold('s1', b2 + 3 * k, x, 1.7, 0.22); hold('s1', b2 + 3 * k + 0.01, y, 1.7, 0.2); hold('s1', b2 + 3 * k + 1.5, y, 1.7, 0.18); });
// T3: the three in unison on the tender line, then everything at once: tender (g1), the question (g2), the dance (s1), the figure
const b3 = B0 + 36;
{ let bb = b3; 'E4:2 A4:1 C#5:2 E5:1 A5:3'.split(' ').forEach(x => { const [n, d] = x.split(':');
    ev.push({ b: bb, src: 'nylon', note: n, len_b: +d + 1.2, vel: 0.54, touch: 'both', unison: 3, guitars: ['g1', 'g2', 's1'], players: [{}, {}, { src: 'string', version: '0.7', pos: 0.2 }], part: 'all-one', unison_seed: 23, pan: 0 });
    bb += +d; }); }
line('g1', b3 + 9, 'G#5:2 E5:1 | F#5:2 D5:1 | E5:2 C#5:1', { vel: 0.52, touch: 'both', ring: 1.2 });
line('g2', b3 + 10, 'B4:1 E5:1 | D5:1 F#5:2 | E5:1 A5:2', { vel: 0.38, touch: 'both', ring: 1.4 });
['A3', 'E4', 'D4', 'F#4', 'C#4', 'E4'].forEach((n, k) => hold('s1', b3 + 9 + 1.5 * k, n, 1.7, 0.22));
[['D3', 9], ['C#3', 12], ['A2', 15]].forEach(([n, at]) => hold('g2', b3 + at, n, 3.6, 0.38));
// arrival: the chord shared, A with its ninth; then the players leave one by one, highest first
const b4 = b3 + 18; marks.push(['IV. all at once, arriving', b4]);
if (pass >= 2) {   // pass 2: a guitar chord cannot hold a fermata by itself; the players touch it again, then leave one by one
  share(b4, ['A2', 'C#4', 'B4'], 'together', 6, 0.56); hold('g1', b4 + 0.03, 'E4', 6, 0.42, { touch: 'both' }); hold('s1', b4 + 0.05, 'E5', 6, 0.3);
  share(b4 + 3, ['A2', 'C#4', 'B4'], 'roll', 6, 0.4, ['g2', 'g1', 's1'], 0.25);
  share(b4 + 6, ['A3', 'C#5', 'E5'], 'pass', 7, 0.38, ['g2', 'g1', 's1'], 1);
  hold('g2', b4 + 9, 'A2', 6, 0.32); hold('g1', b4 + 9.05, 'E4', 6, 0.3, { touch: 'flesh' });
  hold('g1', b4 + 12, 'A3', 9, 0.3, { touch: 'flesh' });
} else {
  share(b4, ['A2', 'C#4', 'B4'], 'together', 9, 0.56); hold('g1', b4 + 0.03, 'E4', 9, 0.42, { touch: 'both' }); hold('s1', b4 + 0.05, 'E5', 9, 0.3);
  share(b4 + 9, ['A3', 'C#5', 'E5'], 'pass', 9, 0.36, ['g2', 'g1', 's1'], 1.5);
  hold('g1', b4 + 15, 'A3', 6, 0.3, { touch: 'flesh' });
}
const vEnd = b4 + (pass >= 2 ? 15 : 21);

// ---------- Under the surface: the voice, from the cave beneath the hall, sings the figure (D C# A, an alto's register)
const bv = vEnd; marks.push(['under the surface', bv]);
T(bv, 46); T(bv + 30, 46); T(bv + 36, 36);
const syl = (b0, phs, lens) => { const pts = []; let at = 0; phs.forEach((ph, k) => { pts.push([at, ph, ['D4', 'C#4', 'A3'][k], lens[k]]); at += lens[k]; }); return { b0, pts }; };
const voicePhr = [syl(bv, ['uw', 'uw', 'uw'], [3, 3, 6]), syl(bv + 12, ['aa', 'aa', 'aa'], [3, 3, 6]), syl(bv + 24, ['ao l', 'w ey z', 'h iy r'], [3, 3, 9])];
const VV = pass >= 2 ? [0.5, 0.56, 0.6] : [0.32, 0.38, 0.4], VG = pass >= 2 ? 12 : 0;   // pass 2: the voice 12 dB nearer (pass 1 measured 16 dB under the guitars)
voicePhr.forEach(({ b0, pts }, k) => pts.forEach(([at, ph, n, d], j) => add({ b: b0 + at, src: 'sing', ph, note: n, len_b: d, vel: VV[k] * (j === 2 ? 0.95 : 1), gain_db: VG, place: 'cave', pan: 0 })));
hold('g1', bv, 'A2', 12, pass >= 2 ? 0.3 : 0.2, { touch: 'flesh' });   // one low note under the first "oo", for the voice to stand on
hold('g2', bv + 33.5, 'A3', 8, pass >= 2 ? 0.3 : 0.18, { touch: 'flesh' });   // and one note left ringing as the voice goes
const endB = bv + 42;
dynB.push([bv + 27, 0], [endB, -14]);

// ================= the whole studio, around the guitars and the voice =================
const { thrushSong } = require('../../models/thrush.js');
const bpmAt = b => { const P = [...tempo].sort((x, y) => x[0] - y[0]); if (b <= P[0][0]) return P[0][1];
  for (let k = 1; k < P.length; k++) if (b <= P[k][0]) { const [a, x] = P[k - 1], [c, y] = P[k]; return x + (y - x) * (b - a) / ((c - a) || 1); } return P.at(-1)[1]; };
const fam = (f, e) => ev.push({ ...e, fam: f });
// the cello and the flute read their notes at a steady tempo: each phrase is given the tempo where it starts
const cello = (b, notes, o = {}) => fam('cello', { b, src: 'cello', bpm: +bpmAt(b).toFixed(1), notes, vel: o.vel ?? 0.5, vib: o.vib ?? 10, pan: o.pan ?? -0.15, gain_db: o.gain_db ?? 0, place: o.place ?? 'stage' });
const flute = (b, notes, o = {}) =>   // (no "|" in a flute's notes: it reads every token as a note; pass 1's first check found NaN from two)
  fam('flute', { b, src: 'flute', bpm: +bpmAt(b).toFixed(1), notes, vel: o.vel ?? 0.45, breath: o.breath ?? 0.12, pan: o.pan ?? 0.2, gain_db: o.gain_db ?? -2, place: o.place ?? 'stage' });
const organ = (b, notes, len_b, o = {}) =>   // ("gain" here is overridden by the score's gain_db: the balance below sets the organ's level)
  fam('organ', { b, src: 'organ', notes, len_b, drawbars: o.drawbars ?? '006800000', gain: o.gain ?? 0.35, place: o.place ?? 'gallery' });
const leslie = (b, speed) => fam('organ', { b, src: 'leslie', speed });
const piano = (b, note, len_b, vel = 0.3, o = {}) => fam('piano', { b, src: 'piano', note, len_b, vel, pan: o.pan ?? 0.1, place: o.place ?? 'stage', seed: Math.round(b * 17) % 991 });
const bell = (b, note, vel = 0.22) => fam('synth', { b, src: 'synth', patch: 'bell', note, len_b: 4, vel, place: 'gallery', pan: 0.25 });
const glass = (b, chord, len_b, vel = 0.2) => fam('synth', { b, src: 'synth', patch: 'glass', notes: chord, chord: 'Am', octave: 5, len_b, vel, place: 'cave' });
const stone = (b, note, o = {}) => fam('stone', { b, src: 'stone', note, material: o.material ?? 'stone', at: 0.3, vel: o.vel ?? 0.4, place: o.place ?? 'cave', pan: o.pan ?? -0.1 });
const radius = n => +(3000 / noteToHz(n)).toFixed(3);
const drop = (b, note, vel = 0.4) => fam('drops', { b, src: 'drop', r_mm: radius(note), xi: 0.02, vel, place: 'mouth', pan: ((Math.round(b * 37) % 9) - 4) / 6 });
const harp = (b, key, note, len_b, o = {}) => fam('harp', { b, src: 'harp', key, note, len_b, vel: o.vel ?? 0.45, ...(o.cup ? { cup: o.cup } : {}), ...(o.bend ? { bend: o.bend } : {}), pan: o.pan ?? 0.4, gain_db: o.gain_db ?? -4, place: 'stage' });
const bird = (b, type, seed, o = {}) => fam('bird', { b, src: 'bird', song: thrushSong(type, seed), vel: o.vel ?? 0.4, place: 'mouth', pan: o.pan ?? 0.5, gain_db: o.gain_db ?? -6 });
const gurdy = (b, len_b, strings, o = {}) => fam('gurdy', { b, src: 'gurdy', tuning: 'D/G', strings, drones: o.drones ?? ['gros', 'mouche'], len_b, bpm: 60, notes: `${strings.mouche}:4`, melody: false, vel: o.vel ?? 0.4, pan: o.pan ?? 0.45, speed: 0.8, gain_db: o.gain_db ?? -14, place: o.place ?? 'gallery' });
const stomp = (b, vel) => fam('stomp', { b, src: 'stomp', vel, pan: -0.1, seed: 900 + Math.round(b * 2) });
const slide = (b, note, open, path, len_b, o = {}) => fam('slide', { b, src: 'string', version: 'slide2', note, open, slide: path, len_b, vel: o.vel ?? 0.5, vib: o.vib ?? { depth: 12 }, release: o.release ?? 1.2, body: true, pol2: true, glass: 1, give: 0.25, pan: o.pan ?? 0.15, seed: 40 + Math.round(b) });

// ----- I. Tender: the cello bows the figure under the guitar's thumb; the flute joins the third statement; bells at arrivals
cello(9, 'D3:3 C3:3 A2:3', { vel: 0.38, vib: 8 });
cello(27, 'D3:3 C3:3 A2:3', { vel: 0.4, vib: 8 });
cello(48, 'D3:3 C3:3 E2:3 A2:6', { vel: 0.46, vib: 10 });
flute(36, 'E5:2 A5:1 C6:2 E6:1 A6:3 G6:2 E6:1 F6:2 D6:1 E6:2 C6:1 B5:3 A5:3', { vel: 0.42, gain_db: -6, pan: 0.25 });   // an octave over the guitar's third statement
bell(15.5, 'A5'); bell(33.5, 'E6', 0.2); bell(57.3, 'A6', 0.24);

// ----- II. Searching: a drone that will not move while the harmony climbs; the harmonica answers first; the bird asks
gurdy(69, 57, { gros: 'E2', mouche: 'B2', petit: 'E3', trompette: 'B3' }, { gain_db: -16 });
harp(69 + 6, 'G', 'G4', 2, { cup: [[0, 0.2], [1.5, 1]] }); harp(69 + 8, 'G', 'A4', 2); harp(69 + 10, 'G', 'B4', 2.5, { cup: [[0, 1], [2, 0.3]] });
harp(81 + 6, 'A', 'A4', 2); harp(81 + 8, 'A', 'B4', 2); harp(81 + 10, 'A', 'C#5', 2.5, { bend: [[0, -60], [0.4, 0]], cup: [[0, 0.6], [2, 1]] });
bird(80, 'C', 3); bird(92, 'E', 5, { pan: 0.6 }); bird(104, 'B', 7); bird(116, 'D', 11, { pan: 0.65 });
flute(93 + 6, 'Bb5:2 C6:2 D6:2', { vel: 0.4, gain_db: -7 });          // the flute doubles the third answer, an octave up
cello(105, 'A2:3 G2:3 E2:3', { vel: 0.42 });                          // and the cello the last climb of the figure
slide(117 + 1.5, 'E4', 'E4', [[0, 0], [1.2, 0], [2.6, 100], [3.6, 100], [5.0, 0], [6.0, 0], [7.4, 100]], 7.5, { vel: 0.42, vib: { depth: 8 } });   // E to F and back: the question, glided

// ----- III. Joyful: the stomp, the organ, the cello's bass, the flute in the unison, the harmonica over the shared chords, the piano's sparkle
leslie(129, 'fast'); leslie(183 + 24, 'slow'); leslie(231, 'fast');
for (let b = 135; b < 231; b += 1.5) stomp(b, ((b - 135) % 3 === 0 ? 0.42 : 0.3) * (b >= 207 ? 1.12 : 1));
const ORG3 = { D: ['D4', 'F#4', 'A4'], A: ['C#4', 'E4', 'A4'], G: ['D4', 'G4', 'B4'], 'F#m': ['C#4', 'F#4', 'A4'], Bm: ['D4', 'F#4', 'B4'], Em7: ['D4', 'G4', 'B4'], A7: ['C#4', 'G4', 'A4'] };
HA.forEach((h, k) => organ(135 + 3 * k, ORG3[h], 2.8, { drawbars: '008600000', gain: 0.28 }));
BCH.forEach(([h], k) => organ(183 + 3 * k, ORG3[h], 2.9, { drawbars: '688600000', gain: 0.32 }));
H3.forEach((h, k) => h && organ(207 + 3 * k, ORG3[h], 2.8, { drawbars: '008600000', gain: 0.3 }));
organ(231, ['D3', 'A3', 'D4', 'F#4'], 6, { drawbars: '888600000', gain: 0.4 });
flute(159, tune1.replace(/\|/g, '').trim().split(/\s+/).join(' '), { vel: 0.5, gain_db: -5, pan: 0 });   // the fourth player in the unison
const HARPB = [['B4', 'G'], ['C#5', 'A'], ['A4', 'F#m'], ['B4', 'Bm'], ['D5', 'G'], ['C#5', 'A'], ['B4', 'Em7'], ['C#5', 'A7']];
HARPB.forEach(([n], k) => harp(183 + 3 * k + 0.75, 'D', n, 2, { vel: 0.5, cup: [[0, 1], [0.6, 0.2], [1.2, 1], [1.8, 0.2]], gain_db: -5, pan: -0.45 }));   // the hands' warble
cello(183, 'G2:3 A2:3 F#2:3 B2:3 G2:3 A2:3 E2:3 A2:3', { vel: 0.5, vib: 6, gain_db: 1 });
{ let b = 207; tune3.replace(/\|/g, '').trim().split(/\s+/).forEach(x => { const [n, d] = x.split(':'); const m = noteToHz(n) * 2;
    const nm = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][Math.round(12 * Math.log2(m / 261.6256)) % 12 + (Math.round(12 * Math.log2(m / 261.6256)) % 12 < 0 ? 12 : 0)] + (4 + Math.floor(Math.round(12 * Math.log2(m / 261.6256)) / 12));
    piano(b, nm, +d + 0.3, 0.24, { pan: 0.3 }); b += +d; }); }      // the third time, the piano an octave over the tune
['D2', 'D3'].forEach(n => piano(231, n, 6, 0.4)); bell(231.02, 'D7', 0.18);

// ----- IV. Transcendent: an organ chorale; the cello on the figure, then in the unison; the flute remembers the dance, slowly;
//       the slide finds its high note; the gurdy's hum; the piano's ripples; stones ring the figure; one more thrush
leslie(240, 'slow');
const CHO = [[240, ['C#4', 'E4', 'A4']], [243, ['B3', 'E4', 'G#4']], [246, ['C#4', 'F#4', 'A4']], [249, ['D4', 'F#4', 'A4']], [252, ['C#4', 'E4', 'G#4']], [255, ['C#4', 'E4', 'A4']],
             [258, ['C#4', 'E4', 'A4']], [261, ['C#4', 'F#4', 'A4']], [264, ['C#4', 'E4', 'G#4']], [267, ['D4', 'F#4', 'A4']], [270, ['B3', 'E4', 'G#4']], [273, ['C#4', 'E4', 'A4']]];
CHO.forEach(([b, ns]) => organ(b, ns, 3.2, { drawbars: '006700000', gain: 0.24 }));
organ(276, ['A3', 'E4', 'A4', 'C#5'], 18, { drawbars: '007800030', gain: 0.26 });
cello(249, 'D3:3 C#3:3 A2:3', { vel: 0.42 });
cello(276, 'E3:2 A3:1 C#4:2 E4:1 A4:3', { vel: 0.5, vib: 12 });       // with the three guitars in unison, an octave and a fifth... beneath
cello(285, 'D3:3 C#3:3 A2:6', { vel: 0.48, vib: 12 });
flute(258, 'A5:1 D6:2 E6:1 F#6:2 E6:3 A5:3', { vel: 0.38, gain_db: -7, pan: 0.3 });   // the dance's opening, slowed into 3/4 and transposed home
flute(267, 'B5:1 D6:1 E6:1 F#6:3 E6:6', { vel: 0.4, gain_db: -7, pan: 0.3 });
slide(285, 'A4', 'D4', [[0, 300], [1.5, 300], [3.5, 700], [6, 700], [8, 700]], 9, { vel: 0.5, vib: { depth: 14, after: 0.8 }, release: 2 });   // from C up to the high A, and held
gurdy(276, 27, { gros: 'A2', mouche: 'E3', petit: 'A3', trompette: 'E4' }, { gain_db: -18 });
['A4', 'C#5', 'E5', 'B5', 'E5', 'C#5'].forEach((n, k) => piano(276 + 0.5 * k, n, 2, 0.18, { pan: 0.35 }));
['A4', 'C#5', 'E5', 'B5', 'C#6', 'E6'].forEach((n, k) => piano(285 + 0.5 * k, n, 2.5, 0.2, { pan: 0.35 }));
[['D5', 294], ['C#5', 297], ['A4', 300]].forEach(([n, b]) => stone(b, n, { material: 'glass', vel: 0.3, place: 'gallery' }));
glass(294, ['A5', 'E6', 'B6'], 15, 0.16);
bird(303, 'A', 13, { vel: 0.35, gain_db: -9 });

// ----- Under the surface: the cello sings the figure with the voice, an octave below; the rain returns; a drop sings the last A
cello(309, 'D3:3 C#3:3 A2:6', { vel: 0.34, vib: 6, place: 'cave' });
cello(321, 'D3:3 C#3:3 A2:6', { vel: 0.38, vib: 8, place: 'cave' });
cello(333, 'D3:3 C#3:3 A2:9', { vel: 0.4, vib: 8, place: 'cave' });
organ(309, ['A2'], 33, { drawbars: '800000000', gain: 0.2, place: 'cave' });
[[341, 'A5'], [343.5, 'E5'], [345, 'A5'], [347.5, 'C#6'], [349, 'A5']].forEach(([b, n]) => drop(b, n, fpass >= 2 ? 0.55 : 0.3));   // pass 2: pass 1's were under -60 dBFS
stone(348, 'A2', { vel: fpass >= 2 ? 0.55 : 0.35 });

// ----- the prelude, beneath the surface, before everything: 8 bars of 3/4 at 50
const P = 24, preludeFrom = ev.length;   // pass 2: the prelude 5 dB up (pass 1: -38.7 dB mean, 12 under the tender opening)
for (const e of ev) { if (e.b !== undefined) e.b = +(e.b + P).toFixed(4); }
for (const t of tempo) t[0] += P; for (const m of marks) m[1] += P; for (const d of dynB) if (d[0] > 0) d[0] += P;
tempo.unshift([0, 50], [P - 3, 50], [P - 0.01, 46]);
marks.unshift(['Prelude: beneath the surface', 0]);
[[0, 'A2', 'stone'], [6, 'D3'], [9, 'C3'], [12, 'A2'], [18, 'D3'], [19.5, 'C3'], [21, 'A2']].forEach(([b, n, m]) => stone(b, n, { vel: b < 12 ? 0.42 : 0.36 }));
organ(0, ['A1', 'E2'], P + 2, { drawbars: '800000000', gain: 0.22, place: 'cave' });
cello(12, 'D3:3 C3:3 A2:6', { vel: 0.36, vib: 6, place: 'cave' });
glass(3, ['A5', 'C6', 'E6'], 20, 0.12);
[[4, 'E6'], [7, 'C6'], [8.5, 'A5'], [13, 'E6'], [16, 'C6'], [17, 'B5'], [20, 'A5']].forEach(([b, n]) => drop(b, n, 0.3));

if (fpass >= 2) for (let k = preludeFrom; k < ev.length; k++) ev[k].gain_db = +((+ev[k].gain_db || 0) + 5).toFixed(1);
if (fpass >= 2) { const last = dynB[dynB.length - 1]; last[1] = -8; }   // the closing fade -8 dB, not -14
// ---------- write
const clock = scoreClock(tempo), lenS = clock(endB + P) + 4;
const layers = [{ src: 'rain', from: 0, to: +clock(P + 12).toFixed(2), intensity: [[0, 6], [clock(8), 14], [clock(P), 6], [clock(P + 12), 0]], r_mm: [0.4, 2.5], vel: fpass >= 2 ? 1.0 : 0.72, seed: 13 },
                { src: 'rain', from: +clock(P + 333).toFixed(2), to: +lenS.toFixed(2), intensity: [[clock(P + 333), 0], [clock(P + 341), 8], [lenS, 3]], r_mm: [0.4, 2.5], vel: 0.63, seed: 17 }];   // rain x 2.24 (+7 dB, see the balance)
for (const e of ev) if (!e.fam) e.fam = e.src === 'sing' ? 'voice' : e.guitar || (e.src === 'share' || e.unison ? 'guitars' : e.src);
// the balance: each family alone, dry, measured against the three guitars at the same moments (bench: /tmp/fams, pass 1),
// then moved to where its part asks (targets, choices): organ, bells and glass a bed (-8 dB); the harmonica and the slide
// voices that answer (-3); cello and flute lines in the texture (-5); the piano's sparkle and the bird (-8); stomp, stones
// and drops (-10); the gurdy's drone felt more than heard (-14); the rain (-16). Measured before: organ -1.2, synth -3.1,
// harp -4.7, cello -10.1, flute -12.7, piano -11.1, bird -12.3, stomp -12.2, stone -17.6, slide -14.8, gurdy -28.3,
// rain -23.4; drops (never with the guitars) set level with the stones (stone -39.6, drops -43.0 dB alone).
const GAIN = { organ: -6.8, synth: -4.9, harp: 1.7, slide: 11.8, cello: 5.1, flute: 7.7, piano: 3.1, bird: 4.3, stomp: 2.2, stone: 7.6, drops: 11, gurdy: 14.3 };
for (const e of ev) if (GAIN[e.fam] !== undefined) e.gain_db = +((+e.gain_db || 0) + GAIN[e.fam]).toFixed(1);
let events = ev, title = 'What Is Under the Surface, for the Whole Studio';
if (part !== 'all') {   // one family alone, cut from the expanded score: g1 g2 s1 guitars voice cello flute organ piano synth stone drops harp bird gurdy stomp slide rain
  const { expandScore } = require('../../models/score.js'), want = part.split(',');
  const famOf = e => e.fam && e.fam !== 'guitars' ? e.fam : e.src === 'sing' ? 'voice' : e.guitar;
  events = expandScore({ tempo, events: ev }, () => {}).filter(e => want.includes(famOf(e)) || (want.includes('guitars') && ['g1', 'g2', 's1'].includes(e.guitar))).map(e => ({ ...e, b: undefined, len_b: undefined, gap_b: undefined }));
  title += `: ${part}`;
}
const score = { title, by: 'Claude (Opus 5.5), with Colin', length: +lenS.toFixed(2), gain_db: 1,
  room: { listener: 'near', cave: true }, tempo, dynamics_b: dynB, events, layers: part === 'all' || part.split(',').includes('rain') ? layers : [],
  marks: marks.map(([label, bb]) => ({ t: +clock(bb).toFixed(2), label })) };
fs.writeFileSync(out, JSON.stringify(score));
const fams = {}; for (const e of events) fams[e.fam || e.src] = (fams[e.fam || e.src] || 0) + 1;
console.log(out, events.length, 'events,', (lenS / 60).toFixed(2), 'min;', JSON.stringify(fams));
console.log(marks.map(([l, bb]) => `${l} ${clock(bb).toFixed(1)}s`).join(' | '));
