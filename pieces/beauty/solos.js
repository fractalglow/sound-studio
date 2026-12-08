// solos for More Than Its Shape: the two tones alone; the drone with nature's seventh; the drone with the tempered C; no room
const fs = require('fs'), pass = +(process.argv[2] || 1), sc = JSON.parse(fs.readFileSync(`pass${pass}.score.json`, 'utf8'));
const out = (f, o) => fs.writeFileSync(f, JSON.stringify({ ...sc, layers: [], pedal: [], ...o }));
out('the_two_tones_alone.score.json', { title: 'More Than Its Shape: the two tones alone', events: sc.events.filter(e => e.src === 'synth' && e.f0 === 220) });
const drone = { ...sc.events.find(e => e.src === 'gurdy'), t: 0.5, len: 14, notes: 'A4:14' };
const seventh = f0 => ({ t: 2.5, src: 'synth', patch: 'sine', f0, len: 11, vel: 0.3 * Math.pow(7, -0.35), pan: 0.2, amp: { a: 1.5, d: 1, s: 1, r: 2 } });
out('the_drone_with_natures_seventh.score.json', { title: "More Than Its Shape: the drone with nature's seventh (513.9 Hz)", length: 17, marks: [], events: [drone, seventh(73.416 * 7)] });
out('natures_seventh_and_the_tempered_C.score.json', { title: "More Than Its Shape: nature's seventh and the tempered C together, over the drone", length: 17, marks: [], events: [drone, seventh(73.416 * 7), seventh(523.251)] });
out('the_whole_piece_with_no_room.score.json', { title: 'More Than Its Shape with no room', room: false, layers: sc.layers, pedal: sc.pedal });
