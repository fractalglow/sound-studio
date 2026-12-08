// usage: node room_ir.js out.wav place listener [closed]   An impulse response of the space, float32 stereo WAV,
// unnormalised: a source whose direct sound at 1 m has amplitude 1. For the ear's tests of the space.
const fs = require('fs'); const { roomRender } = require('./room.js');
const [, , out, place = 'stage', listener = 'middle', closed] = process.argv, sr = 44100;
const st = { L: new Float32Array(sr), R: new Float32Array(sr) }; st.L[0] = 1; st.R[0] = 1;
const { L, R, info } = roomRender({ [place]: st }, sr, { listener, cave: closed !== 'closed' });
const n = L.length, b = Buffer.alloc(44 + n * 8);
b.write('RIFF', 0); b.writeUInt32LE(36 + n * 8, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(3, 20); b.writeUInt16LE(2, 22);
b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 8, 28); b.writeUInt16LE(8, 32); b.writeUInt16LE(32, 34); b.write('data', 36); b.writeUInt32LE(n * 8, 40);
for (let k = 0; k < n; k++) { b.writeFloatLE(L[k], 44 + 8 * k); b.writeFloatLE(R[k], 48 + 8 * k); }
fs.writeFileSync(out, b); console.log(JSON.stringify(info));
