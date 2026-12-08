// Affinity Time Sound Studio: the space, v0.1. A stone hall that opens into a cave with water in it.
// Chosen by Claude, asked by Colin what space it wanted: narrow, so the side walls answer quickly and the sound stays
// clear and around you; high, so it has somewhere to bloom; stone, which gives back almost all it is given; and at
// the far end not a wall but the mouth of a cave, darker and longer, with a pool.
//
// Built from causes, like the instruments:
//   geometry      the hall is 7 m wide, 24 m long, 15 m high to a timber roof; the stage at one end, the cave mouth
//                 (the whole far wall, open) at the other. The cave behind is about 32 x 14 x 12 m, irregular.
//   materials     absorption coefficients per octave band for rough limestone, flagstone, timber roof, wet cave
//                 rock and still water; air absorbs too, more at high frequencies. From these, Sabine's formula
//                 predicts how long each band rings (RT60), and that prediction is what the tail is built to.
//   early sound   the direct path and the reflections off walls, floor and roof, found by mirroring the source in
//                 each surface (image sources, up to two bounces): each arrives at its own delay, from its own
//                 direction, weakened by distance (1/r) and by what each surface absorbs. The walls are splayed a
//                 little (real ones are, to avoid flutter echo): modelled as a small, fixed scatter of their images.
//   the tail      two feedback delay networks, one for the hall and one for the cave, each losing energy per band
//                 as Sabine predicts, and coupled through the mouth: some of each one's sound flows into the other.
//                 A listener in the hall therefore hears a double decay: the hall's, then the cave's longer one.
//   levels        the tail's loudness against the direct sound follows the room: reverberant energy 16 pi / A
//                 (A, the total absorption) against direct energy 1 / r squared.
//   places        an event with "dry": true is kept out of the space altogether (at the stage's direct level).
//                 Sources: stage (left to right by pan), gallery (high in the hall), mouth (the pool at the cave
//                 mouth), cave (deep inside). Listeners: near, middle, by the mouth.
// Simplifications: early reflections stop at two bounces and use one broadband absorption per surface; the tail is
// statistical, not geometric; the cave has no early reflections of its own.

const ROOM_C = 343;
const ROOM_BANDS = [125, 250, 500, 1000, 2000, 4000];
const ROOM_MATERIALS = {                         // absorption per octave band (typical published values, rounded)
  limestone: [0.02, 0.03, 0.04, 0.05, 0.06, 0.07],     // rough-cut, lime mortar
  flagstone: [0.01, 0.01, 0.015, 0.02, 0.02, 0.02],
  timber:    [0.15, 0.11, 0.10, 0.07, 0.06, 0.07],     // a boarded roof
  wetrock:   [0.02, 0.02, 0.03, 0.04, 0.05, 0.06],
  water:     [0.008, 0.008, 0.013, 0.015, 0.02, 0.025],
};
const ROOM_AIR_M = [0, 0, 0.0006, 0.001, 0.0025, 0.0067];   // air attenuation m (1/m), at about 20 C, 50% humidity
const ROOM_HALL = { W: 7, L: 24, H: 15 };
const ROOM_CAVE = { V: 32 * 14 * 12, S: 2 * (32 * 14 + 32 * 12 + 14 * 12) * 1.4 };   // irregular: 1.4 x the box's surface
const ROOM_MOUTH_AREA = 7 * 15;

function roomPredict() {                         // Sabine RT60 per band for the hall (mouth counted as partly open) and cave
  const { W, L, H } = ROOM_HALL, V = W * L * H;
  const walls = 2 * L * H + W * H, floor = W * L, roof = W * L;       // two side walls, the stage wall; the mouth is open
  const hall = ROOM_BANDS.map((_, b) => {
    const A = walls * ROOM_MATERIALS.limestone[b] + floor * ROOM_MATERIALS.flagstone[b] + roof * ROOM_MATERIALS.timber[b]
            + ROOM_MOUTH_AREA * 0.5 + 4 * ROOM_AIR_M[b] * V;           // half the sound through the mouth comes back
    return { A, rt: 0.161 * V / A };
  });
  const cave = ROOM_BANDS.map((_, b) => {
    const A = ROOM_CAVE.S * 0.85 * ROOM_MATERIALS.wetrock[b] + ROOM_CAVE.S * 0.15 * ROOM_MATERIALS.water[b]
            + ROOM_MOUTH_AREA * 0.5 + 4 * ROOM_AIR_M[b] * ROOM_CAVE.V;
    return { A, rt: 0.161 * ROOM_CAVE.V / A };
  });
  return { V, hall, cave };
}

