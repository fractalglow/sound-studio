// "First Duet", for cello and wooden flute: the first piece for the studio's two new voices. Aim, before any note:
// let each be heard alone first, then let them talk, then play together. D Dorian, unhurried, in the stone hall: the cello
// on the stage, the flute up in the gallery, so the bowed voice and the breathed one come from different heights.
//   1. The cello alone: a low line rising from D2, slurred, singing.
//   2. The flute answers alone, from above: the cello's opening shape, an octave and a fifth higher, breathing.
//   3. Talking: two-bar phrases passed back and forth; each answer turns the last one's ending upside down.
//   4. Together: the cello holds long notes under the flute's melody, then both move against each other, and arrive
//      on D, two octaves apart, held while the hall keeps them. (Pass 2: the notes I wrote end three octaves apart,
//      D2 and D5; I kept the notes and corrected this line.)
const { Score } = require('../lib.js');
const pass = +(process.argv[2] || 1);
const S = new Score('First Duet', 60), B = S.B, BAR = S.BAR;      // 60 bpm, a bar is 4 s
const cello = (t, notes, o = {}) => S.add({ t, src: 'cello', bpm: 60, notes, vel: o.vel ?? 0.65, vib: o.vib ?? 12, pan: -0.2, ...(o.swell != null ? { swell: o.swell } : {}), ...(o.gain_db ? { gain_db: o.gain_db } : {}) });
const flute = (t, notes, o = {}) => S.add({ t, src: 'flute', bpm: 60, notes, vel: o.vel ?? 0.65, place: 'gallery', pan: 0.2, ...(o.breath != null ? { breath: o.breath } : {}) });
let t = 0.5;
S.mark(t, '1. the cello alone');
cello(t, 'D2:2~ A2:2 D3:2~ E3:1 F3:1 G3:2~ F3:1 E3:1 D3:4 r:1', { vel: 0.7 });
t += 17;
S.mark(t, '2. the flute answers, from above');
flute(t, 'A5:1.5~ B5:0.5 C6:2 r:0.5 B5:1~ A5:1 G5:1 A5:3 r:1');
t += 12;
S.mark(t, '3. talking');
cello(t, 'A2:1 C3:1 D3:1~ E3:1 F3:2~ E3:2');                     // ends falling
flute(t + 8, 'F5:1 A5:1 G5:1~ F5:1 E5:2~ F5:2');                 // ends rising
cello(t + 16, 'G2:1 B2:1 D3:1~ C3:1 A2:2~ B2:2');
flute(t + 24, 'D5:1 F5:1 E5:1~ D5:1 C5:2~ D5:2 r:0.5');
t += 33;
S.mark(t, '4. together');
cello(t, 'D2:4~ C2:4 B1:4~ A1:4', { vel: 0.6, vib: 10, swell: 0.4, gain_db: pass < 3 ? 0 : 3 });   // pass 3: the flute sat 7.7 dB over
flute(t + 0.5, 'A5:2 G5:1 F5:1 E5:2~ D5:2 C5:1~ D5:1 E5:2 r:0.5 A4:1.5 B4:2~ C5:2', { vel: 0.68 });
t += 16;
S.mark(t, 'against each other, then home');
cello(t, 'D2:1 E2:1 F2:1 G2:1 A2:2~ G2:1 F2:1 E2:2~ D2:6', { vel: 0.62, vib: 12, gain_db: pass < 3 ? 0 : 7 });   // equals here: the flute sat 9.4 dB over
flute(t, 'F5:1 E5:1 D5:1 C5:1 B4:2~ C5:1 D5:1 C#5:2~ D5:6', { vel: 0.62 });
t += 16;
const sc = S.write(`pass${pass}.score.json`, { tail: 8, gain_db: 0, note: 'Aim: each voice alone, then talking, then together.' });
console.log('pass', pass, 'length', sc.length, 'events', sc.events.length);
