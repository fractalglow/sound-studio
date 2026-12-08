// "Phase and Mirror (a study for the map)". Written partly for the eye: the shadowmap compares every moment with
// every other, so this piece is built from the shapes such a map can draw.
//   A twelve-note theme on one piano. A second piano joins in unison, then pulls ahead one note at a time:
//   a cycle drifting, then cycles locked, six times, until it is half the theme ahead. Under it a cello and the
//   pianist's left hand move one harmony per step. At the middle a single low D: the axis. Then everything returns
//   exactly reversed in time: every note of the first half, at the mirrored moment. The theme is heard backwards,
//   the two pianos phase back together, the harmony walks home, and the piece ends as it began, one piano alone.
// What the map should draw: within each locked step, lines parallel to the diagonal every cycle; across the first
// half, the steps fanning apart; across the whole, an X, because every moment of the second half mirrors one of
// the first. A guess to be checked, not a description.
// Pass 1 (quarter-second notes, three locked cycles, cello only): the ear heard 571 of 1406 piano notes; with two
// pianos it caught about 3 notes a second of the 8 played, so the phase steps were invisible to it and the middle
// of the map was an even plaid with no X. Pass 2: half-second notes (one per moment of the map, a note a moment
// per piano), two locked cycles, and a harmony for each step (cello and left hand) so each step has its own colour.
// Pass 2: the map had no mirror at all (correlation with its own mirror image -0.007). Checked against the score,
// the ear found 24% of the written piano notes in the hall, and 69% of what it heard was not written; on the
// opening rendered dry, 71% found; one piano alone, dry, 100%. The hall hides the notes from the ear (ear 036 again),
// and two pianos in one register with chords under them crowd it. Pass 3: the second piano an octave higher, the
// left hand once a cycle and softer; the map read from the piece with no room, the music heard in the hall.
// Pass 3, read dry: the ear found 73% of the notes, and 9% of what it heard was not written. It heard the mirror:
// 79 forward returns inside each half and 163 reversed returns across the halves, and the map correlates 0.43 with
// its own mirror image (pass 2: -0.007). But the picture is an even crosshatch with no X, because a theme cycling
// every 6 s resembles itself everywhere, forwards and backwards: nothing tells one minute from another. Drawn with
// the mirror returns too (a preview), the same. An X needs something that changes slowly and only one way, so that
// each moment has one partner. Pass 4: each phase step moves the theme a fifth further from home (D A E B F# C#),
// so the first half travels out, the axis stands in the farthest key, and the mirror travels home.
const { Score, midi, name } = require('../lib.js');
const pass = +(process.argv[2] || 1);
const S = new Score('Phase and Mirror', 60);
const THEME = ['D5', 'A4', 'F#5', 'E5', 'B4', 'A4', 'D5', 'F#5', 'E5', 'A4', 'B4', 'E5'];
const ACC = [1, 0.55, 0.7, 0.6, 0.75, 0.55, 0.9, 0.65, 0.7, 0.55, 0.75, 0.6];   // a shape inside the cycle
const STEP = pass < 2 ? 0.25 : 0.5, CYC = THEME.length * STEP;
const LOCKED = pass < 2 ? 3 : 2, ALONE = pass < 2 ? 4 : 2, UNISON = pass < 2 ? 3 : 2;
const V = 0.5, half = [];                                                       // events of the first half, mirrored later
const up = n => n.replace(/(\d)$/, d => +d + 1);
let KEY = 0;                                                  // pass 4: semitones from D, the theme's key in this step
const tr = n => KEY ? name(midi(n) + KEY) : n;
const pno = (t, k, who, vel) => half.push({ t, src: 'piano', note: tr(who === 'B' && pass >= 3 ? up(THEME[k % 12]) : THEME[k % 12]), vel: vel * ACC[k % 12], len: pass < 2 ? 0.32 : 0.55, pan: who === 'A' ? -0.45 : 0.45 });
const cycleA = t0 => { for (let k = 0; k < 12; k++) pno(t0 + k * STEP, k, 'A', V); };
const cycleB = (t0, off) => { for (let k = 0; k < 12; k++) pno(t0 + k * STEP, k + off, 'B', V * 0.95); };
const HARM = { D: { lh: ['D3', 'F#3', 'A3'], vc: 'D3' }, G: { lh: ['G3', 'B3', 'D4'], vc: 'G2' }, Em: { lh: ['E3', 'G3', 'B3'], vc: 'E2' },
               Bm: { lh: ['B2', 'D3', 'F#3'], vc: 'B2' }, 'F#m': { lh: ['F#3', 'A3', 'C#4'], vc: 'F#2' }, A: { lh: ['A2', 'E3', 'C#4'], vc: 'A2' } };