const ROOM_PLACES = {
  stage: [3.5, 3, 1.5], gallery: [3.5, 12, 9], mouth: [3.5, 23.3, 0.6], cave: [3.5, 40, 3],
};
const ROOM_LISTENERS = { near: [3.5, 7, 1.6], middle: [3.5, 13, 1.6], mouth: [3.5, 21, 1.6] };

function _roomRng(seed) { let s = seed % 2147483646 + 1; return () => (s = s * 16807 % 2147483647) / 2147483647 * 2 - 1; }

// Image sources in the hall box, up to two reflections; returns taps {delay (s), gain, az (radians, + = right), order}.
function roomTaps(src, lis, maxOrder = 2) {
  const { W, L, H } = ROOM_HALL, taps = [], rnd = _roomRng(Math.round(src[0] * 100 + src[1] * 10 + src[2]) + 1);
  const rw = Math.sqrt(1 - ROOM_MATERIALS.limestone[3]), rf = Math.sqrt(1 - ROOM_MATERIALS.flagstone[3]), rr = Math.sqrt(1 - ROOM_MATERIALS.timber[3]);
  const img = (n, x, D) => n * D + (Math.abs(n) % 2 === 0 ? x : D - x);      // mirror x in the walls at 0 and D, n times
  for (let nx = -2; nx <= 2; nx++) for (const ny of [0, -1]) for (let nz = -2; nz <= 2; nz++) {
    // y: only the stage wall (y = 0) reflects; the far end (y = L) is the open mouth of the cave
    const order = Math.abs(nx) + Math.abs(ny) + Math.abs(nz); if (order > maxOrder) continue;
    const X = img(nx, src[0], W), Y = img(ny, src[1], L), Z = img(nz, src[2], H);
    const roofs = nz > 0 ? Math.ceil(nz / 2) : Math.floor(-nz / 2), floors = Math.abs(nz) - roofs;
    const g = Math.pow(rw, Math.abs(nx) + Math.abs(ny)) * Math.pow(rf, floors) * Math.pow(rr, roofs);
    const scatter = nx !== 0 ? 1 + 0.015 * rnd() : 1;         // the side walls are splayed a little; floor and roof are level
    const dx = X - lis[0], dy = Y - lis[1], dz = Z - lis[2], d = Math.hypot(dx, dy, dz) * scatter;
    taps.push({ delay: d / ROOM_C, gain: g / Math.max(d, 0.5), az: Math.atan2(dx, -dy), order, d });   // facing the stage
  }
  taps.sort((a, b) => a.delay - b.delay);
  return taps;
}

function _earGains(az) {                         // a simple two-ear picture: level and time differences by direction
  const s = Math.sin(az), gl = Math.sqrt(0.5 * (1 - 0.75 * s)), gr = Math.sqrt(0.5 * (1 + 0.75 * s));
  return { gl: gl * Math.SQRT2, gr: gr * Math.SQRT2, itd: 0.00066 * s };
}

