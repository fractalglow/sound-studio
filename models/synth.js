// Affinity Time Sound Studio: the synthesizer, v0.1.
// The strings are physical models: their tone and decay come from what a string is. The synthesizer is the other
// kind of instrument: nothing is given, every property is a parameter. What it adds to the studio: tones that hold
// as long as asked, pitch that moves continuously (glides, bends, slow detuning), brightness and loudness shaped
// over time, and timbres no string has (pure tones, breath, bells). Still no samples: every sound is computed.
//
// One voice:
//   oscillators  saw and pulse (band-limited with PolyBLEP), triangle, sine, noise, additive (a list of partials),
//                fm (a sine carrier phase-modulated by a sine at a ratio, with its own decaying index)
//   unison       several copies, spread in cents and across the stereo field
//   filter       a resonant state-variable filter (lowpass, bandpass, highpass), cutoff in Hz, moved by its own
//                envelope, by key (keytrack 1 = follows pitch exactly) and by the LFO; or "ratio": a multiple of
//                the sounding pitch, which it then follows through glides and vibrato
//   envelopes    attack, decay, sustain, release for loudness and for the filter. a, d, r in seconds; d and r are
//                times to fall 60 dB; s is a level 0..1
//   lfo          rate (Hz) and delay (s); vib (cents), trem (0..1), cut (Hz)
//   formants     a vowel (a, o, u, e, i) or a list of [Hz, bandwidth, gain]: resonances of a vocal tract; an event's
//                "vowel" overrides it
//   level        the patch's own gain in dB (a filtered noise passes little energy)
//   pitch        note or f0, plus cents; glide_from (a note) and glide (s); bend: [[t, cents], ...] from the onset,
//                straight lines between points; held at the last value
//
// In a score: {"t": 0, "src": "synth", "patch": "pad", "note": "A3", "len": 4, "vel": 0.7, "pan": 0}
//   "len" is how long the key is held; the release sounds after it. Any patch field can be overridden in the
//   event ({"patch": "lead", "filter": {"cutoff": 600}}), and a score may define its own: "patches": {"mine": {...}}.
//   "chord": "Am" in place of "note" plays the chord's tones (voiced from A3 up). A phrase with "inst": "synth"
//   plays its notes on a patch, legato by default.

const SYNTH_PRESETS = {
  sine:   { osc: [{ wave: 'sine' }], amp: { a: 0.01, d: 1, s: 1, r: 0.3 } },
  pad:    { osc: [{ wave: 'saw', level: 0.5, detune: -3.5 }, { wave: 'saw', level: 0.5, detune: 3.5 }], unison: 3, spread: 14, width: 0.7,
            filter: { type: 'lp', cutoff: 700, res: 0.15, env: 900, key: 0.4 }, fenv: { a: 1.5, d: 3, s: 0.35, r: 2 },
            amp: { a: 1.2, d: 3, s: 0.85, r: 2.5 }, lfo: { rate: 0.18, cut: 120 } },
  lead:   { osc: [{ wave: 'saw', level: 0.6, detune: 1.6 }, { wave: 'pulse', pw: 0.42, level: 0.4, detune: -2.4 }],
            filter: { type: 'lp', cutoff: 1400, res: 0.3, env: 1800, key: 0.6 }, fenv: { a: 0.01, d: 0.6, s: 0.4, r: 0.4 },
            amp: { a: 0.015, d: 1, s: 0.9, r: 0.35 }, lfo: { rate: 5.4, delay: 0.45, vib: 14 }, glide: 0.06 },
  bass:   { osc: [{ wave: 'pulse', pw: 0.5, level: 0.55 }, { wave: 'sine', octave: -1, level: 0.6 }],
            filter: { type: 'lp', cutoff: 320, res: 0.25, env: 700, key: 0.3 }, fenv: { a: 0.005, d: 0.35, s: 0.2, r: 0.2 },
            amp: { a: 0.006, d: 1.5, s: 0.8, r: 0.25 } },
  pluck:  { osc: [{ wave: 'saw' }], filter: { type: 'lp', cutoff: 300, res: 0.2, env: 4000, key: 0.5 },
            fenv: { a: 0.002, d: 0.35, s: 0, r: 0.3 }, amp: { a: 0.002, d: 2.2, s: 0, r: 0.4 } },
  organ:  { osc: [{ wave: 'add', partials: [1, 0.7, 0.45, 0.35, 0, 0.25, 0, 0.18] }], amp: { a: 0.02, d: 1, s: 1, r: 0.12 } },
  bell:   { osc: [{ wave: 'fm', ratio: 3.5, index: 4, idecay: 1.6 }, { wave: 'fm', ratio: 1.41, index: 1.2, idecay: 4, level: 0.35, octave: 1 }],
            amp: { a: 0.002, d: 6, s: 0, r: 2.5 } },
  breath: { osc: [{ wave: 'noise', level: 1 }, { wave: 'sine', level: 0.45 }, { wave: 'sine', octave: 1, level: 0.08 }], filter: { type: 'bp', ratio: 1, res: 0.96 }, level: 9,
            amp: { a: 0.25, d: 2, s: 0.8, r: 0.8 }, lfo: { rate: 4.6, delay: 0.6, vib: 9, trem: 0.12 } },
  // a voice without words: a glottal-ish pulse and a little breath through the resonances of a vocal tract (formants).
  // "vowel" chooses the shape: a, o, u, e, i. Added for "Sing Us the Song", when Colin asked the studio to sing.
  voice:  { osc: [{ wave: 'pulse', pw: 0.3, level: 0.75 }, { wave: 'saw', level: 0.35 }, { wave: 'noise', level: 0.05 }],
            formants: 'a', amp: { a: 0.09, d: 2, s: 0.85, r: 0.35 }, lfo: { rate: 5.3, delay: 0.35, vib: 22, trem: 0.05 }, glide: 0.07, level: 4 },
  glass:  { osc: [{ wave: 'add', partials: [1, 0, 0.3, 0, 0.12, 0, 0.05] }, { wave: 'sine', octave: 2, level: 0.08, detune: 3 }],
            amp: { a: 0.6, d: 4, s: 0.7, r: 3 }, lfo: { rate: 0.3, trem: 0.15 } },
};

