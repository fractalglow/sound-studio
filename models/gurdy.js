// Affinity Time Sound Studio: the hurdy-gurdy, v0.1. A physical model.
// A hurdy-gurdy is a box of strings that a rosined wheel, turned by a crank, bows continuously. Because the wheel
// never stops, the sound holds; because it is friction, it is never quite still: the rosin grips the string, the
// string slips, is gripped again, hundreds of times a second (Helmholtz motion), and the grain of the rosin and the
// wobble of a hand-turned wheel are in every tone.
//
// What is modelled:
//   each string     a digital waveguide (velocity waves, round trips on the two sides of the wheel), with a lossy,
//                   low-passing reflection at the bridge and a rigid one at the nut or tangent
//   the wheel       a friction junction where it touches the string (after McIntyre, Schumacher and Woodhouse, and
//                   Smith's bowed string): it sticks while the string moves with it and slips when the string's
//                   velocity differs too much; how readily is set by the pressure. Wheel speed is the bow velocity:
//                   the crank's speed, with the slight once-a-turn wobble of a wheel not perfectly round, and a
//                   little rosin noise
//   the keys        tangents that stop the two melody strings (chanterelles, tuned a hair apart) at a shorter length;
//                   each key change knocks the string, which is part of the instrument's articulation
//   the drones      unstopped strings: in G/C tuning, mouche G3, petit bourdon C3, gros bourdon G2
//   the trompette   a drone (C4) over the chien, a loose bridge held down by the string's angle (the tirant). When
//                   the player accelerates the crank (a "coup"), the string's force overcomes the hold, the foot of
//                   the bridge lifts and slaps the soundboard every cycle: the buzz. Modelled as a light mass on a
//                   spring that can only push up off the board and bounces when it comes back down
//   the body        a handful of resonances of the soundbox, plus some direct sound
// Simplifications, kept honest: the chien's buzz does not feed back into the string; strings do not excite each
// other; the wheel touches every string at the same fraction of its length.
//
// In a score: {"t": 0, "src": "gurdy", "len": 20, "bpm": 100, "notes": "G4:1 A4:1 B4:2 ...", "coups": "x . x .",
//   "drones": ["gros", "petit", "trompette"], "speed": 1, "vel": 0.8}. "r" in the notes is the open string (no key).
//   coups: a pattern repeated through the piece, one symbol per beat by default ("coup_every": 0.5 for eighths);
//   x is a coup, X a stronger one, . none. "tirant" sets how hard the chien is to lift (speed at which it buzzes).

const GURDY_TUNINGS = {
  'G/C': { chanter: 'G4', mouche: 'G3', petit: 'C3', gros: 'G2', trompette: 'C4' },
  'D/G': { chanter: 'D4', mouche: 'D3', petit: 'G2', gros: 'D2', trompette: 'G3' },
};
// Outtake gurdy 007: with these resonances at Q 6 to 12, the first study's A4 (440 Hz, beside the 430 Hz mode) stood
// 6 to 7 dB above its neighbours: a hot note. A wooden box's modes are more damped than that. Now Q 3 to 5.
const _G_BODY = [[290, 4, 1.0], [430, 4.5, 0.75], [690, 5, 0.7], [1050, 5, 0.55], [1700, 4, 0.45], [2800, 3, 0.3]];

