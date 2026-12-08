// solos for Trajectory: the first string then the last; the hurdy-gurdy alone; everything but it; the whole piece with no room
const fs = require('fs'), pass = +(process.argv[2] || 2), sc = JSON.parse(fs.readFileSync(`pass${pass}.score.json`, 'utf8'));
const out = (f, o) => fs.writeFileSync(f, JSON.stringify({ ...sc, ...o }));
const strs = sc.events.filter(e => e.src === 'string' && e.note === 'E2');
const first = strs[0], last = strs[strs.length - 1];
out('the_first_string_then_the_last.score.json', { title: 'Trajectory: the first string, then the last', length: 16, layers: [], pedal: [], marks: [{ t: 0.5, label: 'I: dry' }, { t: 7, label: 'V: in the hall' }],
  events: [{ ...first, t: 0.5 }, { ...last, t: 7 }] });
out('the_hurdy_gurdy_alone.score.json', { title: 'Trajectory: the hurdy-gurdy alone', events: sc.events.filter(e => e.src === 'gurdy'), layers: [], pedal: [] });
out('everything_but_the_hurdy_gurdy.score.json', { title: 'Trajectory: everything but the hurdy-gurdy', events: sc.events.filter(e => e.src !== 'gurdy') });
out('the_whole_piece_with_no_room.score.json', { title: 'Trajectory with no room', room: false });
console.log('first', JSON.stringify(first), '\nlast', JSON.stringify(last));
