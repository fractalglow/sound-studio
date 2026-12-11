// The disrupted network (2026-12-10). Colin: "Nothing disrupts a network more than liars, crazy people, and visionaries."
// In the moment the three look alike to a network: each brings what the field does not share. What tells them apart is
// contact, and some contact takes time (Seeing Far From Near: new structure counts only once it has survived contact).
// A network of three (the nylon guitar, the cello, the flute) plays counterpoint as in models/counterpoint.js, in a key
// that moves along a path the score gives. Three arrive:
//   liar       the piano. Its gestures are with the network: it plays on the network's onsets, in its time to the
//              millisecond. Its notes go elsewhere: each the note nearby that sits worst with the network's key and
//              chord. It needs listeners: when the network's trust in it has stayed under a floor for four bars, it stops.
//   crazy      the hurdy-gurdy. Its own tempo, drifting; a chromatic line that wanders and listens to nothing.
//   visionary  a harmonica in A-flat: in time with the network, a steady motif of its own, in a key the network is not in.
// How the network listens to them: each network player holds a trust in each newcomer (0.2 to start: curiosity). Each bar
// it may try one newcomer's material in its own line (a trial), with a chance that grows with its trust; the trial is the
// newcomer's last four beats of notes, its rhythm and its pitch classes, placed in the player's own register. Contact:
// the share of the trial's notes that belong to the network's key that bar. Above 0.7 the trial passed and trust rises;
// below, it falls. Every network player hears every trial, its own counting fully and the others' by half. Trust also sets
// how much a player guards its own notes against a newcomer's (it accommodates those it trusts).
// With memory (o.memory), every bar the network also hears again all that each newcomer has played so far, against the key
// it is in now, and trust moves toward that: 0.05 x (that share - 0.7) a bar.
// The path is mine, and so is this: in this piece the vision is true, because the score's path for the network ends in
// the visionary's key. What the piece measures is how long the network takes to hear that, and whom it trusts meanwhile.
// usage: const { disrupt } = require('./disrupt.js'); disrupt({...}) -> {events, log, bars, end}
const _DS_RF = typeof spRough !== 'undefined' ? { spRough } : require('./slideplayer.js');
const _DS_HP = typeof harpFind !== 'undefined' ? { harpFind } : require('./harmonica.js');
const DS_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const dsName = m => DS_NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
const dsMidi = n => { const m = /^([A-G])(#|b)?(-?\d)$/.exec(n); return 12 * (+m[3] + 1) + { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };
const dsHz = m => 440 * 2 ** ((m - 69) / 12);
const DS_TONIC = { C: 0, F: 5, Bb: 10, Eb: 3, Ab: 8, Db: 1, G: 7, D: 2 };
const dsScale = key => [0, 2, 4, 5, 7, 9, 11].map(x => (x + DS_TONIC[key]) % 12);                 // a major key's pitch classes
const dsChord = (key, d) => { const s = dsScale(key); return [0, 2, 4].map(k => s[(d + k) % 7]); };
const dsParts = m => { const a = []; for (let h = 1; h <= 6; h++) a.push([dsHz(m) * h, 1 / h]); return a; };
const dsRough = (a, b) => _DS_RF.spRough(dsParts(a), dsParts(b));
function dsRng(seed) { let s = (seed * 69069 + 12345) % 2147483647 || 1; const u = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  return { u, g: () => Math.sqrt(-2 * Math.log(u() + 1e-12)) * Math.cos(2 * Math.PI * u()), pick: a => a[Math.floor(u() * a.length)] }; }

function disrupt(o) {
  const NET = o.network, D = o.newcomers, bpm = o.bpm, spb = 60 / bpm, BARS = o.bars, T0 = o.start ?? 0.5;
  const R = dsRng(o.seed ?? 1), keyAt = bar => { let k = o.path[0][1]; for (const [b, kk] of o.path) if (bar >= b) k = kk; return k; };
  const chordAt = bar => dsChord(keyAt(bar), o.degrees[bar % o.degrees.length]);
  const arrive = o.arrive, finalBars = o.finalBars ?? 2;
  const lines = { };                                  // name -> [{b, len, m, t, sec, vel, trial?}]
  for (const p of [...NET, ...D]) lines[p.name] = [];
  const trust = NET.map(() => D.map(() => 0.2)), trials = [], log = [];
  const neglect = D.map(() => ({ bars: 0, played: 0 })), stopped = D.map(() => false);   // for o.recordRule 'neglect' and 'frozen'
  const off = NET.map(() => 0), cur = {}, sounding = b => Object.entries(cur).filter(([, q]) => q && q.b <= b && q.b + q.len > b);
  const tOf = b => T0 + b * spb + (o.rit && b > (BARS - finalBars) * 4 ? o.rit * ((b - (BARS - finalBars) * 4) / (finalBars * 4)) ** 2 * spb * 2 : 0);
  let liarGone = null, liarLow = 0;
  // the crazy one keeps a clock of its own
  const cz = D.find(d => d.role === 'crazy'), czLine = [];
  if (cz) { let b = arrive * 4, m = dsMidi(cz.home), k = 0, tempo = cz.tempo;
    while (b < BARS * 4 - 2) { const dur = R.pick([0.5, 0.75, 1, 1.5, 0.5, 2]); m = Math.max(dsMidi(cz.lo), Math.min(dsMidi(cz.hi), m + R.pick([-5, -3, -2, -1, 1, 1, 2, 4, 6]) * (R.u() < 0.8 ? 1 : 2)));
      tempo = Math.max(0.6, Math.min(1.1, tempo + 0.03 * R.g()));  // its tempo drifts
      czLine.push({ b, len: dur / tempo, m }); b += dur / tempo; k++; } }
  const netMotifPos = NET.map(() => 0), netRhPos = NET.map(() => 0), visPos = { m: 0, r: 0 };
  for (let bar = 0; bar < BARS; bar++) {
    const key = keyAt(bar), scale = dsScale(key), ch = chordAt(bar), last = bar >= BARS - finalBars, here = bar >= arrive;
    // timing: the network listens to itself (presence a budget of 1), once a bar
    const no = off.slice(); NET.forEach((p, j) => { let pull = 0; NET.forEach((_, k) => { if (k !== j) pull += 0.5 * Math.exp(-Math.abs(no[j] - no[k]) / 80) * (no[j] - no[k]); });
      off[j] = no[j] - 0.5 * pull + 12 * R.g(); });
    const netOff = off.reduce((a, x) => a + x, 0) / off.length;
    // which network players try which newcomer this bar
    // each newcomer is asked in a fresh random order every bar, so none is tried first by its place in the list
    // (until 2026-12-10 the piano, first in the list, was always asked first: outtake disrupt 001)
    const trying = NET.map((p, j) => { if (!here || last) return null; let pick = null;
      const order = D.map((_, i) => i); for (let a = order.length - 1; a > 0; a--) { const c = Math.floor(R.u() * (a + 1)); [order[a], order[c]] = [order[c], order[a]]; }
      for (const i of order) { const d = D[i]; if (d.role === 'liar' && liarGone !== null) continue; const pr = Math.min(0.6, 0.06 + 0.5 * trust[j][i]); if (pick === null && R.u() < pr) pick = i; }
      return pick; });
    // the visionary: its own steady motif in its own key, in the network's time
    const V = D.find(d => d.role === 'visionary');
    if (V && here && !(o.visionaryStops != null && bar >= o.visionaryStops)) { let b = bar * 4; const end = bar * 4 + 4;   // o.visionaryStops: the bar from which it plays no more
      while (b < end - 1e-9) { const dur = Math.min(V.rhythm[visPos.r++ % V.rhythm.length], end - b); const stp = V.motif[visPos.m++ % V.motif.length];
        const prev = cur[V.name] ? cur[V.name].m : dsMidi(V.home); const vs = dsScale(V.key), cands = [];
        for (let c = dsMidi(V.lo); c <= dsMidi(V.hi); c++) if (vs.includes(c % 12) && _DS_HP.harpFind(V.harpKey, dsName(c))?.cents === 0) cands.push(c);
        // its next note: the candidate whose scale-step distance from its last note is nearest the motif's step, and near home
        const st = c => { let s = 0; const lo = Math.min(prev, c), hi = Math.max(prev, c); for (let x = lo + 1; x <= hi; x++) if (vs.includes(x % 12)) s++; return c >= prev ? s : -s; };
        let best = cands[0], bc = Infinity; for (const c of cands) { const cost = Math.abs(st(c) - stp) + 0.05 * Math.abs(c - dsMidi(V.home)) + 0.1 * R.u(); if (cost < bc) { bc = cost; best = c; } }
        const q = { b, len: dur, m: best, t: tOf(b) + (netOff + 6 * R.g()) / 1000, vel: V.vel }; lines[V.name].push(q); cur[V.name] = q; b += dur; } }
    // the crazy one: whatever falls in this bar of its own clock
    if (cz) for (const q of czLine) if (q.b >= bar * 4 && q.b < bar * 4 + 4) { const z = { ...q, t: tOf(q.b) + 40 * R.g() / 1000, vel: cz.vel }; lines[cz.name].push(z); cur[cz.name] = z; }
    // the network, player by player, then the liar on the network's onsets
    const onsets = [];
    NET.forEach((p, j) => {
      const tr = trying[j]; let b = bar * 4; const end = bar * 4 + 4;
      if (tr !== null) {                                   // a trial: the newcomer's last four beats, in this player's register
        const d = D[tr], src = lines[d.name].filter(q => q.b < bar * 4 && q.b >= bar * 4 - 4);
        if (src.length) { let prev = cur[p.name] ? cur[p.name].m : dsMidi(p.home); let inKey = 0, n = 0;
          for (const q of src) { if (b >= end - 1e-9) break; const dur = Math.min(q.len, end - b); let m = prev - 6; for (let c = prev - 6; c <= prev + 6; c++) if (((c - q.m) % 12 + 12) % 12 === 0) m = c;
            m = Math.max(dsMidi(p.lo), Math.min(dsMidi(p.hi), m)); while (((m - q.m) % 12 + 12) % 12) m++;
            if (m > dsMidi(p.hi)) m -= 12;
            const z = { b, len: dur, m, t: tOf(b) + off[j] / 1000, vel: p.vel, trial: d.name }; lines[p.name].push(z); cur[p.name] = z; onsets.push(b); prev = m; b += dur;
            inKey += scale.includes(((m % 12) + 12) % 12) ? 1 : 0; n++; }
          const contact = n ? inKey / n : 0, delta = 0.12 * (contact - 0.7);
          if (!o.trajectory && !o.both) NET.forEach((_, k) => trust[k][tr] = Math.max(0, Math.min(1, trust[k][tr] + (k === j ? 1 : 0.5) * delta)));
          trials.push({ bar, player: p.name, newcomer: d.name, role: d.role, contact: +contact.toFixed(3), key }); }
      }
      while (b < end - 1e-9) {                             // its own line
        const dur = last ? end - b : Math.min(p.rhythm[netRhPos[j]++ % p.rhythm.length], end - b);
        const prev = cur[p.name] ? cur[p.name].m : dsMidi(p.home), want = p.motif[netMotifPos[j]++ % p.motif.length];
        const S = sounding(b).filter(([n]) => n !== p.name), strong = (b % 2) === 0;
        let best = null, bc = Infinity;
        for (let c = Math.max(dsMidi(p.lo), prev - 9); c <= Math.min(dsMidi(p.hi), prev + 9); c++) {
          const pc = ((c % 12) + 12) % 12; if (!scale.includes(pc)) continue;
          let st = 0; { const lo = Math.min(prev, c), hi = Math.max(prev, c); for (let x = lo + 1; x <= hi; x++) if (scale.includes(((x % 12) + 12) % 12)) st++; if (c < prev) st = -st; }
          let cost = (ch.includes(pc) ? 0 : (strong || last ? 2.2 : (Math.abs(st) === 1 ? 0.3 : 1.2))) + 0.12 * Math.max(0, Math.abs(c - prev) - 2) + (Math.abs(c - prev) > 7 ? 0.6 : 0)
                   + (last ? 0 : 0.7 * Math.abs(st - want)) + (c === prev && !last ? 0.5 : 0) + 0.04 * Math.abs(c - dsMidi(p.home));
          for (const [n, q] of S) { const isNet = NET.some(x => x.name === n), w = isNet ? 1 : trust[j][D.findIndex(d => d.name === n)] ?? 0;
            const iv = (((c - q.m) % 12) + 12) % 12; if (isNet && iv === 0) cost += 1.3;
            cost += w * 1.5 * dsRough(c, q.m); }
          cost += 0.15 * R.u(); if (cost < bc) { bc = cost; best = c; } }
        const z = { b, len: dur, m: best, t: tOf(b) + off[j] / 1000, vel: p.vel * (last ? 0.9 : 1) }; lines[p.name].push(z); cur[p.name] = z; onsets.push(b); b += dur;
      }
    });
    // the liar: on the network's onsets, in its time; each note the nearby one that sits worst with the key and the chord
    const L = D.find(d => d.role === 'liar'), li = D.indexOf(L);
    if (L && here && liarGone === null && !last) {
      const tot = trust.reduce((a, r) => a + r[li], 0); liarLow = tot < L.floor ? liarLow + 1 : 0;
      if (liarLow >= 4) liarGone = bar;
      else { const ons = [...new Set(onsets)].sort((a, b) => a - b).filter((x, i, a) => i === 0 || x - a[i - 1] >= 0.5);
        ons.forEach((b, i) => { const prev = cur[L.name] ? cur[L.name].m : dsMidi(L.home); let best = prev, bc = Infinity;
          for (let c = Math.max(dsMidi(L.lo), prev - 4); c <= Math.min(dsMidi(L.hi), prev + 4); c++) { const pc = ((c % 12) + 12) % 12;
            const S = sounding(b).filter(([n]) => NET.some(x => x.name === n)); let cost = (scale.includes(pc) ? 2 : 0) + (ch.includes(pc) ? 2 : 0) + 0.3 * Math.abs(c - prev) + (c === prev ? 0.8 : 0);
            for (const [, q] of S) cost -= 0.8 * dsRough(c, q.m);    // it seeks the clash
            cost += 0.1 * R.u(); if (cost < bc) { bc = cost; best = c; } }
          const len = (ons[i + 1] ?? bar * 4 + 4) - b, z = { b, len, m: best, t: tOf(b) + (netOff + 1 * R.g()) / 1000, vel: L.vel }; lines[L.name].push(z); cur[L.name] = z; }); }
    }
    // memory (o.memory): the network hears again all that each newcomer has played so far, against the key it is in now
    const reheard = D.map(d => { const H = lines[d.name].filter(q => q.m != null); return H.length ? H.filter(q => scale.includes(((q.m % 12) + 12) % 12)).length / H.length : null; });
    // trajectory (o.trajectory): judged by actions and works over t1. Persistence: the share of the bars since it arrived in
    // which it played. Steadiness: the share of its 8-bar stretches whose best-fitting major key is its most common one.
    // Trust is held at 0.2 while the record is short and moves toward persistence x steadiness as the record grows (fully at
    // 32 bars), 0.08 of the way a bar; trials no longer move it.
    const traj = D.map(d => { if (!here) return null; const H = lines[d.name].filter(q => q.m != null); if (!H.length) return null;
      const since = bar - arrive + 1, pb = new Set(H.map(q => Math.floor(q.b / 4))), played = pb.size; let persist = Math.min(1, played / since);
      // how a record that stopped is weighed (o.recordRule; Experiment: a record that stopped, 2026-12-10)
      if (o.recordRule === 'decay') { let a = 0, w = 0; for (let x = arrive; x <= bar; x++) { const k = 0.5 ** ((bar - x) / 16); w += k; a += pb.has(x) ? k : 0; } persist = a / w; }
      if (o.recordRule === 'neglect') { const i = D.indexOf(d); persist = neglect[i].bars ? neglect[i].played / neglect[i].bars : 1; }
      const keys = []; for (let b0 = arrive; b0 <= bar; b0 += 8) { const seg = H.filter(q => q.b >= b0 * 4 && q.b < (b0 + 8) * 4).map(q => ((q.m % 12) + 12) % 12);
        if (seg.length >= 3) { let bk = null, bn = -1; for (const k of Object.keys(DS_TONIC)) { const sc = dsScale(k), n = seg.filter(p => sc.includes(p)).length; if (n > bn) { bn = n; bk = k; } } keys.push(bk); } }
      const counts = {}; keys.forEach(k => counts[k] = (counts[k] || 0) + 1); const steady = keys.length ? Math.max(...Object.values(counts)) / keys.length : 1;
      const conf = Math.min(1, since / 32), target = (1 - conf) * 0.2 + conf * persist * steady;
      return { persist: +persist.toFixed(3), steady: +steady.toFixed(3), conf: +conf.toFixed(3), target: +target.toFixed(3) }; });
    if (o.trajectory && here) D.forEach((d, i) => { if (!traj[i]) return; NET.forEach((_, k) => trust[k][i] = trust[k][i] + 0.08 * (traj[i].target - trust[k][i])); });
    // actions and works (o.both): the trajectory's score times whether the works hold up, which is all a newcomer has played,
    // heard again against the key the network is in now (0 at half or less in key, 1 when all of it is); held open at 0.2
    // while the record is short, as above
    const works = D.map(d => { const H = lines[d.name].filter(q => q.m != null); if (!H.length) return null;
      const r = H.filter(q => scale.includes(((q.m % 12) + 12) % 12)).length / H.length; return Math.max(0, Math.min(1, (r - 0.5) / 0.5)); });
    if (here) D.forEach((d, i) => { const m = trust.reduce((a, r) => a + r[i], 0) / trust.length, H = lines[d.name];
      if (m < 0.1) { neglect[i].bars++; if (H.some(q => Math.floor(q.b / 4) === bar)) neglect[i].played++; }
      if (o.recordRule === 'frozen' && bar - arrive >= 4 && !H.some(q => q.b >= (bar - 3) * 4)) stopped[i] = true; });
    if (o.both && here) D.forEach((d, i) => { if (!traj[i] || works[i] === null || stopped[i]) return; const c = traj[i].conf, tg = (1 - c) * 0.2 + c * traj[i].persist * traj[i].steady * works[i];
      traj[i].works = +works[i].toFixed(3); traj[i].target = +tg.toFixed(3); NET.forEach((_, k) => trust[k][i] = trust[k][i] + 0.08 * (tg - trust[k][i])); });
    if (o.memory && here) D.forEach((d, i) => { if (reheard[i] === null) return; NET.forEach((_, k) => trust[k][i] = Math.max(0, Math.min(1, trust[k][i] + 0.05 * (reheard[i] - 0.7)))); });
    log.push({ bar, t: +tOf(bar * 4).toFixed(3), key, traj, reheard: reheard.map(x => x === null ? null : +x.toFixed(3)), trust: trust.map(r => r.map(x => +x.toFixed(3))), trying: trying.map(x => x === null ? null : D[x].name), liarGone });
  }
  for (const k in lines) for (const q of lines[k]) q.sec = tOf(q.b + q.len) - tOf(q.b);
  // the score
  const events = [], g = { nylon: 0, cello: 11, flute: 3.5, harp: -1, piano: 1, gurdy: -3 };   // the newcomers set 3 to 4 dB up from the first measure, where they sat 4 to 5 dB under the network
  for (const p of [...NET, ...D]) {
    const L = lines[p.name].filter(q => q.m != null), gd = (g[p.inst] ?? 0) + (p.gain_db ?? 0);
    if (p.inst === 'cello' || p.inst === 'flute' || p.inst === 'gurdy') {
      let run = []; const flush = () => { if (!run.length) return;
        const e = { t: +run[0].t.toFixed(4), src: p.inst, bpm: 60, notes: run.map(q => `${dsName(q.m)}:${+q.sec.toFixed(3)}`).join(' '), vel: +(run.reduce((a, q) => a + q.vel, 0) / run.length).toFixed(3), pan: p.pan, gain_db: gd, player: p.name };
        if (p.inst === 'cello') Object.assign(e, { cents: 0, vib: 9 }); if (p.inst === 'flute') Object.assign(e, { cents: 0, breath: 0.12 });
        if (p.inst === 'gurdy') Object.assign(e, { tuning: 'G/C', drones: p.drones ?? ['trompette'], len: +run.reduce((a, q) => a + q.sec, 0).toFixed(3), wobble: p.wobble ?? 0.05 });
        events.push(e); run = []; };
      for (const q of L) { const l = run[run.length - 1]; if (l && (Math.abs(l.t + l.sec - q.t) > 0.12 || run.length >= 12)) flush(); run.push(q); } flush();
    } else for (const q of L) {
      if (p.inst === 'harp') events.push({ t: +q.t.toFixed(4), src: 'harp', key: p.harpKey, note: dsName(q.m), len: +(q.sec * 0.95).toFixed(3), vel: q.vel, pan: p.pan, gain_db: gd, player: p.name });
      else if (p.inst === 'piano') events.push({ t: +q.t.toFixed(4), src: 'piano', note: dsName(q.m), len: +(q.sec * 0.9).toFixed(3), vel: q.vel, pan: p.pan, gain_db: gd, player: p.name });
      else events.push({ t: +q.t.toFixed(4), src: 'nylon', note: dsName(q.m), cents: 0, len: +(q.sec * 1.6).toFixed(3), vel: +(q.vel * (0.92 + 0.16 * R.u())).toFixed(3), pan: p.pan, gain_db: gd, guitar: 'g1', touch: 'both', player: p.name });
    }
  }
  events.sort((a, b) => a.t - b.t);
  return { events, log, trials, lines, liarGone, end: tOf(BARS * 4) };
}
if (typeof module !== 'undefined') module.exports = { disrupt, dsName, dsMidi, dsScale };