class _FDN {
  constructor(sr, rts, seed, scale) {           // rts: RT60 per band; delay lengths spread 30..110 ms x scale
    this.N = 8; const base = [1931, 2311, 2729, 3109, 3539, 3967, 4423, 4831].map(x => Math.round(x * scale * sr / 44100));
    this.len = base; this.buf = base.map(n => new Float32Array(n)); this.idx = new Array(8).fill(0); this.z = new Float32Array(8);
    // per line: a one-pole lowpass whose gain at low frequencies gives the 250 Hz RT and at 4 kHz the 4 kHz RT
    const rt0 = rts[1], rtH = rts[5], w4 = 2 * Math.PI * 4000 / sr;
    this.g = []; this.a = [];
    for (const m of base) {
      const g0 = Math.pow(10, -3 * m / (sr * rt0)), gH = Math.pow(10, -3 * m / (sr * rtH)), want = gH / g0;
      let lo = 0, hi = 0.999;                    // find the pole a so that |H(4 kHz)| / |H(0)| = want
      for (let k = 0; k < 50; k++) { const a = (lo + hi) / 2, mag = (1 - a) / Math.hypot(1 - a * Math.cos(w4), a * Math.sin(w4)); if (mag > want) lo = a; else hi = a; }
      this.g.push(g0); this.a.push((lo + hi) / 2);
    }
    this.out = [0, 0];
  }
  tick(xIn) {                                    // xIn: input added to every line; returns [left, right]
    const o = new Array(8);
    for (let i = 0; i < 8; i++) { const v = this.buf[i][this.idx[i]]; this.z[i] = this.g[i] * (1 - this.a[i]) * v + this.a[i] * this.z[i]; o[i] = this.z[i]; }
    // Hadamard 8 x 8, fast, normalised
    const h = o.slice();
    for (let s = 1; s < 8; s <<= 1) for (let i = 0; i < 8; i += s << 1) for (let j = i; j < i + s; j++) { const a = h[j], b = h[j + s]; h[j] = a + b; h[j + s] = a - b; }
    for (let i = 0; i < 8; i++) { this.buf[i][this.idx[i]] = h[i] / Math.sqrt(8) + xIn; this.idx[i] = (this.idx[i] + 1) % this.len[i]; }
    this.out[0] = o[0] - o[2] + o[4] - o[6]; this.out[1] = o[1] - o[3] + o[5] - o[7];
    return this.out;
  }
}

