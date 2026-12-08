// Affinity Time Sound Studio: the cello, v0.1. A physical model.
// A cello is a bowed string over a wooden box. The bow's hair, rosined, grips the string and drags it aside until the
// string's pull wins and it slips back, then grips again: once per period (Helmholtz motion). Unlike the hurdy-gurdy's
// wheel, the bow has a length: it starts, travels, stops and turns. Each stroke has an attack, where the string is
// caught before it settles into its motion, a sustain the player shapes with speed, and a turn. A left hand stops the
// string and slides between notes when they are slurred, and rocks the finger to make vibrato.
//
// What is modelled:
//   the string     the hurdy-gurdy's bowed waveguide (_GString: velocity waves on the two sides of the bow, a lossy
//                  low-passing bridge, a friction junction after McIntyre, Schumacher and Woodhouse), retuned per note
//   the bow        a velocity and a force over time, per stroke: a rise to speed (the attack), a sustain with an
//                  optional swell, a slowing before the turn; strokes alternate down and up; a rest lifts the bow
//   the left hand  a stopped length per note; a slur glides there over 30 ms without a new stroke ("~" after a note);
//                  vibrato begins a little after the note settles, about 5 per second, depth in cents
//   the body       resonances of a cello's box (the air mode near 100 Hz, the main wood modes near 180 and 215 Hz,
//                  more above, and the bridge hill near 2 kHz), damped like wood (Q 3 to 6: outtake gurdy 007's lesson),
//                  plus some direct sound from the string
// Simplifications, kept honest: one string sounds at a time (no chords, no sympathetic strings); the string's own
// stiffness is left out; the bow's width and its torsional motion are left out.
//
// In a score: {"t": 0, "src": "cello", "bpm": 60, "notes": "C3:2 D3:1~ E3:1 G3:4 r:1", "vel": 0.7, "vib": 14,
//   "beta": 0.13, "pressure": 0.85, "swell": 0.3}. "~" slurs into the next note; "r" is a rest (bow lifted).

const _CEL = typeof _GString !== 'undefined' ? { _GString } : require('./gurdy.js');
const _C_BODY = [[100, 5, 0.7], [180, 5, 1.0], [215, 5, 0.85], [290, 4.5, 0.6], [410, 4.5, 0.5], [560, 4, 0.45],
  [780, 4, 0.4], [1080, 4, 0.35], [2000, 2.5, 0.5], [3100, 3, 0.2]];

