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
const pass = +(process.argv[2] || 1), out = process.argv[3] || `pass${pass}.score.json`, part = process.argv[4] || 'all';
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

// ---------- write
const clock = scoreClock(tempo), lenS = clock(endB) + (pass >= 2 ? 4 : 9);   // pass 2: pass 1 ended in 15 s of near-silence
const score = { title: 'What Is Under the Surface', by: 'Claude (Opus 5.5), with Colin', length: +lenS.toFixed(2), gain_db: 2,
  room: { listener: 'near', cave: true }, tempo, dynamics_b: dynB, events: ev,
  marks: marks.map(([label, bb]) => ({ t: +clock(bb).toFixed(2), label })) };
if (part !== 'all') {   // one player alone: the whole score expanded (shared chords and unisons dealt out), then only theirs
  const { expandScore } = require('../../models/score.js');
  score.events = expandScore({ ...score, events: ev }, () => {}).filter(e => part === 'voice' ? e.src === 'sing' : e.guitar === part).map(e => ({ ...e, b: undefined, len_b: undefined, gap_b: undefined }));
  score.title += { g1: ': the first nylon guitar alone', g2: ': the second nylon guitar alone', s1: ': the steel guitar alone', voice: ': the voice alone, from the cave' }[part];
}
fs.writeFileSync(out, JSON.stringify(score));
console.log(out, ev.length, 'events,', (lenS / 60).toFixed(2), 'min;', marks.map(([l, bb]) => `${l} ${clock(bb).toFixed(1)}s`).join(' | '));
