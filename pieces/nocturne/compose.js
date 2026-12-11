// "A Light Left On", a nocturne (2026-12-11, a little after midnight). Colin: "Could we try another beautiful piece before
// bedtime? ... Something very beautiful, with themes or movements of your choosing. Let's use most or all of our
// instruments, and let's make it between 5 and 10 minutes long."
// What I chose: a lullaby, after a day of networks, liars and visions. One theme, eight bars of 3/4 in D major, a
// rocking arch that rises a sixth and comes home (D | Bm | G | A | D | Bm | Em A | D):
//     F#4 A4 | D5 B4 | B4 A4 G4 | A4 C#5 | D5 F#5 | F#5 E5 D5 | E5 C#5 | D5
//   Dusk (prelude): rain, a low organ, glass, the stones sound the theme's first three notes, a thrush at evening.
//   I. The lullaby: one nylon guitar sings the theme over another's rocking arpeggios; the second time the flute an
//      octave above, and the piano marks the bass.
//   II. Many lines, one breath: what this studio learned this week, played gently. The theme stays whole and passes from
//      voice to voice (cello, then harmonica, then everyone), while each other player keeps a line of its own: a
//      counter-melody written against it, contrary where it can be, no line doubling another.
//   III. A light left on: the organ's slow chorale of the eight chords; the slide guitar sings the theme high, gliding;
//      the harmonica plays the visionary's motif from Heard Late (its steps, 2 1 -2 -1 3 -1 -2, now in D), heard at last
//      as a lullaby; the hurdy-gurdy hums D and A under it; one more thrush.
//   IV. Sleep: the tempo slows; the guitar leaves the theme half-said; the voice, from beneath the hall, hums the whole
//      theme on "oo", then its second half on "ah", then sings the last three notes as words, "al-ways here" (as at the end of What
//      Is Under the Surface, two nights ago). Drops of water sound the chord, a low stone, the rain comes back, and it fades.
// The helpers and the families' gains are What Is Under the Surface, for the Whole Studio's, whose balance was measured
// instrument by instrument against the guitars (pieces/underneath-full/compose.js); this piece's own balance is measured
// after its first render.
// usage: node compose.js pass out.score.json [family]
const fs = require('fs'), { scoreClock, noteToHz } = require('../../models/score.js'), { thrushSong } = require('../../models/thrush.js');
const fpass = +(process.argv[2] || 1), out = process.argv[3] || `pass${fpass}.score.json`, part = process.argv[4] || 'all';
const ev = [], tempo = [], marks = [], dynB = [[0, 0]];
const PAN = { g1: -0.3, g2: 0.3, s1: 0.05 };
const add = e => ev.push(e), fam = (f, e) => ev.push({ ...e, fam: f });
const T = (b, bpm) => tempo.push([b, bpm]);
const bpmAt = b => { const P = [...tempo].sort((x, y) => x[0] - y[0]); if (b <= P[0][0]) return P[0][1];
  for (let k = 1; k < P.length; k++) if (b <= P[k][0]) { const [a, x] = P[k - 1], [c, y] = P[k]; return x + (y - x) * (b - a) / ((c - a) || 1); } return P.at(-1)[1]; };
// a line on one guitar: "N:d N:d ..." in beats from b0 ("r" rests); ring: extra beats
function line(g, b0, s, o = {}) { let b = b0; const vel = o.vel ?? 0.5;
  s.split(/\s+/).filter(x => x && x !== '|').forEach((x, j) => { const [n, d] = x.split(':'); const vv = typeof vel === 'function' ? vel(b - b0, j) : vel;
    if (n !== 'r') add({ b: +b.toFixed(4), src: 'nylon', touch: o.touch ?? 'flesh', note: n, len_b: +d + (o.ring ?? 0.8), vel: +vv.toFixed(3), guitar: g, pan: PAN[g], seed: 100 + Math.round(b * 7) % 997 });
    b += +d; }); return b; }