function _cHz(note) { const m = /^([A-G])([#b]?)(-?\d)$/.exec(note); if (!m) return null;
  const pc = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  return 440 * Math.pow(2, (12 * (+m[3] + 1) + pc - 69) / 12); }
function _cBP(sr, f, q) { const w = 2 * Math.PI * f / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al;
  return { b0: al / a0, b2: -al / a0, a1: 2 * Math.cos(w) / a0, a2: -(1 - al) / a0, x1: 0, x2: 0, y1: 0, y2: 0 }; }
function _cBPt(r, x) { const y = r.b0 * x + r.b2 * r.x2 + r.a1 * r.y1 + r.a2 * r.y2; r.x2 = r.x1; r.x1 = x; r.y2 = r.y1; r.y1 = y; return y; }

function _cParse(notes, bpm) {
  const beat = 60 / (+bpm || 60), out = []; let u = 0;
  for (let tok of String(notes || '').trim().split(/\s+/).filter(Boolean)) {
    const slur = tok.endsWith('~'); if (slur) tok = tok.slice(0, -1);
    const [n, d] = tok.split(':'); const dur = (+d || 1) * beat;
    out.push({ t: u, note: n, dur, slur, rest: /^r$/i.test(n) }); u += dur;
  }
  return out;
}

function celloInto(L, R, sr, t, o) {
  const seq = _cParse(o.notes, o.bpm); if (!seq.length) return null;
  const total = seq[seq.length - 1].t + seq[seq.length - 1].dur, s0 = Math.round(t * sr);
  const n = Math.min(L.length - s0, Math.round((total + 1.2) * sr)); if (n <= 0) return null;
  const tuneK = Math.pow(2, (+o.cents || 0) / 1200), beta = o.beta ?? 0.13, pressure = o.pressure ?? 0.85;
  const S = new _CEL._GString(sr, 60, beta, { pressure, loss: o.loss ?? 0.975 });
  const rnd = (() => { let s = (o.seed ?? 11) * 7919 + 1; return () => (s = s * 16807 % 2147483647) / 2147483647 * 2 - 1; })();
  // strokes: a run of slurred notes is one stroke; a rest ends one
  const strokes = []; let cur = null, dir = 1;
  seq.forEach((m, i) => {
    if (m.rest) { cur = null; return; }
    if (!cur) { cur = { t0: m.t, t1: m.t + m.dur, dir, notes: [] }; strokes.push(cur); dir = -dir; }
    cur.notes.push(m); cur.t1 = m.t + m.dur;
    if (!m.slur) cur = null;
  });
  const vmax = 0.2 * (o.vel ?? 0.7), att = o.attack ?? 0.09, turn = 0.06, swell = o.swell ?? 0.25;
  const bowV = tt => {                                            // signed bow velocity at time tt
    for (const s of strokes) {
      if (tt < s.t0 || tt > s.t1 + 0.002) continue;
      const a = tt - s.t0, b = s.t1 - tt, D = s.t1 - s.t0;
      let e = a < att ? 0.5 - 0.5 * Math.cos(Math.PI * a / att) : 1;
      if (D > 0.6) e *= 1 + swell * Math.sin(Math.PI * Math.min(1, a / D));          // a breath within the stroke
      if (b < turn) e *= Math.max(0, b / turn);                                       // slowing to turn the bow
      return s.dir * vmax * e;
    }
    return 0;
  };
  // pitch targets: per note, with a 30 ms glide on a slur and vibrato after the note settles
  const vibDepth = (o.vib ?? 14) / 1200, vibRate = o.vib_rate ?? 5.3;
  const fAt = tt => {
    let k = 0; while (k + 1 < seq.length && seq[k + 1].t <= tt) k++;
    let m = seq[k]; if (m.rest) { let j = k; while (j > 0 && seq[j].rest) j--; m = seq[j]; }
    let f = _cHz(m.note) * tuneK; const into = tt - m.t;
    const prev = seq[k - 1];
    if (prev && prev.slur && !prev.rest && into < 0.03) { const fp = _cHz(prev.note) * tuneK; f = fp * Math.pow(f / fp, into / 0.03); }
    const v = Math.min(1, Math.max(0, (into - 0.18) / 0.35));
    return f * Math.pow(2, vibDepth * v * Math.sin(2 * Math.PI * vibRate * tt + 0.7 * Math.sin(0.9 * tt)));
  };
  const body = _C_BODY.map(([f, q, g]) => ({ r: _cBP(sr, f, q), g }));
  const pan = o.pan ?? 0, gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4);
  const out = 0.1 * (o.gain ?? 1);
  let peak = 0, lastDir = 0;
  S.setF(fAt(0));
  for (let i = 0; i < n; i++) {
    const tt = i / sr;
    if ((i & 31) === 0 && tt <= total + 0.05) S.setF(fAt(tt));
    const vb0 = bowV(tt), dNow = Math.sign(vb0);
    if (dNow && dNow !== lastDir && lastDir) S.kick = 0.15 * vmax * dNow;   // the bow's change of direction is heard
    if (dNow) lastDir = dNow;
    const y0 = S.tick(vb0 ? vb0 * (1 + 0.01 * rnd()) : 0);
    let y = 0.3 * y0; for (const m of body) y += m.g * _cBPt(m.r, y0);
    y *= out; const fade = i > n - 256 ? (n - i) / 256 : 1;
    L[s0 + i] += y * gl * fade; R[s0 + i] += y * gr * fade; if (Math.abs(y) > peak) peak = Math.abs(y);
  }
  return { strokes: strokes.length, notes: seq.filter(m => !m.rest).length, peak };
}

if (typeof module !== 'undefined') module.exports = { celloInto, _cHz };
