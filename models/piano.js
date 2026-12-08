// Affinity Time Sound Studio: the piano, v0.1. A physical model.
// A felt hammer thrown at one, two or three steel strings, which ring through a bridge into a soundboard.
//
// What is modelled:
//   the strings    stiff strings, as their modes: each partial n sounds at n f0 sqrt(1 + B n^2), sharper the higher,
//                  because steel resists bending (inharmonicity, B from about 0.0002 in the bass to 0.03 at the top).
//                  Each mode loses energy at its own rate (faster the higher it is).
//   unisons        most notes have three strings, the low ones two, the lowest one; tuned a fraction of a cent apart
//                  and coupled where they all press on the bridge. Their partials move together at first and lose
//                  energy fast into the soundboard (the prompt sound); the mistuning slowly turns them against each
//                  other, which the bridge hardly feels, and that part rings on (the aftersound): Weinreich's double
//                  decay, here because the coupling is in the equations, not drawn on afterwards.
//   the hammer     a mass with felt: force = K x^p while the felt is compressed (x), p from 2.3 (bass) to 3 (treble).
//                  Felt hardens as it is squeezed, so a harder blow is brighter as well as louder. The contact is
//                  solved sample by sample against the strings' own motion at the striking point (about 1/8 of the
//                  length, which nearly removes the 8th partial).
//   dampers        felt pads that stop a string when its key is let go, unless the sustain pedal is down; the top
//                  notes (from F#6) have none and always ring.
//   the soundboard a few broad resonances and a roll-off below 60 Hz, fed by the force the strings put on the
//                  bridge, plus the knock of the hammer itself.
// Simplifications: one plane of vibration per string; strings of different notes do not set each other ringing
// (no sympathetic resonance yet); the soundboard is a filter, not a plate; the hammer's felt has no hysteresis.
//
// In a score: {"t": 0, "src": "piano", "note": "C4", "vel": 0.6, "len": 1.5}; "chord": "Am" plays its tones;
// a phrase with "inst": "piano" plays its notes; "pedal": [[0, 4.5], [5, 9]] at the score's top level holds the
// dampers off between those times.