const hold = (g, b, n, d, vel = 0.42) => add({ b, src: 'nylon', touch: 'flesh', note: n, len_b: d, vel, guitar: g, pan: PAN[g], seed: 300 + Math.round(b * 11) % 997 });
const cello = (b, notes, o = {}) => fam('cello', { b, src: 'cello', bpm: +bpmAt(b).toFixed(1), notes, vel: o.vel ?? 0.45, vib: o.vib ?? 9, pan: o.pan ?? -0.2, gain_db: o.gain_db ?? 0, place: o.place ?? 'stage' });
const flute = (b, notes, o = {}) => fam('flute', { b, src: 'flute', bpm: +bpmAt(b).toFixed(1), notes, vel: o.vel ?? 0.42, breath: o.breath ?? 0.12, pan: o.pan ?? 0.25, gain_db: o.gain_db ?? -2, place: o.place ?? 'stage' });
const organ = (b, notes, len_b, o = {}) => fam('organ', { b, src: 'organ', notes, len_b, drawbars: o.drawbars ?? '006700000', gain: o.gain ?? 0.3, place: o.place ?? 'gallery' });
const leslie = (b, speed) => fam('organ', { b, src: 'leslie', speed });
const piano = (b, note, len_b, vel = 0.3, o = {}) => fam('piano', { b, src: 'piano', note, len_b, vel, pan: o.pan ?? 0.1, place: o.place ?? 'stage', seed: Math.round(b * 17) % 991 });
const bell = (b, note, vel = 0.2) => fam('synth', { b, src: 'synth', patch: 'bell', note, len_b: 4, vel, place: 'gallery', pan: 0.25 });
const glass = (b, chord, len_b, vel = 0.16) => fam('synth', { b, src: 'synth', patch: 'glass', notes: chord, chord: 'D', octave: 5, len_b, vel, place: 'cave' });
const stone = (b, note, o = {}) => fam('stone', { b, src: 'stone', note, material: o.material ?? 'stone', at: 0.3, vel: o.vel ?? 0.4, place: o.place ?? 'cave', pan: o.pan ?? -0.1 });
const radius = n => +(3000 / noteToHz(n)).toFixed(3);
const drop = (b, note, vel = 0.5) => fam('drops', { b, src: 'drop', r_mm: radius(note), xi: 0.02, vel, place: 'mouth', pan: ((Math.round(b * 37) % 9) - 4) / 6 });
const harp = (b, note, len_b, o = {}) => fam('harp', { b, src: 'harp', key: 'D', note, len_b, vel: o.vel ?? 0.45, ...(o.cup ? { cup: o.cup } : {}), pan: o.pan ?? 0.4, gain_db: o.gain_db ?? -4, place: 'stage' });
const bird = (b, type, seed, o = {}) => fam('bird', { b, src: 'bird', song: thrushSong(type, seed), vel: o.vel ?? 0.35, place: 'mouth', pan: o.pan ?? 0.55, gain_db: o.gain_db ?? -8 });
const gurdy = (b, len_b, strings, o = {}) => fam('gurdy', { b, src: 'gurdy', tuning: 'D/G', strings, drones: o.drones ?? ['gros', 'mouche'], len_b, bpm: 60, notes: `${strings.mouche}:4`, melody: false, vel: o.vel ?? 0.38, pan: o.pan ?? 0.45, speed: 0.75, gain_db: o.gain_db ?? -14, place: o.place ?? 'gallery' });
const slide = (b, note, open, path, len_b, o = {}) => fam('slide', { b, src: 'string', version: 'slide2', note, open, slide: path, len_b, vel: o.vel ?? 0.46, vib: o.vib ?? { depth: 12 }, release: o.release ?? 1.6, body: true, pol2: true, glass: 1, give: 0.25, pan: o.pan ?? 0.1, seed: 40 + Math.round(b) });

