// Listening: the listening slide player (models/slideplayer.js) in one chorus of Discontinuity Blues' form, in E at
// 80 bpm: the piece's boogie piano (honky-tonk, pass 3's) and stomp, an organ holding each bar's chord (808000000,
// rotors slow, fast for the turnaround's first two bars), and the slide answering in open E. Twelve bars and a last E.
// usage: node chorus.js out.wav [deaf]   (deaf: the same notes, the player not listening; see slideplayer.js)
const { renderScore } = require('../../models/score.js'); const { slidePlayer, spHz } = require('../../models/slideplayer.js'); const fs = require('fs');
const deaf = process.argv[3] === 'deaf';
const BPM = 80, B = 60 / BPM, BAR = 4 * B, T0 = 0.5, SW = 2.5 / 3.5, HONKY = { mistune: 14, felt: 1.8 };
const FORM = ['E', 'E', 'E', 'E', 'A', 'A', 'E', 'E', 'B', 'A', 'E', 'B', 'E'];
const CH = { E: { lh: ['D4', 'G#4', 'B4'], b: ['E2', 'G#2', 'B2', 'C#3', 'D3', 'C#3', 'B2', 'G#2'], org: ['E3', 'G#3', 'B3', 'D4'], root: 'E2' },
             A: { lh: ['G3', 'C#4', 'E4'], b: ['A2', 'C#3', 'E3', 'F#3', 'G3', 'F#3', 'E3', 'C#3'], org: ['E3', 'G3', 'A3', 'C#4'], root: 'A2' },
             B: { lh: ['A3', 'D#4', 'F#4'], b: ['B1', 'D#2', 'F#2', 'G#2', 'A2', 'G#2', 'F#2', 'D#2'], org: ['D#3', 'F#3', 'A3', 'B3'], root: 'B1' } };
