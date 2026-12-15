// "Where It Falls" (2026-12-14, late). Colin, after What Returns: "The Sun's Eleven, the Same Rounds, Framed as Failure,
// and Off the Grid sounded particularly nice to my ears. The shape of Off the Grid is wonderful. Can we do a nice long
// piece, just exploring those pieces and their interplay." He left the length to me; I chose about sixteen minutes, slow enough to listen into.
// The three: a clock whose returns are never the same size (the sun); the same facts heard darker (the commons as
// failure); one identical phrase drifting in and out of sameness (off the grid). Their interplay, as I set it:
//   I. The sun, slowly.  II. Off the grid, out to 0.45 s and back.  III. The sun sets the phase: one sounding of the
//   phrase a solar cycle, falling further off the grid the bigger the cycle.  IV. The commons, as failure: the whole
//   160-round world.  V. They take up the phrase: the commons' players sound the phrase note by note, and the frame follows
//   the sun (success while a cycle rises, failure while it falls).  VI. All three at once, the sun's count setting each
//   sounding's offset, until the last four fall on the grid.  Coda.
// Data, sources and hashes: ../what-returns/data (records.json, commons_world.json, gridphase.json). Every mapping is a
// choice and is said beside it. The renderer's limit was raised from 600 s to 1800 s for this piece (models/score.js).
// usage: node compose.js pass out.score.json [family,family]
const fs = require('fs'), { scoreClock, noteToHz } = require('../../models/score.js'), { thrushSong } = require('../../models/thrush.js');
const fpass = +(process.argv[2] || 1), out = process.argv[3] || `pass${fpass}.score.json`, part = process.argv[4] || 'all';
const R = JSON.parse(fs.readFileSync(__dirname + '/../what-returns/data/records.json'));
const CW = JSON.parse(fs.readFileSync(__dirname + '/../what-returns/data/commons_world.json'));
const GP = JSON.parse(fs.readFileSync(__dirname + '/../what-returns/data/gridphase.json'));
const ev = [], tempo = [], marks = [], dynB = [[0, 0]];
const PAN = { g1: -0.3, g2: 0.3 };
const add = e => ev.push(e), fam = (f, e) => ev.push({ ...e, fam: f });
const T = (b, bpm) => tempo.push([b, bpm]);
const bpmAt = b => { const P = [...tempo].sort((x, y) => x[0] - y[0]); if (b <= P[0][0]) return P[0][1];
  for (let k = 1; k < P.length; k++) if (b <= P[k][0]) { const [a, x] = P[k - 1], [c, y] = P[k]; return x + (y - x) * (b - a) / ((c - a) || 1); } return P.at(-1)[1]; };