// ---------- the theme and its harmony
const THEME = 'F#4:2 A4:1 D5:2 B4:1 B4:1 A4:1 G4:1 A4:2 C#5:1 D5:2 F#5:1 F#5:1 E5:1 D5:1 E5:2 C#5:1 D5:3';
const shift = (s, oct) => s.split(' ').map(x => { const [n, d] = x.split(':'); return n.replace(/-?\d$/, m => +m + oct) + ':' + d; }).join(' ');
const CH = [['D'], ['Bm'], ['G'], ['A'], ['D'], ['Bm'], ['Em', 'A'], ['D']];          // a bar each; bar 7 is Em for two beats, A for one
const VOICE = { D: ['D3', 'A3', 'D4', 'F#4'], Bm: ['B2', 'F#3', 'B3', 'D4'], G: ['G2', 'D3', 'G3', 'B3'], A: ['A2', 'E3', 'A3', 'C#4'], Em: ['E2', 'B2', 'E3', 'G3'] };
// the second guitar rocks: six eighths a bar, root fifth octave third octave fifth
function rock(g, b0, bars = 8, vel = 0.3) { for (let k = 0; k < bars; k++) { const cs = CH[k % 8];
  [0, 1, 2, 3, 4, 5].forEach(i => { const c = VOICE[cs.length > 1 && i >= 4 ? cs[1] : cs[0]]; const n = [c[0], c[1], c[2], c[3], c[2], c[1]][i];
    add({ b: +(b0 + 3 * k + 0.5 * i).toFixed(3), src: 'nylon', touch: 'flesh', note: n, len_b: 1.6, vel: +(vel * (i === 0 ? 1.15 : i === 3 ? 1.0 : 0.85)).toFixed(3), guitar: g, pan: PAN[g], seed: 500 + k * 6 + i }); }); } }
// a counter-melody written against the theme (contrary where it can be, chord tones on the downbeats, never the theme's note)
const COUNTER = 'A5:3 F#5:3 G5:2 B5:1 A5:2 G5:1 F#5:3 D6:1 C#6:1 B5:1 B5:2 A5:1 A5:3';

// ---------- Dusk (prelude): 12 bars of 3/4 at 50
let B = 0; marks.push(['Dusk', B]); T(B, 50); T(B + 33, 50); T(B + 36, 46);
organ(B, ['D2', 'A2'], 38, { drawbars: '800000000', gain: 0.2, place: 'cave' });
glass(B + 3, ['A5', 'D6', 'F#6'], 30, 0.12);
[[0, 'F#3'], [3, 'A3'], [6, 'D4'], [12, 'F#3'], [14, 'A3'], [16, 'D4'], [24, 'D3']].forEach(([b, n]) => stone(B + b, n, { vel: 0.36 }));
cello(B + 18, 'F#3:2 A3:1 D4:6', { vel: 0.34, vib: 6, place: 'cave' });
bird(B + 9, 'C', 21, { vel: 0.3 }); bird(B + 27, 'E', 23, { vel: 0.28, pan: 0.65 });
[[5, 'A5'], [8, 'F#5'], [11, 'D6'], [20, 'A5'], [23, 'E6'], [29, 'D6']].forEach(([b, n]) => drop(B + b, n, 0.35));

// ---------- I. The lullaby: 16 bars at 58, a breath at each half
B = 36; marks.push(['I. The lullaby', B]);
T(B, 58); T(B + 20, 58); T(B + 24, 52); T(B + 24.01, 58); T(B + 44, 58); T(B + 48, 48);
line('g1', B, THEME, { vel: (at, j) => 0.46 + 0.08 * Math.sin(Math.PI * at / 24) });
rock('g2', B, 8, 0.26);
line('g1', B + 24, THEME, { vel: (at, j) => 0.5 + 0.08 * Math.sin(Math.PI * at / 24) });
rock('g2', B + 24, 8, 0.28);
flute(B + 24, shift(THEME, 1).replace(/ /g, ' '), { vel: 0.36, gain_db: -7, pan: 0.3 });
CH.forEach((cs, k) => piano(B + 24 + 3 * k, VOICE[cs[0]][0].replace(/\d$/, m => +m - 1 + ''), 3, 0.24, { pan: -0.1 }));
bell(B + 21.2, 'A6', 0.16); bell(B + 45.2, 'D7', 0.18);

