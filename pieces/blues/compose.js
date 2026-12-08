// "Call and Response" (a blues). A voice calls, a guitar answers, in A, over a piano. Six choruses of twelve bars.
// The guitar answers with the singer's own line, and each chorus it answers sooner:
//   1. two bars behind (the classic: she sings, it answers in the space after)
//   2. one bar behind (the answer begins while the call is still sounding)
//   3. two beats behind (a canon)
//   4. together (the meeting: the guitar doubles the voice)
//   5. two beats ahead (the guitar leads; the voice follows)
//   6. one bar ahead, then the last line together, and home.
// Written for three maps: the voice against itself, the guitar against itself, and the voice against the guitar.
// That third map is not symmetric. An answer that comes after its call draws a stripe on one side of the diagonal;
// as the answer comes sooner the stripe should slide toward the diagonal, lie on it when they meet, and cross it
// when the guitar leads. A guess to be checked, not a description.
// Blue notes: a third or seventh reached by bending up from below (a quarter to a half step), marked "/" here.
// Pass 1: the ear found the guitar's lag chorus by chorus (+7.0, +3.5, +1.5, 0.0, -2.0 s against +7.3, +3.6, +1.8, 0,
// -1.8 written), but the maps were a lattice of small blobs: every line drew on the same five or six notes, so every
// line resembled every other. And the ear heard the voice badly: 58% of its notes found, 47% of what it heard not
// written; its glides and its vowels' formants read as extra notes. Alone, on "a", detached, with no glide: 100%.
// Pass 2: the voice sings on "a", each note detached (bends kept on the blue notes); the second line of each chorus
// is moved to the IV chord's own notes, a fourth up (or a fifth down), so the three lines of a chorus differ.
const { Score } = require('../lib.js');
const pass = +(process.argv[2] || 1);
const BPM = 66, S = new Score('Call and Response', BPM), B = 60 / BPM, BAR = 4 * B;
const part = process.argv[3] || 'all';                  // all | voice | guitar: the stems the maps are read from
const want = k => part === 'all' || part === k;
// the calls: two bars (8 beats) each; a chorus is AAB: line 1, line 1 again over the IV chord, then the answer line
const CALL = [
  ['A4:1 C5/:1.5 A4:0.5 G4:1 E4:1.5 G4:0.5 A4:2', 'E5:1 D5:0.667 C5/:0.333 A4:1 G4:1 E4:1 D4:1 E4:2'],
  ['C5/:2 E5:1 G5:1 E5:0.667 D5:0.333 C5/:1 A4:2', 'G5:1.5 E5:0.5 D5:1 C5/:1 A4:1 G4:1 A4:2'],
  ['E4:0.667 G4:0.333 A4:0.667 C5/:0.333 D5:1 Eb5:0.5 E5:1.5 r:1 E5:1 D5:0.5 C5/:0.5', 'A5:2 G5:1 E5:1 D5:0.667 C5/:0.333 A4:1 C5/:1 A4:1'],
  ['A4:2 C5/:2 D5:1 Eb5:1 E5:2', 'G5:2 E5:1 D5:1 C5/:2 A4:2'],
  ['E5:0.667 E5:0.333 G5:1 E5:0.667 C5/:0.333 D5:1 C5/:1 A4:1 A4:2', 'D5:1 C5/:1 A4:1 G4:1 E4:1 G4:1 A4:2'],
  ['A4:1.5 G4:0.5 E4:1 G4:1 A4:1 C5/:1 A4:2', 'E5:2 D5:1 C5/:1 A4:4']];
