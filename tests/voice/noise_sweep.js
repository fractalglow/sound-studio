// step 3: how strong the glottal turbulence is: modal and breathy /ɑ/ and an inhale at several strengths
const { phonate } = require('../../models/voice/larynx.js'); const { resample, STORY } = require('../../models/voice/tract.js'); const fs = require('fs');
const A = Array.from(resample(STORY['ɑ'].area_cm2, 40)), L = STORY['ɑ'].dx_cm * 44, shape = () => ({ areas: A, length: L, velum: 0 }), out = {};
for (const kn of [2e-6, 2e-5, 6e-5, 1.5e-4, 4e-4]) {
  out[kn] = {};
  for (const q of ['modal', 'breathy']) out[kn][q] = Array.from(phonate({ dur: 1.4, f0: () => 120, quality: q, shape, noise: kn, seed: 5 }).out);
  out[kn].inhale = Array.from(phonate({ dur: 1.4, f0: () => 120, quality: 'modal', shape, noise: kn, inhale: [[0.1, 0.8]], seed: 5 }).out);
}
fs.writeFileSync(process.argv[2], JSON.stringify(out)); console.log('done');