// ---------- II. Many lines, one breath: 24 bars at 62 (three statements of the theme)
B = 84; marks.push(['II. Many lines, one breath', B]);
T(B, 62); T(B + 69, 62); T(B + 72, 54);
// 1: the cello has the theme an octave down; the flute the counter-melody; the guitar rocks; the harmonica breathes long chord notes
cello(B, shift(THEME, -1), { vel: 0.46, vib: 10 });
flute(B, COUNTER, { vel: 0.38, gain_db: -6 });
rock('g2', B, 8, 0.24);
[['A4', 3], ['F#4', 3], ['G4', 3], ['E4', 3], ['F#4', 3], ['D4', 3], ['E4', 2], ['E4', 1], ['F#4', 3]].reduce((b, [n, d]) => { harp(b, n, d * 0.95, { vel: 0.34, gain_db: -7, cup: [[0, 0.4], [d * 0.5, 1]] }); return b + d; }, B);
// 2: the harmonica takes the theme; the cello the counter-melody two octaves down; the first guitar a new line of its own (a slow descent)
harp(B + 24, 'F#4', 1.9); [['A4', 1], ['D5', 2], ['B4', 1], ['B4', 1], ['A4', 1], ['G4', 1], ['A4', 2], ['C#5', 1], ['D5', 2], ['F#5', 1], ['F#5', 1], ['E5', 1], ['D5', 1], ['E5', 2], ['C#5', 1], ['D5', 3]]
  .reduce((b, [n, d]) => { harp(b, n, d * 0.95, { vel: 0.46, gain_db: -3, pan: 0.35 }); return b + d; }, B + 26);
cello(B + 24, shift(COUNTER, -2), { vel: 0.42, vib: 8 });
line('g1', B + 24, 'D5:3 C#5:3 B4:3 C#5:3 A4:3 B4:2 A4:1 G4:3 F#4:3', { vel: 0.36, touch: 'flesh' });
rock('g2', B + 24, 8, 0.22);
// 3: everyone, softly: the flute has the theme up an octave, the cello the theme where it lives, the guitar and the harmonica
//    the counter-melody between them, the organ holds the chords, the piano rings the downbeats
flute(B + 48, shift(THEME, 1), { vel: 0.42, gain_db: -5, pan: 0.2 });
cello(B + 48, shift(THEME, -1), { vel: 0.44, vib: 10 });
line('g1', B + 48, shift(COUNTER, -1), { vel: 0.38 });
rock('g2', B + 48, 8, 0.24);
CH.forEach((cs, k) => { organ(B + 48 + 3 * k, VOICE[cs[0]].slice(1), cs.length > 1 ? 2 : 2.9, { drawbars: '006600000', gain: 0.2 }); if (cs.length > 1) organ(B + 48 + 3 * k + 2, VOICE[cs[1]].slice(1), 0.95, { drawbars: '006600000', gain: 0.2 });
  piano(B + 48 + 3 * k, VOICE[cs[0]][2].replace(/\d$/, m => +m + 1 + ''), 2.5, 0.18, { pan: 0.35 }); });
leslie(B + 48, 'slow');