const LAG = [2 * BAR, BAR, 2 * B, 0, -2 * B, -BAR];     // how far the guitar's answer comes after the voice's call
const LABEL = ['the guitar answers two bars behind', 'one bar behind', 'two beats behind: a canon', 'together: they meet', 'the guitar two beats ahead: the voice follows', 'the guitar a bar ahead; the last line together'];
const { midi, name } = require('../lib.js');
const parse = s => s.trim().split(/\s+/).map(tok => { const [n, d] = tok.split(':'); return { n: n.replace('/', ''), blue: n.endsWith('/'), d: +d }; });
CALL.flat().forEach((p, k) => { const s = parse(p).reduce((a, x) => a + x.d, 0); if (Math.abs(s - 8) > 0.01) throw new Error(`call ${k} lasts ${s} beats`); });
const BEND = [[0, -70], [0.22, 0]];                    // up into the note from below
const VOWELS = pass < 2 ? ['a', 'o', 'a', 'e', 'o', 'a', 'u', 'a'] : ['a'];
const shift = (line, k) => line.trim().split(/\s+/).map(tok => { const [n, d] = tok.split(':'); if (n === 'r') return tok; const b = n.endsWith('/'); return name(midi(n.replace('/', '')) + k) + (b ? '/' : '') + ':' + d; }).join(' ');
const toIV = line => { const top = Math.max(...parse(line).filter(x => x.n !== 'r').map(x => midi(x.n))); return shift(line, top + 5 <= midi('E5') ? 5 : -7); };
function sing(t, line, o = {}) {                       // the voice
  let u = t, prev = null;
  parse(line).forEach((x, j) => {
    if (x.n !== 'r') {
      S.add({ t: +u.toFixed(4), src: 'synth', patch: 'voice', note: x.n, len: x.d * B * (pass < 2 ? 0.95 : 0.7), vel: (o.vel ?? 0.5) * (j === 0 ? 1.05 : 1), vowel: VOWELS[j % VOWELS.length], pan: -0.22,
              ...(prev && pass < 2 ? { glide_from: prev } : {}), ...(x.blue ? { bend: BEND } : {}), seed: 300 + j });
      prev = x.n;
    } else prev = null;
    u += x.d * B;
  });
}
function play(t, line, o = {}) {                       // the guitar
  let u = t;
  parse(line).forEach((x, j) => {
    if (x.n !== 'r') S.add({ t: +u.toFixed(4), src: 'string', note: x.n, len: x.d * B + 0.3, vel: (o.vel ?? 0.62) * (j === 0 ? 1.1 : 1), pan: 0.32, pos: 0.18,
                             ...(x.blue ? { bend: BEND } : {}), seed: 500 + j });
    u += x.d * B;
  });
}
// the rhythm: a shuffled boogie bass and chords on two and four, on the piano
const CH = { A: { lh: ['G3', 'C#4', 'E4'], b: ['A2', 'C#3', 'E3', 'F#3', 'G3', 'F#3', 'E3', 'C#3'] },
             D: { lh: ['F#3', 'C4', 'D4'], b: ['D2', 'F#2', 'A2', 'B2', 'C3', 'B2', 'A2', 'F#2'] },
             E: { lh: ['G#3', 'D4', 'E4'], b: ['E2', 'G#2', 'B2', 'C#3', 'D3', 'C#3', 'B2', 'G#2'] } };
const FORM = ['A', 'A', 'A', 'A', 'D', 'D', 'A', 'A', 'E', 'D', 'A', 'E'];
function rhythm(t, bars, chord, o = {}) {
  if (!want('all')) return;
  for (let b = 0; b < bars; b++) {
    const c = CH[chord[b]], t0 = t + b * BAR;
    for (let k = 0; k < 8; k++) S.add({ t: +(t0 + Math.floor(k / 2) * B + (k % 2) * B * 0.667).toFixed(4), src: 'piano', note: c.b[k], vel: (k % 2 ? 0.26 : 0.34) * (o.v ?? 1), len: k % 2 ? 0.25 : 0.5, pan: -0.05 });
    for (const beat of [1, 3]) c.lh.forEach((n, j) => S.add({ t: +(t0 + beat * B + 0.01 * j).toFixed(4), src: 'piano', note: n, vel: 0.22 * (o.v ?? 1), len: 0.35, pan: 0.08 }));
  }
}
let t = 0.5;
S.mark(t, 'the band: two bars of the turnaround');
rhythm(t, 2, ['E', 'E']);
if (want('guitar')) play(t + 4 * B, 'r:0.5 E4:0.5 G4:0.5 G#4:0.5 A4:2');   // a pickup, not compared: before the first call
t += 2 * BAR;
for (let ch = 0; ch < 6; ch++) {
  S.mark(t, `${['I', 'II', 'III', 'IV', 'V', 'VI'][ch]}. ${LABEL[ch]}`);
  rhythm(t, 12, FORM);
  const [a, b_] = CALL[ch], lines = [a, pass < 2 ? a : toIV(a), b_];
  for (let ln = 0; ln < 3; ln++) {
    const t0 = t + ln * 4 * BAR;
    let lag = LAG[ch];
    if (ch === 5 && ln === 2) lag = 0;                // the last line together
    const vT = lag >= 0 ? t0 : t0 - lag, gT = lag >= 0 ? t0 + lag : t0;
    if (want('voice')) sing(vT, lines[ln]);
    if (want('guitar')) play(gT, lines[ln], { vel: lag === 0 ? 0.5 : 0.62 });
  }
  t += 12 * BAR;
}
S.mark(t, 'home');
if (want('all')) { ['A2', 'E3', 'G3', 'C#4', 'E4'].forEach((n, j) => S.add({ t: t + 0.02 * j, src: 'piano', note: n, vel: 0.36, len: 5 })); }
if (want('guitar')) play(t, 'A3:4');
if (want('voice')) sing(t, 'A4:4', { vel: 0.42 });
const outName = part === 'all' ? `pass${pass}` : `pass${pass}_${part}`;
const sc = S.write(`${outName}.score.json`, { tail: 7, ...(part !== 'all' ? { room: false } : {}) });
console.log(`Call and Response pass ${pass} (${part}): ${sc.events.length} events, length ${sc.length} s`);