// Formant frequencies (Hz), bandwidths and gains, a voice in the alto range (rounded from published vowel averages)
const SYNTH_VOWELS = {
  a: [[800, 90, 1], [1150, 100, 0.5], [2900, 130, 0.2], [3900, 160, 0.08]],
  o: [[450, 80, 1], [800, 90, 0.45], [2830, 130, 0.12], [3800, 160, 0.05]],
  u: [[325, 70, 1], [700, 90, 0.25], [2530, 120, 0.06], [3500, 150, 0.03]],
  e: [[550, 80, 1], [1770, 100, 0.45], [2490, 120, 0.25], [3500, 150, 0.08]],
  i: [[270, 60, 1], [2290, 110, 0.3], [3010, 130, 0.25], [3700, 160, 0.1]],
};
function _mergePatch(base, over) {
  const out = JSON.parse(JSON.stringify(base || {}));
  for (const k of Object.keys(over || {})) {
    const v = over[k];
    if (v && typeof v === 'object' && !Array.isArray(v) && out[k] && typeof out[k] === 'object' && !Array.isArray(out[k])) out[k] = { ...out[k], ...v };
    else if (v !== undefined) out[k] = v;
  }
  return out;
}
const _PATCH_KEYS = ['osc', 'unison', 'spread', 'width', 'filter', 'fenv', 'amp', 'lfo', 'glide', 'level', 'formants'];
function resolvePatch(e, custom) {
  const name = typeof e.patch === 'string' ? e.patch : null;
  const base = name ? (custom && custom[name]) || SYNTH_PRESETS[name] : (typeof e.patch === 'object' ? e.patch : SYNTH_PRESETS.sine);
  if (!base) return null;
  const over = {}; _PATCH_KEYS.forEach(k => { if (e[k] !== undefined) over[k] = e[k]; });
  return _mergePatch(base, over);
}

function _fbMake(sr, f, bw) {                  // a two-pole resonator with unity gain at its peak
  const r = Math.exp(-Math.PI * bw / sr), w = 2 * Math.PI * f / sr;
  return { a1: 2 * r * Math.cos(w), a2: -r * r, g: (1 - r * r) / 2, x1: 0, x2: 0, y1: 0, y2: 0 };
}
function _fbTick(s, x) { const y = s.g * (x - s.x2) + s.a1 * s.y1 + s.a2 * s.y2; s.x2 = s.x1; s.x1 = x; s.y2 = s.y1; s.y1 = y; return y; }
function _rng(seed) { let s = (seed >>> 0) % 2147483646 + 1; return () => (s = s * 16807 % 2147483647) / 2147483647 * 2 - 1; }
const _blep = (t, dt) => {                     // PolyBLEP residual: smooths a step at phase 0 over one sample each side
  if (t < dt) { t /= dt; return t + t - t * t - 1; }
  if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; }
  return 0;
};
const _ln1000 = Math.log(1000);
function _addSaw(p, f, sr) {                   // 2p - 1 as its Fourier series, up to 0.45 of the sample rate
  const K = Math.max(1, Math.floor(sr * 0.45 / f)); let s = 0;
  for (let k = 1; k <= K; k++) s += Math.sin(2 * Math.PI * k * p) / k;
  return -2 / Math.PI * s;
}                // d and r are 60 dB times: level falls by a factor of 1000

