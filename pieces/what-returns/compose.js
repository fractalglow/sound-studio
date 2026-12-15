// "What Returns" (2026-12-14, night). Colin: "There is much new data in the corpus ... What are some concepts, which we
// could interrelate along t1, to create movements for a piece of music? Let's make something complex and beautiful and
// deep." Then: "Let's do all of them, with What Returns as the major theme." And: "Let's build it tonight."
// The idea (mine): things come back along t1, and whether a return is heard depends on the scale you listen at and where
// you listen from. Each movement is a real record, read note by note (the data is the score); the choices of pitch,
// instrument and tempo are mine and are said here, beside each mapping. Data sources, with hashes: data/records.json
// (sources field) and data/*.csv; Commons world: data/commons_trace.py; repeat curve: data/gridphase.json.
//   The seal. One motif is the hidden shape of every movement: a quick rise and a long fall that turns and comes home
//     (A3 D4 A4, G4 F#4 E4 D4, E4 C#4 D4): the direction the Field Station found in the sun and the ice (field-5: both
//     come back "with a direction in time": the sun rises faster than it falls; the ice warms suddenly and cools slowly).
//     At the start it is heard only as its fingerprint: its rhythm on stones, its pitches scrambled. At each movement's
//     end the bells make a guess at it; some guesses land and some do not. In VI the seal opens and it is sung whole.
//   I. The Breath. Mauna Loa CO2, every month of 1959-2025, one bar of 3/4 a year (at 140), a sixteenth a month. The guitar's
//     note each month is that month's seasonal swing (the value minus its 2x12 trend) on the D major pentatonic: the
//     same lopsided arpeggio every year, the planet's breath (out from October to May, in from May to October). The
//     harmonica breathes with it: blow (out) while the CO2 rises, draw (in) while it falls, loud as that year's swing.
//     Under it one held tone starts on D4 and rises one cent for every ppm the trend rises: 112 cents by 2025, more than
//     a semitone sharp. It is not resolved.
//   II. The Sun's Eleven. Sunspots, every year 1700-2008, a beat a year: the piano's pitch and loudness are the count;
//     each cycle (minimum to minimum) brings the next chord; a bell rings each maximum; the glass glows above 100.
//   III. The Child. The Nino 1+2 sea surface, every month 1950-2010. The guitar plays the ocean's season (each month's
//     1950-2010 mean, the same every year: the clock). The slide guitar plays the anomaly (the month minus its mean) as
//     one pluck a year whose glide follows the twelve months: the irregular child. The cello is the second listener: the
//     2-7 year band of the same anomaly (a Fourier band-pass), one note at each warm peak and cold trough above 0.4 C.
//   IV. The Commons. One world of Commons 2's stored code (rule C, ten agents, one defector, visible, seed 0, the
//     first 40 rounds, a beat a round): the organ is the stock, each cooperator's take is a note (louder as it takes more), the
//     defector's three-times share is the cello on every beat, and each drought is a low stone and a fall in the organ.
//     The same 40 rounds are played twice: first framed as success (D major), then as failure (B minor). The same facts;
//     Malleability 5 found minds moved by such a frame the opposite way from what every predictor expected.
//   V. Off the Grid. One year of the breath (1990) as a phrase, repeated identically ten times, each repeat starting
//     0.05 s later against the half-second grid; the glass halo is as loud as the shadowmap's measured affinity for an
//     identical repeat at that offset (x1-gridphase, off-grid piano, t0 1.0: 1.00 to 0.70 and back). Then it locks.
//     Over it the flute knows the phrase half a beat ahead, but every note it plays is a tone of the chord now sounding
//     (Glasshouse 1 and 2: the trained network predicts, yet its inner shape stays the present).
//   VI. Deep Time. EPICA Dome C, 800,000 to 2,000 years ago in 2,000-year steps: the organ's low line is the temperature
//     (warm higher), the hurdy-gurdy drones, the flute sings only when it was warmer than now, a bell and the glass at
//     each sudden warming. Then the bristlecone pine's 7,980 rings, a decade a drop. Then the seal opens.
// The studio's renderer takes at most 600 s (models/score.js), so the tempi are set to fit ten minutes (pass 1 was
// written at 12.25 minutes and lost its last two minutes to that limit: outtake returns 001).
// usage: node compose.js pass out.score.json [family,family]
const fs = require('fs'), { scoreClock, noteToHz } = require('../../models/score.js'), { thrushSong } = require('../../models/thrush.js');
const fpass = +(process.argv[2] || 1), out = process.argv[3] || `pass${fpass}.score.json`, part = process.argv[4] || 'all';
const R = JSON.parse(fs.readFileSync(__dirname + '/data/records.json'));
const CW = JSON.parse(fs.readFileSync(__dirname + '/data/commons_world.json'));
const GP = JSON.parse(fs.readFileSync(__dirname + '/data/gridphase.json'));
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

