// The organ, v0.1 (2026-12-08): a tonewheel organ in the manner of the Hammond, heard through a rotating loudspeaker in the
// manner of the Leslie. Added for the blues when Colin chose it ("very attractive"), with the slide guitar.
//
// The tonewheels: one shaft turns every wheel; each wheel's notched edge passes a magnetic pickup and makes a nearly pure
// tone. Twelve gear pairs set the twelve pitch classes (Hammond's gearing, as tabulated on the Xenharmonic wiki's "Just
// Hammond": e.g. A 88:64, the shaft at 20 rev/s), and wheels of 2, 4, ... 256 notches give the octaves: f = 20 x ratio x
// notches. So the organ is not quite equal-tempered: the gears put each pitch class up to 0.7 cents off. Ninety-one
// wheels, C1 (32.7 Hz) up. A wheel turns all the time, so a tone's phase is where its wheel happens to be when a key
// closes (the phase follows absolute time), and a key switches its tones on at once.
// The drawbars: each key draws nine wheels, at 16', 5 1/3', 8', 4', 2 2/3', 2', 1 3/5', 1 1/3' and 1' (sub-octave, 3rd,
// fundamental, 2nd, 3rd, 4th, 5th, 6th, 8th harmonic: -12, +7, 0, +12, +19, +24, +28, +31, +36 semitones from the 8'
// wheel); a wheel above the 91st folds back an octave (the real organ's foldback). Each drawbar has nine positions, 0 off
// and 8 full, about 3 dB a step (a choice of the taper). A registration is written as nine digits: "888000000".
// The key click: a key closes nine contacts, one per drawbar, not quite together; each tone starts at its own contact
// (spread over 0-3 ms, a choice), switched on mid-cycle: the click is that switching, as on the real instrument.
// Not modelled (v0.1): the wheels' small departures from a sine and their crosstalk, percussion, the chorus-vibrato
// scanner, the tube preamp's drive.
//
// The rotating loudspeaker: one cabinet, so all the organ's notes go through it together (score.js gathers them, then
// calls leslieRender). An 800 Hz crossover splits the sound: above it a horn, below it a woofer firing into a rotating drum.
// Both turn: the horn at 48 rpm (chorale) or 400 rpm (tremolo), the drum at 40 or 342 rpm (one Leslie 147 as measured,
// HammondWiki). A turning mouth moves toward and away from the listener (Doppler: a varying delay, here read from the
// geometry) and points at and away from them (its beam: the horn narrow, the drum broad). The horn's mouth swings on a
// radius of 15 cm, the drum's on 19 cm (choices); the listener's two microphones stand 1.2 m away, 30 degrees either side.
// Changing speed takes time: the horn about a second, the heavy drum about five (time constants 0.35 and 1.6 s, choices).
// Events: {"src": "organ", "notes": ["C4", "E4", "G4"] (or "note"), "len": s, "drawbars": "888000000"};
//         {"src": "leslie", "speed": "fast" | "slow" | "stop"} changes the rotors from its time on (default slow).

