// The singer's own articulation, sampled 30 times a second, for the video: the same plan and smoothing that sing.
// usage: node mouth.js score.json out.json
const { singPhrase } = require('../../models/singer.js'); const { noteToHz } = require('../../models/score.js'); const fs = require('fs');
const sc = JSON.parse(fs.readFileSync(process.argv[2])), FPS = +(process.argv[4] || 30), dt = 0.001, N = Math.ceil(sc.length * FPS);
const out = { fps: FPS, F1: new Array(N).fill(0), F2: new Array(N).fill(0), av: new Array(N).fill(0), af: new Array(N).fill(0), ah: new Array(N).fill(0), nas: new Array(N).fill(0), hz: new Array(N).fill(0) };
const cAt = (bend, tt) => { if (!bend || !bend.length) return 0; if (tt <= bend[0][0]) return bend[0][1]; if (tt >= bend[bend.length - 1][0]) return bend[bend.length - 1][1];
  for (let k = 1; k < bend.length; k++) if (tt <= bend[k][0]) { const [a, x] = bend[k - 1], [b, y] = bend[k]; return x + (y - x) * (tt - a) / ((b - a) || 1); } };
for (const e of sc.events.filter(e => e.src === 'sing')) {
  const syl = e.syl.map(x => [x[0], x[1], typeof x[2] === 'string' ? noteToHz(x[2], 0) : x[2], x[3], x[4]]);
  const P = singPhrase({ syl }); if (!P.length) continue;
  const st = { F: [...P[0].pl.seg[0][2].F], av: 0, ah: 0, af: 0, nas: 0 }, kF = 1 - Math.exp(-dt / 0.012);
  for (let tt = P[0].from; tt <= P[P.length - 1].to + 0.12; tt += dt) {
    let k = 0; while (k + 1 < P.length && tt >= P[k + 1].from) k++; const p = P[k];
    let sg = null; if (tt <= p.to) { sg = p.pl.seg[0]; for (const x of p.pl.seg) if (tt - p.dt >= x[0]) sg = x; }
    const tg = sg ? sg[2] : { F: st.F, av: 0, ah: 0, af: 0 }, kA = 1 - Math.exp(-dt / (tg.sharp ? 0.003 : 0.006));
    for (let j = 0; j < 4; j++) st.F[j] += (tg.F[j] - st.F[j]) * kF;
    st.av += ((tg.av ?? 0) - st.av) * kA; st.ah += ((tg.ah ?? 0) - st.ah) * kA; st.af += ((tg.af ?? 0) - st.af) * kA; st.nas += ((tg.nasal ? 1 : 0) - st.nas) * kF;
    const i = Math.round((e.t + tt) * FPS); if (i < 0 || i >= N) continue;
    const tv = tt - p.dt, vib = 20 * Math.max(0, Math.min(1, (tv - 0.35) / 0.4)) * Math.sin(2 * Math.PI * 5.3 * Math.max(0, tv));
    if (st.av + st.af + st.ah > out.av[i] + out.af[i] + out.ah[i]) { out.F1[i] = st.F[0]; out.F2[i] = st.F[1]; out.av[i] = st.av * (e.vel ?? 0.5) / 0.5; out.af[i] = st.af; out.ah[i] = st.ah; out.nas[i] = st.nas;
      out.hz[i] = p.f0 * Math.pow(2, (cAt(p.bend, Math.max(0, tv)) + vib) / 1200); }
  }
}
fs.writeFileSync(process.argv[3], JSON.stringify(out)); console.log('frames', N, 'voiced', out.av.filter(v => v > 0.3).length);