// ---------- the seal (A3 D4 A4 | G4 F#4 E4 D4 | E4 C#4 D4), 12 beats
const SEAL = [['A3', 0.5], ['D4', 0.5], ['A4', 2], ['G4', 1], ['F#4', 1], ['E4', 1], ['D4', 1], ['E4', 0.5], ['C#4', 0.5], ['D4', 4]];
const sealStr = (s, o = 0) => s.map(([n, d]) => `${shiftOct(n, o)}:${d}`).join(' ');
function guess(b, notes, vel = 0.2) { notes.reduce((t, [n, d]) => { bell(t, n, vel, { len: Math.max(1.5, d) }); return t + d; }, b); return b + notes.reduce((s, x) => s + x[1], 0); }

let B = 0;
// ---------- Opening: the fingerprint. The seal's rhythm on stones; its pitches scrambled (a fixed permutation of D-major degrees)
marks.push(['The seal', B]); T(B, 80);
{ const scr = ['F#3', 'B3', 'E4', 'A3', 'C#4', 'G3', 'D4', 'B3', 'F#3', 'A3'];
  SEAL.reduce((t, [n, d], k) => { stone(t + 1, scr[k], { vel: 0.34 + 0.1 * (d >= 2) }); return t + d; }, B);
  glass(B, ['D5', 'A5'], 14, 0.08); organ(B, ['D2', 'A2'], 15, { drawbars: '800000000', gain: 0.14, place: 'cave' }); }
B = 13;

// ---------- I. The Breath: 67 years, a bar a year (3/4), a sixteenth a month
marks.push(['I. The Breath', B]); T(B - 0.01, 80); T(B, 140);
{ const d = R.co2, yrs = {};
  d.dates.forEach((s, i) => { const y = +s.slice(0, 4), m = +s.slice(5, 7); if (y >= 1959 && y <= 2025) (yrs[y] = yrs[y] || [])[m - 1] = [d.ppm[i], d.trend[i]]; });
  const years = Object.keys(yrs).map(Number).sort((a, b) => a - b), PEN = scaleFrom('D4', 'D6', PENTA);
  const tr0 = yrs[1959][0][1], bend = [];
  const secPerBeat = 60 / 140;
  years.forEach((y, k) => {
    const bb = B + 3 * k, s = yrs[y].map(([v, t]) => v - t), amp = Math.max(...s) - Math.min(...s);
    s.forEach((x, m) => pluck('g2', bb + 0.25 * m, pick(PEN, (x + 4) / 8.2), 0.9, 0.2 + 0.03 * Math.abs(x)));
    const mx = s.indexOf(Math.max(...s)), mn = s.indexOf(Math.min(...s));
    // exhale (blow) from January to the May maximum, inhale (draw) from May to the autumn minimum, exhale again to December
    harpChord(bb, [4, 5, 6], 'blow', 0.25 * mx + 0.2, { vel: 0.3 + 0.03 * amp });
    harpChord(bb + 0.25 * mx + 0.25, [4, 5, 6], 'draw', 0.25 * (mn - mx) + 0.2, { vel: 0.3 + 0.03 * amp });
    if (mn < 11) harpChord(bb + 0.25 * mn + 0.25, [4, 5, 6], 'blow', 0.25 * (11 - mn) + 0.2, { vel: 0.28 + 0.03 * amp });
    if (k % 4 === 0) { const c = ['D', 'Bm', 'G', 'A'][(k / 4) % 4]; organ(bb, CHORDS[c].slice(1), 11.9, { drawbars: '005500000', gain: 0.16 }); cello(bb, `${CHORDS[c][0]}:12`, { vel: 0.3, vib: 6 }); }
    bend.push([+(3 * k * secPerBeat).toFixed(2), +(yrs[y][0][1] - tr0).toFixed(1)]);
  });
  bend.push([+(3 * years.length * secPerBeat).toFixed(2), +(yrs[2025][11][1] - tr0).toFixed(1)]);
  held(B, 'D4', 3 * years.length + 2, bend, { vel: 0.28, patch: 'pad' });
  B += 3 * years.length; }
