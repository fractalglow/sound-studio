// Voice v1.0 step 3, listening: one sung phrase through the measured tract, on vowels, using every quality.
// usage: node phrase.js out.wav [tour]
const { phonate } = require('../../models/voice/larynx.js'); const { resample, STORY } = require('../../models/voice/tract.js'); const fs = require('fs');
const shp = v => ({ a: Array.from(resample(STORY[v].area_cm2, 40)), L: STORY[v].dx_cm * 44 });
const sm = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
// [start, end, vowel, midi, quality]
const PHRASE = [[0.65, 2.2, 'ɑ', 52, 'breathy>modal'], [2.2, 3.2, 'o', 55, 'growl'], [3.2, 4.1, 'ʌ', 59, 'pressed'], [4.1, 4.5, 'u', 64, 'modal'], [4.5, 5.9, 'u', 69, 'falsetto'],
                [6.6, 9.0, 'ɑ', 52, 'modal>fry']];
const INH = [[0.05, 0.6], [6.0, 6.55]];
const TOUR = [[0.6, 1.9, 'ɑ', 52, 'modal'], [2.2, 3.5, 'ɑ', 52, 'breathy'], [3.8, 5.1, 'ɑ', 52, 'pressed'], [5.4, 6.7, 'u', 69, 'falsetto'], [7.0, 8.6, 'ɑ', 31, 'fry'], [8.9, 10.2, 'ɑ', 45, 'growl']];
const tour = process.argv[3] === 'tour', P = tour ? TOUR : PHRASE, inh = tour ? [[0.05, 0.55]] : INH, dur = tour ? 10.6 : 9.4;
const at = t => { let k = P.findIndex(([a, b]) => t >= a && t < b); if (k < 0) k = t < P[0][0] ? 0 : P.findIndex(([a]) => a > t) - 1; return Math.max(0, k < 0 ? P.length - 1 : k); };
const f0 = t => { const k = at(t), [a, b, , m] = P[k], prev = P[Math.max(0, k - 1)][3]; let x = hz(prev + (m - prev) * sm((t - a) / 0.07));
  if (P[k][4] === 'modal>fry') x = hz(m) * Math.pow(2, -1.35 * sm((t - a - 0.9) / 1.0));       // falls toward fry
  const vib = 20 * Math.sin(2 * Math.PI * 5.3 * t) * sm((t - a - 0.3) / 0.5); return x * Math.pow(2, vib / 1200); };
const quality = t => { const k = at(t), [a, b, , , q] = P[k];
  if (q === 'breathy>modal') { const x = sm((t - a) / 0.9); return { breathy: 1 - x + 1e-6, modal: x + 1e-6 }; }
  if (q === 'modal>fry') { const x = sm((t - a - 1.4) / 0.4); return { modal: 1 - x + 1e-6, fry: x + 1e-6 }; }
  return q; };
const shape = t => { const k = at(t), [a, , v] = P[k], pv = P[Math.max(0, k - 1)][2], A = shp(pv), B = shp(v), x = sm((t - a + 0.06) / 0.12);
  return { areas: A.a.map((y, j) => y * (1 - x) + B.a[j] * x), length: A.L * (1 - x) + B.L * x, velum: 0 }; };
const silentGaps = [[-1, P[0][0] - 0.02], ...(tour ? P.map(([a, b], k) => [b, k + 1 < P.length ? P[k + 1][0] : dur]) : [[P[4][1], P[5][0]]])];   // silent before the first note and between breaths
const r = phonate({ dur, f0, quality: t => (silentGaps.some(([a, b]) => t >= a + 0.02 && t < b - 0.02) ? { ...{ oq: 0.5, sq: 1, amax: 0, leak: 0.0, psub: 0 } } : quality(t)), shape, inhale: inh, seed: 9 });
let pk = 0; for (const v of r.out) pk = Math.max(pk, Math.abs(v)); const n = r.out.length, g = 0.8 / pk, b = Buffer.alloc(44 + 2 * n);
b.write('RIFF', 0); b.writeUInt32LE(36 + 2 * n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(44100, 24); b.writeUInt32LE(88200, 28);
b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(2 * n, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, r.out[i] * g)) * 32767), 44 + 2 * i);
fs.writeFileSync(process.argv[2], b); console.log(process.argv[2], dur, 's');
