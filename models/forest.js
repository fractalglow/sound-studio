// Affinity Time Sound Studio: the forest, v0.1. A subalpine spruce-fir forest at dusk, for birds.
// The stone hall (room.js) is a closed space whose sound is mostly its walls. A forest is open: most of a bird's
// sound leaves and never comes back. What comes back is scattered: off the trunks, off the ground. Built from causes:
//   geometry     birds and the listener at positions in metres (x, y, height). Trunks stand at random within 70 m,
//                about 0.08 per square metre (dense spruce-fir), 10 to 25 cm in radius; none within 1 m of a bird or
//                the listener.
//   the direct   delay by distance; spreading (1/r); air absorbs the highs (approximate published values at about
//   sound        20 C and 50% humidity: about 0.03 dB per metre at 4 kHz, about 0.1 at 8 kHz)
//   the ground   one reflection off the forest floor (litter and moss: soft, so it gives back less of the highs)
//   the trunks   each trunk sends back a little of what reaches it: a scatterer of effective size sigma, its
//                path spreading twice (1/r1 and 1/r2), air absorbing over the whole path. sigma = 0.15 m (see the
//                calibration note below). Each trunk's return comes from its own direction.
//   two ears     each arrival panned by its direction, with up to 0.6 ms between the ears.
// Not modelled: needles and branches (a forest's high-frequency scatter is often mostly its foliage), the canopy,
// wind, temperature layers that bend sound at dusk, excess attenuation beyond spreading and air.
// Checked, not tuned: sigma is 0.15 m from the trunks' size, set before any comparison. Against XC1036596, with that
// recording's own background noise laid under the model at the same ratio (52.9 dB below the songs), a bird 12 m away
// measures 47.8 dB under its song 50 ms after it ends; the real bird, 48.0. And the share of song frames that hold a
// second voice, 12.8% dry, becomes 25.1% at 12 m and 27.3% at 31 m; the bird's is 31.0%. Most of what looked like a
// second voice the model lacked was the forest answering (outtake bird 001).

function _fft(re, im, inv) {                       // in-place radix-2
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = 2 * Math.PI / len * (inv ? 1 : -1), wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) { let cr = 1, ci = 0;
      for (let j = 0; j < len / 2; j++) { const a = i + j, b = a + len / 2, tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti; const t2 = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t2; } }
  }
  if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}
const FOREST_C = 343;
const _airDbPerM = f => 0.03 * Math.pow(f / 4000, 1.75);                     // about 0.03 dB/m at 4 kHz, 0.1 at 8 kHz
const _groundR = f => 0.75 - 0.45 * Math.min(1, Math.max(0, Math.log2(f / 500) / 4));   // soft floor: 0.75 at 500 Hz, 0.3 by 8 kHz
function _rng(seed) { let s = (seed >>> 0) || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }

function forestTaps(src, lis, o = {}) {
  const r = _rng(o.seed ?? 11), taps = [];
  const d3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const az = p => Math.atan2(p[0] - lis[0], p[1] - lis[1]);                   // 0 = ahead (+y), +90 deg = right (+x)
  const d = d3(src, lis);
  taps.push({ path: d, g: 1 / Math.max(d, 1), az: az(src), kind: 'direct' });
  const img = [src[0], src[1], -src[2]], dg = d3(img, lis);                     // the ground reflection
  taps.push({ path: dg, g: 1 / dg, az: az(src), kind: 'ground' });
  const dens = o.density ?? 0.08, R = o.radius ?? 70, n = Math.round(dens * Math.PI * R * R), sigma = o.sigma ?? 0.15;
  const cx = (src[0] + lis[0]) / 2, cy = (src[1] + lis[1]) / 2;
  for (let k = 0; k < n; k++) {
    const rr = R * Math.sqrt(r()), th = 2 * Math.PI * r();
    const tx = cx + rr * Math.cos(th), ty = cy + rr * Math.sin(th), a = 0.10 + 0.15 * r();
    const tz = Math.min(src[2], 12) * 0.5 + lis[2] * 0.5;                       // where on the trunk the sound turns
    const T = [tx, ty, tz], r1 = d3(src, T), r2 = d3(T, lis);
    if (Math.hypot(tx - src[0], ty - src[1]) < 1 + a || Math.hypot(tx - lis[0], ty - lis[1]) < 1 + a) continue;
    taps.push({ path: r1 + r2, g: sigma * Math.sqrt(a / 0.175) / (r1 * r2) * (r() < 0.5 ? -1 : 1), az: az(T), kind: 'trunk' });
  }
  return taps;
}