T(B - 3, 140); T(B, 84);
B = guess(B + 0.5, [['A3', 0.5], ['B3', 0.5], ['F#4', 2], ['G4', 1], ['A4', 1], ['B4', 1], ['G4', 1], ['E4', 0.5], ['F#4', 0.5], ['A4', 2.5]]) + 1;   // rhythm right, pitches wrong

// ---------- II. The Sun's Eleven: 309 years, a beat a year
marks.push(['II. The Sun\'s Eleven', B]); T(B - 0.01, 84); T(B, 200);
{ const s = R.sun.n, yr = R.sun.year, SC = scaleFrom('D3', 'A5', DMAJ), N = s.length;
  const mins = []; for (let i = 2; i < N - 2; i++) { const w = s.slice(Math.max(0, i - 5), i + 6); if (s[i] === Math.min(...w) && (!mins.length || i - mins.at(-1) > 5)) mins.push(i); }
  const maxs = []; for (let i = 2; i < N - 2; i++) { const w = s.slice(Math.max(0, i - 5), i + 6); if (s[i] === Math.max(...w) && s[i] > 20) maxs.push(i); }
  s.forEach((x, i) => piano(B + i, pick(SC, x / 190), 1.4, 0.14 + 0.36 * x / 190, { pan: -0.15 + 0.3 * (i % 2) }));
  maxs.forEach(i => bell(B + i, pick(scaleFrom('D5', 'D7', DMAJ), s[i] / 190), 0.1 + 0.18 * s[i] / 190, { len: 5 }));
  const prog = ['D', 'G', 'Bm', 'A', 'G', 'D', 'Em', 'A'];
  const edges = [0, ...mins, N];
  edges.slice(0, -1).forEach((a, k) => { const len = edges[k + 1] - a, c = prog[k % prog.length];
    organ(B + a, CHORDS[c].slice(1), len - 0.1, { drawbars: '006600000', gain: 0.15 }); cello(B + a, `${CHORDS[c][0]}:${len}`, { vel: 0.32, vib: 7 }); });
  for (let i = 0; i < N; i++) if (s[i] > 100 && (i === 0 || s[i - 1] <= 100)) { let j = i; while (j < N && s[j] > 100) j++; glass(B + i, ['F#5', 'A5', 'D6'], j - i + 2, 0.06 + 0.06 * Math.max(...s.slice(i, j)) / 190); }
  B += N; }
T(B - 2, 200); T(B, 84);
B = guess(B + 0.5, [['A3', 0.5], ['D4', 0.5], ['A4', 2], ['B4', 1], ['C#5', 1], ['B4', 1], ['A4', 1], ['G4', 0.5], ['B4', 0.5], ['A4', 2.5]]) + 1;   // the rise right, the fall wrong

