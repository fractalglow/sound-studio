// "The Wheel", a first study on the hurdy-gurdy. Aim, written before any note: held, but alive. A sound that does not
// stop: first breathing slowly, an air over a G drone; then, after one breath of silence, a dance in C where the
// turning wheel itself keeps the time and the chien's buzz is the drum.
const { Score } = require('../lib.js');
const pass = +(process.argv[2] || 1);
const S = new Score('The Wheel', 60);
const AIR = 'D5:2 B4:1 C5:1 D5:2 E5:2 D5:1 C5:1 B4:1 A4:1 B4:4 ' +
            'G4:1 A4:1 B4:2 C5:1 B4:1 A4:2 G4:1 A4:1 B4:1 C5:1 D5:4 ' +
            'E5:2 F#5:1 G5:1 D5:3 C5:1 B4:2 A4:2 G4:4';
const beats = s => s.trim().split(/\s+/).reduce((a, x) => a + +x.split(':')[1], 0);
const airLen = beats(AIR) * 60 / 60;
S.mark(0, 'an air over a G drone: the wheel breathing');
S.rain(0, 8, [[0, 0], [1, 1.2], [8, 0]], { vel: 0.22 });
S.add({ t: 0.3, src: 'gurdy', len: airLen + 1.5, bpm: 60, notes: 'r:1.5 ' + AIR, drones: ['gros', 'mouche'], speed: 0.85, wobble: 0.035, vel: 0.75 });
const t2 = 0.3 + airLen + 1.5 + 1.4;                                // the wheel stops; one breath
const A = 'G4:1 C5:1 E5:1 D5:2 C5:1 B4:1 C5:1 D5:1 G4:3 A4:1 B4:1 C5:1 D5:1 E5:1 F5:1 E5:2 D5:1 C5:3 ';
const Bp = 'E5:1 F5:1 G5:1 G5:2 E5:1 F5:1 E5:1 D5:1 E5:3 D5:1 C5:1 B4:1 C5:1 D5:1 E5:1 D5:2 B4:1 C5:3 ';
const DANCE = A + A + Bp + A, bpm = 132, beat = 60 / bpm, dLen = beats(DANCE) * beat;
S.mark(t2, 'a dance in C: the wheel keeps the time, the chien is the drum');
S.add({ t: t2, src: 'gurdy', len: dLen + 0.3, bpm, notes: DANCE, drones: ['gros', 'petit', 'trompette'], coups: 'X . x', speed: 1.0, vel: 0.8 });
// the stone joins on the first beat of each bar from the second half (the B strain), as the dance grows
if (pass >= 1) for (let bar = 16; bar < 32; bar++) S.stone(t2 + bar * 3 * beat + 0.01, bar % 4 === 0 ? 'C3' : 'G2', { vel: 0.35 });
S.mark(t2 + 16 * 3 * beat, 'the stone joins');
const sc = S.write(`pass${pass}.score.json`, { tail: 2, gain_db: 0, note: 'Aim: held, but alive.' });
console.log('pass', pass, 'length', sc.length, 'air', airLen, 'dance', dLen.toFixed(1));