// Put dry stems (one per place) into the space and return the listener's L, R.
// stems: { place: {L, R} }, spec: { listener: 'middle', cave: true (coupled), wet: 1 }
function roomRender(stems, sr, spec = {}) {
  const P = roomPredict(), lis = ROOM_LISTENERS[spec.listener] || ROOM_LISTENERS.middle;
  const n0 = Math.max(...Object.values(stems).map(s => s.L.length));
  const tailS = Math.round(Math.min(8, P.cave[2].rt * 1.1) * sr), n = n0 + tailS;
  const L = new Float32Array(n), R = new Float32Array(n);
  const hallIn = new Float32Array(n), caveIn = new Float32Array(n);
  const hallA = P.hall[3].A, caveA = P.cave[3].A, wet = spec.wet ?? 1;
  const info = { places: {}, rt: { hall: P.hall.map(b => +b.rt.toFixed(2)), cave: P.cave.map(b => +b.rt.toFixed(2)) } };
  for (const [place, st] of Object.entries(stems)) {
    if (place === 'dry') {                       // sounds kept out of the space: as the studio was before the room, unplaced and at the
      // level they had then (gain 1). Measured: the hall gives a stage sound about the same energy as no room at all (-1.9 to +6.4 dB
      // over six notes); the first version used only the stage's direct level, which left dry sounds 18 dB quieter in the middle.
      for (let i = 0; i < st.L.length && i < n; i++) { L[i] += st.L[i]; R[i] += st.R[i]; }
      info.places.dry = { gain: 1 }; continue;
    }
    const inCave = place === 'cave';
    const pos = ROOM_PLACES[place] || ROOM_PLACES.stage;
    // direct and early sound: for a source in the cave, only the path through the mouth, dimmed and darkened
    let taps;
    if (inCave) {
      const mouth = [3.5, 24, 3], d1 = Math.hypot(pos[0] - mouth[0], pos[1] - mouth[1], pos[2] - mouth[2]);
      const d2 = Math.hypot(mouth[0] - lis[0], mouth[1] - lis[1], mouth[2] - lis[2]);
      taps = [{ delay: (d1 + d2) / ROOM_C, gain: 0.5 / (d1 + d2), az: 0, order: 0, d: d1 + d2 }];
    } else { const all = roomTaps(pos, lis, 2), t0 = all.find(t => t.order === 0).delay; taps = all.filter(t => t.order === 0 || t.delay - t0 < 0.09); }
    const direct = taps.find(t => t.order === 0), early = taps.filter(t => t.order > 0);
    info.places[place] = { direct_m: +direct.d.toFixed(2), direct_ms: +(direct.delay * 1000).toFixed(2), early: early.length };
    // the direct path keeps the stem's own stereo; the reflections come from their directions, darkened by surfaces
    const dS = Math.round(direct.delay * sr), dg = direct.gain * (inCave ? 1 : 1);
    let lpL = 0, lpR = 0; const lpA = inCave ? 0.75 : 0;       // the mouth darkens what comes through it
    for (let i = 0; i < st.L.length; i++) {
      const j = i + dS; if (j >= n) break;
      let l = st.L[i] * dg, r = st.R[i] * dg;
      if (lpA) { lpL = (1 - lpA) * l + lpA * lpL; lpR = (1 - lpA) * r + lpA * lpR; l = lpL; r = lpR; }
      L[j] += l; R[j] += r;
    }
    const mono = new Float32Array(st.L.length); for (let i = 0; i < mono.length; i++) mono[i] = 0.5 * (st.L[i] + st.R[i]);
    if (early.length) {
      const eL = new Float32Array(n), eR = new Float32Array(n);
      for (const t of early) {
        const e = _earGains(t.az), sL = Math.round((t.delay - e.itd / 2) * sr), sR = Math.round((t.delay + e.itd / 2) * sr);
        const gl = t.gain * e.gl, gr = t.gain * e.gr;
        for (let i = 0; i < mono.length; i++) { const v = mono[i]; if (i + sL < n) eL[i + sL] += v * gl; if (i + sR < n) eR[i + sR] += v * gr; }
      }
      let a = 0, b = 0; const k = 0.35;                         // surfaces and air take some brightness
      for (let i = 0; i < n; i++) { a = (1 - k) * eL[i] + k * a; b = (1 - k) * eR[i] + k * b; L[i] += a; R[i] += b; }
    }
    // feed the tails: a source in the hall feeds the hall; in the cave, the cave
    const feed = inCave ? caveIn : hallIn, fd = Math.round((inCave ? 0.02 : direct.delay) * sr);
    for (let i = 0; i < mono.length && i + fd < n; i++) feed[i + fd] += mono[i];
  }
  // the tails, coupled through the mouth. Levels set from the room: reverberant energy 16 pi / A per unit of source
  // power, against direct energy 1 / r^2 (both for a source whose direct sound at 1 m has unit amplitude).
  const hall = new _FDN(sr, P.hall.map(b => b.rt), 1, 1.0), cave = new _FDN(sr, P.cave.map(b => b.rt), 2, 1.6);
  const coupled = spec.cave !== false, kHC = coupled ? 0.18 : 0, kCH = coupled ? 0.12 : 0;
  const calib = (f) => { let e = 0; const probe = new _FDN(sr, f === 'hall' ? P.hall.map(b => b.rt) : P.cave.map(b => b.rt), 3, f === 'hall' ? 1 : 1.6);
    for (let i = 0; i < sr * 8; i++) { const o = probe.tick(i === 0 ? 1 : 0); e += o[0] * o[0]; } return Math.sqrt(e); };
  const gH = Math.sqrt(16 * Math.PI / hallA) / calib('hall') * wet, gC = Math.sqrt(16 * Math.PI / caveA) / calib('cave') * wet;
  const lisNearMouth = Math.max(0, 1 - (24 - lis[1]) / 12);        // how much of the cave a listener hears directly
  let hPrev = 0, cPrev = 0;
  for (let i = 0; i < n; i++) {
    const h = hall.tick(hallIn[i] + kCH * cPrev), c = cave.tick(caveIn[i] + kHC * hPrev);
    hPrev = 0.5 * (h[0] + h[1]) * 0.35; cPrev = 0.5 * (c[0] + c[1]) * 0.35;
    L[i] += h[0] * gH + c[0] * gC * (0.25 + 0.5 * lisNearMouth); R[i] += h[1] * gH + c[1] * gC * (0.25 + 0.5 * lisNearMouth);
  }
  info.listener = spec.listener || 'middle'; info.coupled = coupled;
  return { L, R, info };
}

if (typeof module !== 'undefined') module.exports = { roomRender, roomPredict, roomTaps, ROOM_PLACES, ROOM_LISTENERS, ROOM_BANDS, ROOM_HALL };
