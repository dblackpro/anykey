/* Pulse seasonal NES arrangement. Melody from E. & L. Beckman, Verochkiny pesenki,
   3rd ed., Moscow (1907, original pp. 2–3): historical facsimile
   https://bstudy.net/964763/pedagogika/notnye_primery
   Original pulse/triangle/noise arrangement; four phase-synchronized modes, 86 BPM.
   No third-party recordings or audio requests. */
(function(){
"use strict";
const KEY="pulse-sound-enabled-v1";
let enabled=true;try{enabled=localStorage.getItem(KEY)!=="0"}catch{}
let ctx,master,musicFx,fx,noise,sceneName="home",session=null,primed=false,active=!document.hidden,voiceIndex=0,lastWord=-1,resultIntroDone=false,resultLeft=0,position=0,buffers=null,period=0;
const TAU=Math.PI*2, hz=m=>440*Math.pow(2,(m-69)/12);
const SR=44100,BPM=86,BEAT=60/BPM,COUNT=Math.round(16*BEAT*SR);
const melody=[[48,.5],[57,.5],[57,.5],[55,.5],[57,.5],[53,.5],[48,.5],[48,.5],[48,.5],[57,.5],[57,.5],[58,.5],[55,.5],[60,1.5],[60,.5],[50,.5],[50,.5],[58,.5],[58,.5],[57,.5],[55,.5],[53,.5],[53,.5],[57,.5],[57,.5],[55,.5],[57,.5],[53,1.5]];
const roots=[[0,.5,36],[.5,2,41],[2.5,2,41],[4.5,1,41],[5.5,1,36],[6.5,2,41],[8.5,2,34],[10.5,2,38],[12.5,1,41],[13.5,1,36],[14.5,1.5,41]];
function emit(){window.dispatchEvent(new CustomEvent("pulse:soundchange"))}
// WebKit can render Web Audio successfully but mute it as ambient audio on iPhone.
// This is explicitly requested music playback, not a notification sound.
function routeAudioSession(type){try{if(navigator.audioSession&&navigator.audioSession.type!==type)navigator.audioSession.type=type}catch{}}
const smooth=x=>x*x*(3-2*x);
function add(buf,at,data,amp){
 const start=Math.round(at*SR),end=Math.min(buf.length,start+data.length);
 for(let i=start;i<end;i++)buf[i]+=data[i-start]*amp;
}
function makeThemes(){
 const cache=new Map();
 function toneData(m,d,duty,brightness,triangle=false,vib=0,gate=.94){
  const key=[m,d,duty,brightness,triangle,vib,gate].join(",");
  if(cache.has(key))return cache.get(key);
  const n=Math.max(1,Math.round(BEAT*d*gate*SR)),f=hz(m),a=new Float32Array(n),harmonics=[];
  if(triangle){for(const k of [1,3,5,7,9])harmonics.push([k,(-1)**((k-1)/2)/(k*k)])}
  else for(let k=1;k<10;k++)harmonics.push([k,Math.sin(Math.PI*k*duty)/k*Math.exp(-(((f*k)/brightness)**2))]);
  let peak=1e-6;
  for(let i=0;i<n;i++){
   const t=i/SR,p=TAU*f*t+vib*Math.sin(TAU*4.2*t);let v=0;
   for(const [k,g] of harmonics)v+=g*Math.sin(k*p);
   a[i]=v;peak=Math.max(peak,Math.abs(v));
  }
  for(let i=0;i<n;i++){const t=i/SR,at=smooth(Math.min(t/.010,1)),rel=smooth(Math.min((n-1-i)/SR/.030,1));a[i]=a[i]/peak*at*rel*(.88+.12*Math.exp(-t/.18))}
  cache.set(key,a);return a;
 }
 const bass=new Float32Array(COUNT),intro=new Float32Array(COUNT),quiet=new Float32Array(COUNT),lead=new Float32Array(COUNT);
 let k=0;
 for(const [start,len,root] of roots)for(let i=0;i<Math.round(len*2);i++){
  const p=root+(k%2?12:0);add(bass,(start+i*.5)*BEAT,toneData(p,.5,.25,800,true,0,.93),k%2?.125:.16);k++;
 }
 let t=0;
 for(const [p,d] of melody){
  add(intro,t*BEAT,toneData(p,d,.28,1600),.215);
  add(quiet,t*BEAT,toneData(p,d,.28,850),.145);
  add(lead,t*BEAT,toneData(p+12,d,.36,1350,false,.03,.93),.085);
  t+=d;
 }
 let seed=2027;
 function noiseBit(){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return seed&1?1:-1}
 function drum(buf,at,kind,amp){
  const [duration,hold,box,decay]=kind==="kick"?[.13,63,38,.037]:kind==="snare"?[.095,12,8,.022]:[.045,5,5,.010];
  const n=Math.floor(SR*duration),raw=new Float32Array(n),a=new Float32Array(n);let v=0;
  for(let i=0;i<n;i++){if(i%hold===0)v=noiseBit();raw[i]=v}
  let sum=0;const half=Math.floor(box/2);
  for(let i=0;i<half;i++)sum+=raw[i];
  for(let i=0;i<n;i++){
   if(i+half<n)sum+=raw[i+half];if(i-half-1>=0)sum-=raw[i-half-1];
   const time=i/SR,atEnv=smooth(Math.min(time/.003,1)),rel=smooth(Math.min((n-1-i)/SR/.012,1));
   a[i]=sum/box*Math.exp(-time/decay)*atEnv*rel*(.88+.12*Math.exp(-time/.08));
  }
  add(buf,at*BEAT,a,amp);
 }
 function drums(){
  const buf=new Float32Array(COUNT);
  for(let m=0;m<8;m++){const b=.5+2*m;
   if(b<16)drum(buf,b,"kick",.16);if(b+.5<16)drum(buf,b+.5,"hat",.045);
   if(b+1<16)drum(buf,b+1,"snare",.105);if(b+1.5<16)drum(buf,b+1.5,"hat",.041);
  }return buf;
 }
 const firstDrums=drums(),loopDrums=drums(),modes={home:new Float32Array(COUNT),question:new Float32Array(COUNT),result:new Float32Array(COUNT),resultLoop:new Float32Array(COUNT)};
 let peak=1e-6;const edge=Math.round(.003*SR);
 for(let i=0;i<COUNT;i++){
  const f=Math.min(1,i/edge,(COUNT-1-i)/edge);
  modes.home[i]=(bass[i]+intro[i])*f;
  modes.question[i]=(bass[i]+quiet[i])*f;
  modes.result[i]=(bass[i]+quiet[i]+lead[i]+firstDrums[i])*f;
  modes.resultLoop[i]=(bass[i]+quiet[i]+loopDrums[i])*f;
  peak=Math.max(peak,Math.abs(modes.home[i]),Math.abs(modes.question[i]),Math.abs(modes.result[i]),Math.abs(modes.resultLoop[i]));
 }
 const result={};for(const [name,a] of Object.entries(modes)){
  const b=ctx.createBuffer(1,COUNT,SR),channel=b.getChannelData(0),scale=.78/peak;
  for(let i=0;i<COUNT;i++)channel[i]=a[i]*scale;result[name]=b;
 }
 period=COUNT/SR;resultLeft=period;return result;
}
function init(){
 if(ctx&&ctx.state!=="closed")return true;
 ctx=null;buffers=null;session=null;
 const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return false;
 try{
  ctx=new Audio();
  master=ctx.createGain();master.gain.value=enabled?.62:0;master.connect(ctx.destination);
  musicFx=ctx.createGain();musicFx.gain.value=.32;musicFx.connect(master);
  fx=ctx.createGain();fx.gain.value=.33;fx.connect(master);
  noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.07),ctx.sampleRate);
  const a=noise.getChannelData(0);let lfsr=0x5ca7;for(let i=0;i<a.length;i++){lfsr=(lfsr>>1)|(((lfsr^(lfsr>>1))&1)<<14);a[i]=(lfsr&1)?1:-1}
  ctx.onstatechange=()=>{
   if(ctx.state==="running"&&enabled&&active&&!document.hidden)activateAudio();
   emit();
  };
  return true;
 }catch(e){try{ctx?.close()}catch{}ctx=null;buffers=null;return false}
}
function tickNoise(t,level=.055,frequency=1240,length=.034){
 if(!ctx||!noise)return;
 const b=ctx.createBufferSource(),g=ctx.createGain(),f=ctx.createBiquadFilter();
 b.buffer=noise;f.type="bandpass";f.frequency.value=frequency;f.Q.value=.95;
 g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(level,t+.0025);
 g.gain.exponentialRampToValueAtTime(.0001,t+length);
 b.connect(f);f.connect(g);g.connect(fx);b.start(t);b.stop(t+length+.002);
}
const wrap=x=>period?((x%period)+period)%period:0;
function running(){return enabled&&active&&!document.hidden&&ctx?.state==="running"&&!!buffers}
function activateAudio(){
 if(!ctx||ctx.state!=="running"||!enabled||!active||document.hidden)return false;
 try{if(!buffers)buffers=makeThemes();if(!session)startScene();primed=true;return running()&&!!session}catch(error){console.warn("Pulse audio setup failed",error);return false}
}
function phaseAt(t){return session?wrap(session.offset+Math.max(0,t-session.at)):position}
function captureResult(t){
 if(!session||session.name!=="result"||session.resultEnd==null)return;
 resultLeft=Math.max(0,session.resultEnd-t);
 if(resultLeft<=0)resultIntroDone=true;
}
function voice(name,at,offset,fade=.045){
 const source=ctx.createBufferSource(),gain=ctx.createGain();
 source.buffer=buffers[name];source.loop=true;source.loopStart=0;source.loopEnd=period;
 gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(1,at+fade);
 source.connect(gain);gain.connect(musicFx);source.start(at,wrap(offset));
 source.onended=()=>{try{source.disconnect();gain.disconnect()}catch{}};
 return {source,gain,at,stopped:false};
}
function fadeOut(v,at,fade=.05){
 if(!v||v.stopped)return;v.stopped=true;
 const now=ctx.currentTime;
 if(v.at>at){try{v.source.stop(Math.max(now,at))}catch{};return}
 try{
  if(typeof v.gain.gain.cancelAndHoldAtTime==="function")v.gain.gain.cancelAndHoldAtTime(at);
  else{v.gain.gain.cancelScheduledValues(at);v.gain.gain.setValueAtTime(v.gain.gain.value,at)}
  v.gain.gain.linearRampToValueAtTime(0,at+fade);v.source.stop(at+fade+.005);
 }catch{}
}
function retire(s,t){if(!s)return;for(const v of s.voices){if(v.scheduledEnd!=null&&v.scheduledEnd<=t)continue;fadeOut(v,t)}}
function stopTheme(){
 if(!session||!ctx)return;
 const t=ctx.currentTime;position=phaseAt(t);captureResult(t);
 const old=session;session=null;retire(old,t);
}
function startScene(){
 if(!running())return;
 const t=ctx.currentTime+.018,old=session,offset=phaseAt(t);
 // New sources start at the current musical phase, not at a new downbeat.
 if(old)retire(old,t);
 const name=sceneName==="result"&&resultIntroDone?"resultLoop":sceneName;
 const s={name,at:t,offset,voices:[],resultEnd:null};session=s;position=offset;
 const v=voice(name,t,offset);s.voices.push(v);
 if(name==="result"){
  const remainder=Math.max(.001,Math.min(period,resultLeft||period)),end=t+remainder;
  s.resultEnd=end;
  // Exactly one result round, then the same quiet melody with noise drums.
  const next=voice("resultLoop",end,wrap(offset+remainder));s.voices.push(next);
  v.gain.gain.setValueAtTime(1,end);v.gain.gain.linearRampToValueAtTime(0,end+.045);
  v.source.stop(end+.05);v.scheduledEnd=end+.05;
 }
}
async function unlock(gesture=false){
 // A trusted interaction also recovers a WebView whose activation event was missed.
 if(gesture&&!document.hidden)active=true;
 if(!enabled||!active||document.hidden)return false;
 routeAudioSession("playback");
 if(!init()){routeAudioSession("auto");return false;}
 // Resume immediately, before the relatively expensive synthesis, in the gesture.
 try{if(gesture||ctx.state!=="running")await ctx.resume()}catch{emit();return false}
 const ok=activateAudio();emit();return ok;
}
function scene(name){
 const change=sceneName!==name;if(!change)return;
 if(name==="result"){resultIntroDone=false;resultLeft=period}
 sceneName=name;
 if(running())startScene();
}
function click(){if(running())tickNoise(ctx.currentTime+.008,.075,1220,.035)}
function themeCue(kind){
 if(!running())return;
 // Navigation and mascot effects are on a separate noise bus only.
 if(kind==="opening")tickNoise(ctx.currentTime+.025,.045,980,.026);
}
function answer(v){if(sceneName!=="question")scene("question")}
function word(){
 if(!running()||ctx.currentTime-lastWord<.049)return;
 lastWord=ctx.currentTime;
 const bands=[1550,1210,1700,1320,1450,1900,1280,1620],f=bands[voiceIndex++%bands.length];
 tickNoise(ctx.currentTime+.006,.085,f,.032);
}
function setEnabled(value){
 enabled=!!value;try{localStorage.setItem(KEY,enabled?"1":"0")}catch{}
 if(ctx){const t=ctx.currentTime;master.gain.cancelScheduledValues(t);master.gain.setTargetAtTime(enabled?.62:0,t,.025)}
 if(!enabled){stopTheme();routeAudioSession("auto");}else unlock(true);
 emit();
}
function toggle(){if(enabled&&(!running()||!session)){unlock(true);return}setEnabled(!enabled)}
function pause(){active=false;stopTheme();if(ctx?.state==="running")ctx.suspend().catch(()=>{});routeAudioSession("auto");emit()}
function resume(){active=!document.hidden;if(active&&primed&&enabled)unlock();else emit()}
document.addEventListener("visibilitychange",()=>{document.hidden?pause():resume()});
window.addEventListener("pagehide",pause);
window.addEventListener("pageshow",resume);
window.PulseSound={
 state:()=>({enabled,primed:running()&&!!session,supported:!!(window.AudioContext||window.webkitAudioContext)}),unlock,scene,toggle,click,answer,word,themeCue,pause,resume,
 boot:()=>{if(enabled&&active&&navigator.getAutoplayPolicy?.("audiocontext")==="allowed")unlock()}
};
})();