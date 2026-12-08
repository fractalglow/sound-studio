// Voice step 4, the recognition test's tokens: each consonant + /a/, at three pitches, by voice v1 (the tube; v1.1 since jet losses) and by
// singer v0.2 (the formant voice), same timing and pitch, dry, at 44.1 kHz; the test resamples them properly to 16 kHz
// (a first version made the 16 kHz copies here with two one-pole filters that cut from about 4 kHz: outtake voice 012).
// usage: node cv_tokens.js outdir
const { phonate } = require('../../models/voice/larynx.js'); const { plan } = require('../../models/voice/speech.js');
const { singInto } = require('../../models/singer.js'); const fs = require('fs'); const out = process.argv[2];
const CS = ['p', 'b', 't', 'd', 'k', 'g', 'f', 'v', 'th', 'dh', 's', 'z', 'sh', 'm', 'n', 'l', 'r', 'w', 'y', 'hh', 'ch', 'jh'];
const F0 = [110, 125, 140];
const down = (y, sr) => { const r = sr / 16000, n = Math.floor(y.length / r), o = new Float32Array(n); for (let i = 0; i < n; i++) { let a = 0, c = 0; const j0 = Math.floor(i * r); for (let j = j0; j < Math.min(y.length, j0 + Math.ceil(r)); j++) { a += y[j]; c++; } o[i] = a / c; } return o; };
const wav = (path, y) => { let pk = 0; for (const v of y) pk = Math.max(pk, Math.abs(v)); const n = y.length, g = 0.7 / (pk || 1), b = Buffer.alloc(44 + 2 * n);
  b.write('RIFF', 0); b.writeUInt32LE(36 + 2 * n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(44100, 24); b.writeUInt32LE(88200, 28);
  b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(2 * n, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, y[i] * g)) * 32767), 44 + 2 * i);
  fs.writeFileSync(path, b); };
const list = [];
for (const c of CS) for (const f0 of F0) {
  const ph = `${c === 'hh' ? 'h' : c} aa`;
  // v1.0: the tube
  const P = plan(ph, { lead: 0.25, tail: 0.3 }); P.segments; const r = phonate({ dur: P.dur, f0: t => f0 * (1 - 0.08 * t), quality: P.quality, shape: P.shape, tract: { turbulence: 1 }, seed: 11 });
  // a 16 kHz copy (a simple low-pass by averaging, then decimation: the recognizer's band is 8 kHz)
  wav(`${out}/v1_${c}_${f0}.wav`, r.out); list.push({ file: `v1_${c}_${f0}.wav`, voice: 'v1.1', c, f0 });
  // v0.2: the formant singer, the same syllable as one sung phrase
  const n = Math.round(P.dur * 44100), L = new Float32Array(n), R = new Float32Array(n);
  singInto(L, R, 44100, 0.25 + 0.08, { syl: [[0, ph, f0, 0.42, []]], vel: 0.5, pan: 0, seed: 11 });
  const z = new Float64Array(n); for (let i = 0; i < n; i++) z[i] = L[i] + R[i];
  wav(`${out}/v02_${c}_${f0}.wav`, z); list.push({ file: `v02_${c}_${f0}.wav`, voice: 'v0.2', c, f0 });
}
fs.writeFileSync(`${out}/tokens.json`, JSON.stringify(list)); console.log(list.length, 'tokens');