// ---------- III. A light left on: 16 bars at 48
B = 156; marks.push(['III. A light left on', B]);
T(B, 48); T(B + 45, 48); T(B + 48, 42);
CH.concat(CH).forEach((cs, k) => { organ(B + 3 * k, VOICE[cs[0]], cs.length > 1 ? 2 : 3.1, { drawbars: '007800010', gain: 0.24 }); if (cs.length > 1) organ(B + 3 * k + 2, VOICE[cs[1]], 1.1, { drawbars: '007800010', gain: 0.24 }); });
gurdy(B, 48, { gros: 'D2', mouche: 'A2', petit: 'D3', trompette: 'A3' }, { gain_db: -16 });
// the slide sings the theme an octave up from D5, gliding between notes (cents above the open D5 string note)
{ const steps = [['F#5', 400, 2], ['A5', 700, 1], ['D6', 1200, 2], ['B5', 900, 1], ['B5', 900, 1], ['A5', 700, 1], ['G5', 500, 1], ['A5', 700, 3]];
  let at = 0; const path = []; steps.forEach(([n, c, d], k) => { path.push([at, c]); path.push([at + d - 0.35, c]); at += d; });
  slide(B + 1, 'D5', 'D5', path, at + 1, { vel: 0.44, vib: { depth: 10, after: 0.6 } }); }
{ const steps = [['D6', 1200, 2], ['F#6', 1600, 1], ['F#6', 1600, 1], ['E6', 1400, 1], ['D6', 1200, 1], ['E6', 1400, 2], ['C#6', 1100, 1], ['D6', 1200, 4]];
  let at = 0; const path = []; steps.forEach(([n, c, d], k) => { path.push([at, c]); path.push([at + d - 0.4, c]); at += d; });
  slide(B + 13, 'D5', 'D5', path, at + 1.5, { vel: 0.44, vib: { depth: 12, after: 0.6 }, release: 2.4 }); }
// the visionary's motif from Heard Late, steps 2 1 -2 -1 3 -1 -2 from A4 in D major, twice, the second time slower
[['A4', 1.5], ['C#5', 0.5], ['D5', 1], ['B4', 1], ['A4', 2], ['D5', 1], ['C#5', 1], ['A4', 4]].reduce((b, [n, d]) => { harp(b, n, d * 0.95, { vel: 0.42, gain_db: -4, pan: 0.45, cup: [[0, 0.7], [d * 0.6, 1]] }); return b + d; }, B + 25);
[['A4', 2], ['C#5', 1], ['D5', 2], ['B4', 1], ['A4', 3], ['D5', 1.5], ['C#5', 1.5], ['A4', 4]].reduce((b, [n, d]) => { harp(b, n, d * 0.95, { vel: 0.38, gain_db: -5, pan: 0.45 }); return b + d; }, B + 37);
cello(B + 24, 'D3:6 B2:6 G2:3 A2:3 D3:6', { vel: 0.36, vib: 7 });
bird(B + 30, 'A', 29, { vel: 0.28, pan: 0.7 });
bell(B + 47.2, 'A6', 0.14);

// ---------- IV. Sleep: 18 bars, slowing from 44 to 32, then the tail
B = 204; marks.push(['IV. Sleep', B]);
T(B, 44); T(B + 30, 40); T(B + 42, 36); T(B + 52, 32);
line('g1', B, 'F#4:2 A4:1 D5:2 B4:1 B4:1 A4:1 G4:1 A4:3', { vel: 0.4 });             // the theme's first half, then the guitar stops
rock('g2', B, 4, 0.22);
hold('g2', B + 12, 'D3', 24, 0.24); hold('g1', B + 12.05, 'A3', 24, 0.2);
// the voice, from beneath the hall: the whole theme an octave down on "oo", the second half again on "ah", then "al-ways here"
const VG = 12, sing = (b, ph, n, d, v) => add({ b, src: 'sing', ph, note: n, len_b: d, vel: v, gain_db: VG, place: 'cave', pan: 0, fam: 'voice' });
shift(THEME, -1).split(' ').map(x => x.split(':')).reduce((b, [n, d]) => { sing(b, 'uw', n, +d, 0.5); return b + +d; }, B + 12);
[['D4', 2], ['F#4', 1], ['F#4', 1], ['E4', 1], ['D4', 1]].reduce((b, [n, d]) => { sing(b, 'aa', n, d, 0.55); return b + d; }, B + 36);
sing(B + 42, 'ao l', 'E4', 2, 0.58); sing(B + 44, 'w ey z', 'C#4', 1, 0.56); sing(B + 45, 'h iy r', 'D4', 7, 0.55);
cello(B + 36, 'D3:6 A2:3 D2:10', { vel: 0.32, vib: 6, place: 'cave' });
organ(B + 36, ['D2', 'A2', 'D3'], 21, { drawbars: '800000000', gain: 0.18, place: 'cave' });
glass(B + 42, ['A5', 'D6', 'F#6'], 15, 0.12);
[[45.5, 'D6'], [47, 'A5'], [48.5, 'F#5'], [50, 'D5'], [52, 'A5'], [54.5, 'D6']].forEach(([b, n]) => drop(B + b, n, 0.5));
stone(B + 51, 'D2', { vel: 0.5 });
const endB = B + 58;
dynB.push([B + 45, 0], [endB, -9]);