// The voice's pitch in cents relative to f0 at time tt (s from onset), before vibrato.
function _pitchPath(o, f0) {
  const bend = Array.isArray(o.bend) ? o.bend.filter(p => Array.isArray(p) && isFinite(p[0]) && isFinite(p[1])).sort((a, b) => a[0] - b[0]) : [];
  const gFrom = o.glide_from_hz ? 1200 * Math.log2(o.glide_from_hz / f0) : 0, gT = o.glide_from_hz ? Math.max(0.001, +o.glide || 0.08) : 0;
  return tt => {
    let c = 0;
    if (bend.length) {
      if (tt <= bend[0][0]) c = bend[0][1];
      else if (tt >= bend[bend.length - 1][0]) c = bend[bend.length - 1][1];
      else for (let k = 1; k < bend.length; k++) if (tt <= bend[k][0]) { const [a, x] = bend[k - 1], [b, y] = bend[k]; c = x + (y - x) * (tt - a) / ((b - a) || 1); break; }
    }
    if (gT && tt < gT) c += gFrom * (1 - tt / gT) * (1 - tt / gT);   // eased glide from the previous note
    return c;
  };
}

// Envelope: returns level at time tt for a key held for `hold` seconds.
function _env(p, hold) {
  const a = Math.max(0.001, +p.a || 0.005), d = Math.max(0.001, +p.d || 1), s = Math.max(0, Math.min(1, p.s ?? 1)), r = Math.max(0.005, +p.r || 0.2);
  const atT = tt => tt < a ? tt / a : s + (1 - s) * Math.exp(-_ln1000 * (tt - a) / d);
  const relFrom = atT(Math.max(0, hold));
  const f = tt => tt <= hold ? atT(tt) : relFrom * Math.exp(-_ln1000 * (tt - hold) / r);
  f.tail = r; return f;
}