// ---------- III. The Child: 1950-2010 monthly, a quarter beat a month
marks.push(['III. The Child', B]); T(B - 0.01, 84); T(B, 120);
{ const e = R.elnino, N = e.anom.length, PEN = scaleFrom('D4', 'A5', PENTA);
  const cmin = Math.min(...e.clim), cmax = Math.max(...e.clim);
  for (let i = 0; i < N; i++) pluck('g2', B + 0.25 * i, pick(PEN, (e.clim[i % 12] - cmin) / (cmax - cmin)), 0.8, 0.2);
  // the slide: one pluck a year from A4; its glide follows that year's twelve anomalies, 150 cents a degree (a choice)
  for (let y = 0; y < N / 12; y++) { const path = []; for (let m = 0; m < 12; m++) path.push([0.25 * m, Math.round(150 * e.anom[12 * y + m])]);
    slide(B + 3 * y, 'A4', 'A4', path, 3.1, { vel: 0.34 + 0.05 * Math.min(3, Math.max(...e.anom.slice(12 * y, 12 * y + 12).map(Math.abs))), release: 0.6 }); }
  // the second listener: the 2-7 year band of the same anomaly (Fourier band-pass), peaks and troughs over 0.4 C
  const a = e.anom, mean = a.reduce((x, y) => x + y, 0) / N, re = [], im = [];
  for (let k = 0; k <= N / 2; k++) { let x = 0, y = 0; for (let n = 0; n < N; n++) { const ph = -2 * Math.PI * k * n / N; x += (a[n] - mean) * Math.cos(ph); y += (a[n] - mean) * Math.sin(ph); } re.push(x); im.push(y); }
  const band = new Array(N).fill(0);
  for (let k = 1; k <= N / 2; k++) { const f = 12 * k / N; if (f < 1 / 7 || f > 1 / 2) continue; for (let n = 0; n < N; n++) band[n] += (2 / N) * (re[k] * Math.cos(2 * Math.PI * k * n / N) - im[k] * Math.sin(2 * Math.PI * k * n / N)); }
  const SCc = scaleFrom('D2', 'D4', DMAJ);
  for (let i = 6; i < N - 6; i++) { const w = band.slice(i - 6, i + 7);
    if (band[i] === Math.max(...w) && band[i] > 0.4) { cello(B + 0.25 * i, `${pick(SCc, 0.55 + 0.14 * band[i])}:6`, { vel: 0.3 + 0.1 * Math.min(3, band[i]), vib: 9 }); if (band[i] > 1.5) { organ(B + 0.25 * i, ['A3', 'D4', 'F#4'], 6, { gain: 0.12 + 0.04 * band[i] }); drop(B + 0.25 * i + 0.5, 'D6', 0.45); } }
    if (band[i] === Math.min(...w) && band[i] < -0.4) cello(B + 0.25 * i, `${pick(SCc, 0.4 + 0.14 * band[i])}:6`, { vel: 0.28 + 0.08 * Math.min(3, -band[i]), vib: 5 }); }
  B += 0.25 * N; }
T(B - 2, 120); T(B, 84);
B = guess(B + 1, SEAL.map(([n, d]) => [nm(MIDI(n) + 4), d])) + 1;   // the contour right, in the wrong key

// ---------- IV. The Commons: 64 rounds of one world, twice (success frame, then failure frame)
marks.push(['IV. The Commons', B]); T(B - 0.01, 84); T(B, 84);
{ const w = CW.visible, R0 = 40, def = w.defector[0];
  const frames = [{ name: 'success', chord: ['D3', 'A3', 'D4', 'F#4', 'A4', 'D5', 'F#5', 'A5', 'D6'], drone: ['D2', 'A2', 'D3'], dpitch: 'A2' },
                  { name: 'failure', chord: ['B2', 'F#3', 'B3', 'D4', 'F#4', 'B4', 'D5', 'F#5', 'B5'], drone: ['B1', 'F#2', 'B2'], dpitch: 'F#2' }];
  frames.forEach((F, fi) => { const b0 = B + fi * (R0 + 4);
    if (fi === 1) marks.push(['IV. The Commons (as failure)', b0]);
    for (let t = 0; t < R0; t += 4) organ(b0 + t, F.drone, 3.95, { drawbars: '807000000', gain: 0.06 + 0.24 * Math.min(1, w.stock[Math.min(t, w.stock.length - 1)] / 0.6), place: 'cave' });
    let c = 0;
    for (let t = 0; t < R0; t++) { c = 0;
      w.take[t].forEach((x, i) => { if (i === def) return; const slot = c++, g = slot % 2 ? 'g2' : 'g1';
        if ((t + slot) % 3 === 0) pluck(g, b0 + t + 0.11 * slot, F.chord[slot], 1.2, Math.min(0.6, 0.06 + 0.05 * x), { pan: -0.6 + 0.15 * slot }); });
      cello(b0 + t, `${F.dpitch}:0.9`, { vel: 0.26 + 0.01 * w.take[t][def], vib: 3, pan: 0.5 });
      if (w.drought[t]) { stone(b0 + t + 0.5, fi ? 'B1' : 'D2', { vel: 0.6 }); drop(b0 + t + 0.6, fi ? 'F#5' : 'A5', 0.5); } }
  });
  B += 2 * (R0 + 4) - 4; }
T(B - 2, 84); T(B, 80);
B = guess(B + 1, SEAL.map(([n, d]) => [n.replace('F#', 'F').replace('C#', 'C'), d])) + 1;   // the seal in minor

