// Voice v1.0 step 4, test: utterances through the speaking tube. usage: node consonants.js outdir set [turbulence]
//   set: fric (aCa for f th s sh, voiceless), all (aCa for every consonant), cv (Ca syllables for the recognition test)
const { phonate } = require('../../models/voice/larynx.js'); const { plan } = require('../../models/voice/speech.js'); const fs = require('fs');
const [, , out, set, ks, gn, sts] = process.argv, turb = +(ks || 10), gnoise = gn === undefined || gn === '-' ? undefined : +gn, st = sts ? +sts : undefined;
const SETS = { fric: ['f', 'th', 's', 'sh'], all: ['p', 'b', 't', 'd', 'k', 'g', 'f', 'v', 'th', 'dh', 's', 'z', 'sh', 'zh', 'h', 'm', 'n', 'ng', 'l', 'r', 'w', 'y', 'ch', 'jh'] };
const wav = (path, y) => { let pk = 0; for (const v of y) pk = Math.max(pk, Math.abs(v)); const n = y.length, g = 0.8 / (pk || 1), b = Buffer.alloc(44 + 2 * n);
  b.write('RIFF', 0); b.writeUInt32LE(36 + 2 * n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(44100, 24); b.writeUInt32LE(88200, 28);
  b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(2 * n, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, y[i] * g)) * 32767), 44 + 2 * i);
  fs.writeFileSync(path, b); };
const meta = {}; const items = set === 'cv' ? JSON.parse(process.argv[7] || '[]') : SETS[set].map(c => [`aa ${c} aa`, `a_${c}`]);
for (const [ph, name] of items) {
  const P = plan(ph, { lead: 0.2, ...(process.env.FRIC_AREAS ? { areas: JSON.parse(process.env.FRIC_AREAS) } : {}) }); const r = phonate({ dur: P.dur, f0: t => 120 * (1 - 0.06 * t), quality: P.quality, shape: P.shape, tract: { turbulence: turb, ...(st ? { strouhal: st } : {}) }, ...(gnoise !== undefined ? { noise: gnoise } : {}), seed: 3 });
  wav(`${out}/cons_${name}.wav`, r.out); meta[name] = { ph, segments: P.segments, dur: P.dur };
}
fs.writeFileSync(`${out}/cons_${set}_meta.json`, JSON.stringify({ turbulence: turb, items: meta })); console.log('done', Object.keys(meta).length);