const ev = [], ctx = [], REG = '808000000', OR = [[0.5, 1], [1, 1]];   // the organ's two drawbars: 16' and 8', both out
const piano = (t, note, vel, len) => { ev.push({ t: +t.toFixed(4), src: 'piano', note, vel, len, pan: -0.05, ...HONKY }); ctx.push({ t: t - T0, len, hz: spHz(note), amp: vel, t60: 2.5 }); };
FORM.forEach((c, b) => { const t = T0 + b * BAR, x = CH[c], last = b === FORM.length - 1;
  if (last) { ['E2', 'B2', 'D3', 'G#3'].forEach(n => piano(t, n, 0.3, 4)); }
  else { for (let k = 0; k < 8; k++) piano(t + Math.floor(k / 2) * B + (k % 2) * B * SW, x.b[k], (k % 2 ? 0.25 : 0.33) * 0.8, k % 2 ? 0.22 : 0.45);
    for (const beat of [1, 3]) x.lh.forEach((n, j) => piano(t + beat * B + 0.008 * j, n, 0.21 * 0.8, 0.3)); }
  for (const bt of last ? [0] : [0, 2]) ev.push({ t: +(t + bt * B).toFixed(4), src: 'stomp', vel: 0.45 * (bt === 0 ? 1.1 : 1), pan: -0.1, seed: 1700 + b * 4 + bt });
  const olen = last ? 5 : BAR - 0.05;
  ev.push({ t: +t.toFixed(4), src: 'organ', notes: x.org, len: olen, drawbars: REG, gain: 0.55 });
  x.org.forEach(n => ctx.push({ t: t - T0, len: olen, hz: spHz(n), amp: 0.3, t60: 1000, ratios: OR, root: spHz(x.root, 0) * 2 }));
});
ev.push({ t: T0, src: 'leslie', speed: 'slow' }, { t: T0 + 8 * BAR, src: 'leslie', speed: 'fast' }, { t: T0 + 10 * BAR, src: 'leslie', speed: 'slow' });
// the slide: what it means to play, bar and beat; the player decides where the glass goes
const at = (bar, beat) => bar * BAR + beat * B;
const I = (bar, beat, note, how, hold, o = {}) => ({ t: at(bar, beat), note, how, hold: hold * B, ...o, ...(o.glide ? { glide: o.glide * B } : {}) });
// (2026-12-08, Colin: "more slide notes which sustain for at least several beats, and in ascending and descending order")
// long notes, two to four beats; slow climbs and slow falls between them, glides of half a beat to two beats
const intents = [
  I(0, 0, 'A4', 'pass', 0.25, { vel: 0.62 }), I(0, 0.5, 'B4', 'land', 3.5, { pluck: false, glide: 0.4, vib: 12 }),          // in from below, held
  I(1, 1.5, 'E5', 'land', 2.5, { pluck: false, glide: 1.5, vib: 14 }),                                                       // a slow climb to E
  I(2, 0, 'D5', 'land', 2, { pluck: false, glide: 0.5, vib: 10 }), I(2, 2, 'B4', 'land', 2, { pluck: false, glide: 0.75, vib: 12 }),   // and down
  I(3, 0, 'G4', 'blue', 2, { pluck: false, glide: 0.75, resolve: 'G#4' }), I(3, 2.5, 'E4', 'land', 3.5, { pluck: false, glide: 1, vib: 12 }),
  I(4, 2, 'A4', 'land', 1, { glide: 1, vel: 0.6 }), I(4, 3.5, 'C#5', 'lean', 2.5, { pluck: false, glide: 1, vib: 12 }),     // up over the A chord
  I(5, 2.5, 'E5', 'land', 3.5, { pluck: false, glide: 1, vib: 14 }),
  I(6, 2, 'G4', 'blue', 2, { pluck: false, glide: 2 }), I(7, 0, 'E4', 'land', 3, { pluck: false, glide: 1, vib: 12 }),   // a long fall to the blue G, home to E
  I(8, 0, 'D#5', 'lean', 3, { glide: 1, vel: 0.62, vib: 12 }), I(9, 0, 'E5', 'land', 1.5, { pluck: false, glide: 1, vib: 10 }),   // climbing over B7 into A7
  I(9, 2.5, 'C#5', 'land', 1.5, { pluck: false, glide: 1, vib: 10 }),
  I(10, 0, null, 'land', 4, { chord: 1200, glide: 0.75, vel: 0.5, vib: 12 }),                                                 // the E chord at the twelfth
  I(11, 1, null, 'land', 2.5, { chord: 700, pluck: false, glide: 1.5, vib: 10 }),                                            // the whole chord slides down to B
  I(11, 3.5, null, 'pass', 0.5, { chord: 1100, vel: 0.5 }), I(12, 0, null, 'land', 6, { chord: 1200, pluck: false, glide: 0.4, vib: 14 }),
];
const sp = slidePlayer({ intents, context: ctx, t0: T0, start: 600, seed: 5, deaf, tone: { body: true, pol2: true, glass: 1, give: 0.25, pan: 0.25 } });
ev.push(...sp.events);
const r = renderScore({ length: T0 + 13 * BAR + 5, events: ev }), n = r.L.length, b = Buffer.alloc(44 + n * 4); let pk = 1e-9;
for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(r.L[i]), Math.abs(r.R[i]));
b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(r.sr, 24); b.writeUInt32LE(r.sr * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
for (let i = 0; i < n; i++) { b.writeInt16LE(Math.round(r.L[i] / pk * 0.9 * 32767), 44 + i * 4); b.writeInt16LE(Math.round(r.R[i] / pk * 0.9 * 32767), 46 + i * 4); }
fs.writeFileSync(process.argv[2], b);
fs.writeFileSync(process.argv[2].replace(/\.wav$/, '.player.json'), JSON.stringify({ log: sp.log, path: sp.path.filter((_, k) => k % 5 === 0) }));
console.log(process.argv[2], (n / r.sr).toFixed(1), 's,', sp.events.length, 'slide strings plucked');
for (const l of sp.log) console.log(JSON.stringify(l));