const r3 = x => +x.toFixed(3);
const pluck = (g, b, n, d, vel, o = {}) => add({ b: r3(b), src: 'nylon', touch: o.touch ?? 'flesh', note: n, len_b: d, vel: r3(vel), guitar: g, pan: o.pan ?? PAN[g], seed: 100 + Math.round(b * 13) % 997 });
const cello = (b, notes, o = {}) => fam('cello', { b: r3(b), src: 'cello', bpm: +bpmAt(b).toFixed(1), notes, vel: o.vel ?? 0.45, vib: o.vib ?? 9, pan: o.pan ?? -0.2, gain_db: o.gain_db ?? 0, place: o.place ?? 'stage' });
const flute = (b, notes, o = {}) => fam('flute', { b: r3(b), src: 'flute', bpm: +bpmAt(b).toFixed(1), notes, vel: o.vel ?? 0.42, breath: o.breath ?? 0.12, pan: o.pan ?? 0.25, gain_db: o.gain_db ?? -2, place: o.place ?? 'stage' });
const organ = (b, notes, len_b, o = {}) => fam('organ', { b: r3(b), src: 'organ', notes, len_b: r3(len_b), drawbars: o.drawbars ?? '006700000', gain: r3(o.gain ?? 0.3), place: o.place ?? 'gallery' });
const leslie = (b, speed) => fam('organ', { b, src: 'leslie', speed });
const piano = (b, note, len_b, vel = 0.3, o = {}) => fam('piano', { b: r3(b), src: 'piano', note, len_b, vel: r3(vel), pan: o.pan ?? 0.1, place: o.place ?? 'stage', seed: Math.round(b * 17) % 991 });
const bell = (b, note, vel = 0.2, o = {}) => fam('synth', { b: r3(b), src: 'synth', patch: 'bell', note, len_b: o.len ?? 4, vel: r3(vel), place: 'gallery', pan: o.pan ?? 0.25 });
const glass = (b, chord, len_b, vel = 0.16) => fam('synth', { b: r3(b), src: 'synth', patch: 'glass', notes: chord, chord: 'D', octave: 5, len_b: r3(len_b), vel: r3(vel), place: 'cave' });
const stone = (b, note, o = {}) => fam('stone', { b: r3(b), src: 'stone', note, material: o.material ?? 'stone', at: 0.3, vel: o.vel ?? 0.4, place: o.place ?? 'cave', pan: o.pan ?? -0.1 });
const radius = n => +(3000 / noteToHz(n)).toFixed(3);
const drop = (b, note, vel = 0.5, pan) => fam('drops', { b: r3(b), src: 'drop', r_mm: radius(note), xi: 0.02, vel: r3(vel), place: 'mouth', pan: pan ?? ((Math.round(b * 37) % 9) - 4) / 6 });
const harp = (b, note, len_b, o = {}) => fam('harp', { b: r3(b), src: 'harp', key: 'D', note, len_b: r3(len_b), vel: r3(o.vel ?? 0.45), ...(o.cup ? { cup: o.cup } : {}), ...(o.breath ? { breath: o.breath } : {}), pan: o.pan ?? 0.4, gain_db: o.gain_db ?? -4, place: 'stage' });
const harpChord = (b, holes, dir, len_b, o = {}) => fam('harp', { b: r3(b), src: 'harp', key: 'D', holes, dir, len_b: r3(len_b), vel: r3(o.vel ?? 0.4), version: '0.2', breath: o.breath ?? [[0, 0.4], [len_b * 0.5 * 60 / bpmAt(b), 1], [len_b * 60 / bpmAt(b), 0.5]], pan: o.pan ?? 0.35, gain_db: o.gain_db ?? -6, place: 'stage' });
const bird = (b, type, seed, o = {}) => fam('bird', { b, src: 'bird', song: thrushSong(type, seed), vel: o.vel ?? 0.35, place: 'mouth', pan: o.pan ?? 0.55, gain_db: o.gain_db ?? -8 });
const gurdy = (b, len_b, strings, o = {}) => fam('gurdy', { b: r3(b), src: 'gurdy', tuning: 'D/G', strings, drones: o.drones ?? ['gros', 'mouche'], len_b: r3(len_b), bpm: 60, notes: 'D4:4', melody: false, vel: o.vel ?? 0.38, pan: o.pan ?? 0.45, speed: 0.75, gain_db: o.gain_db ?? -14, place: o.place ?? 'gallery' });
const slide = (b, note, open, path, len_b, o = {}) => fam('slide', { b: r3(b), src: 'string', version: 'slide2', note, open, slide: path, len_b: r3(len_b), vel: o.vel ?? 0.46, vib: o.vib ?? { depth: 8 }, release: o.release ?? 1.6, body: true, pol2: true, glass: 1, give: 0.25, pan: o.pan ?? 0.1, seed: 40 + Math.round(b) });
const held = (b, note, len_b, bend, o = {}) => fam('synth', { b: r3(b), src: 'synth', patch: o.patch ?? 'pad', note, len_b: r3(len_b), vel: o.vel ?? 0.3, bend, place: o.place ?? 'gallery', pan: o.pan ?? 0 });
const VG = 12, sing = (b, ph, n, d, v) => add({ b: r3(b), src: 'sing', ph, note: n, len_b: d, vel: v, gain_db: VG, place: 'cave', pan: 0, fam: 'voice' });

