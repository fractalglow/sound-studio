// The harmonica, v0.2 (expression added; v0.1 below): a ten-hole diatonic ("blues harp") in Richter tuning. Added 2026-12-07 for the blues,
// when Colin asked for an instrument with more patois. A physical model of the reed and the air it lets through.
//
// What is modelled (Bahnson, Antaki and Beery, JASA 1998; Cottingham, Physics Today 2011):
//   the reed     a brass tongue swinging through a slot in its plate, nearly sinusoidal, with a little of its second
//                bending mode (6.27 times the first). Above a threshold pressure its swing jumps to several times the
//                plate's thickness and then stays nearly constant; its resting place shifts with the airflow.
//   the sound    the puffs of air the reed lets through: the slot is nearly shut while the tip is inside the plate and
//                opens as the tip swings out, on either side. Air flow = open area x sqrt(pressure); what radiates
//                is its rate of change. The kinks where the tip leaves the slot are what make a harmonica buzz.
//   the layout   two reeds a hole, one sounding on blow, one on draw. Richter tuning, key of C:
//                blow C4 E4 G4 C5 E5 G5 C6 E6 G6 C7, draw D4 G4 B4 D5 F5 A5 B5 D6 F6 A6. Other keys transpose.
//   bending      the higher reed of a hole can be pulled down toward its partner's pitch by the player's mouth and
//                throat, but not all the way: holes 1-6 bend on the draw, 7-10 on the blow; hole 3 by up to three
//                semitones, hole 2 two, 1, 4, 6 and 8 to 10 one or two, 5 and 7 only a little. A bend asked deeper
//                is held at that hole's limit (a quarter-tone short of the partner reed) and the score is told.
//                Bent notes are softer and breathier, and the player's tract rings at the bent pitch.
//   the player   pressure (vel), the mouth as two broad resonances, a throat vibrato (vib), and the hands cupped
//                round the harp (cup, 0 open to 1 closed: the "wah").
// Expression (v0.2, 2026-12-07: Colin heard v0.1 as well phrased but underdynamic, a little flat): the player's breath
//   over the note (breath: a pressure envelope, for swells, accents and fade-outs), a throat vibrato that grows in after the
//   note speaks (vibOn, seconds) at a rate that wanders a little (vibRate), the hands fluttering open and shut round the harp
//   (warble, 0..1, at warbleRate per second), the pitch wavering on bent notes, where the throat holds the bend (bendVib,
//   cents), the mouth shaking between two neighbouring holes (shake, alternations per second, with holes), and the small
//   unevenness of a real breath (drift, 0..1). Each is off unless asked, so earlier pieces sound as they did.
//   And with "version": "0.2", the reed's swing grows with the breath over a wide range above the threshold (in v0.1 it
//   jumped to full just above it, so twice the breath was only 3 dB louder), and the throat vibrato pulses the breath hard
//   enough to hear (in v0.1 it moved the level 0.3 dB). Both are choices, set by ear and measured, not measurements of a
//   harmonica (outtake harp 002).
// Not modelled: the coupled two-reed and vocal-tract dynamics that produce a bend (its range and its colour are
// imposed, from the measurements above); overblows; tongue-blocking.
// Event: {"t": 0, "src": "harp", "key": "A", "hole": 2, "dir": "draw", "len": 1, "vel": 0.6, "bend": [[t, cents], ...],
//         "cup": [[t, 0..1], ...], "vib": 0.3}; or "note": "E4" in place of hole and dir (the plain note, else a bend);
//         "holes": [1, 2, 3] for a chord, same direction. Expression: "breath": [[t, x], ...], "vibOn", "vibRate", "warble",
//         "warbleRate", "bendVib", "shake" (with "holes": [4, 5]), "drift".
const HARP_BLOW = ['C4', 'E4', 'G4', 'C5', 'E5', 'G5', 'C6', 'E6', 'G6', 'C7'];
const HARP_DRAW = ['D4', 'G4', 'B4', 'D5', 'F5', 'A5', 'B5', 'D6', 'F6', 'A6'];
const HARP_KEYS = { C: 0, Db: 1, D: 2, Eb: 3, E: 4, F: 5, 'F#': 6, G: -5, Ab: -4, A: -3, Bb: -2, B: -1 };
function _hMidi(n) { const m = /^([A-G])([#b]?)(-?\d)$/.exec(n); if (!m) return null; return 12 * (+m[3] + 1) + { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); }
function harpHole(key, hole, dir) {          // the sounding reed's pitch (midi), and how far it can be bent (cents, <= 0)
  const k = HARP_KEYS[key ?? 'C'] ?? 0, b = _hMidi(HARP_BLOW[hole - 1]) + k, d = _hMidi(HARP_DRAW[hole - 1]) + k;
  const me = dir === 'blow' ? b : d, other = dir === 'blow' ? d : b;
  const gap = (me - other) * 100;              // bends only when this reed is the higher one
  return { midi: me, floor: gap > 0 ? -Math.max(0, gap - 25) : 0 };
}
function harpFind(key, note) {                 // the hole and direction for a note: the plain note, else the gentlest bend
  const m = _hMidi(note); if (m === null) return null; let best = null;
  for (let h = 1; h <= 10; h++) for (const dir of ['blow', 'draw']) {
    const r = harpHole(key, h, dir), need = (m - r.midi) * 100;
    if (need === 0) return { hole: h, dir, cents: 0 };
    if (need < 0 && need >= r.floor - 0.5 && (!best || need > best.cents)) best = { hole: h, dir, cents: need };
  }
  return best;
}
function _harpRng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296 * 2 - 1; }; }
function _env2(pts, tt, dflt) { if (!Array.isArray(pts) || !pts.length) return dflt; const p = pts.filter(q => Array.isArray(q)).sort((a, b) => a[0] - b[0]);
  if (tt <= p[0][0]) return p[0][1]; if (tt >= p[p.length - 1][0]) return p[p.length - 1][1];
  for (let k = 1; k < p.length; k++) if (tt <= p[k][0]) { const [a, x] = p[k - 1], [b, y] = p[k]; return x + (y - x) * (tt - a) / ((b - a) || 1); } }

function harpInto(L, R, sr, t, o) {
  const key = o.key ?? 'C', warn = [];
  let reeds = [];
  if (o.note && !o.hole && !o.holes) {
    const f = harpFind(key, o.note); if (!f) return { ok: false, warn: [`no hole of a ${key} harp plays ${o.note}, plain or bent`] };
    reeds = [{ hole: f.hole, dir: f.dir, base: f.cents }];
  } else (o.holes || [o.hole ?? 4]).forEach(h => reeds.push({ hole: h, dir: o.dir ?? 'blow', base: 0 }));
  reeds = reeds.map(r => { const H = harpHole(key, r.hole, r.dir); return { ...r, midi: H.midi, floor: H.floor }; });
  const len = Math.max(0.05, +o.len || 0.5), vel = Math.max(0.05, Math.min(1, o.vel ?? 0.6)), g = o.gain ?? 1;
  const s0 = Math.round(t * sr), n = Math.min(L.length - s0, Math.round((len + 0.12) * sr)); if (n <= 0) return { ok: false, warn };
  const rnd = _harpRng((o.seed ?? 3) * 6151 + reeds[0].midi), draw = reeds[0].dir === 'draw';
  const pan = Math.max(-1, Math.min(1, +o.pan || 0)), gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4);
  const vib = Math.max(0, Math.min(1, +o.vib || 0)), d = 1.0;   // the plate's thickness: the unit of the reed's swing
  const st = reeds.map((r, k) => ({ ph: (rnd() + 1) / 2, ph2: (rnd() + 1) / 2, f: 0, prevU: 0 }));
  // the player's mouth: two broad resonances; the throat rings at a bent note's pitch; the cupped hands close a low-pass
  const bq = () => ({ b0: 0, b1: 0, b2: 0, a1: 0, a2: 0, x1: 0, x2: 0, y1: 0, y2: 0 });
  const setPeak = (q, F, Qf, gainDb) => { const w = 2 * Math.PI * Math.min(F, sr * 0.45) / sr, A = Math.pow(10, gainDb / 40), al = Math.sin(w) / (2 * Qf), a0 = 1 + al / A;
    q.b0 = (1 + al * A) / a0; q.b1 = -2 * Math.cos(w) / a0; q.b2 = (1 - al * A) / a0; q.a1 = -2 * Math.cos(w) / a0; q.a2 = (1 - al / A) / a0; };
  const setLP = (q, F, Qf) => { const w = 2 * Math.PI * Math.min(F, sr * 0.45) / sr, al = Math.sin(w) / (2 * Qf), c = Math.cos(w), a0 = 1 + al;
    q.b0 = (1 - c) / 2 / a0; q.b1 = (1 - c) / a0; q.b2 = (1 - c) / 2 / a0; q.a1 = -2 * c / a0; q.a2 = (1 - al) / a0; };
  const run = (q, x) => { const y = q.b0 * x + q.b1 * q.x1 + q.b2 * q.x2 - q.a1 * q.y1 - q.a2 * q.y2; q.x2 = q.x1; q.x1 = x; q.y2 = q.y1; q.y1 = y; return y; };
  const m1 = bq(), m2 = bq(), thr = bq(), cupF = bq(); setPeak(m1, 700, 1.2, 4); setPeak(m2, 2300, 1.5, 3);
  const v2 = o.version === '0.2', thresh = 0.12, Pmax = vel;              // pressure, as a fraction of a strong breath; the reed speaks above thresh
  const attack = draw ? 0.045 : 0.03;           // draw reeds speak a little later (they open away from the player)
  let deepest = 0, hp = 0, hpx = 0, acc = 0;
  // expression (all off unless asked): vibrato onset and wandering rate, the hands' flutter, the bend's waver, the shake, breath drift
  const vibOn = +o.vibOn || 0, vibRate = +o.vibRate || 5.6, warble = Math.max(0, Math.min(1, +o.warble || 0)), wRate = +o.warbleRate || 5.0;
  const bendVib = +o.bendVib || 0, shake = +o.shake || 0, drift = Math.max(0, Math.min(1, +o.drift || 0)), wander = vibOn > 0 || o.vibRate !== undefined;
  const rx = _harpRng((o.seed ?? 3) * 7919 + 17), dph = [rx() * 6.283, rx() * 6.283, rx() * 6.283, rx() * 6.283];   // its own generator: the breath noise's stays as it was
  let vph = 0, wph = 0;
  for (let i = 0; i < n; i++) {
    const tt = i / sr;
    // the throat vibrato: as before from the start, or growing in after vibOn; its rate wanders a little when asked for
    const vr = wander ? vibRate * (1 + 0.04 * Math.sin(0.7 * tt + dph[0]) + 0.03 * Math.sin(1.9 * tt + dph[1])) : 5.6;
    vph += 2 * Math.PI * vr / sr; const vs = Math.sin(wander ? vph : 2 * Math.PI * 5.6 * tt);
    const vdep = vib * (vibOn > 0 ? Math.max(0, Math.min(1, (tt - vibOn) / 0.3)) : 1);
    const br = Math.max(0, _env2(o.breath, tt, 1)), dr = drift ? 1 + 0.06 * drift * (Math.sin(2.1 * tt + dph[2]) * 0.6 + Math.sin(3.7 * tt + dph[3]) * 0.4) : 1;
    const P = Pmax * br * dr * (tt < len ? Math.min(1, tt / 0.02) : Math.max(0, 1 - (tt - len) / 0.06)) * (1 + (v2 ? 0.38 : 0.12) * vdep * vs);
    let bendC = Math.min(0, _env2(o.bend, tt, 0));
    const benty = reeds[0].floor ? Math.min(1, (reeds[0].base + bendC) / reeds[0].floor * 3) : 0;   // how far into a bend this note sits
    if (bendVib && benty > 0) bendC -= bendVib * Math.max(0, Math.min(1, (tt - vibOn) / 0.3)) * benty * (0.5 + 0.5 * vs);   // the throat lets the bend breathe
    wph += 2 * Math.PI * wRate * (1 + 0.05 * Math.sin(1.3 * tt + dph[1])) / sr;
    const flutter = warble ? warble * 0.8 * (0.5 - 0.5 * Math.cos(wph)) * Math.min(1, tt / 0.15) : 0;
    const cup = Math.max(0, Math.min(1, _env2(o.cup, tt, 0) + flutter));
    if ((i & 31) === 0) {
      setLP(cupF, 8000 * Math.pow(600 / 8000, cup), 0.7 + 1.6 * cup);
      const depth = reeds[0].floor ? Math.min(1, (reeds[0].base + bendC) / reeds[0].floor) : 0;
      setPeak(thr, 440 * Math.pow(2, (reeds[0].midi - 69 + (Math.max(reeds[0].floor, reeds[0].base + bendC)) / 100) / 12), 4, 9 * Math.max(0, depth));
    }
    let U = 0;
    for (let k = 0; k < reeds.length; k++) {
      const r = reeds[k], s = st[k];
      const want = r.base + bendC, c = Math.max(r.floor, want);
      if (want < r.floor - 1) deepest = Math.min(deepest, want - r.floor);
      const depth = r.floor ? Math.min(1, c / r.floor) : 0;             // 0 plain, 1 at the bend's limit
      const f = 440 * Math.pow(2, (r.midi - 69 + c / 100) / 12) * (1 + 0.0006 * vdep * vs);
      s.ph += f / sr; if (s.ph >= 1) s.ph -= 1; s.ph2 += 6.27 * f / sr; if (s.ph2 >= 1) s.ph2 -= 1;
      // the swing: grows from rest once the pressure is over threshold, then holds; smaller when bent
      const on = P > thresh ? Math.min(1, (1 - Math.exp(-tt / attack)) * Math.min(1, (P - thresh) / 0.1)) : Math.max(0, 1 - (thresh - P) * 30);
      const grow = v2 ? 0.3 + 0.7 * Math.min(1, Math.max(0, P - thresh) / 0.75) : 1;   // v0.2: the swing grows with the breath
      const A = 3.2 * on * grow * (1 - 0.35 * depth), x = A * Math.sin(2 * Math.PI * s.ph) + 0.06 * A * Math.sin(2 * Math.PI * s.ph2) + (draw ? -1.5 : 1.5) * on;   // the resting place shifts 1-2 mm downstream (Cottingham): the two puffs a cycle are unequal
      const open = 0.04 + Math.max(0, Math.abs(x) - d / 2);              // a little leak round the reed, then the slot opens
      const sw = shake && reeds.length > 1 ? Math.max(0.04, Math.min(1, 0.5 + 0.9 * Math.sin(2 * Math.PI * shake * tt + k * Math.PI))) : 1;   // the mouth moving between holes
      U += sw * open * Math.sqrt(Math.max(0, P)) * (1 + 0.18 * depth * rnd());  // bent notes are breathier
    }
    const dU = (U - acc) * sr / 1000; acc = U;                           // the sound is the rate of change of the flow
    let y = dU;
    hp = 0.995 * (hp + y - hpx); hpx = y; y = hp;                        // no DC through a mouth and a pair of hands
    y = run(m1, y); y = run(m2, y); y = run(thr, y); y = run(cupF, y);
    const out = (draw ? -1 : 1) * y * 0.0154 * g;
    L[s0 + i] += out * gl; R[s0 + i] += out * gr;
  }
  if (deepest < -1) warn.push(`a bend ${Math.round(-deepest)} cents past hole ${reeds[0].hole}'s ${reeds[0].dir} limit was held at the limit`);
  return { ok: true, warn, holes: reeds.map(r => `${r.hole} ${r.dir}`) };
}
if (typeof module !== 'undefined') module.exports = { harpInto, harpHole, harpFind, HARP_BLOW, HARP_DRAW, HARP_KEYS };