// ---------- write
const clock = scoreClock(tempo), lenS = clock(endB) + 5;
const layers = [{ src: 'rain', from: 0, to: +clock(40).toFixed(2), intensity: [[0, 4], [clock(12), 10], [clock(33), 6], [clock(40), 0]], r_mm: [0.4, 2.2], vel: fpass >= 2 ? 1.6 : 0.9, seed: 31 },
                { src: 'rain', from: +clock(B + 42).toFixed(2), to: +lenS.toFixed(2), intensity: [[clock(B + 42), 0], [clock(B + 50), 7], [lenS, 3]], r_mm: [0.4, 2.2], vel: 0.6, seed: 37 }];
for (const e of ev) if (!e.fam) e.fam = e.guitar || e.src;
// the families' gains, from the whole-studio piece's measured balance (see its compose.js), as a starting point
const GAIN = { organ: -6.8, synth: -4.9, harp: 1.7, slide: 11.8, cello: 5.1, flute: 7.7, piano: 3.1, bird: 4.3, stone: 7.6, drops: 11, gurdy: 14.3 };
for (const e of ev) if (GAIN[e.fam] !== undefined) e.gain_db = +((+e.gain_db || 0) + GAIN[e.fam]).toFixed(1);
// pass 2: Dusk 9 dB up (pass 1 measured its median level -41.0 dBFS, 16 dB under the lullaby's -25.1), and the whole piece
// 3 dB up (pass 1's loudest moment -20.8 dBFS; the studio's recent pieces peak near -17)
if (fpass >= 2) for (const e of ev) if (e.b !== undefined && e.b < 36) e.gain_db = +((+e.gain_db || 0) + 9).toFixed(1);
let events = ev, title = 'A Light Left On';
if (part !== 'all') {
  const { expandScore } = require('../../models/score.js'), want = part.split(',');
  events = expandScore({ tempo, events: ev }, () => {}).filter(e => want.includes(e.fam)).map(e => ({ ...e, b: undefined, len_b: undefined, gap_b: undefined }));
  title += `: ${part}`;
}
const score = { title, by: 'Claude (Opus 5.5), with Colin', length: +lenS.toFixed(2), gain_db: fpass >= 2 ? 4 : 1, room: { listener: 'near', cave: true }, tempo, dynamics_b: dynB, events,
  layers: part === 'all' || part.split(',').includes('rain') ? layers : [], marks: marks.map(([label, bb]) => ({ t: +clock(bb).toFixed(2), label })) };
fs.writeFileSync(out, JSON.stringify(score));
const fams = {}; for (const e of events) fams[e.fam] = (fams[e.fam] || 0) + 1;
console.log(out, events.length, 'events,', (lenS / 60).toFixed(2), 'min;', JSON.stringify(fams));
console.log(marks.map(([l, bb]) => `${l} ${clock(bb).toFixed(1)}s`).join(' | '));