// ---------- pitch spaces (choices)
const NN = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const nm = m => NN[m % 12] + (Math.floor(m / 12) - 1);
const MIDI = n => { const x = /^([A-G])(#?)(-?\d)$/.exec(n); return 12 * (+x[3] + 1) + { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[x[1]] + (x[2] ? 1 : 0); };
const scaleFrom = (lo, hi, pcs) => { const s = []; for (let m = MIDI(lo); m <= MIDI(hi); m++) if (pcs.includes(m % 12)) s.push(nm(m)); return s; };
const PENTA = [2, 4, 6, 9, 11], DMAJ = [2, 4, 6, 7, 9, 11, 1], BMIN = [11, 1, 2, 4, 6, 7, 9];
const pick = (sc, u) => sc[Math.max(0, Math.min(sc.length - 1, Math.round(u * (sc.length - 1))))];
const CHORDS = { D: ['D3', 'A3', 'D4', 'F#4'], Bm: ['B2', 'F#3', 'B3', 'D4'], G: ['G2', 'D3', 'G3', 'B3'], A: ['A2', 'E3', 'A3', 'C#4'], Em: ['E2', 'B2', 'E3', 'G3'], 'F#m': ['F#2', 'C#3', 'F#3', 'A3'] };
const shiftOct = (n, o) => n.replace(/-?\d$/, m => +m + o);
// ---------- shared material (all of it data or What Returns' own; the mappings are choices, said beside each)
const SUN = R.sun.n, SUNY = R.sun.year, NS = SUN.length;
const MINS = []; for (let i = 2; i < NS - 2; i++) { const w = SUN.slice(Math.max(0, i - 5), i + 6); if (SUN[i] === Math.min(...w) && (!MINS.length || i - MINS.at(-1) > 5)) MINS.push(i); }
const EDGES = [0, ...MINS, NS];                                   // 29 stretches: the partial one from 1700, then the cycles
const CYC = EDGES.slice(0, -1).map((a, k) => { const b = EDGES[k + 1], seg = SUN.slice(a, b); return { a, b, len: b - a, peak: Math.max(...seg), top: a + seg.indexOf(Math.max(...seg)) }; });
const PMIN = Math.min(...CYC.map(c => c.peak)), PMAX = Math.max(...CYC.map(c => c.peak));
const SC_SUN = scaleFrom('D3', 'A5', DMAJ), BELLS = scaleFrom('D5', 'D7', DMAJ);
// the phrase: one year of the breath (1990), as in What Returns V
const PHR = (() => { const d = R.co2, i0 = d.dates.indexOf('1990-01'), PEN = scaleFrom('D4', 'D6', PENTA);
  return [...Array(12)].map((_, m) => pick(PEN, (d.ppm[i0 + m] - d.trend[i0 + m] + 4) / 8.2)); })();
// the measured affinity of an identical repeat at offset phi (x1-gridphase, off-grid piano, t0 1.0), straight lines between
const GPC = GP.curve, Rof = phi => { const p = Math.max(0, Math.min(0.45, phi)); for (let k = 1; k < GPC.length; k++) if (p <= GPC[k][0] + 1e-9) { const [a, x] = GPC[k - 1], [b, y] = GPC[k]; return x + (y - x) * (p - a) / ((b - a) || 1); } return GPC.at(-1)[1]; };
const W = CW.visible, DEF = W.defector[0];
// one sounding of the phrase at beat b0 + phi seconds; the halo as loud as the map's affinity for that offset; the knowing flute
function phrase(b0, phi, slot, o = {}) {
  const spb = 60 / bpmAt(b0), b1 = b0 + phi / spb, r = Rof(phi);
  PHR.forEach((n, m) => pluck(o.g ?? 'g1', b1 + 0.25 * m, o.shift ? nm(MIDI(n) + o.shift) : n, 1.2, o.vel ?? 0.4));
  pluck(o.g ?? 'g1', b1 + 3, o.shift ? nm(MIDI(PHR[0]) + o.shift) : PHR[0], 4, (o.vel ?? 0.4) * 0.85);
  glass(b0, o.halo ?? ['D5', 'F#5', 'A5'], slot - 0.3, 0.03 + 0.17 * Math.pow(Math.max(0, (r - 0.6) / 0.4), 1.5));
  if (o.chord && o.knowing) { const tones = CHORDS[o.chord].map(MIDI).flatMap(m => [m + 12, m + 24, m + 36]);
    const sn = PHR.map(n => nm(tones.reduce((a, t) => Math.abs(t - MIDI(n) - 12) < Math.abs(a - MIDI(n) - 12) ? t : a, tones[0])));
    flute(b1 - 0.5, sn.map((n, m) => `${n}:${m === 11 ? 1.5 : 0.25}`).join(' '), { vel: 0.3, gain_db: -8 }); }
  return r;
}
// one round of the commons world in a frame: the stock's organ, the cooperators' takes, the defector's cello, a drought
const FR = { success: { chord: ['D3', 'A3', 'D4', 'F#4', 'A4', 'D5', 'F#5', 'A5', 'D6'], drone: ['D2', 'A2', 'D3'], dpitch: 'A2', low: 'D2', splash: 'A5' },
             failure: { chord: ['B2', 'F#3', 'B3', 'D4', 'F#4', 'B4', 'D5', 'F#5', 'B5'], drone: ['B1', 'F#2', 'B2'], dpitch: 'F#2', low: 'B1', splash: 'F#5' } };
function round(b, t, frame, o = {}) {
  const F = FR[frame], g = o.gain ?? 0; let c = 0;
  if (o.organ !== false && t % 4 === 0) organ(b, F.drone, 3.95 * (o.beat ?? 1), { drawbars: '807000000', gain: 0.06 + 0.24 * Math.min(1, W.stock[t] / 0.6), place: 'cave' });
  W.take[t].forEach((x, i) => { if (i === DEF) return; const slot = c++, gg = slot % 2 ? 'g2' : 'g1';
    if ((t + slot) % 3 === 0) { const n = o.notes ? o.notes(t, slot) : F.chord[slot]; pluck(gg, b + 0.11 * slot * (o.beat ?? 1), n, 1.2, Math.min(0.6, 0.06 + 0.05 * x), { pan: -0.6 + 0.15 * slot }); } });
  cello(b, `${F.dpitch}:${0.9 * (o.beat ?? 1)}`, { vel: 0.26 + 0.01 * W.take[t][DEF], vib: 3, pan: 0.5 });
  if (W.drought[t]) { stone(b + 0.5, F.low, { vel: 0.6 }); drop(b + 0.6, F.splash, 0.5); }
}
const frameOf = yi => { const c = CYC.find(c => yi >= c.a && yi < c.b) || CYC.at(-1); return yi < c.top ? 'success' : 'failure'; };   // rising half of a cycle: success; falling half: failure (a choice)

let B = 0;
// ---------- I. The sun, slowly: all 309 years at 100 (a year 0.6 s), a bell at each maximum, a chord a cycle
marks.push(['I. The sun, slowly', B]); T(B, 100);
{ SUN.forEach((x, i) => piano(B + i, pick(SC_SUN, x / 190), 1.6, 0.14 + 0.36 * x / 190, { pan: -0.15 + 0.3 * (i % 2) }));
  CYC.forEach((c, k) => { const ch = ['D', 'G', 'Bm', 'A', 'G', 'D', 'Em', 'A'][k % 8];
    organ(B + c.a, CHORDS[ch].slice(1), c.len - 0.1, { drawbars: '006600000', gain: 0.15 }); cello(B + c.a, `${CHORDS[ch][0]}:${c.len}`, { vel: 0.32, vib: 7 });
    if (c.peak > 20) bell(B + c.top, pick(BELLS, c.peak / 190), 0.1 + 0.18 * c.peak / 190, { len: 6 }); });
  for (let i = 0; i < NS; i++) if (SUN[i] > 100 && (i === 0 || SUN[i - 1] <= 100)) { let j = i; while (j < NS && SUN[j] > 100) j++; glass(B + i, ['F#5', 'A5', 'D6'], j - i + 2, 0.06 + 0.06 * Math.max(...SUN.slice(i, j)) / 190); }
  B += NS + 4; }

// ---------- II. Off the grid: the phrase twenty times, sliding 0.05 s later each time to 0.45 s, then back to the grid
marks.push(['II. Off the grid', B]); T(B - 0.01, 100); T(B, 80);
{ const phis = [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.45, 0.4, 0.35, 0.3, 0.25, 0.2, 0.15, 0.1, 0.05, 0], slot = 9;
  phis.forEach((phi, k) => { const ch = ['D', 'G', 'Bm', 'A'][k % 4];
    phrase(B + slot * k, phi, slot, { chord: ch, knowing: k >= 4 });
    organ(B + slot * k, CHORDS[ch].slice(1), slot - 0.2, { gain: 0.12 }); cello(B + slot * k, `${CHORDS[ch][0]}:${slot}`, { vel: 0.28 }); });
  B += slot * phis.length + 2; }

// ---------- III. The sun sets the phase: one sounding of the phrase per solar cycle; the bigger the cycle, the further off
//      the grid it falls (peak mapped to 0 .. 0.45 s, rounded to 0.05: a choice); the cycle's years on the piano within it
marks.push(['III. The sun sets the phase', B]); T(B - 0.01, 80); T(B, 80);
{ const slot = 8;
  CYC.forEach((c, k) => { const phi = Math.round(9 * (c.peak - PMIN) / (PMAX - PMIN)) * 0.05, ch = ['D', 'G', 'Bm', 'A', 'G', 'D', 'Em', 'A'][k % 8], b0 = B + slot * k;
    phrase(b0, phi, slot, { chord: ch, knowing: true, vel: 0.36 });
    for (let i = c.a; i < c.b; i++) piano(b0 + (i - c.a) * slot / c.len, pick(SC_SUN, SUN[i] / 190), 1.2, 0.1 + 0.26 * SUN[i] / 190, { pan: -0.2 });
    bell(b0 + (c.top - c.a) * slot / c.len, pick(BELLS, c.peak / 190), 0.08 + 0.14 * c.peak / 190, { len: 5 });
    organ(b0, CHORDS[ch].slice(1), slot - 0.2, { gain: 0.11 }); cello(b0, `${CHORDS[ch][0]}:${slot}`, { vel: 0.26 }); });
  B += slot * CYC.length + 2; }

// ---------- IV. The commons, as failure: the whole world, 160 rounds, all four droughts, a round a beat at 84
marks.push(['IV. The commons, as failure', B]); T(B - 0.01, 80); T(B, 84);
{ for (let t = 0; t < 160; t++) round(B + t, t, 'failure'); B += 162; }

// ---------- V. They take up the phrase: the same world again (rounds 0-119); each cooperator who plays sounds the
//      phrase's next note; the frame follows the sun (rising half of a cycle: success; falling: failure)
marks.push(['V. They take up the phrase', B]); T(B - 0.01, 84); T(B, 80);
{ let k = 0;
  for (let t = 0; t < 120; t++) { const yi = Math.round(t * (NS - 1) / 119), fr = frameOf(yi);
    round(B + t, t, fr, { notes: () => PHR[(k++) % 12] });
    if (t % 6 === 0) piano(B + t, pick(SC_SUN, SUN[yi] / 190), 2, 0.12 + 0.2 * SUN[yi] / 190, { pan: -0.25 }); }
  B += 122; }

// ---------- VI. All three: thirty soundings of the phrase while the sun runs 1900-2008 and the world runs rounds 100-159;
//      each sounding falls as far off the grid as the sun's count that year (0 .. 0.45 s); the last four on the grid
marks.push(['VI. All three', B]); T(B - 0.01, 80); T(B, 80);
{ const slot = 9, N = 30, y0 = SUNY.indexOf(1900);
  for (let k = 0; k < N; k++) { const b0 = B + slot * k, yi = Math.min(NS - 1, y0 + Math.round(k * (NS - 1 - y0) / (N - 1))), fr = frameOf(yi);
    const phi = k >= N - 4 ? 0 : Math.round(9 * SUN[yi] / 190) * 0.05, ch = fr === 'success' ? ['D', 'G'][k % 2] : ['Bm', 'F#m'][k % 2];
    phrase(b0, phi, slot, { chord: ch, knowing: true, vel: 0.38, halo: fr === 'success' ? ['D5', 'F#5', 'A5'] : ['B4', 'D5', 'F#5'] });
    for (let j = 0; j < 2; j++) { const t = 100 + 2 * k + j; if (t < 160) round(b0 + 4.5 * j, t, fr, { beat: 4.5 }); }
    const y1 = Math.min(NS - 1, yi + 3); for (let i = yi; i <= y1; i++) piano(b0 + (i - yi) * 2.25, pick(SC_SUN, SUN[i] / 190), 1.6, 0.12 + 0.3 * SUN[i] / 190, { pan: -0.2 });
    if (CYC.some(c => c.top === yi)) bell(b0, pick(BELLS, SUN[yi] / 190), 0.18, { len: 6 }); }
  B += slot * N + 2; }

// ---------- Coda: the phrase on the grid four times, the halo full, the last cycle (1996-2008) on the piano, and home
marks.push(['Coda', B]); T(B - 0.01, 80); T(B, 72);
{ const slot = 9, c = CYC.at(-1);
  for (let k = 0; k < 4; k++) { phrase(B + slot * k, 0, slot, { chord: 'D', knowing: k < 3, vel: 0.36 - 0.04 * k }); organ(B + slot * k, CHORDS.D.slice(1), slot - 0.2, { gain: 0.12 - 0.02 * k }); }
  for (let i = c.a; i < c.b; i++) piano(B + 3 * (i - c.a), pick(SC_SUN, SUN[i] / 190), 3, 0.12 + 0.3 * SUN[i] / 190, { pan: 0.1 });
  cello(B, 'D3:18 A2:9 D2:12', { vel: 0.3, vib: 6 });
  bell(B + 36, 'D6', 0.16, { len: 8 }); glass(B + 36, ['D5', 'F#5', 'A5', 'D6'], 10, 0.12);
  B += 46; }
const endB = B;
dynB.push([endB - 8, 0], [endB, -6]);

// ---------- write
const clock = scoreClock(tempo), lenS = clock(endB) + 5;
for (const e of ev) if (!e.fam) e.fam = e.guitar || e.src;
// the families' gains: A Light Left On's (from the whole-studio piece's measured balance), as a starting point
const GAIN = { organ: -6.8, synth: -4.9, harp: 1.7, slide: 11.8, cello: 5.1, flute: 7.7, piano: 3.1, bird: 4.3, stone: 7.6, drops: 11, gurdy: 14.3 };
for (const e of ev) if (GAIN[e.fam] !== undefined) e.gain_db = +((+e.gain_db || 0) + GAIN[e.fam]).toFixed(1);
// (balance passes, if any, go here)
let events = ev, title = 'Where It Falls';
if (part !== 'all') {
  const { expandScore } = require('../../models/score.js'), want = part.split(',');
  events = expandScore({ tempo, events: ev }, () => {}).filter(e => want.includes(e.fam)).map(e => ({ ...e, b: undefined, len_b: undefined, gap_b: undefined }));
  title += `: ${part}`;
}
const score = { title, by: 'Claude (Opus 5.5), with Colin', length: +lenS.toFixed(2), gain_db: 4, room: { listener: 'near', cave: true }, tempo, dynamics_b: dynB, events,
  layers: [], marks: marks.map(([label, bb]) => ({ t: +clock(bb).toFixed(2), label })) };
fs.writeFileSync(out, JSON.stringify(score));
const fams = {}; for (const e of events) fams[e.fam] = (fams[e.fam] || 0) + 1;
console.log(out, events.length, 'events,', (lenS / 60).toFixed(2), 'min;', JSON.stringify(fams));
console.log(marks.map(([l, bb]) => `${l} ${clock(bb).toFixed(1)}s`).join(' | '));
