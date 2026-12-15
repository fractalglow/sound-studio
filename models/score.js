// Affinity Time Sound Studio: scores, v0.1.
// A score is plain JSON any mind can write. renderScore turns it into stereo
// sound with the studio's models, and says in words what it did and what it
// could not do. Same file in Node and the browser.
//
// {
//   "title": "...", "by": "...", "length": 60,          // seconds
//   "gain_db": 0,                                         // whole-piece gain; any event may also carry "gain_db"
//   "events": [                                           // things that happen once
//     {"t": 0,   "src": "string", "note": "E4", "cents": 0, "pos": 0.2, "give": 0.09, "vel": 0.7, "pan": 0, "len": 6, "version": "0.7"},
//     {"t": 2,   "src": "stone",  "note": "E3", "material": "stone", "at": 0.35, "contact_ms": 0.6, "vel": 0.6, "pan": 0.3},
//     {"t": 3.5, "src": "drop",   "r_mm": 1.5, "vel": 0.6, "pan": -0.4}
//   ],
//   "layers": [                                           // things that go on
//     {"src": "rain", "from": 0, "to": 60, "intensity": [[0, 0], [20, 30], [60, 0]], "r_mm": [0.3, 3], "entrain": 0.6, "pan_spread": 1, "vel": 0.5, "seed": 11}
//   ]
// }
// "note" or "f0" (Hz) sets pitch; "cents" detunes. Pan runs -1 (left) to 1 (right).
// Synthesizer (models/synth.js): {"t": 0, "src": "synth", "patch": "pad", "note": "A3", "len": 4} or "chord": "Am";
//   "bend": [[t, cents], ...] moves pitch continuously (synth; string from version "0.8"); a phrase with "inst": "synth", "patch": "lead" plays legato.
// Piano (models/piano.js): {"t": 0, "src": "piano", "note": "C4", "vel": 0.6, "len": 1.5}, or "chord": "Am", or a
//   phrase with "inst": "piano". "pedal": [[on, off], ...] at the top of the score lifts the dampers.
// Space (models/room.js): "room": {"listener": "middle"} puts the whole score in the stone hall; any event may say
//   "place": "stage" | "gallery" | "mouth" | "cave". Without "room" the studio is dry, as before.
// Nylon guitar (models/nylon.js): {"t": 0, "src": "nylon", "note": "E4", "len": 3, "vel": 0.6, "touch": "both"|"nail"|"flesh",
//   "pluck_m": 0.12, "string": "G3", "guitar": "g1"}: every note of one "guitar" goes through that guitar's body.
// Beats: "tempo": [[beat, bpm], ...] lets events give "b" and "len_b" in beats (see scoreClock). Shared chords:
//   {"b": 0, "src": "share", "notes": ["A3", "C4", "E4"], "how": "together"|"roll"|"pass", "inst": "nylon"}: one note per player.
// Unison: any string or nylon event (or phrase or strum) with "unison": 2 or 3 is played by that many players on as many
//   guitars, each a little out of time and tune with the others (see expandScore); "players": [{...}, ...] changes one
//   player's guitar ({"src": "string"} puts a steel guitar beside nylon ones); "part" names the line.
// Washboard and stomp (models/percussion.js): {"src": "washboard", "act": "scrape"|"tap", "len", "rate"}, {"src": "stomp"}.
// Piano honky-tonk: "mistune" (cents the unisons are pulled apart), "felt" (> 1, harder hammers).
// Harmonica (models/harmonica.js): {"t": 0, "src": "harp", "key": "A", "hole": 2, "dir": "draw", "len": 1, "bend": [[t, cents]], "cup": [[t, 0..1]]}, or "note".
// Singing (models/singer.js): {"t": 0, "src": "sing", "ph": "b l uw", "note": "G4", "len": 1.2, "vel": 0.5}: a syllable, vowel on t.
// Bird (models/syrinx.js): {"t": 0, "src": "bird", "song": [[t, dur, f_start, f_end, "L"|"R", level, "lin"|"exp"], ...], "vel": 0.6}.
// Cello (models/cello.js): {"t": 0, "src": "cello", "bpm": 60, "notes": "C3:2 D3:1~ E3:1 r:1", "vel": 0.7, "vib": 14}.
// Wooden flute (models/flute.js): {"t": 0, "src": "flute", "bpm": 60, "notes": "D5:1 E5:1~ F#5:2", "vel": 0.7, "breath": 0.12}.
// Hurdy-gurdy (models/gurdy.js): {"t": 0, "src": "gurdy", "len": 20, "bpm": 100, "notes": "G4:1 A4:1 ...",
//   "coups": "x . x .", "drones": ["gros", "petit", "trompette"]}: one event is one continuous turning of the wheel.

const _SV = typeof STRING_VERSIONS !== 'undefined' ? STRING_VERSIONS : require('./string.js').STRING_VERSIONS;
const _SRC = typeof stoneInto !== 'undefined' ? { bubbleInto, rainInto, stoneInto } : require('./sources.js');
const _SYN = typeof synthInto !== 'undefined' ? { synthInto, SYNTH_PRESETS, resolvePatch } : require('./synth.js');
const _GUR = typeof gurdyInto !== 'undefined' ? { gurdyInto } : require('./gurdy.js');
const _ROOM = typeof roomRender !== 'undefined' ? { roomRender } : require('./room.js');
const _PNO = typeof pianoInto !== 'undefined' ? { pianoInto } : require('./piano.js');
const _CLO = typeof celloInto !== 'undefined' ? { celloInto } : require('./cello.js');
const _SYR = typeof birdInto !== 'undefined' ? { birdInto } : require('./syrinx.js');
const _SNG = typeof singInto !== 'undefined' ? { singInto } : require('./singer.js');
const _HRP = typeof harpInto !== 'undefined' ? { harpInto } : require('./harmonica.js');
const _PRC = typeof washboardInto !== 'undefined' ? { washboardInto, stompInto } : require('./percussion.js');
const _FLU = typeof fluteInto !== 'undefined' ? { fluteInto } : require('./flute.js');
const _ORG = typeof organInto !== 'undefined' ? { organInto, leslieRender } : require('./organ.js');
const _NYL = typeof nylonInto !== 'undefined' ? { nylonInto, nylonBodyApply, steelBody, guitarBodyApply } : require('./nylon.js');