// Render one voice into L, R from time t. Returns the number of samples written.
function synthInto(L, R, sr, t, o) {
  const patch = o.patch_resolved; if (!patch || !o.f0) return 0;
  const f0 = o.f0, hold = Math.max(0.01, +o.len || 1), vel = o.vel ?? 0.7, g = o.gain ?? 1;
  const amp = _env(patch.amp || {}, hold), fenvP = patch.fenv ? _env(patch.fenv, hold) : null;
  const n = Math.min(L.length - Math.round(t * sr), Math.round((hold + amp.tail + 0.05) * sr));
  if (n <= 0) return 0;
  const s0 = Math.round(t * sr), pitch = _pitchPath(o, f0);
  const lfo = patch.lfo || {}, lRate = +lfo.rate || 0, lDelay = +lfo.delay || 0;
  const U = Math.max(1, Math.min(9, Math.round(patch.unison || 1))), spread = +patch.spread || 0, width = patch.width ?? 0.5;
  const oscs = (patch.osc && patch.osc.length ? patch.osc : [{ wave: 'sine' }]).map(x => ({ level: 1, detune: 0, octave: 0, ...x }));
  const rnd = _rng((o.seed ?? 1) * 7919 + Math.round(f0 * 10));
  const voices = [];
  for (let u = 0; u < U; u++) {
    const off = U === 1 ? 0 : (u / (U - 1) - 0.5) * 2;        // -1 .. 1
    const pan = Math.max(-1, Math.min(1, (o.pan || 0) + off * width * 0.5));
    voices.push({ cents: off * spread, gl: Math.cos((pan + 1) * Math.PI / 4), gr: Math.sin((pan + 1) * Math.PI / 4),
      ph: oscs.map(() => (rnd() + 1) / 2), mph: oscs.map(() => 0), tri: oscs.map(() => 0) });
  }
  const levelSum = oscs.reduce((s, x) => s + Math.abs(x.level), 0) || 1;
  const A = 0.32 * vel * g / levelSum / Math.sqrt(U) * Math.pow(10, (+patch.level || 0) / 20);
  const F = patch.filter, ftype = F ? (F.type || 'lp') : null;
  const st = [[0, 0], [0, 0]]; let a1 = 0, a2 = 0, a3 = 0, kq = 2;      // one filter state per channel
  const vowel = o.vowel || patch.formants, FT = typeof vowel === 'string' ? SYNTH_VOWELS[vowel] : Array.isArray(vowel) ? vowel : null;
  const FB = FT ? FT.map(([f, bw, g]) => ({ g: g * 2.2, L: _fbMake(sr, f, bw), R: _fbMake(sr, f, bw) })) : null;
  const keyRel = F ? Math.log2(f0 / 261.63) : 0;
  const setFilter = (tt, lfoVal) => {
    let fc = F.ratio ? F.ratio * f0 * Math.pow(2, pitch(tt) / 1200) : (F.cutoff ?? 1000) * Math.pow(2, (F.key ?? 0) * keyRel);
    fc += (F.env || 0) * (fenvP ? fenvP(tt) : 0) + (lfo.cut || 0) * lfoVal;
    fc = Math.max(20, Math.min(sr * 0.45, fc));
    const gg = Math.tan(Math.PI * fc / sr); kq = 2 - 2 * Math.max(0, Math.min(0.985, F.res ?? 0));
    a1 = 1 / (1 + gg * (gg + kq)); a2 = gg * a1; a3 = gg * a2;
  };
  for (let i = 0; i < n; i++) {
    const tt = i / sr;
    const lfoOn = lRate ? Math.min(1, Math.max(0, (tt - lDelay) / 0.4)) : 0;
    const lfoVal = lRate ? Math.sin(2 * Math.PI * lRate * tt) * lfoOn : 0;
    if (F && (i & 31) === 0) setFilter(tt, lfoVal);
    const cents = pitch(tt) + (lfo.vib || 0) * lfoVal;
    let outL = 0, outR = 0;
    for (const v of voices) {
      let y = 0;
      for (let k = 0; k < oscs.length; k++) {
        const os = oscs[k];
        const f = f0 * Math.pow(2, (cents + v.cents + os.detune) / 1200 + os.octave);
        const dt = f / sr; let p = v.ph[k], s = 0;
        switch (os.wave) {
          // Outtake synth 001: PolyBLEP alone left folded partials at -32 dB under a saw at C7. Above 1 kHz, where few
          // harmonics fit under Nyquist, the saw is summed from its harmonics exactly: nothing can fold.
          case 'saw': s = f > 1000 ? _addSaw(p, f, sr) : 2 * p - 1 - _blep(p, dt); break;
          case 'pulse': { const pw = os.pw ?? 0.5;
            s = f > 1000 ? _addSaw((p + 1 - pw) % 1, f, sr) - _addSaw(p, f, sr) + (2 * pw - 1) : (p < pw ? 1 : -1) + _blep(p, dt) - _blep((p + 1 - pw) % 1, dt); break; }
          case 'tri': { const sq = (p < 0.5 ? 1 : -1) + _blep(p, dt) - _blep((p + 0.5) % 1, dt); v.tri[k] = 0.999 * v.tri[k] + 4 * dt * sq; s = v.tri[k]; break; }
          case 'noise': s = rnd(); break;
          case 'add': { const P = os.partials || [1]; for (let h = 0; h < P.length; h++) if (P[h] && f * (h + 1) < sr * 0.45) s += P[h] * Math.sin(2 * Math.PI * (h + 1) * p); s /= Math.max(1, P.reduce((a, b) => a + Math.abs(b), 0) * 0.6); break; }
          case 'fm': { const idx = (os.index ?? 2) * Math.exp(-tt / Math.max(0.01, os.idecay ?? 1e9));
            v.mph[k] = (v.mph[k] + f * (os.ratio ?? 2) / sr) % 1; s = Math.sin(2 * Math.PI * p + idx * Math.sin(2 * Math.PI * v.mph[k])); break; }
          default: s = Math.sin(2 * Math.PI * p);
        }
        y += os.level * s;
        p += dt; if (p >= 1) p -= 1; v.ph[k] = p;
      }
      outL += y * v.gl; outR += y * v.gr;
    }
    if (F) {                                   // Zavalishin's trapezoidal state-variable filter, each channel
      const io = [outL, outR];
      for (let c = 0; c < 2; c++) {
        const x = io[c], S = st[c], v3 = x - S[1], v1 = a1 * S[0] + a2 * v3, v2 = S[1] + a2 * S[0] + a3 * v3;
        S[0] = 2 * v1 - S[0]; S[1] = 2 * v2 - S[1];
        io[c] = ftype === 'bp' ? v1 * kq : ftype === 'hp' ? x - kq * v1 - v2 : v2;
      }
      outL = io[0]; outR = io[1];
    }
    if (FB) {                                  // the vocal tract: parallel resonances, each channel
      let fl = 0, fr = 0;
      for (const f of FB) { fl += f.g * _fbTick(f.L, outL); fr += f.g * _fbTick(f.R, outR); }
      outL = fl; outR = fr;
    }
    const e = amp(tt) * (1 + (lfo.trem || 0) * lfoVal * 0.5) * A;
    const fade = i > n - 64 ? (n - i) / 64 : 1;
    L[s0 + i] += outL * e * fade * Math.SQRT2; R[s0 + i] += outR * e * fade * Math.SQRT2;
  }
  return n;
}

if (typeof module !== 'undefined') module.exports = { synthInto, SYNTH_PRESETS, SYNTH_VOWELS, resolvePatch };
