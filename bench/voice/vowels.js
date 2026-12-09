// Voice v1.0, test 2: the eleven measured vowels sung in a row, the tube's shape gliding from one to the next.
// usage: node vowels.js out.wav f0 [scale=1] [order]
const { Tract, resample, STORY } = require('../../models/voice/tract.js');
const { glottalFlow } = require('../../models/voice/glottis.js');
const fs = require('fs');
const [, , out, f0s, scs] = process.argv, f0 = +f0s, scale = +(scs || 1);
const ORDER = (process.argv[5] || 'i ɪ e ɛ æ ʌ ɑ ɔ o ʊ u').split(' '), HOLD = 0.85, GLIDE = 0.15, SR = 44100, N = 40;
const shapes = ORDER.map(v => ({ v, a: resample(STORY[v].area_cm2, N), L: STORY[v].dx_cm * 44 * scale }));
const dur = 0.3 + ORDER.length * (HOLD + GLIDE) + 0.4, n = Math.round(dur * SR);
const amp = t => 280 * Math.min(1, t / 0.08) * Math.min(1, Math.max(0, (dur - 0.45 - t) / 0.12));
const vib = t => f0 * Math.pow(2, 18 / 1200 * Math.sin(2 * Math.PI * 5.2 * t) * Math.min(1, Math.max(0, (t - 0.5) / 0.6)));
const ug = glottalFlow({ fs: SR, dur, f0: vib, amp, seed: 7 });
const T = new Tract({ sections: N }), y = new Float64Array(n), BLK = 64, marks = [];
for (let i0 = 0; i0 < n; i0 += BLK) {                          // reshape the tube every 64 samples (1.5 ms)
  const t = Math.max(0, i0 / SR - 0.15), k = Math.min(ORDER.length - 1, Math.floor(t / (HOLD + GLIDE))), u = t - k * (HOLD + GLIDE);
  const a = shapes[k], b = shapes[Math.min(ORDER.length - 1, k + 1)], x = u < HOLD ? 0 : (u - HOLD) / GLIDE, s = x * x * (3 - 2 * x);
  T.shape(Array.from(a.a, (v, j) => v * (1 - s) + b.a[j] * s), a.L * (1 - s) + b.L * s);
  const seg = T.run(ug.subarray(i0, Math.min(n, i0 + BLK))); y.set(seg, i0);
}
ORDER.forEach((v, k) => marks.push({ v, t0: 0.15 + k * (HOLD + GLIDE) + 0.2, t1: 0.15 + k * (HOLD + GLIDE) + HOLD - 0.05 }));
let pk = 0; for (const v of y) pk = Math.max(pk, Math.abs(v)); const g = 0.8 / pk;
const buf = Buffer.alloc(44 + 2 * n); buf.write('RIFF', 0); buf.writeUInt32LE(36 + 2 * n, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(2 * n, 40);
for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, y[i] * g)) * 32767), 44 + 2 * i);
fs.writeFileSync(out, buf); fs.writeFileSync(out.replace('.wav', '.marks.json'), JSON.stringify({ f0, scale, marks, gain: g }));
console.log(out, dur.toFixed(2), 's, peak before gain', pk.toExponential(2));
