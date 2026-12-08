// "Two Thrushes at Dusk". Two hermit thrushes in a subalpine spruce-fir forest, modelled (models/syrinx.js, thrush.js,
// forest.js). The near bird sings from a spruce about 17 m away, to the left; the far one about 37 m away, to the right.
// They share the six song types of the thrush model, each in its own voice: the far bird about 30 cents higher, with
// its own renditions. Each sings as a thrush does: a song every few seconds, a different type each time, high after low.
//   I.   each to itself: two repertoires, unrelated
//   II.  the far bird begins to answer: now and then it sings the type the near bird has just sung, 2.6 s after it
//   III. it answers more and more often, and sooner: from 2.4 s after to 1 s after
//   IV.  together: the same type, begun at almost the same moment
//   V.   the far bird leads: it sings first, and the near bird answers with the same type, 1 to 2.4 s after
//   then each to itself again, and the forest.
// The matching is composed. Song matching (answering a neighbour with the same song type) is known in many songbirds;
// whether hermit thrushes do it, I have not checked, and this piece does not claim they do.
// Written for three maps from the bird ear (ear/bird_ear.py): each bird against itself, and the far bird against the
// near one. A guess to be checked: the matches should gather toward the cross-map's diagonal phase by phase, lie on it
// in IV, and cross it in V.
const { thrushSong, THRUSH_TYPES } = require('../../models/thrush.js');
const fs = require('fs');
const pass = +(process.argv[2] || 1);
const NEAR = [-8, 15, 9], FAR = [18, 32, 10];
let seed = 20261207;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const HIGH = ['D', 'E', 'F'], LOW = ['A', 'B', 'C'];
const songLen = s => Math.max(...s.map(x => x[0] + x[1]));
const events = [], marks = [];
const mark = (t, label) => marks.push({ t: +t.toFixed(2), label });
const bird = (name, at, cents, seed0) => ({ name, at, cents, seed: seed0, last: null, high: rnd() < 0.5, free: 0, n: 0 });
const A = bird('near', NEAR, 0, 100), B = bird('far', FAR, 30, 500);
function pick(b, avoid) {                            // a thrush's choice: the other register, never the same type twice running;
  b.high = !b.high; const pool = (b.high ? HIGH : LOW).filter(x => x !== b.last && x !== avoid);   // when not answering, not the other's last type either
  return pool[Math.floor(rnd() * pool.length)];
}
function sing(b, t, type) {
  const s = thrushSong(type, b.seed + (b.n++), { transpose: Math.pow(2, b.cents / 1200) });
  events.push({ t: +t.toFixed(3), src: 'bird', song: s, vel: 0.6, at: b.at, who: b.name, type, seed: b.seed + b.n });
  b.last = type; b.free = t + songLen(s) + 0.5;
  return songLen(s);
}
const PH = [['I. each to itself', 0.5], ['II. the far bird begins to answer, 2.6 s after', 58], ['III. it answers more often, and sooner', 120],
            ['IV. together', 180], ['V. the far bird leads; the near bird answers', 218], ['VI. each to itself again', 262]];
const END = 290;
PH.forEach(([l, t]) => mark(t, l));
const phase = t => PH.filter(p => p[1] <= t).length - 1;
let tA = 0.6, tB = 2.4;
let guard = 0;
while (tA < END - 4 && guard++ < 500) {              // the near bird's time is the clock
  const ph = phase(tA);
  if (ph <= 3) {                                     // the near bird keeps its own time; the far bird answers it, or not
    const ty = pick(A, B.last); const dA = sing(A, tA, ty);
    let lag = null;
    const u = (tA - PH[2][1]) / (PH[3][1] - PH[2][1]);
    if (ph === 1 && rnd() < 0.35) lag = 2.6;
    if (ph === 2 && rnd() < 0.85) lag = 2.4 - 1.4 * Math.min(1, Math.max(0, u));
    if (ph === 3) lag = 0.15 * rnd();
    if (lag !== null && tA + lag >= B.free - 0.4) { sing(B, Math.max(tA + lag, B.free - 0.4), ty); B.last = ty; }
    else if (ph === 0 && tB < tA + dA + 0.3 && tB >= B.free) { sing(B, tB, pick(B, A.last)); }
    else if (ph < 3 && B.free < tA + 3.0 && rnd() < 0.5) { const tb = Math.max(B.free, tA + dA + 0.35); sing(B, tb, pick(B, A.last)); }
    tA += dA + 2.0 + 1.0 * rnd();
    tB = Math.max(B.free, tA - 1.6 + 1.2 * rnd());
    if (ph === 0) tB = tA - (1.2 + 0.8 * rnd()) < A.free ? A.free + 0.2 : tA - (1.2 + 0.8 * rnd());
  } else if (ph === 4) {                             // the far bird leads; the near bird answers with its type
    const tb = Math.max(B.free, tA); const ty = pick(B); const dB = sing(B, tb, ty);
    const u = (tb - PH[4][1]) / (PH[5][1] - PH[4][1]);
    const lag = 1.0 + 1.4 * Math.min(1, Math.max(0, u));
    sing(A, Math.max(tb + lag, A.free - 0.4), ty);
    tA = tb + dB + 2.0 + 1.0 * rnd(); tB = tA;
  } else {                                           // each to itself again, sparser, the far bird stopping first
    if (tA < END - 6) { const d = sing(A, Math.max(tA, A.free), pick(A, B.last)); tA = A.free + 2.5 + 1.5 * rnd(); }
    if (tB < END - 18 && rnd() < 0.6) { sing(B, Math.max(tB, B.free, tA - 2.2), pick(B, A.last)); }
    tB = B.free + 3 + 2 * rnd();
    if (tA >= END - 6) break;
  }
}
events.sort((a, b) => a.t - b.t);
const length = +(Math.max(...events.map(e => e.t + songLen(e.song))) + 5).toFixed(2);
const base = { title: 'Two Thrushes at Dusk', length, sr: 48000, space: 'forest', listener: [0, 0, 1.6], forest_seed: 11, marks };
const strip = evs => evs.map(({ who, type, ...e }) => e);
fs.writeFileSync(`pass${pass}.score.json`, JSON.stringify({ ...base, events: strip(events) }));
fs.writeFileSync(`pass${pass}_near.score.json`, JSON.stringify({ ...base, title: 'Two Thrushes at Dusk: the near bird alone', level_at_m: +Math.hypot(NEAR[0] - base.listener[0], NEAR[1] - base.listener[1], NEAR[2] - base.listener[2]).toFixed(2), events: strip(events.filter(e => e.who === 'near')) }));
fs.writeFileSync(`pass${pass}_far.score.json`, JSON.stringify({ ...base, title: 'Two Thrushes at Dusk: the far bird alone', level_at_m: +Math.hypot(NEAR[0] - base.listener[0], NEAR[1] - base.listener[1], NEAR[2] - base.listener[2]).toFixed(2), events: strip(events.filter(e => e.who === 'far')) }));
// what was written, for the measurements: every song, its bird, its type, and which song it answers
fs.writeFileSync(`pass${pass}.written.json`, JSON.stringify(events.map(e => ({ t: e.t, who: e.who, type: e.type, dur: +songLen(e.song).toFixed(3) }))));
const c = { near: events.filter(e => e.who === 'near').length, far: events.filter(e => e.who === 'far').length };
console.log(`Two Thrushes at Dusk pass ${pass}: ${c.near} songs near, ${c.far} far, ${length} s`);