function noteToHz(name, cents = 0) {
  const m = /^([A-Ga-g])([#b]?)(-?\d)$/.exec(String(name).trim());
  if (!m) return null;
  const pc = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1].toUpperCase()] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  const midi = 12 * (+m[3] + 1) + pc;
  return 440 * 2 ** ((midi - 69 + cents / 100) / 12);
}

// ---------- v0.2: musical grammar ----------
// Phrases:  {"t": 0, "src": "phrase", "notes": "C4:1 D4:1 E4:2 r:1 G4:0.5", "bpm": 90, "vel": 0.7}
//           note:beats, "r" is a rest. Each note is a pluck that rings a little past its length.
// Strums:   {"t": 4, "src": "strum", "chord": "Am", "dir": "down", "spread_ms": 14, "vel": 0.7, "len": 2}
//           real open-string guitar voicings where they exist; strings sound low to high (down) or
//           high to low (up), spread_ms apart, as a pick crossing them does. Or give "notes": [...].
// Sections: "sections": {"A": [events with t relative to the section]}, "form": [{"section": "A", "t": 0, "gain_db": 0}]
// Dynamics: "dynamics": [[t, dB], ...] makes notes played at time t that much harder or softer:
//           a crescendo is the player, not a fader.
const VOICINGS = {   // low E string to high E; null = not played
  'C': [null, 'C3', 'E3', 'G3', 'C4', 'E4'], 'D': [null, null, 'D3', 'A3', 'D4', 'F#4'], 'E': ['E2', 'B2', 'E3', 'G#3', 'B3', 'E4'],
  'F': ['F2', 'C3', 'F3', 'A3', 'C4', 'F4'], 'G': ['G2', 'B2', 'D3', 'G3', 'B3', 'G4'], 'A': [null, 'A2', 'E3', 'A3', 'C#4', 'E4'],
  'Am': [null, 'A2', 'E3', 'A3', 'C4', 'E4'], 'Dm': [null, null, 'D3', 'A3', 'D4', 'F4'], 'Em': ['E2', 'B2', 'E3', 'G3', 'B3', 'E4'],
  'Bm': [null, 'B2', 'F#3', 'B3', 'D4', 'F#4'], 'C7': [null, 'C3', 'E3', 'A#3', 'C4', 'E4'], 'D7': [null, null, 'D3', 'A3', 'C4', 'F#4'],
  'E7': ['E2', 'B2', 'D3', 'G#3', 'B3', 'E4'], 'G7': ['G2', 'B2', 'D3', 'G3', 'B3', 'F4'], 'A7': [null, 'A2', 'E3', 'G3', 'C#4', 'E4'],
  'Am7': [null, 'A2', 'E3', 'G3', 'C4', 'E4'], 'Em7': ['E2', 'B2', 'D3', 'G3', 'B3', 'E4'], 'Dm7': [null, null, 'D3', 'A3', 'C4', 'F4'],
  'Cmaj7': [null, 'C3', 'E3', 'G3', 'B3', 'E4'], 'Fmaj7': [null, null, 'F3', 'A3', 'C4', 'E4'], 'Asus2': [null, 'A2', 'E3', 'A3', 'B3', 'E4'],
  'Dsus2': [null, null, 'D3', 'A3', 'D4', 'E4'], 'Dsus4': [null, null, 'D3', 'A3', 'D4', 'G4'], 'Asus4': [null, 'A2', 'E3', 'A3', 'D4', 'E4'],
};
const QUAL = { '': [0, 4, 7], 'm': [0, 3, 7], '7': [0, 4, 7, 10], 'maj7': [0, 4, 7, 11], 'm7': [0, 3, 7, 10], 'dim': [0, 3, 6], 'aug': [0, 4, 8], 'sus2': [0, 2, 7], 'sus4': [0, 5, 7], '5': [0, 7] };
const PCN = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
function chordNotes(name) {
  if (VOICINGS[name]) return VOICINGS[name].filter(Boolean);
  const m = /^([A-G])([#b]?)(maj7|m7|sus2|sus4|dim|aug|m|7|5)?$/.exec(name);
  if (!m) return null;
  const root = (PCN.indexOf(m[1]) + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12) % 12;
  const iv = QUAL[m[3] || ''], base = 40 + ((root - 4 + 12) % 12);          // root between E2 and D#3
  const midi = [base, base + 7, base + 12, ...iv.slice(1).map(i => base + 12 + i), base + 24].sort((a, b) => a - b);
  return [...new Set(midi)].slice(0, 6).map(n => PCN[n % 12] + (Math.floor(n / 12) - 1));
}
function synthChord(name, octave = 3) {        // close voicing from the root in the given octave, root doubled below
  const m = /^([A-G])([#b]?)(maj7|m7|sus2|sus4|dim|aug|m|7|5)?$/.exec(String(name));
  if (!m) return null;
  const root = (PCN.indexOf(m[1]) + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12) % 12, base = 12 * (octave + 1) + root;
  return [base - 12, ...QUAL[m[3] || ''].map(i => base + i)].map(n => PCN[n % 12] + (Math.floor(n / 12) - 1));
}
// Time in beats (2026-12-09): "tempo": [[beat, bpm], ...] at the top of a score (bpm moves in a straight line between the
// points, holds before the first and after the last) lets any event give "b" (its beat) in place of "t", and "len_b"
// (beats) in place of "len"; "dynamics_b": [[beat, dB], ...] in place of "dynamics". So a phrase can slow into its
// arrival, and every note after it is placed by the slowing, without anyone working out the seconds.
function scoreClock(tempo) {
  if (!Array.isArray(tempo) || !tempo.length) return null;
  const P = tempo.map(([b, v]) => [+b, Math.max(1, +v)]).sort((x, y) => x[0] - y[0]);
  const bpm = b => { if (b <= P[0][0]) return P[0][1]; for (let k = 1; k < P.length; k++) if (b <= P[k][0]) { const [a, x] = P[k - 1], [c, y] = P[k]; return x + (y - x) * (b - a) / ((c - a) || 1); } return P.at(-1)[1]; };
  const step = 1 / 96, cache = [0];
  return b => { if (b <= 0) return b * 60 / bpm(0); const k = b / step, i = Math.floor(k);
    while (cache.length <= i + 1) { const j = cache.length - 1, m = (j + 0.5) * step; cache.push(cache[j] + step * 60 / bpm(m)); }
    return cache[i] + (cache[i + 1] - cache[i]) * (k - i); };
}
function expandScore(score, warn) {
  const out = [], clock = scoreClock(score.tempo);
  let dyn = Array.isArray(score.dynamics) ? score.dynamics : null;
  if (clock && Array.isArray(score.dynamics_b)) dyn = score.dynamics_b.map(([b, d]) => [clock(+b), +d]);
  const dynAt = t => { if (!dyn || !dyn.length) return 0; if (t <= dyn[0][0]) return dyn[0][1];
    for (let k = 1; k < dyn.length; k++) if (t <= dyn[k][0]) { const [a, x] = dyn[k - 1], [b, y] = dyn[k]; return x + (y - x) * (t - a) / ((b - a) || 1); }
    return dyn.at(-1)[1]; };
  const one = (e, off, gdb, where, offb = 0) => {
    if (e.b !== undefined) { if (!clock) warn(`${where}: "b" needs a "tempo" at the top of the score`);
      else { const b0 = +e.b + offb, t0 = clock(b0); e = { ...e, t: t0 - off, ...(e.len_b !== undefined ? { len: clock(b0 + +e.len_b) - t0 } : {}), ...(e.gap_b !== undefined ? { gap: clock(b0 + +e.gap_b) - t0 } : {}) }; } }
    const t = (+e.t || 0) + off, g = (+e.gain_db || 0) + gdb;
    if (e.src === 'share') {
      // A chord shared among players (2026-12-09): each player holds one note, on a guitar of their own.
      //   "notes": one per player, "guitars": their names (default g1 g2 g3 ...), "inst": "nylon" | "string" (or one per
      //   player in "insts"), "how": "together" (struck at once, each player a little off: sd "share_ms", default 12 ms,
      //   as unison), "roll" (one after another, "gap" s apart, default 0.05), "pass" (one after another, "gap" default
      //   0.3 s, each ringing on to the chord's end); "dir": "down" plays the last player first; "pans": one per player.
      const ns = Array.isArray(e.notes) ? e.notes : [], how = String(e.how || 'together');
      if (!ns.length) { warn(`${where}: share needs "notes"`); return; }
      const gs = Array.isArray(e.guitars) ? e.guitars : ns.map((_, j) => `g${j + 1}`);
      let sd = ((+e.seed || 5) * 7919 + Math.round(t * 1000)) % 2147483646 + 1;
      const u = () => ((sd = (sd * 16807) % 2147483647) / 2147483647), gauss = () => Math.sqrt(-2 * Math.log(u() + 1e-12)) * Math.cos(2 * Math.PI * u());
      const gap = how === 'together' ? 0 : (e.gap !== undefined ? +e.gap : how === 'roll' ? 0.05 : 0.3), order = ns.map((_, j) => j);
      if (e.dir === 'down') order.reverse();
      const total = e.len ?? 3;
      order.forEach((j, k) => {
        const dt = how === 'together' ? (e.share_ms ?? 12) / 1000 * gauss() : k * gap, inst = Array.isArray(e.insts) && e.insts[j] ? e.insts[j] : (e.inst || 'nylon');
        out.push({ ...e, src: inst, t: Math.max(0, t + dt), note: ns[j], guitar: gs[j], len: Math.max(0.2, total - Math.max(0, dt)), gain_db: g,
          pan: Array.isArray(e.pans) && e.pans[j] !== undefined ? e.pans[j] : e.pan, seed: (+e.seed || 5) * 10 + j, notes: undefined, guitars: undefined, insts: undefined, pans: undefined, how: undefined, gap: undefined, inst: undefined, share_ms: undefined });
      });
      return;
    }
    if (e.src === 'phrase') {
      const bpm = +e.bpm || 90, beat = 60 / bpm; let u = t, prev = null;
      String(e.notes || '').trim().split(/\s+/).forEach((tok, j) => {
        const [n, d = '1'] = tok.split(':'), dur = +d * beat;
        if (!(dur > 0)) { warn(`${where}: phrase note "${tok}" has no length`); return; }
        if (n !== 'r' && n !== 'R') {
          if (e.inst === 'piano') {
            out.push({ ...e, src: 'piano', t: u, note: n, len: dur * (e.legato ?? 1), gain_db: g, seed: (e.seed ?? 41) + j, notes: undefined, inst: undefined });
          } else if (e.inst === 'synth') {               // legato on a synth: the key is held most of the note, and glides from the last
            const vw = e.vowels ? String(e.vowels).trim().split(/\s+/) : null;   // a vowel per note, cycling
            out.push({ ...e, src: 'synth', t: u, note: n, len: dur * (e.legato ?? 0.95), gain_db: g, seed: (e.seed ?? 31) + j, notes: undefined, inst: undefined, glide_from: prev ?? undefined, ...(vw ? { vowel: vw[j % vw.length], vowels: undefined } : {}) });
            prev = n;
          } else out.push({ ...e, src: 'string', t: u, note: n, len: Math.max(0.35, dur + (e.ring ?? 0.35)), gain_db: g, seed: (e.seed ?? 31) + j, notes: undefined });
        } else prev = null;
        u += dur;
      });
    } else if (e.src === 'strum') {
      const ns = Array.isArray(e.notes) ? e.notes : chordNotes(String(e.chord || ''));
      if (!ns) { warn(`${where}: don't know the chord "${e.chord}"`); return; }
      const order = e.dir === 'up' ? [...ns].reverse() : ns, sp = (e.spread_ms ?? 14) / 1000;
      order.forEach((n, j) => out.push({ ...e, src: 'string', t: t + j * sp, note: n, len: e.len ?? 2.5, gain_db: g - (e.dir === 'up' ? 0 : 0), seed: (e.seed ?? 51) + j, pos: e.pos ?? 0.22, chord: undefined, notes: undefined }));
    } else if (e.src === 'piano' && e.chord && !e.note) {
      const ns = Array.isArray(e.notes) ? e.notes : synthChord(e.chord, e.octave ?? 3);
      if (!ns) { warn(`${where}: don't know the chord "${e.chord}"`); return; }
      ns.forEach((n, j) => out.push({ ...e, t: t + j * (e.spread_ms ?? 0) / 1000, note: n, gain_db: g, seed: (e.seed ?? 91) + j, chord: undefined, notes: undefined }));
    } else if (e.src === 'synth' && e.chord && !e.note) {
      const ns = Array.isArray(e.notes) ? e.notes : synthChord(e.chord, e.octave ?? 3);
      if (!ns) { warn(`${where}: don't know the chord "${e.chord}"`); return; }
      ns.forEach((n, j) => out.push({ ...e, t, note: n, gain_db: g - 10 * Math.log10(ns.length), seed: (e.seed ?? 71) + j, chord: undefined, notes: undefined }));
    } else out.push({ ...e, t, gain_db: g });
  };
  (Array.isArray(score.events) ? score.events : []).forEach((e, i) => one(e, 0, 0, `event ${i}`));
  const secs = score.sections || {};
  (Array.isArray(score.form) ? score.form : []).forEach((f, i) => {
    const S = secs[f.section];
    if (!Array.isArray(S)) { warn(`form ${i}: no section "${f.section}"`); return; }
    S.forEach((e, j) => one(e, f.b !== undefined && clock ? 0 : +f.t || 0, +f.gain_db || 0, `section ${f.section} event ${j}`, +f.b || 0));
  });
  if (dyn) out.forEach(e => { e.gain_db = (+e.gain_db || 0) + dynAt(+e.t || 0); });
  return unisonExpand(out, warn);
}
// Unison (2026-12-09): two or three people playing one line, each on a guitar of their own. Nobody is exactly together:
// in professional ensembles the spread between players' onsets has a standard deviation in the tens of milliseconds
// (Rasch 1979: 49 ms in a string trio at about 79 bpm, 32 ms in a wind trio). Each player's offset from the written
// time moves from note to note and is pulled back toward the others, as in Wing et al. 2014's correction model:
//   o_j(m) = o_j(m-1) - alpha sum_k (o_j(m-1) - o_k(m-1)) + e_j(m),   alpha 0.15 per pair, e ~ N(0, "unison_ms", default 12 ms)
// plus a lead or lag of their own (sd 6 ms). Each guitar is tuned a little apart (sd 3 cents, and 1 cent note to note),
// plays a little harder or softer (sd 8 %) and plucks a little elsewhere (sd 10 %), and stands at its own place across
// the stereo field (spread 0.5 either side of the part's pan). Those sizes are choices; what they produce is measured
// (bench/guitars/unison_read.py). A nylon player's guitar has a body of its own.
function unisonExpand(evs, warn) {
  const uni = evs.filter(e => (+e.unison || 0) >= 2 && (e.src === 'string' || e.src === 'nylon'));
  if (!uni.length) return evs;
  const rest = evs.filter(e => !uni.includes(e)), out = [...rest], parts = {};
  for (const e of uni) { const k = String(e.part ?? e.guitar ?? e.src); (parts[k] = parts[k] || []).push(e); }
  for (const [part, es] of Object.entries(parts)) {
    const n = Math.min(3, Math.max(2, Math.round(+es[0].unison))); if (+es[0].unison > 3) warn(`unison "${part}": at most 3 players; playing 3`);
    let sd = ((+es[0].unison_seed || 7) * 7919 + part.length * 31) % 2147483646 + 1;
    const u = () => ((sd = (sd * 16807) % 2147483647) / 2147483647), g = () => Math.sqrt(-2 * Math.log(u() + 1e-12)) * Math.cos(2 * Math.PI * u());
    const eMs = (es[0].unison_ms ?? 12) / 1000, alpha = 0.15;
    const bias = [...Array(n)].map(() => 0.006 * g()), tune = [...Array(n)].map(() => 3 * g());
    const onsets = [...new Set(es.map(e => Math.round(+e.t * 1000)))].sort((a, b) => a - b);
    const off = {}; let o = [...Array(n)].map(() => eMs * g());
    for (const t of onsets) { off[t] = o.map((x, j) => x + bias[j]);
      o = o.map((x, j) => x - alpha * o.reduce((s2, y, k) => s2 + (k === j ? 0 : x - y), 0) + eMs * g()); }
    for (const e of es) for (let j = 0; j < n; j++) {
      const pl = Array.isArray(e.players) && e.players[j] ? e.players[j] : {}, src = pl.src ?? e.src;
      const pan = Math.max(-1, Math.min(1, (+e.pan || 0) + (n === 2 ? (j ? 0.5 : -0.5) : (j - 1) * 0.5)));
      const ev = { ...e, ...pl, src, t: Math.max(0, +e.t + off[Math.round(+e.t * 1000)][j]), cents: (+e.cents || 0) + tune[j] + g(), vel: (e.vel ?? (src === 'nylon' ? 0.6 : 0.7)) * (1 + 0.08 * g()),
        pan, seed: (e.seed ?? 31) + 1000 * (j + 1), guitar: Array.isArray(e.guitars) && e.guitars[j] ? e.guitars[j] : `${part}#${j + 1}`, guitar_seed: (+e.unison_seed || 7) * 10 + j + 1, unison: undefined, players: undefined, guitars: undefined, player: j + 1 };
      if (src === 'nylon') ev.pluck_m = (e.pluck_m ?? 0.12) * (1 + 0.1 * g()); else ev.pos = (e.pos ?? 0.2) * (1 + 0.1 * g());
      out.push(ev);
    }
  }
  return out;
}

function _defaultPlace(e) {                      // where a sound stands in the space, unless the score says
  if (e.src === 'drop' || e.src === 'rain') return 'mouth';
  if (e.src === 'synth' && e.patch === 'glass') return 'cave';
  return 'stage';
}
// opts.room: null for the dry studio, or {listener: 'near' | 'middle' | 'mouth', cave: true}; it overrides score.room.
function renderScore(score, sr = 44100, opts = {}) {
  const said = [], warn = msg => said.push('warning: ' + msg);
  const len = Math.min(1800, Math.max(0.5, +score.length || 0));
  if (!score.length) warn('no "length" given; using the last event plus 6 s');
  const events = expandScore(score, warn);
  const total = score.length ? len : Math.min(1800, Math.max(1, ...events.map(e => (+e.t || 0) + 6)));
  const N = Math.round(total * sr);
  const roomSpec = opts && 'room' in opts ? opts.room : (score.room || null);   // score.room false: dry, whatever the listener chose
  const stems = {}, stem = p => stems[p] || (stems[p] = { L: new Float32Array(N), R: new Float32Array(N) });
  const placeOf = e => roomSpec ? (e.dry ? 'dry' : e.place && /^(stage|gallery|mouth|cave)$/.test(e.place) ? e.place : _defaultPlace(e)) : 'dry';   // "dry": true keeps a sound out of the space
  const counts = { string: 0, stone: 0, drop: 0, rain: 0, synth: 0, gurdy: 0, piano: 0, cello: 0, flute: 0, bird: 0, sing: 0, harp: 0, washboard: 0, stomp: 0, organ: 0, nylon: 0 };
  const organBus = {}, leslieTimeline = [], nylonBus = {};   // nylonBus: one per guitar, through its body after the events   // the organ's notes all go through one rotating loudspeaker (models/organ.js)
  const pedal = (Array.isArray(score.pedal) ? score.pedal : []).filter(p => Array.isArray(p) && p[1] > p[0]);
  const pedalUntil = (t0, rel) => { let u = rel; for (const [a, b] of pedal) if (a <= u && u < b) u = b; return u; };   // dampers fall when key and pedal are both up
  const steelBus = {}; let scratch = null;   // a steel string with a "guitar" name sounds through that guitar's body
  events.forEach((e, i) => {
    const t = +e.t; let { L, R } = stem(placeOf(e));
    if (e.src === 'string' && e.guitar !== undefined && String(e.version) !== 'slide2' && e.body !== false) {
      const key = String(e.guitar), b = steelBus[key] || (steelBus[key] = { buf: new Float32Array(N), pan: +e.pan || 0, place: placeOf(e),
        seed: +e.guitar_seed || [...key].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 100003, 11) });
      L = b.buf; R = scratch || (scratch = new Float32Array(N)); e = { ...e, pan: -1 };   // all into the left: the bus is mono, panned after its body
    }
    if (!(t >= 0 && t < total)) return warn(`event ${i} at t=${e.t} is outside 0..${total} s; skipped`);
    const f0 = e.f0 ? +e.f0 : e.note ? noteToHz(e.note, +e.cents || 0) : null;
    const g = 10 ** ((+e.gain_db || 0) / 20);
    if (e.src === 'string') {
      if (!f0) return warn(`event ${i}: string needs "note" or "f0"`);
      // string "0.8" = v0.7 with bends. Before 2026-12-07 a string ignored "bend" (outtake string 006: Call and Response's
      // guitar never bent its blue notes); v0.7 still does, so pieces made with it sound as they did.
      // A bend stretches the string: every partial rises by the same ratio, so the plucked string is read at a varying
      // rate, cubic-interpolated: y(t) = x(phi(t)), phi' = 2^(cents(t)/1200). Decay times shorten by the same ratio
      // (at most 6% for a whole tone): the one way this differs from a real stretched string.
      // string "slide" (2026-12-08): a bottleneck slide, on v0.7's string. The slide stops the string where it rests on it, so
      // the sounding length, and with it every partial, follows the slide: "slide": [[t, cents], ...] from the plucked note
      // (any distance, up or down), read as a bend is. What the slide adds (Colin chose slide guitar for the blues):
      //   the slide is not a fret: glass resting lightly on the string reflects less than wire pressed to wood, so each trip
      //     along the string loses a little more (reflection 0.995 at the slide, a choice: a third of the low A's sustain; per second the loss grows with
      //     the pitch, as each trip is shorter): slide notes die sooner than fretted ones, more so high up the neck.
      //   the hand's vibrato: "vib": {"rate": Hz, "depth": cents, "after": s} rocks the slide, so the pitch swings about
      //     the note (players rock it about 5-7 times a second; a choice of defaults: 5.5 Hz, 14 cents, after 0.12 s).
      //   the slide on the windings: moving along a wound string (open note below G3, or "wound": true), the glass rides
      //     the winding wire, 0.3 mm apart (a choice), and ticks at speed/0.3 mm: the rasp heard on slides along the low
      //     strings, loudest when the slide moves fastest. Its speed comes from where the slide is: a scale of 648 mm,
      //     the open string "open" (a note; else the plucked note is taken as open).
      //   the strings behind the slide are taken as muted by the fingers trailing it, as players do.
      // string "slide2" (2026-12-08, after Colin: "short... a caricature of twangy. Slide guitar is graceful, and can bend
      //   the notes"): the same string and slide, played as a slide player plays.
      //   the hand moves the glass, and the pitch follows from where the glass is: between the points of "slide" the
      //     slide's place on the neck x = 648 mm (1 - f_open/f) moves on a minimum-jerk path (Flash & Hogan 1985, the
      //     smoothest a hand moves from rest to rest), not a straight line in cents. So a glide leaves slowly, speeds,
      //     and settles into the note; a long glide covers its last cents slowest.
      //   the vibrato is the hand rocking the glass along the neck by a distance, set to give "depth" cents at the note
      //     it starts on (if the glass then travels, the same rock gives more cents higher up the neck); it waits ("after",
      //     default 0.35 s) and grows over 0.6 s, as a held note opens out, and its rate and depth wander a little, as a
      //     hand does (+-6 %, a choice).
      //   the pluck is a fingertip, not a pick: struck further from the bridge (pos 0.27) with a longer contact (give
      //     0.6 ms), choices for flesh against v0.1's pick (0.15, 0.09 ms).
      //   the glass loses less: reflection 0.999 a trip, a choice by Colin's ear (0.995 left notes too short).
      //   a note ends when the fingers come back down on the string: it dies over "release" s (default 0.4, to -60 dB),
      //     not in v0.1's 30 ms fade.
      //   three switches, each off unless asked (Colin, on lick3: "better, but it still sounds corny compared to the real
      //     thing"; the string has always gone from its bridge straight to the room):
      //   "body": true: a flat-top's body between the bridge and the air. Its modes as Russell measured them on a 1960s
      //     Gibson Hummingbird dreadnought (59, 103, 188, 202, 223, 231, 262, 315, 385, 481, 749 Hz). Strongest where the
      //     top and back move air in and out of the sound hole (103, 188, 202, 262), weaker where they move against each
      //     other; those weights, Q 25 for every mode (Russell gives none), the rest of the top as a plain path 0.3 with
      //     a roll-off above 5 kHz: choices.
      //   "pol2": true: the string swings in two directions. The pluck sends some of it along the top, not into it; that
      //     part pushes the bridge less, so it lasts longer (T60 x 1.6) and sits 2 cents apart (the bridge is stiffer
      //     one way than the other): heard as the note blooming and slowly beating. Share 0.5: choices.
      //   "open_cents": the open string's tuning off equal temperament, for strings tuned by ear (open E's G# string sits
      //     -13.7 cents, a pure 5:4 above E).
      //   "unstopped": true: a string the glass does not touch (the thumb's open bass strings), so no loss to it.
      //   "glass": level: the glass rubbing along a plain string while it moves, a hiss in 1.5-6 kHz that grows with its
      //     speed (full at 0.3 m/s); 1 = 0.006 x vel, a choice.
      const isSlide2 = String(e.version) === 'slide2';
      if (isSlide2) e = { ...e, version: 'slide', pos: e.pos ?? 0.27, give: e.give ?? 0.6 };
      const isSlide = String(e.version) === 'slide', ver0 = isSlide ? '0.8' : String(e.version ?? '0.7'), bendable = ver0 === '0.8', ver = bendable ? '0.7' : ver0;
      if (!_SV[ver]) return warn(`event ${i}: no string version "${ver0}"`);
      const s = new _SV[ver](sr);
      s.pluck(f0, { pos: e.pos ?? 0.2, give: e.give ?? 0.09, vel: e.vel ?? 0.7, seed: e.seed ?? (7 + i) });
      const pan = Math.max(-1, Math.min(1, +e.pan || 0)), gl = Math.cos((pan + 1) * Math.PI / 4) * Math.SQRT2, gr = Math.sin((pan + 1) * Math.PI / 4) * Math.SQRT2;
      const rel2 = isSlide2 ? Math.max(0.03, +(e.release ?? 0.4)) : 0;
      const a = Math.round(t * sr), n = Math.min(N - a, Math.round(((e.len ?? 6) + rel2) * sr)), fade = Math.round(0.03 * sr), nHold = n - Math.round(rel2 * sr);
      const bsrc = isSlide ? (e.slide ?? [[0, 0]]) : e.bend;
      const bend = bendable && Array.isArray(bsrc) ? bsrc.filter(q => Array.isArray(q) && isFinite(q[0]) && isFinite(q[1])).sort((p, q) => p[0] - q[0]) : [];
      if (!bend.length) {
        for (let k = 0; k < n; k++) { const y = g * s.tick() * (k > n - fade ? (n - k) / fade : 1); L[a + k] += y * gl; R[a + k] += y * gr; }
      } else {
        const cAt = tt => { if (tt <= bend[0][0]) return bend[0][1]; if (tt >= bend[bend.length - 1][0]) return bend[bend.length - 1][1];
          for (let k = 1; k < bend.length; k++) if (tt <= bend[k][0]) { const [p0, x0] = bend[k - 1], [p1, x1] = bend[k]; return x0 + (x1 - x0) * (tt - p0) / ((p1 - p0) || 1); } };
        const vib = isSlide ? { rate: 5.5, depth: 14, after: isSlide2 ? 0.35 : 0.12, ...(e.vib || {}) } : null;
        let cents = tt => cAt(tt) + (vib && vib.depth ? vib.depth * Math.sin(2 * Math.PI * vib.rate * Math.max(0, tt - vib.after)) * Math.min(1, Math.max(0, (tt - vib.after) / 0.25)) : 0);
        if (isSlide2) {
          const fO = e.open ? noteToHz(e.open, +e.open_cents || 0) : f0, c0 = 1200 * Math.log2(f0 / fO), Lsc = 0.648;
          const xOf = c => Lsc * (1 - 2 ** (-(c0 + c) / 1200)), cOf = x => -1200 * Math.log2(1 - Math.min(0.95, x) / Lsc) - c0;
          const mj = u => u * u * u * (10 - 15 * u + 6 * u * u);          // minimum jerk, rest to rest
          let kc = 1; const sampled = e.hand === 'sampled';               // "hand": "sampled": the path is a hand already moving (models/slideplayer.js), read straight between its points                                                       // a cursor: the path is read forward, sample by sample
          const xAt = tt => { if (tt <= bend[0][0]) return xOf(bend[0][1]); const z = bend[bend.length - 1]; if (tt >= z[0]) return xOf(z[1]);
            while (kc < bend.length - 1 && tt > bend[kc][0]) kc++; while (kc > 1 && tt <= bend[kc - 1][0]) kc--;
            const [p0, c1] = bend[kc - 1], [p1, c2] = bend[kc], x1 = xOf(c1), x2 = xOf(c2); const u = (tt - p0) / ((p1 - p0) || 1); return x1 + (x2 - x1) * (sampled ? u : mj(u)); };
          let _vs = ((e.seed ?? 3) * 48271) % 2147483646 + 1; const vr = () => ((_vs = (_vs * 16807) % 2147483647) / 2147483647) * 2 - 1;
          const wob = []; for (let k = 0; k < 64; k++) wob.push([vr(), vr()]);   // the hand's wander, one value a quarter second
          const wAt = (tt, j) => { const q = tt / 0.25, k = Math.min(62, Math.floor(q)), u = q - k; return wob[k][j] + (wob[k + 1][j] - wob[k][j]) * (0.5 - 0.5 * Math.cos(Math.PI * u)); };
          const dx = vib.depth ? xOf(cAt(vib.after + 0.6)) - xOf(cAt(vib.after + 0.6) - vib.depth) : 0;   // the rock, as a distance
          let vph = 0, tPrev = 0;
          cents = tt => { const x = xAt(tt); if (!dx) return cOf(x);
            vph += 2 * Math.PI * vib.rate * (1 + 0.06 * wAt(tt, 0)) * (tt - tPrev); tPrev = tt;
            const grow = Math.min(1, Math.max(0, (tt - vib.after) / 0.6)), e2 = grow * grow * (3 - 2 * grow);
            return cOf(x + dx * (1 + 0.06 * wAt(tt, 1)) * e2 * Math.sin(vph)); };
        }
        const maxR = 2 ** ((Math.max(0, ...bend.map(q => q[1])) + (vib ? Math.abs(vib.depth) * (isSlide2 ? 2.5 : 1) : 0)) / 1200), src = new Float32Array(Math.ceil(n * maxR) + 8);
        const s2 = isSlide2 && e.pol2 ? new _SV[ver](sr) : null;
        if (s2) s2.pluck(f0 * 2 ** (2 / 1200), { pos: e.pos, give: e.give, vel: (e.vel ?? 0.7) * 0.5, seed: (e.seed ?? (7 + i)) + 101, t60: 7 * Math.pow(82.4069 / f0, 0.35) * 1.6 });
        for (let k = 0; k < src.length; k++) src[k] = s.tick() + (s2 ? s2.tick() : 0);
        const fOpen = isSlide ? (e.open ? noteToHz(e.open, isSlide2 ? +e.open_cents || 0 : 0) : f0) : f0, wound = isSlide && (e.wound ?? fOpen < 196), lnR = Math.log(isSlide2 ? (e.unstopped ? 1 : 0.999) : 0.995); let _rs = ((e.seed ?? (7 + i)) * 7919) % 2147483646 + 1; const rs = () => ((_rs = (_rs * 16807) % 2147483647) / 2147483647) * 2 - 1;
        let ph = 0, amp = 1, xPrev = null, nextTick = 0, tk = 0;
        const tmp = isSlide2 && e.body ? new Float32Array(n) : null, glass = isSlide2 ? +(e.glass || 0) : 0;
        let gx = xPrev, gb1 = 0, gb2 = 0, gy1 = 0, gy2 = 0; const gw = 2 * Math.PI * 3000 / sr, gq = 0.7, gal = Math.sin(gw) / (2 * gq);
        for (let k = 0; k < n; k++) {
          const j = Math.floor(ph), u = ph - j, xm = src[Math.max(0, j - 1)], x0 = src[j], x1 = src[j + 1], x2 = src[j + 2];
          const v = x0 + 0.5 * u * (x1 - xm + u * (2 * xm - 5 * x0 + 4 * x1 - x2 + u * (3 * (x0 - x1) + x2 - xm)));
          const ratio = 2 ** (cents(k / sr) / 1200); let y = g * v * amp;
          if (isSlide) {
            const f = f0 * ratio; amp *= Math.exp(lnR * f / sr);                 // the slide's loss, once per trip along the string
            if (wound) {                                                        // the glass ticking along the winding
              const x = 0.648 * (1 - fOpen / f); if (xPrev !== null) { const sp = Math.abs(x - xPrev) * sr; nextTick -= sp / sr;
                if (sp > 0.005 && nextTick <= 0) { tk = Math.min(1, sp / 0.3) * (0.6 + 0.4 * rs()); nextTick += 0.0003; } } xPrev = x;
              y += g * 0.018 * (e.vel ?? 0.7) * tk * rs(); tk *= 0.86;           // each tick a short scrape (level a choice)
            }
          }
          if (glass) {                                                          // the glass rubbing a plain string
            const x = 0.648 * (1 - fOpen / (f0 * ratio)), sp = gx === null ? 0 : Math.abs(x - gx) * sr; gx = x;
            const w = rs(), b = (gal * w - gal * gb2 - (-2 * Math.cos(gw)) * gy1 - (1 - gal) * gy2) / (1 + gal); gb2 = gb1; gb1 = w; gy2 = gy1; gy1 = b;
            y += g * glass * 0.006 * (e.vel ?? 0.7) * Math.min(1, sp / 0.3) * b;
          }
          y *= isSlide2 ? (k > nHold ? Math.exp(-6.91 * (k - nHold) / (n - nHold)) * (k > n - fade ? (n - k) / fade : 1) : 1) : (k > n - fade ? (n - k) / fade : 1);
          if (tmp) tmp[k] = y; else { L[a + k] += y * gl; R[a + k] += y * gr; }
          ph += ratio;
        }
        if (tmp) {                                                              // the body: bridge force in, air out
          const M = [[59, 0.15], [103, 1], [188, 1], [202, 1], [223, 0.3], [231, 0.3], [262, 1], [315, 0.3], [385, 0.2], [481, 0.25], [749, 0.2]];
          const out = new Float32Array(n), Q = 25, lp = Math.exp(-2 * Math.PI * 5000 / sr);
          for (let k = 0; k < n; k++) out[k] = 0.3 * tmp[k];
          for (const [fm, gm] of M) { const w = 2 * Math.PI * fm / sr, al = Math.sin(w) / (2 * Q), c = Math.cos(w); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
            for (let k = 0; k < n; k++) { const x = tmp[k], y = (al * x - al * x2 + 2 * c * y1 - (1 - al) * y2) / (1 + al); x2 = x1; x1 = x; y2 = y1; y1 = y; out[k] += gm * y; } }
          let z = 0; for (let k = 0; k < n; k++) { z = (1 - lp) * out[k] + lp * z; L[a + k] += z * gl; R[a + k] += z * gr; }
        }
      }
      counts.string++;
    } else if (e.src === 'stone') {
      if (!f0) return warn(`event ${i}: stone needs "note" or "f0"`);
      _SRC.stoneInto(L, R, sr, t, { ...e, f0, vel: (e.vel ?? 0.6) * g }); counts.stone++;
    } else if (e.src === 'drop') {
      _SRC.bubbleInto(L, R, sr, t, { ...e, vel: (e.vel ?? 0.6) * g }); counts.drop++;
    } else if (e.src === 'synth') {
      if (!f0) return warn(`event ${i}: synth needs "note", "f0" or "chord"`);
      const patch = _SYN.resolvePatch(e, score.patches);
      if (!patch) return warn(`event ${i}: no patch "${e.patch}" (presets: ${Object.keys(_SYN.SYNTH_PRESETS).join(', ')})`);
      _SYN.synthInto(L, R, sr, t, { ...e, f0, patch_resolved: patch, gain: g, glide_from_hz: e.glide_from ? noteToHz(e.glide_from) : null, glide: e.glide ?? patch.glide, seed: e.seed ?? (11 + i) });
      counts.synth++;
    } else if (e.src === 'piano') {
      if (!e.note && !e.midi) return warn(`event ${i}: piano needs "note" or "chord"`);
      const rel = t + (e.len ?? 1), up = pedalUntil(t, rel);
      const info = _PNO.pianoInto(L, R, sr, t, { ...e, gain: g, pedal_until: up - t, seed: e.seed ?? (23 + i) });
      if (!info) return warn(`event ${i}: piano note "${e.note}" is outside A0..C8`);
      counts.piano++;
    } else if (e.src === 'gurdy') {
      const info = _GUR.gurdyInto(L, R, sr, t, { ...e, gain: g, seed: e.seed ?? (17 + i) });
      if (info && info.below) warn(`event ${i}: ${info.below} hurdy-gurdy note(s) below the open melody string: played open`);
      counts.gurdy++;
    } else if (e.src === 'cello') {
      if (!_CLO.celloInto(L, R, sr, t, { ...e, gain: g, seed: e.seed ?? (29 + i) })) return warn(`event ${i}: cello needs "notes"`);
      counts.cello++;
    } else if (e.src === 'flute') {
      if (!_FLU.fluteInto(L, R, sr, t, { ...e, gain: g, seed: e.seed ?? (31 + i) })) return warn(`event ${i}: flute needs "notes"`);
      counts.flute++;
    } else if (e.src === 'bird') {
      if (!_SYR.birdInto(L, R, sr, t, { ...e, gain: g, seed: e.seed ?? (37 + i) })) return warn(`event ${i}: a bird needs a "song"`);
      counts.bird++;
    } else if (e.src === 'sing') {
      const syl = Array.isArray(e.syl) ? e.syl.map(x => [x[0], x[1], typeof x[2] === 'string' ? noteToHz(x[2], +x[5] || 0) : +x[2], x[3], x[4]]) : null;
      if (!f0 && !syl) return warn(`event ${i}: sing needs "note", "f0" or "syl"`);
      if (!_SNG.singInto(L, R, sr, t, { ...e, f0, syl, gain: g, seed: e.seed ?? (41 + i) })) return warn(`event ${i}: nothing to sing in "${e.ph || 'syl'}"`);
      counts.sing++;
    } else if (e.src === 'harp') {
      const r = _HRP.harpInto(L, R, sr, t, { ...e, gain: g, seed: e.seed ?? (43 + i) });
      (r.warn || []).forEach(w => warn(`event ${i}: ${w}`));
      if (!r.ok) return; counts.harp++;
    } else if (e.src === 'washboard') { _PRC.washboardInto(L, R, sr, t, { ...e, gain: g, seed: e.seed ?? (47 + i) }); counts.washboard++;
    } else if (e.src === 'stomp') { _PRC.stompInto(L, R, sr, t, { ...e, gain: g, seed: e.seed ?? (53 + i) }); counts.stomp++;
    } else if (e.src === 'organ') {
      const p = placeOf(e), bus = organBus[p] || (organBus[p] = new Float32Array(N)); if (_ORG.organInto(bus, sr, t, { ...e, gain: g, seed: e.seed ?? (61 + i) })) counts.organ++;
    } else if (e.src === 'nylon') {
      if (!f0) return warn(`event ${i}: nylon needs "note" or "f0"`);
      const key = String(e.guitar ?? 'nylon'), place = placeOf(e);
      const b = nylonBus[key] || (nylonBus[key] = { buf: new Float32Array(N), pan: +e.pan || 0, place, seed: +e.guitar_seed || [...key].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 100003, 7) });
      _NYL.nylonInto(b.buf, sr, t, { ...e, f0, gain: g }); counts.nylon++;
    } else if (e.src === 'leslie') { leslieTimeline.push({ t, speed: String(e.speed || 'slow') });
    } else warn(`event ${i}: unknown src "${e.src}" (try string, nylon, stone, drop, synth, gurdy, piano, cello, flute, bird, sing, harp, washboard, stomp, organ, leslie, phrase, strum)`);
  });
  for (const b of Object.values(steelBus)) {             // each steel guitar's body (its notes came in at pan -1, x sqrt 2)
    const o = _NYL.guitarBodyApply(b.buf, sr, _NYL.steelBody(b.seed), 0.3, 5000), { L, R } = stem(b.place), pan = Math.max(-1, Math.min(1, b.pan));
    const gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4);
    for (let k = 0; k < N; k++) { L[k] += o[k] * gl; R[k] += o[k] * gr; } }
  for (const b of Object.values(nylonBus)) {             // each guitar's body, then its place in the stereo field
    const o = _NYL.nylonBodyApply(b.buf, sr, b.seed), { L, R } = stem(b.place), pan = Math.max(-1, Math.min(1, b.pan));
    const gl = Math.cos((pan + 1) * Math.PI / 4) * Math.SQRT2, gr = Math.sin((pan + 1) * Math.PI / 4) * Math.SQRT2;
    for (let k = 0; k < N; k++) { L[k] += o[k] * gl; R[k] += o[k] * gr; } }
  for (const [p, bus] of Object.entries(organBus)) { const o = _ORG.leslieRender(bus, sr, leslieTimeline), { L, R } = stem(p); for (let k = 0; k < N; k++) { L[k] += o.L[k]; R[k] += o.R[k]; } }
  (Array.isArray(score.layers) ? score.layers : []).forEach((l, i) => {
    const { L, R } = stem(placeOf(l));
    if (l.src === 'rain') { counts.rain += _SRC.rainInto(L, R, sr, { ...l, to: Math.min(l.to ?? total, total) }, l.seed ?? 11); }
    else warn(`layer ${i}: unknown src "${l.src}" (try rain)`);
  });
  let L, R;
  if (roomSpec) {
    if (!Object.keys(stems).length) stem('stage');
    const out = _ROOM.roomRender(stems, sr, roomSpec); L = out.L; R = out.R;
    said.push(`in the stone hall, listening ${out.info.listener === 'mouth' ? 'by the cave mouth' : out.info.listener === 'near' ? 'near the stage' : 'from the middle'}${out.info.coupled ? '' : ' (the cave closed off)'}; sounds at ${Object.keys(stems).join(', ')}`);
  } else { const d = stem('dry'); L = d.L; R = d.R; }
  const N2 = L.length;
  const G = 10 ** ((+score.gain_db || 0) / 20);
  if (G !== 1) for (let k = 0; k < N2; k++) { L[k] *= G; R[k] *= G; }
  let peak = 0; for (let k = 0; k < N2; k++) peak = Math.max(peak, Math.abs(L[k]), Math.abs(R[k]));
  const gain = peak > 0.89 ? 0.89 / peak : 1;
  if (gain < 1) { for (let k = 0; k < N2; k++) { L[k] *= gain; R[k] *= gain; } said.push(`turned down x${gain.toFixed(2)} to avoid clipping (raw peak ${peak.toFixed(2)})`); }
  said.unshift(`rendered ${total} s: ${counts.string} string plucks, ${counts.stone} stones, ${counts.drop} drops, ${counts.rain} raindrops${counts.synth ? `, ${counts.synth} synth notes` : ''}${counts.gurdy ? `, ${counts.gurdy} hurdy-gurdy performance${counts.gurdy > 1 ? 's' : ''}` : ''}${counts.piano ? `, ${counts.piano} piano notes` : ''}${counts.cello ? `, ${counts.cello} cello line${counts.cello > 1 ? 's' : ''}` : ''}${counts.flute ? `, ${counts.flute} flute line${counts.flute > 1 ? 's' : ''}` : ''}${counts.bird ? `, ${counts.bird} bird song${counts.bird > 1 ? 's' : ''}` : ''}${counts.organ ? `, ${counts.organ} organ keys` : ''}${counts.nylon ? `, ${counts.nylon} nylon-string notes on ${Object.keys(nylonBus).length} guitar${Object.keys(nylonBus).length > 1 ? 's' : ''}` : ''}`);
  return { L, R, sr, said, peak, gain };
}

if (typeof module !== 'undefined') module.exports = { renderScore, noteToHz, expandScore, chordNotes, synthChord, scoreClock };