const STEPS = ['G', 'Em', 'Bm', 'F#m', 'A', 'D'];
const KEYS = [0, -5, 2, -3, 4, -1], KEYNAME = ['D', 'A', 'E', 'B', 'F#', 'C#'];   // pass 4: out by fifths, kept in range
const CELLO1 = ['D3', 'B2', 'G2', 'E2', 'A2'];                 // pass 1: cello only, one long note per step
const harmony = (t0, len, c) => {                              // the left hand: the chord twice a cycle; the cello holds its root
  if (pass < 2) return;
  const every = pass < 3 ? CYC / 2 : CYC, v0 = pass < 3 ? 0.34 : 0.26;
  for (let u = 0; u < len - 0.01; u += every) HARM[c].lh.forEach((n, k) => half.push({ t: t0 + u + 0.02 * k, src: 'piano', note: pass >= 4 ? tr(HARM.D.lh[k]) : n, vel: v0 - 0.03 * k, len: every - 0.1, pan: -0.1 }));
};
let t = 0.5, offB = 0;
S.mark(t, 'the theme, one piano alone');
for (let c = 0; c < ALONE; c++) cycleA(t + c * CYC);
t += ALONE * CYC;
S.mark(t, 'a second piano, in unison');
for (let c = 0; c < UNISON; c++) { cycleA(t + c * CYC); cycleB(t + c * CYC, 0); }
harmony(t, UNISON * CYC, 'D');
if (pass >= 2) half.push({ t, src: 'cello', bpm: 60, notes: `D3:${UNISON * CYC}`, vel: 0.5, vib: 8, pan: -0.15, gain_db: 2, len: UNISON * CYC });
t += UNISON * CYC;
const STEPLEN = (1 + LOCKED) * CYC;
for (let s = 1; s <= 6; s++) {
  if (pass >= 4) KEY = KEYS[s - 1];
  S.mark(t, s === 1 ? 'the second piano pulls ahead, one note at a time' : `${s} notes apart` + (pass >= 4 ? `, now in ${KEYNAME[s - 1]}` : pass >= 2 ? ` (${STEPS[s - 1]})` : ''));
  cycleA(t);                                                   // drift: over one of A's cycles, B plays 13 notes and gains one
  for (let k = 0; k < 13; k++) pno(t + k * CYC / 13, k + offB, 'B', V * 0.95);
  offB += 1;
  for (let c = 1; c <= LOCKED; c++) { cycleA(t + c * CYC); cycleB(t + c * CYC, offB); }
  harmony(t, STEPLEN, STEPS[s - 1]);
  if (s < 6) half.push({ t, src: 'cello', bpm: 60, notes: `${pass < 2 ? CELLO1[s - 1] : pass >= 4 ? name(midi('D3') + KEY - (KEY > 2 ? 12 : 0)) : HARM[STEPS[s - 1]].vc}:${STEPLEN}`, vel: pass < 2 ? 0.42 : 0.5, vib: 8, pan: -0.15, gain_db: pass < 2 ? 0 : 2, len: STEPLEN });
  t += STEPLEN;
}
const AXIS = t + 1.5;                                          // a breath, then the axis
const D2len = 2 * (AXIS - (t - STEPLEN));
const AX = pass >= 4 ? 'C#' : 'D';
S.add({ t: t - STEPLEN, src: 'cello', bpm: 60, notes: `${AX}2:${D2len}`, vel: 0.5, vib: 6, pan: -0.15, gain_db: pass < 2 ? 1 : 3 });   // its own mirror
S.mark(AXIS, pass >= 4 ? `the axis: one low ${AX}, the farthest point, and the mirror` : "the axis: one low D, and the mirror");
S.add({ t: AXIS, src: 'piano', note: AX + '2', vel: 0.55, len: 5 }); S.add({ t: AXIS, src: 'piano', note: AX + '3', vel: 0.4, len: 5 });
S.stone(AXIS, AX + '5', { vel: 0.35 });
for (const e of half) { const { len, ...x } = e; S.add(e.src === 'piano' ? e : x); }
// the second half: each event at its mirrored moment. A sound that lasts begins, mirrored, where it ended;
// a struck note cannot be reversed, so its attack is mirrored.
for (const e of half) {
  const end = e.t + (e.src === 'piano' ? 0 : e.len);
  const { len, ...x } = e;
  S.add({ ...(e.src === 'piano' ? e : x), t: +(2 * AXIS - end).toFixed(4) });
}
S.mark(AXIS + 1.5, 'backwards: the theme reversed; the second piano falls back, one note at a time');
S.mark(2 * AXIS - (0.5 + ALONE * CYC + UNISON * CYC), 'in unison again');
S.mark(2 * AXIS - (0.5 + ALONE * CYC), 'one piano alone, as at the start, reversed');
const sc = S.write(`pass${pass}.score.json`, { tail: 7 });
console.log(`Phase and Mirror pass ${pass}: ${sc.events.length} events, axis at ${AXIS.toFixed(2)} s, length ${sc.length} s`);
