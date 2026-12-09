// Voice v1.0 step 2, listening: "ama ana anga" (the velum opening a little before each closure and shutting after the
// release, as speakers do), and a hummed /m/ with and without the sinuses.
// usage: node hum.js out.wav f0 mode   (mode: vcv | hum | hum_nosinus)
const { Tract, resample, STORY, NASAL } = require('../../models/voice/tract.js'); const { glottalFlow } = require('../../models/voice/glottis.js');
const fs = require('fs'); const [, , out, f0s, mode] = process.argv, f0 = +f0s, SR = 44100, N = 40;
const A0 = Array.from(resample(STORY['ɑ'].area_cm2, N)), L0 = STORY['ɑ'].dx_cm * 44, dx = L0 / N;
const closeIdx = cm => cm === 0 ? N - 1 : Math.max(0, N - 1 - Math.round(cm / dx));
const sm = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
let plan, dur;
if (mode === 'vcv') {     // [start, closure cm from lips]: closure 0.10 s in, held 0.30 s, released; each syllable 1.0 s
  plan = [[0.3, 0], [1.3, 1.8], [2.3, 6.0]]; dur = 3.6;
} else { plan = [[0.35, 0]]; dur = 2.6; }
const shapeAt = t => {
  const a = A0.slice(); let vel = 0;
  for (const [t0, cm] of plan) {
    const hold = mode === 'vcv' ? 0.3 : 1.8, c0 = t0 + 0.1, c1 = c0 + hold;
    const k = closeIdx(cm), close = sm((t - c0 + 0.04) / 0.04) * (1 - sm((t - c1) / 0.04));       // 40 ms to close, 40 ms to open
    for (let j = Math.max(0, k - 1); j <= Math.min(N - 1, k + 1); j++) a[j] = a[j] * (1 - close) + (close >= 0.999 ? 0 : 0.0) * close;
    if (cm === 0) a[N - 1] = a[N - 1] * (1 - close);
    if (close >= 0.999) { a[k] = 0; if (cm === 0) a[N - 1] = 0; }
    vel = Math.max(vel, 0.4 * sm((t - c0 + 0.12) / 0.06) * (1 - sm((t - c1 - 0.06) / 0.06)));     // velum: opens 80 ms early, shuts 60 ms late
  }
  return { a, vel };
};
const n = Math.round(dur * SR), amp = t => 260 * Math.min(1, t / 0.06) * Math.min(1, Math.max(0, (dur - 0.25 - t) / 0.1));
const ug = glottalFlow({ fs: SR, dur, f0: t => f0 * Math.pow(2, 14 / 1200 * Math.sin(2 * Math.PI * 5.2 * t) * Math.min(1, Math.max(0, (t - 0.4) / 0.5))), amp, seed: 3 });
const T = new Tract({ sections: N, nasal: true, sinuses: mode !== 'hum_nosinus' }), y = new Float64Array(n);
for (let i0 = 0; i0 < n; i0 += 64) { const s = shapeAt(i0 / SR); T.shape(s.a, L0, { velum: s.vel }); y.set(T.run(ug.subarray(i0, Math.min(n, i0 + 64))), i0); }
let pk = 0; for (const v of y) pk = Math.max(pk, Math.abs(v)); const g = 0.8 / pk;
const buf = Buffer.alloc(44 + 2 * n); buf.write('RIFF', 0); buf.writeUInt32LE(36 + 2 * n, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(2 * n, 40);
for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, y[i] * g)) * 32767), 44 + 2 * i);
fs.writeFileSync(out, buf); console.log(out, 'peak', pk.toExponential(2));
