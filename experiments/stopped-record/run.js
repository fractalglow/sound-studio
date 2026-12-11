// Experiment: a record that stopped (2026-12-10). Heard Late's pass 4 network, with four ways of weighing a newcomer's
// persistence, run on 20 seeds. Writes results.json. usage: node run.js
const fs = require('fs'), { disrupt } = require('../../models/disrupt.js');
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
const T = { C: 0, F: 5, Bb: 10, Eb: 3, Ab: 8 };
const out = [];
for (const scenario of ['vision stays', 'vision stops after bar 60']) for (const rule of ['share', 'frozen', 'decay', 'neglect']) for (let seed = 1; seed <= 20; seed++) {
  const E = disrupt({ network, newcomers, bpm: 76, bars: 104, arrive: 12, path, degrees: [0, 5, 3, 4, 0, 1, 3, 4], seed, finalBars: 2, rit: 1.2, both: true, recordRule: rule, visionaryStops: scenario === 'vision stays' ? null : 60 });
  const mean = (b, i) => E.log[b].trust.reduce((a, r) => a + r[i], 0) / 3;
  const out_of_key = [[12, 40], [40, 88], [88, 104]].map(([a, b]) => { let n = 0, k = 0;
    for (const p of network) for (const q of E.lines[p.name]) { const bar = Math.floor(q.b / 4); if (bar < a || bar >= b || q.m == null) continue;
      const sc = [0, 2, 4, 5, 7, 9, 11].map(x => (x + T[E.log[bar].key]) % 12); n++; if (!sc.includes(((q.m % 12) + 12) % 12)) k++; } return +(k / n).toFixed(3); });
  const vis50 = E.log.findIndex((L, b) => b > 12 && mean(b, 2) >= 0.5);
  out.push({ scenario, rule, seed, liar_left: E.liarGone === null ? null : E.liarGone + 1, liar_end: +mean(103, 0).toFixed(3), liar_at_leaving: E.liarGone === null ? null : +mean(E.liarGone, 0).toFixed(3),
    crazy_end: +mean(103, 1).toFixed(3), trace: seed === 1 ? E.log.map((L, b) => [+mean(b, 0).toFixed(3), +mean(b, 1).toFixed(3), +mean(b, 2).toFixed(3)]) : undefined, keys: seed === 1 ? E.log.map(L => L.key) : undefined, vision_end: +mean(103, 2).toFixed(3), vision_half_at: vis50 < 0 ? null : vis50 + 1, out_of_key });
}
fs.writeFileSync('results.json', JSON.stringify(out, null, 0)); console.log(out.length, 'runs');