const ORGAN_GEARS = [85 / 104, 71 / 82, 67 / 73, 35 / 36, 103 / 100, 12 / 11, 37 / 32, 49 / 40, 48 / 37, 11 / 8, 67 / 46, 54 / 35];   // C .. B
const ORGAN_OFFSETS = [-12, 7, 0, 12, 19, 24, 28, 31, 36];
function tonewheelHz(tone) {                                    // tone 1..91, C1 = 1
  const pc = (tone - 1) % 12, oct = Math.floor((tone - 1) / 12);
  return 20 * ORGAN_GEARS[pc] * 2 * Math.pow(2, oct);
}
function _oMidi(n) { const m = /^([A-G])([#b]?)(-?\d)$/.exec(n); if (!m) return null; return 12 * (+m[3] + 1) + { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); }
function _oRng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; }

// one key or chord into the organ's own (mono) bus
function organInto(bus, sr, t, o) {
  const notes = Array.isArray(o.notes) ? o.notes : o.note ? [o.note] : [];
  const reg = String(o.drawbars ?? '888000000').padEnd(9, '0').slice(0, 9).split('').map(c => Math.max(0, Math.min(8, +c || 0)));
  const len = Math.max(0.02, +o.len || 1), rnd = _oRng((o.seed ?? 3) * 7919 + Math.round(t * 1000)), gain = (o.gain ?? 1) * 0.06;
  let used = 0;
  for (const nm of notes) {
    const midi = typeof nm === 'number' ? nm : _oMidi(nm); if (midi === null || midi < 36 || midi > 96) continue;
    const tone8 = midi - 23;                                        // the key's 8' wheel (C2, midi 36, draws wheel 13)
    reg.forEach((d, k) => {
      if (!d) return;
      let tone = tone8 + ORGAN_OFFSETS[k]; while (tone > 91) tone -= 12; while (tone < 1) tone += 12;
      const f = tonewheelHz(tone), amp = gain * Math.pow(10, -3 * (8 - d) / 20), w = 2 * Math.PI * f;
      const a = Math.round((t + 0.003 * rnd()) * sr), b = Math.min(bus.length, Math.round((t + len + 0.003 * rnd()) * sr));
      for (let i = Math.max(0, a); i < b; i++) bus[i] += amp * Math.sin(w * i / sr);   // the wheel's phase is the shaft's: absolute time
      used++;
    });
  }
  return used;
}

// the rotating loudspeaker: the organ's bus in, stereo out
function _biquad(x, b0, b1, b2, a1, a2) { const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y; }
function _bw2(x, sr, fc, high) {                                // a 2nd-order Butterworth; twice gives the Linkwitz-Riley crossover
  const K = Math.tan(Math.PI * fc / sr), q = Math.SQRT1_2, n = 1 / (1 + K / q + K * K);
  return high ? _biquad(x, n, -2 * n, n, 2 * (K * K - 1) * n, (1 - K / q + K * K) * n)
              : _biquad(x, K * K * n, 2 * K * K * n, K * K * n, 2 * (K * K - 1) * n, (1 - K / q + K * K) * n);
}
const LESLIE = { horn: { slow: 48 / 60, fast: 400 / 60, tau: 0.35, r: 0.15, beam: 2, floor: 0.12 },
                 drum: { slow: 40 / 60, fast: 342 / 60, tau: 1.6, r: 0.19, beam: 1, floor: 0.45 }, xover: 800, mic: 1.2, micDeg: 30 };
function leslieRender(bus, sr, timeline = []) {
  const n = bus.length, L = new Float32Array(n), R = new Float32Array(n), c = 343;
  const hi = _bw2(_bw2(bus, sr, LESLIE.xover, true), sr, LESLIE.xover, true), lo = _bw2(_bw2(bus, sr, LESLIE.xover, false), sr, LESLIE.xover, false);
  const tl = timeline.slice().sort((a, b) => a.t - b.t);
  const mics = [-1, 1].map(s => [LESLIE.mic * Math.sin(s * LESLIE.micDeg * Math.PI / 180), LESLIE.mic * Math.cos(s * LESLIE.micDeg * Math.PI / 180)]);
  for (const [sig, P, start] of [[hi, LESLIE.horn, 0.3], [lo, LESLIE.drum, 1.7]]) {
    let ang = start, rate = P.slow, k = 0, mode = 'slow';
    const outs = [L, R];
    for (let i = 0; i < n; i++) {
      const tt = i / sr; while (k < tl.length && tl[k].t <= tt) { mode = tl[k].speed; k++; }
      const target = mode === 'fast' ? P.fast : mode === 'stop' ? 0 : P.slow;
      rate += (target - rate) * (1 - Math.exp(-1 / (P.tau * sr))); ang += 2 * Math.PI * rate / sr;
      const sx = P.r * Math.sin(ang), sy = P.r * Math.cos(ang);           // the mouth, and the way it faces (outward)
      for (let m = 0; m < 2; m++) {
        const dx = mics[m][0] - sx, dy = mics[m][1] - sy, d = Math.hypot(dx, dy), cosA = (dx * Math.sin(ang) + dy * Math.cos(ang)) / d;
        const g = (P.floor + (1 - P.floor) * Math.pow((1 + cosA) / 2, P.beam)) * LESLIE.mic / d;
        const pos = i - d / c * sr, j = Math.floor(pos), u = pos - j; if (j < 1 || j + 2 >= n) continue;
        const xm = sig[j - 1], x0 = sig[j], x1 = sig[j + 1], x2 = sig[j + 2];
        outs[m][i] += g * (x0 + 0.5 * u * (x1 - xm + u * (2 * xm - 5 * x0 + 4 * x1 - x2 + u * (3 * (x0 - x1) + x2 - xm))));
      }
    }
  }
  return { L, R };
}
if (typeof module !== 'undefined') module.exports = { organInto, leslieRender, tonewheelHz, ORGAN_GEARS, LESLIE };