function _pMidi(note) { const m = /^([A-G])([#b]?)(-?\d)$/.exec(note); if (!m) return null;
  return 12 * (+m[3] + 1) + { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); }

function pianoParams(midi) {                     // one key's physical parameters, by register
  const f1 = 440 * Math.pow(2, (midi - 69) / 12);
  const B = midi <= 36 ? 2e-4 : Math.pow(10, Math.log10(2e-4) + (midi - 36) * 0.0302);
  const f0 = f1 / Math.sqrt(1 + B);               // so that the first partial is in tune
  const strings = midi < 31 ? 1 : midi < 46 ? 2 : 3;
  const u = Math.max(0, Math.min(1, (midi - 21) / 87));
  const Mh = (11 - 4.5 * u) * 1e-3;               // hammer mass, kg
  const p = 2.3 + 0.7 * u;                        // felt exponent
  const K = Math.pow(10, 8.6 + 3.0 * u);          // felt stiffness, N / m^p
  const L = Math.max(0.05, Math.min(2.0, 0.62 * Math.pow(2, (60 - midi) / 12 * 0.86)));
  const T = 750, mu = T / Math.pow(2 * L * f0, 2), Ms = mu * L;
  const alpha = 0.122 - 0.03 * u;                 // striking point, fraction of length
  // aftersound T60 of the fundamental: 60 s at A0, 24 s at C4, 8 s at C8 (higher partials lose more, below).
  // Outtake piano 001: first set at 32 s halving every 15 semitones, every note died about four times too fast
  // (C4 down 60 dB in a second, C7 silent in 0.2 s).
  const free60 = 60 * Math.pow(0.5, (midi - 21) / 30);
  return { midi, f1, f0, B, strings, Mh, p, K, L, T, mu, Ms, alpha, free60, damped: midi < 90 };
}

function _pRng(seed) { let s = (seed >>> 0) % 2147483646 + 1; return () => (s = s * 16807 % 2147483647) / 2147483647 * 2 - 1; }

// Render one note into L, R from time t. o: {note|midi, vel 0..1, len (key held, s), pan, pedal_until (s from onset,
// optional: when the dampers may fall), seed}. Returns facts about the strike.
function pianoInto(L, R, sr, t, o) {
  const midi = o.midi ?? _pMidi(o.note); if (midi == null || midi < 21 || midi > 108) return null;
  const P = pianoParams(midi), dt = 1 / sr, rnd = _pRng((o.seed ?? 3) * 131 + midi);
  const vh0 = 0.4 * Math.pow(12.5, Math.max(0, Math.min(1, o.vel ?? 0.6)));   // hammer speed, 0.4 (pp) to 5 m/s (ff)
  const NS = o.strings ?? P.strings, cents = NS === 1 ? [0] : NS === 2 ? [-0.35, 0.35] : [-0.5, 0.05, 0.45];
  // honky-tonk (2026-12-07): "mistune" pulls a key's unison strings apart by about that many cents, each key a little
  // differently, as on a saloon upright nobody tunes; "felt" > 1 hardens the hammers (worn or tacked felt). Both 0/1 by
  // default, so every piece made before sounds as it did.
  const mis = Math.max(0, +o.mistune || 0), HT = NS === 1 ? [0] : NS === 2 ? [-0.55, 0.55] : [-0.6, 0.12, 0.7];
  const keyVar = 0.7 + 0.6 * Math.abs(Math.sin(midi * 12.9898) * 43758.5453 % 1);
  const det = cents.map((c, j) => c + 0.15 * rnd() + mis * HT[j] * keyVar);   // tuning a hair apart, a little differently on every key
  // modes: up to 0.42 of the sample rate, at most 48
  const modes = [];
  for (let n = 1; n <= 48; n++) {
    const fn = n * P.f0 * Math.sqrt(1 + P.B * n * n); if (fn > 0.42 * sr) break;
    const phi = Math.sin(n * Math.PI * P.alpha);
    const sigma = 6.91 / P.free60 + 3e-7 * fn * fn;                             // free (aftersound) loss of this mode
    const wl = det.map(c => { const th = 2 * Math.PI * fn * Math.pow(2, c / 1200) / sr; return 2 * Math.sin(th / 2) / dt; });   // corrected for the integrator
    modes.push({ n, fn, phi, sigma, w2: wl.map(w => w * w), q: new Float64Array(NS), v: new Float64Array(NS), live: true, pk: 0 });
  }
  const M = P.Ms / 2;                             // modal mass of each mode of each string
  const cpl = 2.2 * 6.91 / P.free60;             // bridge coupling: the in-step motion loses this much more (s^-1)
  const s0 = Math.round(t * sr), maxN = L.length - s0; if (maxN <= 0) return null;
  const hold = Math.max(0.02, +o.len || 1), dampAt = P.damped ? Math.max(hold, o.pedal_until ?? 0) : Infinity;
  const dampS = 45;                               // felt on the strings: T60 about 0.15 s
  // the hammer: starts touching, moving at vh0 toward the strings
  let yh = 0, vh = vh0, contact = true, contactEnd = 0, fPeak = 0, knock = 0;
  const pan = o.pan ?? Math.max(-0.6, Math.min(0.6, (midi - 64) / 50)), gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4);
  // soundboard: roll-off below 60 Hz, a few broad resonances, a gentle top
  const sb = [[105, 2.5, 0.6], [190, 3, 0.5], [320, 3, 0.45], [520, 3, 0.35], [900, 2.5, 0.25], [2200, 2, 0.15]].map(([f, q, g]) => ({ ..._pBP(sr, f, q), g }));
  const hp = _pHP(sr, 60);
  let lp = 0, peakOut = 0, energy0 = 0, quiet = 0, n = 0;
  const gain = (o.gain ?? 1) * 0.063 / Math.sqrt(NS);     // x14 after the first piece came out near -50 dBFS (piano 004)
  for (n = 0; n < maxN; n++) {
    const tt = n * dt;
    const damping = tt > dampAt ? dampS * Math.min(1, (tt - dampAt) / 0.04) : 0;
    // hammer force on each string from felt compression
    let F = 0;
    if (contact) {
      let ys = 0; for (const m of modes) { let s = 0; for (let j = 0; j < NS; j++) s += m.q[j]; ys += m.phi * s / NS; }
      const x = yh - ys; F = x > 0 ? P.K * (+o.felt || 1) * Math.pow(x, P.p) : 0;
      vh += -F * dt / P.Mh; yh += vh * dt;
      if (F > fPeak) fPeak = F;
      if (x <= 0 && vh < 0 && tt > 0.0002) { contact = false; contactEnd = tt; }
      knock = F;
    } else knock = 0;
    let force = 0, alive = 0;
    for (const m of modes) {
      if (!m.live) continue;
      const fj = F / NS * m.phi / M, sg = 2 * (m.sigma + damping);
      let sv = 0; for (let j = 0; j < NS; j++) sv += m.v[j];
      let e = 0;
      for (let j = 0; j < NS; j++) {
        m.v[j] += dt * (-m.w2[j] * m.q[j] - sg * m.v[j] - cpl * sv + fj);
        m.q[j] += dt * m.v[j]; e += m.v[j] * m.v[j] + m.w2[j] * m.q[j] * m.q[j];   // kinetic + potential: velocity alone passes through zero
      }
      let sq = 0; for (let j = 0; j < NS; j++) sq += m.q[j];
      force += m.n * sq;                          // force on the bridge: tension times slope at the end, mode by mode
      if (e > m.pk) m.pk = e;
      if (!contact && e < m.pk * 1e-9) m.live = false; else alive++;
    }
    // soundboard
    let x = (force * P.T * Math.PI / P.L + knock * 0.02) * gain;
    x = _pTickHP(hp, x);
    let y = 0.35 * x; for (const r of sb) y += r.g * _pTickBP(r, x);
    lp = 0.72 * y + 0.28 * lp; y = lp;                   // a gentle top (about 9 kHz); first set at about 5 kHz
    L[s0 + n] += y * gl; R[s0 + n] += y * gr;
    const a = Math.abs(y); if (a > peakOut) peakOut = a;
    if (!contact && (alive === 0 || (n > sr * 0.5 && a < peakOut * 1e-4 && ++quiet > sr * 0.2))) break;
    if (a >= peakOut * 1e-4) quiet = 0;
  }
  return { midi, strings: NS, B: P.B, f1: P.f1, contact_ms: +(contactEnd * 1000).toFixed(2), force_peak_N: +fPeak.toFixed(1), hammer_mps: +vh0.toFixed(2), samples: n };
}
function _pBP(sr, f, q) { const w = 2 * Math.PI * f / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al;
  return { b0: al / a0, b2: -al / a0, a1: 2 * Math.cos(w) / a0, a2: -(1 - al) / a0, x1: 0, x2: 0, y1: 0, y2: 0 }; }
function _pTickBP(r, x) { const y = r.b0 * x + r.b2 * r.x2 + r.a1 * r.y1 + r.a2 * r.y2; r.x2 = r.x1; r.x1 = x; r.y2 = r.y1; r.y1 = y; return y; }
function _pHP(sr, f) { const w = 2 * Math.PI * f / sr, c = Math.cos(w), al = Math.sin(w) / (2 * 0.707), a0 = 1 + al;
  return { b0: (1 + c) / 2 / a0, b1: -(1 + c) / a0, b2: (1 + c) / 2 / a0, a1: 2 * c / a0, a2: -(1 - al) / a0, x1: 0, x2: 0, y1: 0, y2: 0 }; }
function _pTickHP(r, x) { const y = r.b0 * x + r.b1 * r.x1 + r.b2 * r.x2 + r.a1 * r.y1 + r.a2 * r.y2; r.x2 = r.x1; r.x1 = x; r.y2 = r.y1; r.y1 = y; return y; }

if (typeof module !== 'undefined') module.exports = { pianoInto, pianoParams };
