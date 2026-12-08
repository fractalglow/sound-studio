// Affinity Time Sound Studio: hermit thrush songs, v0.1, for the syrinx model (models/syrinx.js).
// Not recordings, and not copies of one: song types written from measurements of a real bird, XC1036596 (a hermit
// thrush recorded in June 2025, 20 songs), and from Doolittle, Gingras, Endres and Fitch (2014), who found that most
// hermit thrush songs take their pitches from one harmonic series.
// What the recording showed (tests/thrush_reference.json): songs of 1 to 2.5 s, about 2 s apart; each opens with a
// held whistle of 0.05 to 0.55 s, at 2.3 to 6.7 kHz, often falling (up to about 400 cents); then a quick flourish of
// notes, median 27 ms (16 to 100), mostly a little below the whistle (median ratio about 0.8), at times above; nearly
// pure tones; for a part of each song, a second voice at the same time on the other side, often a rising glide.
// A bird has a handful of song types at different pitches and seldom sings the same one twice running; it alternates
// high and low.
// A song type: a fundamental f (the harmonic series it draws on), the whistle's multiple, and a flourish of multiples.
// thrushSong(type, seed) returns syllables [t, dur, f_start, f_end, side, level, shape] for {"src": "bird", "song": ...}.

function _rng(seed) { let s = (seed >>> 0) || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// six song types, their whistles near the pitches XC1036596's bird used (3.75, 3.9, 4.3, 4.8, 5.9, 6.6 kHz)
const THRUSH_TYPES = [
  { name: 'A', f: 469, whistle: 8, fall: 300, wdur: 0.50, flourish: [7, 6, 7, 5, 6, 7, 6, 5, 4, 5, 6, 5], second: [[3, 6, 'rise']] },
  { name: 'B', f: 488, whistle: 8, fall: 380, wdur: 0.54, flourish: [6, 7, 6, 5, 6, 5, 4, 5, 6, 7, 6, 5, 6], second: [[2, 5, 'hold']] },
  { name: 'C', f: 540, whistle: 8, fall: 140, wdur: 0.46, flourish: [7, 6, 7, 6, 5, 6, 7, 8, 7, 6, 5, 6], second: [[4, 7, 'rise']] },
  { name: 'D', f: 600, whistle: 8, fall: 70, wdur: 0.26, flourish: [7, 6, 5, 6, 7, 6, 5, 4, 5, 6, 5, 4, 5], second: [[3, 6, 'hold']] },
  { name: 'E', f: 738, whistle: 8, fall: 120, wdur: 0.29, flourish: [6, 5, 6, 7, 6, 5, 4, 5, 6, 5, 6, 7], second: [[2, 5, 'rise']] },
  { name: 'F', f: 825, whistle: 8, fall: 60, wdur: 0.20, flourish: [7, 6, 7, 6, 5, 6, 5, 6, 7, 6, 5, 6, 7, 6], second: [[3, 6, 'hold']] }];

function thrushSong(type, seed = 1, o = {}) {
  const T = typeof type === 'string' ? THRUSH_TYPES.find(x => x.name === type) : THRUSH_TYPES[type];
  const r = _rng(seed * 7919 + T.f);
  // no two renditions alike: XC1036596 sang one type's whistle at 4125 to 4359 Hz across five renditions (about
  // +-40 cents); here each rendition sits up to 40 cents off, and runs up to 6% faster or slower
  const f = T.f * (o.transpose ?? 1) * Math.pow(2, (r() - 0.5) * 120 / 1200), pace = 0.94 + 0.12 * r();
  const out = [];
  const w0 = T.whistle * f * Math.pow(2, T.fall / 1200 * 0.8), w1 = T.whistle * f * Math.pow(2, -T.fall / 1200 * 0.2);
  const wdur = T.wdur * (0.92 + 0.16 * r()) * pace;
  out.push([0, wdur, w0, w1, 'L', 0.95, 'exp']);                        // the held whistle, falling onto its multiple
  let t = wdur + 0.06 + 0.04 * r();                                       // a breath before the flourish
  T.flourish.forEach((m, k) => {
    const d = Math.exp(Math.log(0.027) + 0.55 * (r() - 0.5) * 2) * (k % 4 === 3 ? 2.2 : 1) * pace;   // short notes, every fourth longer
    const tilt = (r() - 0.5) * 0.06;                                      // a small slur up or down inside each note
    // the two sides take turns through the flourish, and a note on one side starts before the last on the other has
    // ended, as the recording's flourish overlaps itself. Measured: it did not close the gap it was meant to close
    // (frames with a second voice 11.5% before, 10.3% after, the bird 31%; notes 46 ms, then 41, the bird 27). Kept
    // because the spectrogram looks more like the bird's. The gap was the forest: heard through the forest model
    // with the recording's own noise under it, the share rises to 25 to 27% (outtake bird 001).
    const held = T.second.some(([a, b]) => k >= a - 1 && k <= b + 1);    // while the other side holds its long note, this side sings alone
    const side = held ? 'L' : k % 2 ? 'R' : 'L', ov = k > 0 && r() < 0.6 ? 0.012 + 0.012 * r() : 0;
    out.push([t - ov, d, m * f * (1 - tilt / 2), m * f * (1 + tilt / 2), side, 0.6 + 0.35 * r(), 'lin']);
    t += d + 0.010 + 0.020 * r() - ov;                                         // v0.1 first tried 6-18 ms gaps: songs ran 1.15 s against the bird's 1.40
  });
  for (const [from, to, kind] of T.second) {                             // the other side, at the same time
    const a = out[1 + from], b = out[1 + Math.min(to, T.flourish.length - 1)];
    const t0 = a[0], t1 = b[0] + b[1];
    if (kind === 'rise') out.push([t0, t1 - t0, Math.min(10 * f, 6000), Math.min(16 * f, 8400), 'R', 0.18, 'exp']);   // never above 8.4 kHz: the recording's highest. Softer than the first voice:
    // at an equal level (first try) it took the top of the song, 95th percentile 7.45 kHz against the bird's 4.85; and
    // short, over three or four notes, as in the recording (about 0.2 s), not most of the flourish
    else out.push([t0, t1 - t0, Math.min(9 * f, 7600), Math.min(9 * f, 7600) * 1.01, 'R', 0.16, 'lin']);
  }
  return out.map(s => s.map(v => typeof v === 'number' ? +v.toFixed(5) : v));
}

if (typeof module !== 'undefined') module.exports = { thrushSong, THRUSH_TYPES };
