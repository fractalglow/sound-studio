// Composing aid for "Rain Learns the Tune": writes the score (plain JSON). The score is the work.
const fs = require('fs');
const { noteToHz } = require('../../models/score.js');
const pass = process.argv[2] || '1';
const BPM = 84, B = 60 / BPM, BAR = 4 * B;
const r = n => +(3000 / noteToHz(n)).toFixed(3);            // bubble radius that sings note n (f0 r ~ 3 m/s)
const ev = [], layers = [];
let rngS = 77; const rnd = () => (rngS = (rngS * 16807) % 2147483647) / 2147483647;
const ROOT = { Am: 'A2', Em: 'E2', F: 'F2', C: 'C3', G: 'G2', Dm: 'D2', E: 'E2' };
const TONES = { Am: ['A', 'C', 'E'], Em: ['E', 'G', 'B'], F: ['F', 'A', 'C'], C: ['C', 'E', 'G'], G: ['G', 'B', 'D'], Dm: ['D', 'F', 'A'], E: ['E', 'G#', 'B'] };
const SCALE = ['A4', 'C5', 'D5', 'E5', 'G5', 'A5', 'C6'];   // A minor pentatonic, the rain's first tuning

function bar(t, chord, o = {}) {                            // strums and a wooden bass bar
  const v = o.v ?? 1;
  // pass 2: three strums a bar, softer: the accompaniment sits under the tune instead of around it
  ev.push({ t, src: 'strum', chord, dir: 'down', vel: 0.36 * v, pan: -0.2, len: 1.6 * B, spread_ms: 16 });
  ev.push({ t: t + 1.5 * B, src: 'strum', chord, dir: 'up', vel: 0.22 * v, pan: -0.2, len: 0.6 * B, spread_ms: 10 });
  ev.push({ t: t + 2 * B, src: 'strum', chord, dir: 'down', vel: 0.3 * v, pan: -0.2, len: 2 * B, spread_ms: 16 });
  ev.push({ t, src: 'stone', note: ROOT[chord], material: 'wood', at: 0.35, vel: 0.38 * v, pan: 0 });   // pass 4: lighter, the low end was heavy
}
const up8 = s => s.replace(/([A-G]#?)(\d)/g, (m, n, o) => n + (+o + 1));   // pass 2: the tune an octave up, above the chords
function melody(t, notes, o = {}) { ev.push({ t, src: 'phrase', bpm: BPM, vel: o.vel ?? 0.9, pan: 0.3, notes: up8(notes), ring: 0.4 }); }
function drop(t, n, o = {}) { ev.push({ t, src: 'drop', r_mm: r(n), xi: 0.02, vel: o.vel ?? 0.6, pan: o.pan ?? (rnd() * 1.4 - 0.7), _note: n }); }
function rain(from, to, curve) { layers.push({ src: 'rain', from, to, intensity: curve, r_mm: [0.4, 3], vel: 0.42, seed: Math.round(from * 10) + 3 }); }

const VERSE = ['Am', 'Em', 'F', 'C'], REFRAIN = ['C', 'G', 'Am', 'F', 'G', 'C'], BRIDGE = ['Dm', 'Am', 'F', 'E'];
const V1 = 'E4:1 A4:1.5 B4:0.5 C5:1 | B4:2 G4:1 E4:1 | F4:1 A4:1 C5:1 D5:1 | E5:2 D5:1 C5:1';
const V2 = 'E4:1 A4:1.5 B4:0.5 C5:1 | B4:2 G4:1 E4:1 | F4:1 A4:1 C5:1 D5:1 | E5:1.5 D5:0.5 C5:1 B4:1';
const HOOK = 'G4:1 C5:1 E5:2 | D5:1 C5:1 B4:2 | C5:1 A4:1 E5:2 | D5:1 C5:1 A4:1 C5:1 | D5:1 E5:1 D5:1 B4:1 | C5:4';
const flat = s => s.replace(/\|/g, ' ').trim().split(/\s+/).join(' ');
const hookNotes = flat(HOOK).split(' ').map(x => x.split(':'));

let t = 0;
// Intro: weather only, and the bass bar
rain(0, 2 * BAR + 0.5, [[0, 0], [1.5, 7], [2 * BAR, 5]]);
ev.push({ t: 0.2, src: 'stone', note: 'A2', material: 'wood', at: 0.35, vel: 0.4 }); ev.push({ t: BAR, src: 'stone', note: 'A2', material: 'wood', at: 0.35, vel: 0.4 });
t = 2 * BAR;
// Verse 1: random rain continues, lighter
VERSE.forEach((c, i) => bar(t + i * BAR, c)); melody(t, flat(V1)); rain(t, t + 4 * BAR, [[t, 4], [t + 4 * BAR, 2]]);
t += 4 * BAR;
// Refrain 1: rain begins to relate: a few drops tuned to the chord's tones, at random times
REFRAIN.forEach((c, i) => { bar(t + i * BAR, c); for (let k = 0; k < 3; k++) { const tn = TONES[c][Math.floor(rnd() * 3)]; drop(t + i * BAR + rnd() * BAR, tn + (rnd() < 0.5 ? '5' : '6'), { vel: 0.45 }); } });
melody(t, flat(HOOK)); rain(t, t + 6 * BAR, 1.5);
t += 6 * BAR;
// Verse 2: drops tuned to the scale, still at random times
VERSE.forEach((c, i) => { bar(t + i * BAR, c); for (let k = 0; k < 5; k++) drop(t + i * BAR + rnd() * BAR, SCALE[Math.floor(rnd() * SCALE.length)], { vel: 0.45 }); });
melody(t, flat(V2)); t += 4 * BAR;
// Refrain 2: drops on the pulse (eighths), arpeggiating the chord
REFRAIN.forEach((c, i) => { bar(t + i * BAR, c); for (let k = 0; k < 8; k += 2) drop(t + i * BAR + (k + 1) * B / 2, TONES[c][(k / 2) % 3] + '5', { vel: 0.4, pan: -0.45 }); });
melody(t, flat(HOOK)); t += 6 * BAR;
// Bridge: the guitar thins; the rain plays its own line
const LINE = ['D5', 'F5', 'A5', 'F5', 'E5', 'C5', 'A4', 'C5', 'F5', 'A5', 'C6', 'A5', 'G#5', 'B5', 'E5', 'B5'];
BRIDGE.forEach((c, i) => bar(t + i * BAR, c, { v: 0.7 }));
LINE.forEach((n, k) => { drop(t + k * B, n, { vel: 0.7, pan: -0.4 }); });
t += 4 * BAR;
// Final refrain: crescendo; the rain sings the hook back an octave up, half a beat behind
REFRAIN.forEach((c, i) => bar(t + i * BAR, c));
melody(t, flat(HOOK));
let u = t; hookNotes.forEach(([n, d]) => { const up = n.replace(/\d/, m => +m + 1); drop(u + B / 2, up, { vel: 0.5, pan: -0.45 }); u += +d * B; });   // unison with the raised tune, half a beat behind; pass 3: softer than what it echoes
// pass 4: a dynamic shape for the whole song (pass 3 sat near -20 dB from 0:06 to 1:31):
// verses soft, refrains fuller, the bridge drops away, the last refrain builds to the loudest point.
const S = b => b * BAR;
const dyn = [[0, -7], [S(2), -7], [S(6) - 0.3, -6], [S(6), -2], [S(12) - 0.3, -2], [S(12), -6], [S(16) - 0.3, -5], [S(16), -1], [S(22) - 0.3, 0],
             [S(22), -10], [S(26) - 0.3, -9], [S(26), -6], [S(31), 5], [S(32) + 2, 5]];
t += 6 * BAR;
// Outro: the weather returns and thins; the bass bar alone
rain(t, t + 2 * BAR + 4, [[t, 0], [t + 1, 6], [t + 2 * BAR + 4, 0]]);
ev.push({ t, src: 'stone', note: 'A2', material: 'wood', at: 0.35, vel: 0.45 }); ev.push({ t: t + BAR, src: 'stone', note: 'A2', material: 'wood', at: 0.35, vel: 0.35 });
drop(t + 2 * BAR + 1, 'E5', { vel: 0.6, pan: 0 });
const length = +(t + 2 * BAR + 5).toFixed(2);
const score = { title: `Rain Learns the Tune, pass ${pass}`, by: 'Claude (Opus 5.5)', length, gain_db: 6, dynamics: dyn, events: ev, layers,
  note: 'Intro (weather), verse, refrain, verse, refrain, bridge, final refrain with crescendo, outro. The rain begins random and, section by section, tunes to the chords, the scale, the pulse, a line of its own, and finally the refrain.' };
fs.writeFileSync(`pass${pass}.score.json`, JSON.stringify(score, null, 1));
console.log('length', length, 's; events', ev.length, '; sections at', [0, 2, 6, 12, 16, 22, 26, 32].map(b => (b * BAR).toFixed(1)).join(' '));
