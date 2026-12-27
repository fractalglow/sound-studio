/* The listening part of Timescales, copied from the running page on 27 December 2026 for reading.
   It depends on the page around it (radiusFor, ageOf, field, isRing, the dial's state), so it does not run alone.
   The living version: https://github.com/fractalglow/affinitytime/blob/gh-pages/timescales/index.html */

/* ============================ LISTEN ============================ */

let AC=null, ear=null, bus=null, sweep=null, sweepLast=0, drones=[];
const pitch = f => 1500*Math.pow(2,-3.9*clamp01(f));       // new things high, old things low
function voice(e,f,when0){
  const a=(e.bearing-S.heading)*RAD, hz=pitch(f), long=.35+1.9*clamp01(Math.log10(Math.max(e.tau,1))/15), g=AC.createGain(), p=AC.createPanner();
  p.panningModel='HRTF'; p.distanceModel='linear'; p.rolloffFactor=0;
  p.positionX.value=Math.sin(a)*2; p.positionZ.value=-Math.cos(a)*2; p.positionY.value=0;
  const loud=.20*(srcOf(e)==='inferred'?.5:1)*(1.3-.7*clamp01(f))*(isFinite(e.dist)?1.2-.5*clamp01(Math.log10(Math.max(e.dist,1))/5):1);
  g.gain.setValueAtTime(0,when0); g.gain.linearRampToValueAtTime(loud,when0+.012); g.gain.exponentialRampToValueAtTime(.0004,when0+long);
  const low=clamp01((420-hz)/320);                 // a phone speaker cannot make deep notes, but it can make their overtones
  [[1,1],[2.004,.32+.6*low],[3.01,.12+.6*low],[4.02,.35*low]].forEach(([m,v])=>{ const o=AC.createOscillator(), q=AC.createGain(); o.frequency.value=hz*m; q.gain.value=v; o.connect(q).connect(g); o.start(when0); o.stop(when0+long+.05); });
  g.connect(p).connect(bus);
}
function setDrones(ny){                        // what surrounds you is a held note, not a dot
  drones.forEach(d=>{ d.g.gain.setTargetAtTime(0,AC.currentTime,.4); d.o.stop(AC.currentTime+2); }); drones=[];
  if(sweep==null) return;
  field().filter(e=>visible(e)&&isRing(e)&&e.kind!=='ephemeral').forEach(e=>{ const f=radiusFor(ageOf(e,ny)); if(!(f>0&&f<=1.02)) return;
    const o=AC.createOscillator(), g=AC.createGain(); o.setPeriodicWave(AC.createPeriodicWave(new Float32Array(6),new Float32Array([0,1,.6,.45,.3,.2]))); o.frequency.value=pitch(f); g.gain.value=0; g.gain.setTargetAtTime(.03,AC.currentTime,1.2); o.connect(g).connect(bus); o.start(); drones.push({o,g}); });
}
function sweepOn(t,ny){
  if(sweep==null) return; const dt=Math.min((t-sweepLast)/1000,.2), was=sweep; sweepLast=t; sweep+=dt*360/14;
  for(const e of field()){ if(!visible(e)||isRing(e)||e.kind==='ephemeral'&&!e.bird) continue; const f=radiusFor(ageOf(e,ny)); if(!(f>0&&f<=1.03)) continue;
    const d=rev(e.bearing-was); if(d>0&&d<=sweep-was) voice(e,f,AC.currentTime+.01); }
  if(sweep>=360){ sweep-=360; setDrones(ny); }
}
document.getElementById('hear-btn').addEventListener('click',async e=>{
  const b=e.target;
  if(sweep!=null){ sweep=null; setDrones(nowYear()); b.textContent='Listen'; b.setAttribute('aria-pressed','false'); document.getElementById('hear-status').textContent=''; return; }
  try{ if(navigator.audioSession) navigator.audioSession.type='playback'; }catch(x){}
  if(!AC){ AC=new (window.AudioContext||window.webkitAudioContext)(); const c=AC.createDynamicsCompressor(); bus=AC.createGain(); bus.gain.value=2; ear=AC.createAnalyser(); ear.fftSize=2048; bus.connect(c).connect(ear).connect(AC.destination); }
  await AC.resume(); sweep=rev(S.heading); sweepLast=performance.now(); setDrones(nowYear()); b.textContent='Stop listening'; b.setAttribute('aria-pressed','true');
  [660,990].forEach((hz,i)=>{ const o=AC.createOscillator(), g=AC.createGain(), t=AC.currentTime+.05+i*.22; o.frequency.value=hz; g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(.3,t+.02); g.gain.exponentialRampToValueAtTime(.001,t+.7); o.connect(g).connect(bus); o.start(t); o.stop(t+.8); });
  let top=0, n=0; const st=document.getElementById('hear-status'), buf=new Float32Array(2048); st.textContent='You should hear a two-note chime.';
  const id=setInterval(()=>{ ear.getFloatTimeDomainData(buf); for(const v of buf) top=Math.max(top,Math.abs(v)); if(++n<15) return; clearInterval(id); if(sweep==null) return;
    st.textContent=top>.02?'Sound is playing. If you hear nothing, turn the volume up, check the silent switch, or check whether headphones or a speaker are connected.':'This browser is not making sound ('+AC.state+'). Tap Stop, then Listen again.'; },100);
});
document.addEventListener('visibilitychange',()=>{ if(!document.hidden&&AC&&sweep!=null) AC.resume(); });
