// A slide player who listens (2026-12-08). Colin: "slide guitar is very contextual... A sustained slide guitar note
// interacts with all simultaneous notes and that shape then interacts with subsequent notes."
// Not a sound model (that is string "slide2" in score.js): a player that turns what it means to play into slide2 events,
// deciding where the glass goes by what is sounding with it. What it hears is the score's notes (their pitches, how
// loud, how far they have died away), not the rendered audio.
//
// The guitar: open E tuned by ear (E B E G# B E, each string pure against the low E: B +2.0 cents, G# -13.7 off equal
// temperament). The glass lies across the top four (E3 G#3 B3 E4): one hand position, in cents above the open strings,
// for all of them, so a string still ringing goes wherever the glass goes.
//
// The hand: a damped second-order system steered by a target, p'' = w^2 (r - p) - 2 z w p' (w = 2 pi x 2.6 Hz,
// z = 0.8: choices, a glide of about 0.2 s that settles with a trace of overshoot), integrated every 5 ms. So each move
// starts from where the last left the hand and how fast it was going.
// Aiming: for each note the hand sets out 0.10 s early for the place it knows by eye (equal temperament on that string),
// with a motor error (sd 6 cents). Then it listens: 0.18 s after the note (a reaction time) and every 0.2 s after,
// it moves the target to where the glass strings beat least against what else sounds, within 45 cents of the aim;
// Sethares' roughness (1993: Plomp and Levelt's curve, per pair of partials), plus a pull back toward the aim so it
// does not wander to another interval (weight 0.3, a choice).
// What a note means ("how"):
//   land: aim, then settle where it beats least.            pass: aim, no listening (a passing note).
//   lean: held sharp ("lean" cents, default 25) for the first half, then let back to where it beats least: tension
//         against the chord, then rest.
//   blue: held where it is aimed (no correcting), however it beats; with "resolve": a note, it then creeps there and
//         settles by ear.
// Glides: "glide": s, the hand travels that long to the note, plucked as it sets out if plucked at all (else 0.10 s ahead,
// at its own speed); the target moves on a minimum-jerk path and the hand follows it.
// Long notes (held 1.4 s or more): when the strings under the note have fallen to 0.1 of their pluck (-20 dB, about
// every two beats here), the player picks them again where the glass is, a little softer than the first pluck (x 0.85),
// as players keep a slide note going on an acoustic. (First tried at 0.3, -10 dB: a pick every 0.8 s, the note chopped.)
// Vibrato: on notes held 0.6 s or more, from 0.35 s, growing over 0.5 s, about the settled place ("vib" cents, default 10).
// Strings, chosen as the hand sets out: a plucked note goes on the string under the glass whose place for it is nearest
// the hand (or "string"); a note not plucked ("pluck": false) is carried by the string still ringing whose place is nearest,
// or plucked again if none still rings within 0.08 of a pluck's level (about 17 dB under a pluck of 0.6; a choice);
// "chord": a hand position, with "strings" to pluck there. When the hand sets off for a new note, each string still
// ringing that would beat at the new place more than twice as hard (per unit of loudness) as the chord's own root an
// octave up does against the same chord is damped (the player's fingers; the threshold a choice); the rest ring on.
const SP_OPEN = { E2: 0, B2: 1.955, E3: 0, 'G#3': -13.686, B3: 1.955, E4: 0 };   // pure against E
const SP_GLASS = ['E3', 'G#3', 'B3', 'E4'];
// "deaf": true, for comparison: equal-tempered open strings, no listening after the aim, no damping by ear.
const _spMidi = n => { const m = /^([A-G])(#|b)?(-?\d)$/.exec(n); if (!m) return null; return 12 * (+m[3] + 1) + { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };
const spHz = (n, c = 0) => 440 * 2 ** ((_spMidi(n) - 69 + c / 100) / 12);
function spRough(A, B) {                                     // Sethares 1993, over two lists of [Hz, amplitude]
  let d = 0;
  for (const [f1, a1] of A) for (const [f2, a2] of B) {
    const df = Math.abs(f1 - f2), s = 0.24 / (0.0207 * Math.min(f1, f2) + 18.96);
    d += Math.min(a1, a2) * (Math.exp(-3.5 * s * df) - Math.exp(-5.75 * s * df));
  }
  return d;
}
const spPartials = (hz, level, n = 8) => { const p = []; for (let k = 1; k <= n; k++) p.push([hz * k, level / k]); return p; };
function slidePlayer(o) {
  const ctx = o.context || [], dt = 0.005, W = 2 * Math.PI * 2.6, Z = 0.8, T60 = 4.5;
  let seed = o.seed ?? 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
  const ctxAt = t => { const out = [];                        // what else sounds at t: partials, by how far each note has died
    for (const c of ctx) { if (t < c.t || t > c.t + c.len + 0.3) continue;
      let lv = c.amp * 10 ** (-3 * (t - c.t) / (c.t60 ?? 3)); if (t > c.t + c.len) lv *= Math.exp(-(t - c.t - c.len) / 0.06);
      for (const [r, a] of (c.ratios || [[1, 1], [2, 0.5], [3, 0.33], [4, 0.25], [5, 0.2], [6, 0.17]])) out.push([c.hz * r, lv * a]); }
    return out; };
  const OPEN = o.deaf ? Object.fromEntries(Object.keys(SP_OPEN).map(k => [k, 0])) : SP_OPEN;
  const openHz = s => spHz(s, OPEN[s]);
  const intents = [...o.intents].sort((a, b) => a.t - b.t);
  const ring = [];                                            // strings under the glass now sounding: {string, t0, vel, ev}
  const levelOf = (s, t) => s.vel * 10 ** (-3 * (t - s.t0) / T60);
  const glassAt = (p, t, only) => { const out = []; for (const s of ring) if (!only || only.includes(s)) out.push(...spPartials(openHz(s.string) * 2 ** (p / 1200), levelOf(s, t))); return out; };
  const sweet = (aim, t, only) => { const C = ctxAt(t); if (!C.length) return aim; let best = aim, bc = Infinity; const R = [];
    for (let p = aim - 45; p <= aim + 45; p += 1) R.push([p, spRough(glassAt(p, t, only), C)]);
    const mx = Math.max(...R.map(x => x[1]), 1e-12);
    for (const [p, r] of R) { const c = r / mx + 0.3 * ((p - aim) / 45) ** 2; if (c < bc) { bc = c; best = p; } }
    return best; };
  const rootRef = t => { const C = ctx.filter(c => t >= c.t && t <= c.t + c.len && c.root); return C.length ? C[0].root : null; };
  // which string, and where: decided when the hand sets out, from where it is and what is still ringing
  let p = o.start ?? 700, v = 0; const log = [];
  const resolve = (it, t) => {
    if (it.chord !== undefined) return { strings: it.strings || SP_GLASS, aim: it.chord };
    const f = spHz(it.note); let pool = it.string ? [it.string] : SP_GLASS;
    const reach = q => q.map(s => [s, 1200 * Math.log2(f / openHz(s))]).filter(([, c]) => c >= 0 && c <= 1500);
    let cand = reach(pool), repluck = false;
    if (it.pluck === false) { const live = ring.filter(q => levelOf(q, t) > 0.08).map(q => q.string), c2 = cand.filter(([q]) => live.includes(q));
      if (c2.length) cand = c2; else repluck = true; }                 // nothing loud enough still rings: pluck it again
    if (!cand.length) cand = reach(SP_GLASS);
    if (!cand.length) throw new Error(`no string under the glass reaches ${it.note}`);
    cand.sort((x, y) => Math.abs(x[1] - p) - Math.abs(y[1] - p)); return { strings: [cand[0][0]], aim: cand[0][1], repluck };
  };
  const plan = intents.map(it => ({ ...it, err: 6 * gauss() }));
  // the hand, moving through time
  const tEnd = (intents.length ? intents[intents.length - 1].t + (intents[intents.length - 1].hold ?? 2) : 0) + 4;
  const path = []; let r = p, k = 0, nextListen = Infinity, cur = null;
  const events = []; let curLog = null, step = 0, vph = 0, vibFrom = Infinity, vibTo = -Infinity, vibDepth = 0, settled = null;
  for (let t = (plan.length ? plan[0].t - 0.3 : 0); t < tEnd; t += dt) {
    while (k < plan.length && t >= plan[k].t - (plan[k].glide ?? 0.10)) {   // set out for the next note
      const n = plan[k]; cur = n; k++; Object.assign(n, resolve(n, n.t));
      if (curLog && settled !== null) curLog.settled = +settled.toFixed(1);
      n.target0 = n.aim + n.err + (n.how === 'lean' ? (n.lean ?? 25) : 0); n.from = p; n.tSet = t; r = n.glide ? p : n.target0; settled = null;
      nextListen = o.deaf || n.how === 'pass' ? Infinity : n.how === 'lean' ? n.t + 0.5 * (n.hold ?? 1) : n.how === 'blue' ? (n.resolve ? n.t + 0.6 * (n.hold ?? 1) : Infinity) : n.t + 0.18;
      vibFrom = (n.hold ?? 1) >= 0.6 ? n.t + 0.35 : Infinity; vibDepth = n.vib ?? 10;
      // the fingers: damp what would beat at the new place, and the strings about to be plucked
      const pluck = n.pluck !== false || n.repluck;
      const yard = rootRef(n.t), C = ctxAt(n.t);
      for (const s of [...ring]) {
        const again = pluck && n.strings.includes(s.string); let damp = again;
        if (!damp && !o.deaf && yard && C.length) {
          const lv = levelOf(s, n.t) || 1e-9, mine = spRough(spPartials(openHz(s.string) * 2 ** (n.aim / 1200), 1), C), ref = spRough(spPartials(yard * 2, 1), C);
          damp = mine > 2 * ref; if (damp) s.why = `beats ${(mine / ref).toFixed(1)}x the root at the new place`;
        }
        if (damp || levelOf(s, n.t) < 0.01) { s.ev.len = +Math.max(0.05, n.t - 0.02 - (s.ev.t - (o.t0 ?? 0))).toFixed(3); s.ev.release = again ? 0.06 : 0.15;
          if (damp && !again) log.push({ t: +n.t.toFixed(2), damped: s.string, why: s.why }); ring.splice(ring.indexOf(s), 1); }
      }
      const tp = n.glide ? t : n.t;                            // plucked, then slid: a slow glide is plucked as it sets out
      if (pluck) for (const sname of n.strings) { const ev = { t: +((o.t0 ?? 0) + tp).toFixed(4), src: 'string', version: 'slide2', note: sname, open: sname,
          cents: OPEN[sname], open_cents: OPEN[sname], hand: 'sampled', len: 8, release: 0.3, vel: n.vel ?? 0.6, vib: { depth: 0 }, seed: 300 + events.length, ...(o.tone || {}) };
        events.push(ev); ring.push({ string: sname, t0: tp, vel: n.vel ?? 0.6, vel0: n.vel ?? 0.6, ev }); }
      log.push(curLog = { t: +n.t.toFixed(2), note: n.note ?? `chord at ${n.aim.toFixed(0)}`, how: n.how ?? 'land', ...(n.repluck ? { replucked: 'the string had died away' } : {}), on: n.strings.join('+'), aim: +n.aim.toFixed(1), set_out_for: +n.target0.toFixed(1) });
    }
    if (cur && t >= nextListen) {                             // listen, and move toward where it beats least
      const toward = cur.how === 'blue' && cur.resolve ? 1200 * Math.log2(spHz(cur.resolve) / openHz(cur.strings[0])) : cur.aim;
      r = sweet(toward, t); settled = r; nextListen = t + 0.2;
    }
    if (cur && cur.glide && t < cur.t) { const u = Math.min(1, (t - cur.tSet) / ((cur.t - cur.tSet) || 1)); r = cur.from + (cur.target0 - cur.from) * u * u * u * (10 - 15 * u + 6 * u * u); }
    if (cur && t >= cur.t + 0.3 && t < cur.t + (cur.hold ?? 1) - 0.5 && (cur.hold ?? 1) >= (o.sustainFrom ?? 1.4) && !o.deaf_sustain) {   // keep a long note going
      const sts = ring.filter(q => cur.strings.includes(q.string));
      if (sts.length && sts.every(q => levelOf(q, t) < 0.1 * q.vel0 && t - q.t0 > 1.0)) {
        for (const st of sts) { st.ev.len = +Math.max(0.05, t - 0.01 - (st.ev.t - (o.t0 ?? 0))).toFixed(3); st.ev.release = 0.05; ring.splice(ring.indexOf(st), 1);
          const vel = +(st.vel0 * 0.85).toFixed(3), ev = { ...st.ev, t: +((o.t0 ?? 0) + t).toFixed(4), len: 8, release: 0.3, vel, seed: 300 + events.length };
          events.push(ev); ring.push({ string: st.string, t0: t, vel, vel0: st.vel0, ev }); }
        log.push({ t: +t.toFixed(2), repicked: sts.map(q => q.string).join('+'), under: cur.note ?? 'chord' }); }
    }
    const a = W * W * (r - p) - 2 * Z * W * v; v += a * dt; p += v * dt;
    let vib = 0;
    if (t >= vibFrom && (k >= plan.length || t < plan[k].t - (plan[k].glide ?? 0.10))) { const g = Math.min(1, (t - vibFrom) / 0.5); vph += 2 * Math.PI * 5.3 * (1 + 0.05 * Math.sin(t * 1.7)) * dt; vib = vibDepth * g * g * (3 - 2 * g) * Math.sin(vph); }
    else vph = 0;
    if (step++ % 2 === 0) path.push([+t.toFixed(3), +(p + vib).toFixed(2)]);
  }
  if (curLog && settled !== null) curLog.settled = +settled.toFixed(1);
  for (const s of ring) s.ev.len = +Math.max(0.1, tEnd - 4 + 2.5 - s.t0).toFixed(3);
  for (const ev of events) { const t0 = ev.t - (o.t0 ?? 0); ev.slide = path.filter(q => q[0] >= t0 - 0.05 && q[0] <= t0 + ev.len + ev.release + 0.05).map(([s, c]) => [+(s - t0).toFixed(3), c]); }
  return { events, log, path };
}
if (typeof module !== 'undefined') module.exports = { slidePlayer, spRough, spHz, SP_OPEN, SP_GLASS };
