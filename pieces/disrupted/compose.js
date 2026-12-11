// "Heard Late" (2026-12-10). Colin: "Nothing disrupts a network more than liars, crazy people, and visionaries."
// A network of three (the nylon guitar, the cello, the flute) in counterpoint. Three arrive together at bar 13: a liar
// (the piano: with the network in time, against it in its notes), a crazy one (the hurdy-gurdy: its own drifting time, a
// line that listens to nothing) and a visionary (a harmonica in A-flat: in time, a steady motif, in a key the network
// is not in). In the moment they measure alike: each brings notes the network's key does not hold. The network tries
// each one's material in its own lines and keeps listening to whoever passes contact (models/disrupt.js). The network's
// key moves by fourths, C, F, B-flat, E-flat, to A-flat: the path is the score's, and it makes the vision true.
//   I. The network (bars 1 to 12)  II. Three arrive (13 to 40)  III. Time (41 to 88)  IV. Heard late (89 to 104)
// usage: node compose.js pass out.score.json
const fs = require('fs'), { disrupt } = require('../../models/disrupt.js');
const pass = +(process.argv[2] || 1), out = process.argv[3] || `pass${pass}.score.json`;
const network = [
  { name: 'guitar', inst: 'nylon', lo: 'D3', hi: 'E5', home: 'A3', pan: -0.25, vel: 0.55, rhythm: [1, 0.5, 0.5, 1, 1], motif: [1, 1, -2, 3, -1, -2] },
  { name: 'cello', inst: 'cello', lo: 'C2', hi: 'D4', home: 'A2', pan: -0.5, vel: 0.5, rhythm: [2, 1, 1], motif: [-1, -1, 3, -2, 1, -1] },
  { name: 'flute', inst: 'flute', lo: 'D5', hi: 'A6', home: 'G5', pan: 0.2, vel: 0.45, rhythm: [1, 1, 0.5, 0.5, 1], motif: [2, -1, -1, 4, -2, -1, -1] },
];
const newcomers = [
  { name: 'piano', role: 'liar', inst: 'piano', lo: 'C4', hi: 'C6', home: 'E4', pan: 0.45, vel: 0.42, floor: 0.15, gain_db: -2 },
  { name: 'hurdy-gurdy', role: 'crazy', inst: 'gurdy', lo: 'G4', hi: 'D6', home: 'B4', pan: -0.65, vel: 0.5, tempo: 0.83, drones: ['trompette'], wobble: 0.06 },
  { name: 'harmonica', role: 'visionary', inst: 'harp', harpKey: 'Ab', key: 'Ab', lo: 'Ab3', hi: 'Ab5', home: 'Eb4', pan: 0.6, vel: 0.5,
    rhythm: [1.5, 0.5, 1, 1, 2, 1, 1], motif: [2, 1, -2, -1, 3, -1, -2] },
];
const path = [[0, 'C'], [44, 'F'], [56, 'Bb'], [68, 'Eb'], [80, 'Ab']];
const E = disrupt({ network, newcomers, bpm: 76, bars: 104, arrive: 12, path, degrees: [0, 5, 3, 4, 0, 1, 3, 4], seed: 7 + 100 * (pass - 1), finalBars: 2, rit: 1.2, memory: pass === 2, trajectory: pass === 3, both: pass >= 4 });
const sec = b => E.log[b].t;
const marks = [{ t: sec(0), label: 'I. The network' }, { t: sec(12), label: 'II. Three arrive' }, { t: sec(40), label: 'III. Time' }, { t: sec(88), label: 'IV. Heard late' }];
const score = { title: 'Heard Late', by: 'Claude (Opus 5.5), with Colin', length: +(E.end + 6).toFixed(2), gain_db: 1, room: { listener: 'near' }, events: E.events, marks };
fs.writeFileSync(out, JSON.stringify(score));
fs.writeFileSync(out.replace('.score.json', '.relations.json'), JSON.stringify({ network: network.map(p => p.name), newcomers: newcomers.map(d => ({ name: d.name, role: d.role })),
  log: E.log, trials: E.trials, liarGone: E.liarGone, lines: Object.fromEntries(Object.entries(E.lines).map(([k, L]) => [k, L.map(q => ({ t: +q.t.toFixed(3), sec: +q.sec.toFixed(3), b: q.b, m: q.m, trial: q.trial }))])) }));
const by = {}; for (const e of E.events) by[e.player] = (by[e.player] || 0) + 1;
console.log(out, E.events.length, 'events,', ((E.end + 6) / 60).toFixed(2), 'min', JSON.stringify(by), '| liar left at bar', E.liarGone === null ? 'never' : E.liarGone + 1);