// ---------- V. Off the Grid: the 1990 breath, ten identical repeats sliding 0.05 s later each time, then locked
marks.push(['V. Off the Grid', B]); T(B - 0.01, 80); T(B, 90);
{ const d = R.co2, idx = d.dates.indexOf('1990-01'), s = [...Array(12)].map((_, m) => d.ppm[idx + m] - d.trend[idx + m]);
  const PEN = scaleFrom('D4', 'D6', PENTA), phrase = s.map(x => pick(PEN, (x + 4) / 8.2));
  const spb = 60 / 90, slot = 7.5;   // a repeat every 7.5 beats (5 s); the phrase is 12 sixteenths = 3 beats plus a held end
  const curve = GP.curve.map(([phi, r]) => [phi, r]).concat([[0, 1], [0, 1]]);
  curve.forEach(([phi, r], k) => { const b0 = B + slot * k + phi / spb;
    phrase.forEach((n, m) => pluck('g1', b0 + 0.25 * m, n, 1.2, 0.4));
    pluck('g1', b0 + 3, phrase[0], 4, 0.34);
    glass(B + slot * k, ['D5', 'F#5', 'A5'], slot - 0.3, 0.03 + 0.17 * Math.pow(Math.max(0, (r - 0.6) / 0.4), 1.5));
    const c = ['D', 'G', 'Bm', 'A'][k % 4]; organ(B + slot * k, CHORDS[c].slice(1), slot - 0.2, { gain: 0.12 }); cello(B + slot * k, `${CHORDS[c][0]}:${slot}`, { vel: 0.28 });
    // the knowing voice: the phrase half a beat early, each note moved to the nearest tone of the chord now sounding
    if (k >= 3) { const tones = CHORDS[c].map(MIDI).flatMap(m => [m + 12, m + 24, m + 36]);
      const snapped = phrase.map(n => nm(tones.reduce((a, t) => Math.abs(t - MIDI(n) - 12) < Math.abs(a - MIDI(n) - 12) ? t : a, tones[0])));
      flute(b0 - 0.5, snapped.map((n, m) => `${n}:${m === 11 ? 1.5 : 0.25}`).join(' '), { vel: 0.3, gain_db: -8 }); }
  });
  B += slot * curve.length + 1; }
T(B - 2, 90); T(B, 76);
B = guess(B + 1, SEAL.slice(0, -1).concat([['B3', 4]])) + 1;   // all but the last note

// ---------- VI. Deep Time: 400 steps of 2,000 years (half a beat each), then the bristlecone, then the seal opens
marks.push(['VI. Deep Time', B]); T(B - 0.01, 76); T(B, 120);
{ const ice = R.ice.dT, N = ice.length, SC = scaleFrom('D2', 'A3', DMAJ), lo = Math.min(...ice), hi = Math.max(...ice);
  gurdy(B, N / 2 + 4, { gros: 'D2', mouche: 'A2', petit: 'D3', trompette: 'A3' }, { gain_db: -18 });
  for (let i = 0; i < N; i += 4) { const m = ice.slice(i, i + 4).reduce((x, y) => x + y, 0) / 4;
    organ(B + i / 2, [pick(SC, (m - lo) / (hi - lo)), pick(SC, (m - lo) / (hi - lo) + 0.25)], 1.95, { drawbars: '880000000', gain: 0.1 + 0.02 * (m - lo), place: 'cave' }); }
  for (let i = 0; i < N; i += 10) { const m = ice.slice(i, i + 10).reduce((x, y) => x + y, 0) / 10; cello(B + i / 2, `${pick(scaleFrom('D2', 'D4', DMAJ), (m - lo) / (hi - lo))}:5`, { vel: 0.26, vib: 5, place: 'cave' }); }
  // warmer than now: the flute
  for (let i = 0; i < N; i++) if (ice[i] > 0 && (i === 0 || ice[i - 1] <= 0)) { let j = i; while (j < N && ice[j] > 0) j++;
    const peak = Math.max(...ice.slice(i, j)); flute(B + i / 2, `${pick(scaleFrom('A4', 'A5', DMAJ), peak / 4)}:${Math.max(1.5, (j - i) / 2)}`, { vel: 0.26 + 0.04 * peak, gain_db: -6 }); }
  // sudden warmings (a rise of more than 5 C in 10,000 years): a bell and the glass, once per warming
  let lastT = -99; for (let i = 5; i < N; i++) if (ice[i] - ice[i - 5] > 5 && i - lastT > 10) { lastT = i; bell(B + i / 2, 'A6', 0.16, { len: 6 }); glass(B + i / 2, ['D5', 'F#5', 'A5', 'D6'], 6, 0.1); }
  B += N / 2 + 1; }
