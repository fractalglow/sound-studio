// Hand and foot percussion, v0.1: a washboard played with thimbles, and a boot on a wooden floor. Added 2026-12-07
// for the blues, when Colin asked for something that gets down and dirty.
//
// The washboard: a sheet of corrugated metal in a wooden frame. A thimble drawn across it strikes each ridge in turn:
//   a scrape is a train of small impacts, one per ridge, at the rate ridges pass under the thimble (rate, ridges a
//   second), each a click of the thimble and a ring of the sheet; between them the steel rasps (friction noise).
//   A tap is one harder impact, which sets more of the sheet ringing.
//   The sheet's modes are a fixed set per board (seeded): metal-plate modes are many and inharmonic, from a few hundred
//   Hz to several kHz, each dying in tens of milliseconds because the frame and the player's lap damp it.
// The stomp: a heel on a wooden floor. The boot's click (a short noise burst), then the floor: a heavy, low thump as
//   the planks give and spring back (falling in pitch as they settle), and two or three plank modes above it.
// Numbers here (mode ranges, decay times) are choices, set to be plausible, not measurements of a washboard or a
// floor; what is calibrated is how they behave: impacts at the asked rate, levels against the piano.
// Events: {"t": 0, "src": "washboard", "act": "scrape", "len": 0.25, "rate": 60, "vel": 0.5} (or "act": "tap");
//         {"t": 0, "src": "stomp", "vel": 0.7}.
function _pRng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296 * 2 - 1; }; }
const _BOARD = (() => { const r = _pRng(1907), m = [];                  // one board: 14 modes of the sheet
  for (let k = 0; k < 14; k++) m.push({ f: 420 * Math.pow(9000 / 420, (k + 0.5 * (r() + 1)) / 14), d: 0.012 + 0.03 * (r() + 1) / 2, a: 0.5 + 0.5 * (r() + 1) / 2 });
  return m; })();
function _ring(L, R, sr, a, amp, modes, gl, gr, rnd, dScale) {         // a struck sheet: damped modes, random phase
  for (const m of modes) {
    const n = Math.min(L.length - a, Math.round(m.d * dScale * 1.1 * sr)), w = 2 * Math.PI * m.f / sr, dec = Math.exp(-6.9 / (m.d * dScale * sr)), ph = Math.PI * rnd();
    let e = amp * m.a * (0.6 + 0.4 * rnd());
    for (let i = 0; i < n; i++) { const y = e * Math.sin(w * i + ph); L[a + i] += y * gl; R[a + i] += y * gr; e *= dec; }
  }
}
function washboardInto(L, R, sr, t, o) {
  const vel = Math.max(0.02, Math.min(1, o.vel ?? 0.5)) * (o.gain ?? 1), rnd = _pRng((o.seed ?? 5) * 7349 + Math.round(t * 1000));
  const pan = Math.max(-1, Math.min(1, +o.pan || 0)), gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4);
  const s0 = Math.round(t * sr); if (s0 >= L.length) return 0;
  const click = (a, amp) => { const n = Math.min(L.length - a, Math.round(0.004 * sr)); let lp = 0;   // the thimble: a bright tick
    let l2 = 0; for (let i = 0; i < n; i++) { const x = rnd(); lp += 0.25 * (x - lp); l2 += 0.45 * ((x - lp) - l2); const y = l2 * 1.8 * amp * Math.exp(-i / (0.0008 * sr)); L[a + i] += y * gl; R[a + i] += y * gr; } };   // band-limited: steel rings in the low kHz (v0.1 first: centroid 11 kHz, outtake perc 001)
  if ((o.act ?? 'scrape') === 'tap') { click(s0, 0.9 * vel); _ring(L, R, sr, s0, 0.16 * vel, _BOARD, gl, gr, rnd, 1.6); return 1; }
  const len = Math.max(0.03, +o.len || 0.2), rate = Math.max(5, +o.rate || 60), N = Math.round(len * rate);
  let u = 0;
  for (let k = 0; k < N; k++) {                                         // one impact per ridge, a little uneven
    const a = s0 + Math.round(u * sr); if (a >= L.length) break;
    const env = Math.sin(Math.PI * Math.min(1, (k + 0.5) / N)) ** 0.5;  // the stroke swells and fades
    click(a, 0.45 * vel * env); _ring(L, R, sr, a, 0.045 * vel * env, _BOARD.filter((_, j) => (j + k) % 3 === 0), gl, gr, rnd, 1);
    u += (1 / rate) * (1 + 0.12 * rnd());
  }
  const n = Math.min(L.length - s0, Math.round(len * sr)); let hp = 0, hx = 0;   // the rasp between the ridges
  let r2 = 0; for (let i = 0; i < n; i++) { const x = rnd(); hp = 0.85 * (hp + x - hx); hx = x; r2 += 0.3 * (hp - r2); const y = r2 * 0.09 * vel * Math.sin(Math.PI * i / n); L[s0 + i] += y * gl; R[s0 + i] += y * gr; }
  return N;
}
function stompInto(L, R, sr, t, o) {
  const vel = Math.max(0.02, Math.min(1, o.vel ?? 0.6)) * (o.gain ?? 1), rnd = _pRng((o.seed ?? 9) * 5501 + Math.round(t * 1000));
  const pan = Math.max(-1, Math.min(1, +o.pan || 0)), gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4);
  const a = Math.round(t * sr), n = Math.min(L.length - a, Math.round(0.6 * sr)); if (n <= 0) return 0;
  let ph = 0, lp = 0;
  const planks = [[190, 0.09, 0.35], [262, 0.07, 0.25], [341, 0.05, 0.18]].map(([f, d, g]) => [f * (1 + 0.04 * rnd()), d, g]);
  for (let i = 0; i < n; i++) {
    const tt = i / sr;
    const f = 62 + 48 * Math.exp(-tt / 0.03);                           // the thump: the floor gives, then settles lower
    ph += f / sr; let y = 0.9 * Math.sin(2 * Math.PI * ph) * Math.exp(-tt / 0.07) * (1 - Math.exp(-tt / 0.002));
    for (const [pf, pd, pg] of planks) y += pg * Math.sin(2 * Math.PI * pf * tt) * Math.exp(-tt / pd) * (1 - Math.exp(-tt / 0.001));
    const x = rnd(); lp += 0.35 * (x - lp); y += (x - lp) * 0.5 * Math.exp(-tt / 0.004);   // the boot's click
    y *= 0.55 * vel; L[a + i] += y * gl; R[a + i] += y * gr;
  }
  return 1;
}
if (typeof module !== 'undefined') module.exports = { washboardInto, stompInto };