function _gHz(note) { const m = /^([A-G])([#b]?)(-?\d)$/.exec(note); if (!m) return null;
  const pc = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  return 440 * Math.pow(2, (12 * (+m[3] + 1) + pc - 69) / 12); }

class _GString {
  constructor(sr, fOpen, beta, opts = {}) {
    this.sr = sr; this.beta = beta; this.fOpen = fOpen;
    const maxLen = Math.ceil(sr / Math.min(fOpen, 60)) + 8;
    this.nb = new Float32Array(maxLen); this.nn = new Float32Array(maxLen); this.w = 0; this.size = maxLen;
    this.p = opts.pole ?? 0.55; this.g = opts.loss ?? 0.965; this.z = 0;       // bridge reflection: one-pole lowpass
    this.slope = 5 - 4 * (opts.pressure ?? 0.5);
    this.setF(fOpen); this.kick = 0;
  }
  setF(f) {                                         // loop delay = period minus the reflection filter's phase delay
    const w = 2 * Math.PI * f / this.sr, fd = Math.atan2(this.p * Math.sin(w), 1 - this.p * Math.cos(w)) / w;
    // +0.19 samples: measured, not derived. Bowed, the loop sounded sharp by a constant 0.19 samples (1.5 cents at G3,
    // 6 at G5): the friction junction shortens the period slightly. Outtake gurdy 002.
    const N = Math.max(4, this.sr / f - fd + 0.19);
    this.Lb = N * this.beta; this.Ln = N * (1 - this.beta); this.f = f;
  }
  read(buf, L) { let r = this.w - L; while (r < 0) r += this.size; const i = Math.floor(r), fr = r - i;
    return buf[i % this.size] * (1 - fr) + buf[(i + 1) % this.size] * fr; }
  tick(vb) {
    const bOut = this.read(this.nb, this.Lb), nOut = this.read(this.nn, this.Ln);
    this.z = this.g * (1 - this.p) * bOut + this.p * this.z;
    const bRefl = -this.z, nRefl = -nOut + this.kick; this.kick = 0;
    const dv = vb - (bRefl + nRefl);
    let s = Math.abs(dv * this.slope) + 0.75; s = Math.pow(s, -4); if (s > 1) s = 1;   // stick (1) .. slip
    const nv = dv * s;
    this.nn[this.w] = bRefl + nv; this.nb[this.w] = nRefl + nv;
    this.w = (this.w + 1) % this.size;
    return bOut;                                    // the wave arriving at the bridge: what drives the body
  }
}

function _bp(sr, f, q) {                            // RBJ band-pass, peak gain 1
  const w = 2 * Math.PI * f / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al;
  return { b0: al / a0, b2: -al / a0, a1: 2 * Math.cos(w) / a0, a2: -(1 - al) / a0, x1: 0, x2: 0, y1: 0, y2: 0 };
}
function _bpTick(r, x) { const y = r.b0 * x + r.b2 * r.x2 + r.a1 * r.y1 + r.a2 * r.y2; r.x2 = r.x1; r.x1 = x; r.y2 = r.y1; r.y1 = y; return y; }

function _gParseNotes(notes, bpm) {
  const beat = 60 / (+bpm || 90), out = []; let u = 0;
  for (const tok of String(notes || '').trim().split(/\s+/).filter(Boolean)) {
    const [n, d] = tok.split(':'); const dur = (+d || 1) * beat;
    out.push({ t: u, note: n, dur }); u += dur;
  }
  return out;
}

// Render a performance into L, R starting at time t. Returns info about what was played.
function gurdyInto(L, R, sr, t, o) {
  const tun = { ...(GURDY_TUNINGS[o.tuning] || GURDY_TUNINGS['G/C']), ...(o.strings || {}) };
  const len = Math.max(0.5, +o.len || 4), s0 = Math.round(t * sr);
  const n = Math.min(L.length - s0, Math.round((len + 0.6) * sr)); if (n <= 0) return null;
  // Outtake gurdy 001: with the wheel at 0.09 of the string from the bridge and pressure 0.5, the melody strings sounded
  // an octave high (even harmonics only): too little force for a bow so near the bridge (Schelleng's minimum force
  // grows as the bow nears the bridge), so the string slips twice a period. A sweep found steady Helmholtz motion
  // at 0.11 and 0.9 across G2 to G5 and bow speeds 0.12 to 0.3 (except G5 at the fastest).
  const beta = o.beta ?? 0.11, pressure = o.pressure ?? 0.9, rnd = (() => { let s = (o.seed ?? 7) * 7919 + 1; return () => (s = s * 16807 % 2147483647) / 2147483647 * 2 - 1; })();
  const tuneK = Math.pow(2, (+o.cents || 0) / 1200);              // the whole instrument tuned up or down by "cents"
  const fCh = _gHz(tun.chanter) * tuneK;
  const drones = (o.drones ?? ['gros', 'petit', 'trompette']).filter(d => tun[d] && _gHz(tun[d]));
  const strings = [];
  if (o.melody !== false) [-1, 1].forEach(sgn => strings.push({ role: 'chanter', s: new _GString(sr, fCh * Math.pow(2, sgn * (o.chanter_spread ?? 1.5) / 2400), beta, { pressure, loss: 0.97 }), gain: 1.0, detune: sgn * (o.chanter_spread ?? 1.5) / 2 }));
  drones.forEach(d => strings.push({ role: d, s: new _GString(sr, _gHz(tun[d]) * tuneK, beta, { pressure, loss: d === 'gros' ? 0.975 : 0.97 }), gain: { gros: 0.55, petit: 0.6, mouche: 0.55, trompette: 0.7 }[d] * (o.drone_level ?? 1) }));
  // melody: key changes; a repeated note is articulated by releasing the key for 25 ms
  const mel = _gParseNotes(o.notes, o.bpm), keys = [];
  mel.forEach((m, i) => {
    const prev = mel[i - 1];
    if (prev && prev.note === m.note && m.note !== 'r') keys.push({ t: m.t, f: fCh });
    const f = m.note === 'r' || m.note === 'R' ? fCh : _gHz(m.note) * tuneK;
    keys.push({ t: m.t + (prev && prev.note === m.note ? 0.025 : 0), f: f && f >= fCh * 0.999 ? f : fCh, below: f && f < fCh * 0.999 });
  });
  const below = keys.filter(k => k.below).length;
  // the crank: speed, wobble, coups
  const beat = 60 / (+o.bpm || 90), every = (o.coup_every ?? 1) * beat, pat = String(o.coups || '').trim().split(/\s+/).filter(Boolean);
  const coups = [];
  if (pat.length) for (let k = 0, u = (o.coup_from ?? 0) * beat; u < len - 0.2; k++, u += every) { const c = pat[k % pat.length]; if (c === 'x' || c === 'X') coups.push({ t: u, a: (o.coup_strength ?? 0.5) * (c === 'X' ? 1.5 : 1) }); }
  const speed0 = o.speed ?? 1, wob = o.wobble ?? 0.03, rev = o.crank_hz ?? 1.1, vmax = 0.2 * (o.vel ?? 0.8);
  const crank = tt => {
    let sp = speed0 * Math.min(1, tt / 0.35) * (tt > len ? Math.max(0, 1 - (tt - len) / 0.4) : 1);
    for (const c of coups) { const d = tt - c.t; if (d >= 0 && d < 0.4) sp += c.a * speed0 * (d < 0.03 ? d / 0.03 : Math.exp(-(d - 0.03) / 0.09)); }
    return sp * (1 + wob * Math.sin(2 * Math.PI * rev * tt));
  };
  // the chien: reference amplitude of the trompette at nominal speed, found by bowing a copy first
  const tr = strings.find(x => x.role === 'trompette'); let Aref = 0;
  if (tr) { const probe = new _GString(sr, tr.s.f, beta, { pressure, loss: 0.97 }); let pk = 0;
    for (let i = 0; i < Math.round(0.6 * sr); i++) { const y = probe.tick(vmax * speed0 * (1 + wob) * Math.min(1, i / sr / 0.1)); if (i > 0.3 * sr) pk = Math.max(pk, Math.max(0, y)); }
    Aref = pk; }
  // the chien, in units where the string's force at nominal speed is 1: it is held down until the force passes the
  // tirant; above that the excess lifts the foot against a stiff spring; when the force falls away it drops back
  // and strikes the board (restitution 0.3). A drop too slow to matter comes to rest.
  const tirant = o.tirant ?? 1.25, w0 = 2 * Math.PI * 700, zeta = 0.15, dt = 1 / sr;
  let cy = 0, cv = 0; const chienRes = _bp(sr, 2300, 2.5), chienRes2 = _bp(sr, 4100, 3);
  const body = _G_BODY.map(([f, q, g]) => ({ r: _bp(sr, f, q), g }));
  const pan = o.pan ?? 0, gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4);
  const out = 0.11 * (o.vel ?? 0.8) / 0.2 * (o.gain ?? 1);
  let ki = 0, impacts = 0;
  for (let i = 0; i < n; i++) {
    const tt = i / sr;
    while (ki < keys.length && keys[ki].t <= tt) {                 // a key: the tangent stops the chanterelles
      for (const st of strings) if (st.role === 'chanter') { st.s.setF(keys[ki].f * Math.pow(2, st.detune / 1200)); st.s.kick = 0.25 * vmax * (rnd() > 0 ? 1 : -1); }
      ki++;
    }
    const vb0 = vmax * crank(tt);
    let mix = 0, trOut = 0;
    for (const st of strings) {
      const vb = vb0 * (1 + 0.012 * rnd());                       // the grain of the rosin
      const y = st.s.tick(vb); mix += y * st.gain; if (st === tr) trOut = y;
    }
    let b = 0;
    if (tr && Aref) {
      const d = Math.max(0, trOut / Aref - tirant);                   // how far the string pulls past the hold
      if (cy <= 0 && d <= 0 && cv <= 0) { cy = 0; cv = 0; }
      else {
        cv += (w0 * w0 * (d - cy) - 2 * zeta * w0 * cv) * dt; cy += cv * dt;
        if (cy < 0) { const imp = -cv / w0; cy = 0; cv = imp > 0.002 ? 0.3 * imp * w0 : 0; if (imp > 0.002) { impacts++; b = imp; } }
      }
    }
    const chien = b ? _bpTick(chienRes, b) + 0.6 * _bpTick(chienRes2, b) : _bpTick(chienRes, 0) + 0.6 * _bpTick(chienRes2, 0);
    let y = 0.35 * mix; for (const m of body) y += m.g * _bpTick(m.r, mix);
    y = (y + chien * 72 * (o.buzz ?? 1)) * out;          // x8 after the first calibration (gurdy 003), x1.5 after damping the body (gurdy 007)
    const fade = i > n - 256 ? (n - i) / 256 : 1;
    L[s0 + i] += y * gl * fade; R[s0 + i] += y * gr * fade;
  }
  return { keys: keys.length, below, coups: coups.length, impacts, Aref };
}

if (typeof module !== 'undefined') module.exports = { gurdyInto, GURDY_TUNINGS, _GString };