// the bristlecone: 7,980 rings, a decade a drop, in 40 beats
{ const w = R.tree.w, D = []; for (let i = 0; i + 10 <= w.length; i += 10) D.push(w.slice(i, i + 10).reduce((x, y) => x + y, 0) / 10);
  const PEN = scaleFrom('A4', 'D7', PENTA), mx = Math.max(...D);
  marks.push(['VI. The bristlecone', B]);
  D.forEach((x, k) => drop(B + 40 * k / D.length, pick(PEN, x / mx), 0.2 + 0.25 * x / mx));
  organ(B, ['D3', 'A3', 'D4'], 40, { drawbars: '005000000', gain: 0.1 });
  B += 41; }
// the seal opens: sung whole, then the words
marks.push(['The seal opens', B]); T(B - 0.01, 120); T(B, 72);
{ const sb = B;
  SEAL.reduce((t, [n, d]) => { sing(t, 'uw', n, d, 0.5); return t + d; }, sb);
  cello(sb, sealStr(SEAL, -1), { vel: 0.4, vib: 8 });
  flute(sb + 12, sealStr(SEAL, 1), { vel: 0.38, gain_db: -5 });
  [['A3', 0.5, 'w ah t'], ['D4', 0.5, 'r ih'], ['A4', 2, 't er n z']].reduce((t, [n, d, ph]) => { sing(t, ph, n, d, 0.56); return t + d; }, sb + 12);
  SEAL.slice(3).reduce((t, [n, d]) => { sing(t, 'aa', n, d, 0.5); return t + d; }, sb + 15);
  ['D', 'G', 'A', 'D', 'G', 'D', 'A', 'D'].forEach((c, k) => organ(sb + 12 + 1.5 * k, CHORDS[c].slice(1), 1.45, { gain: 0.16 }));
  pluck('g1', sb + 12, 'D3', 6, 0.3); pluck('g2', sb + 12.02, 'A3', 6, 0.26);
  glass(sb + 20, ['D5', 'F#5', 'A5', 'D6'], 10, 0.1); piano(sb + 24, 'D3', 6, 0.22); piano(sb + 24.01, 'A3', 6, 0.18);
  B = sb + 26; }
const endB = B;
dynB.push([endB - 8, 0], [endB, -6]);

// ---------- write
const clock = scoreClock(tempo), lenS = clock(endB) + 5;
for (const e of ev) if (!e.fam) e.fam = e.guitar || e.src;
// the families' gains: A Light Left On's (from the whole-studio piece's measured balance), as a starting point
const GAIN = { organ: -6.8, synth: -4.9, harp: 1.7, slide: 11.8, cello: 5.1, flute: 7.7, piano: 3.1, bird: 4.3, stone: 7.6, drops: 11, gurdy: 14.3 };
for (const e of ev) if (GAIN[e.fam] !== undefined) e.gain_db = +((+e.gain_db || 0) + GAIN[e.fam]).toFixed(1);
// pass 3, from pass 2's measure (median level per section, dBFS): the seal -39.2 and VI. Deep Time -34.2 against -19 to
// -23 elsewhere, so the seal up 8 dB and Deep Time up 10 dB; IV as failure measured -20.6 against -23.2 as success, so the
// failure frame down 2.6 dB, that the two frames differ only in their frame.
if (fpass >= 3) { const MB = Object.fromEntries(marks.map(([l, b]) => [l, b]));
  const up = (a, b, db) => { for (const e of ev) if (e.b !== undefined && e.b >= a - 0.001 && e.b < b - 0.001) e.gain_db = +((+e.gain_db || 0) + db).toFixed(1); };
  up(0, MB['I. The Breath'], 8); up(MB['VI. Deep Time'], MB['VI. The bristlecone'], 10); up(MB['IV. The Commons (as failure)'], MB['V. Off the Grid'], -2.6); }
let events = ev, title = 'What Returns';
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
