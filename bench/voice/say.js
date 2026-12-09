// Voice v1.4 and later, listening: one spoken sentence through the tube. Phonemes (ARPAbet) with durations in seconds, and a speaking
// pitch: a few anchors (phoneme index -> Hz) joined smoothly, falling at the end, with a slight drift. Nothing here is fitted.
// usage: node say.js out.wav
const { plan } = require('../../models/voice/speech.js'); const { phonate } = require('../../models/voice/larynx.js'); const fs = require('fs');

// "Your ears are the better judge here."  (from the conversation; durations are choices, stressed vowels longer)
const PH = [['y', 0.06], ['uh', 0.09], ['r', 0.06],
            ['ih', 0.11], ['r', 0.05], ['z', 0.09],
            ['aa', 0.10], ['r', 0.05],
            ['dh', 0.05], ['ah', 0.06],
            ['b', 0.07], ['eh', 0.13], ['t', 0.06], ['er', 0.12],
            ['jh', 0.10], ['ah', 0.14], ['jh', 0.13],
            ['h', 0.07], ['iy', 0.17], ['r', 0.14]];
// pitch anchors: [phoneme index, Hz] (a statement: up on "ears", highest on "BEtter", down through "judge", falling on "here")
const F0 = [[0, 112], [3, 126], [6, 116], [9, 110], [11, 138], [13, 118], [15, 124], [16, 112], [18, 104], [19, 84]];

const P = plan(PH, { lead: 0.25, tail: 0.35 }), S = P.segments, mid = k => S[k].t + S[k].d / 2;
const sm = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const f0 = t => { const pts = F0.map(([k, hz]) => [mid(k), hz]);
  if (t <= pts[0][0]) return pts[0][1]; if (t >= pts[pts.length - 1][0]) return pts[pts.length - 1][1];
  const i = pts.findIndex(([a]) => a > t) - 1, [a, x] = pts[i], [b, y] = pts[i + 1];
  return (x + (y - x) * sm((t - a) / (b - a))) * (1 + 0.006 * Math.sin(2 * Math.PI * 3.1 * t)); };
const r = phonate({ dur: P.dur, f0, quality: P.quality, shape: P.shape, tract: { turbulence: 1 }, seed: 21 });

let pk = 0; for (const v of r.out) pk = Math.max(pk, Math.abs(v)); const n = r.out.length, g = 0.8 / pk, b = Buffer.alloc(44 + 2 * n);
b.write('RIFF', 0); b.writeUInt32LE(36 + 2 * n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(44100, 24); b.writeUInt32LE(88200, 28);
b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(2 * n, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, r.out[i] * g)) * 32767), 44 + 2 * i);
fs.writeFileSync(process.argv[2], b);
fs.writeFileSync(process.argv[2].replace(/\.wav$/, '.json'), JSON.stringify({ phonemes: PH, f0: F0, segments: S, dur: P.dur }));
console.log(process.argv[2], P.dur.toFixed(2), 's');