function forestIR(src, lis, sr, o = {}) {
  const taps = forestTaps(src, lis, o);
  const dmin = Math.min(...taps.map(t => t.path)), N = 1 << Math.ceil(Math.log2(sr * (0.05 + (Math.max(...taps.map(t => t.path)) - dmin) / FOREST_C)));
  const out = {};
  for (const ear of ['L', 'R']) {
    const re = new Float64Array(N), im = new Float64Array(N);
    for (const tp of taps) {
      const s = Math.sin(tp.az), gEar = ear === 'L' ? Math.sqrt(0.5 * (1 - 0.7 * s)) : Math.sqrt(0.5 * (1 + 0.7 * s));
      const delay = (tp.path - dmin) / FOREST_C + 0.002 + (ear === 'L' ? Math.max(0, s) : Math.max(0, -s)) * 0.0006;
      for (let b = 0; b <= N / 2; b++) {
        const f = Math.max(1, b * sr / N);
        let mag = tp.g * gEar * Math.pow(10, -_airDbPerM(f) * tp.path / 20);
        if (tp.kind === 'ground') mag *= _groundR(f);
        const ph = -2 * Math.PI * f * delay;
        re[b] += mag * Math.cos(ph); im[b] += mag * Math.sin(ph);
      }
    }
    for (let b = 1; b < N / 2; b++) { re[N - b] = re[b]; im[N - b] = -im[b]; }
    _fft(re, im, true);
    out[ear] = Float32Array.from(re);
  }
  out.lead = dmin / FOREST_C - 0.002;                                            // the delay the IR leaves out (it starts 2 ms before the direct sound)
  out.taps = taps.length;
  return out;
}

function _convolve(x, h) {                          // overlap-add FFT convolution
  const M = h.length, B = 1 << Math.ceil(Math.log2(M)), N = 2 * B, y = new Float32Array(x.length + M);
  const Hr = new Float64Array(N), Hi = new Float64Array(N); Hr.set(h); _fft(Hr, Hi, false);
  const re = new Float64Array(N), im = new Float64Array(N);
  for (let s = 0; s < x.length; s += B) {
    re.fill(0); im.fill(0); for (let i = 0; i < B && s + i < x.length; i++) re[i] = x[s + i];
    _fft(re, im, false);
    for (let i = 0; i < N; i++) { const a = re[i] * Hr[i] - im[i] * Hi[i], b = re[i] * Hi[i] + im[i] * Hr[i]; re[i] = a; im[i] = b; }
    _fft(re, im, true);
    for (let i = 0; i < N && s + i < y.length; i++) y[s + i] += re[i];
  }
  return y;
}

// stems: [{ mono: Float32Array, at: [x, y, h] }]; listener [x, y, h]. Returns { L, R, info }.
function forestRender(stems, sr, spec = {}) {
  const lis = spec.listener || [0, 0, 1.6];
  const n = Math.max(...stems.map(s => s.mono.length)) + sr * 1;
  const L = new Float32Array(n), R = new Float32Array(n), info = [];
  for (const s of stems) {
    const ir = forestIR(s.at, lis, sr, spec), off = Math.round(ir.lead * sr);
    for (const ear of ['L', 'R']) {
      const y = _convolve(s.mono, ir[ear]), dst = ear === 'L' ? L : R;
      for (let i = 0; i < y.length && i + off < n; i++) if (i + off >= 0) dst[i + off] += y[i];
    }
    info.push({ at: s.at, distance_m: +Math.hypot(s.at[0] - lis[0], s.at[1] - lis[1], s.at[2] - lis[2]).toFixed(1), taps: ir.taps });
  }
  return { L, R, info };
}

if (typeof module !== 'undefined') module.exports = { forestRender, forestIR, forestTaps };
