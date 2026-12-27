/* Original music and sound design for Pulse. NES-style pulse, triangle and noise voices.
   No audio samples, external music or recognizable borrowed tunes. */
(function(){
"use strict";
const KEY="pulse-sound-enabled-v1";
let enabled=true;try{enabled=localStorage.getItem(KEY)!=="0"}catch{}
let ctx,master,musicFx,fx,noise,waves={},sceneName="home",session=null,timer=null,primed=false,active=!document.hidden,voiceIndex=0,lastWord=-1,resultIntroDone=false;
const TAU=Math.PI*2;
const hz=m=>440*Math.pow(2,(m-69)/12);
const themes={
 home:{bpm:98,loop:true,bars:[
  {bass:[50,57,54,57],harmony:[66,69,76,69],lead:[74,null,69,76,78,null,76,71]},
  {bass:[47,54,50,54],harmony:[66,69,73,69],lead:[74,null,71,null,73,null,69,null]},
  {bass:[55,62,59,62],harmony:[67,71,74,71],lead:[76,74,null,71,78,null,76,null]},
  {bass:[57,64,59,64],harmony:[64,69,73,69],lead:[73,null,76,null,74,null,null,null]}
 ]},
 question:{bpm:82,loop:true,bars:[
  {bass:[47,null,54,null],harmony:[66,69,74,69],lead:[null,null,73,null,null,null,71,null]},
  {bass:[43,null,50,null],harmony:[66,71,74,71],lead:[null,null,69,null,null,null,74,null]},
  {bass:[50,null,57,null],harmony:[64,66,69,66],lead:[null,null,76,null,null,null,78,null]},
  {bass:[45,null,52,null],harmony:[64,69,71,69],lead:[null,null,73,null,null,null,69,null]},
  {bass:[47,null,54,null],harmony:[66,71,73,71],lead:[null,null,76,null,null,null,74,null]},
  {bass:[43,null,50,null],harmony:[67,71,74,71],lead:[null,null,71,null,null,null,69,null]},
  {bass:[52,null,59,null],harmony:[64,67,71,67],lead:[null,null,74,null,null,null,76,null]},
  {bass:[45,null,52,null],harmony:[64,69,73,69],lead:[null,null,73,null,null,null,71,null]}
 ]},
 result:{bpm:104,loop:false,next:"resultLoop",bars:[
  {bass:[50,57,54,57],harmony:[66,69,76,69],lead:[74,null,69,76,78,null,81,null]},
  {bass:[55,62,59,62],harmony:[67,71,74,71],lead:[79,null,74,null,76,74,71,null]},
  {bass:[47,54,50,54],harmony:[66,69,73,69],lead:[78,null,76,74,73,null,71,null]},
  {bass:[50,null,50,null],harmony:[66,69,74,78],lead:[74,null,78,null,81,null,86,null]}
 ]},
 resultLoop:{bpm:72,loop:true,bars:[
  {bass:[50,null,57,null],harmony:[66,69,73,69],lead:[null,null,76,null,null,null,null,null]},
  {bass:[47,null,54,null],harmony:[66,69,74,69],lead:[null,null,null,null,74,null,null,null]},
  {bass:[55,null,62,null],harmony:[67,71,74,71],lead:[null,null,71,null,null,null,null,null]},
  {bass:[45,null,52,null],harmony:[64,69,73,69],lead:[null,null,null,null,73,null,null,null]},
  {bass:[50,null,57,null],harmony:[66,69,76,69],lead:[null,null,74,null,null,null,null,null]},
  {bass:[47,null,54,null],harmony:[66,71,74,71],lead:[null,null,null,null,73,null,null,null]},
  {bass:[52,null,59,null],harmony:[64,67,71,67],lead:[null,null,71,null,null,null,null,null]},
  {bass:[45,null,52,null],harmony:[64,69,73,69],lead:[null,null,null,null,69,null,null,null]}
 ]}
};
function emit(){window.dispatchEvent(new CustomEvent("pulse:soundchange"))}
function pulseWave(duty){
 const re=new Float32Array(24),im=new Float32Array(24);
 for(let n=1;n<24;n++){re[n]=2*Math.sin(TAU*n*duty)/(Math.PI*n);im[n]=2*(1-Math.cos(TAU*n*duty))/(Math.PI*n)}
 return ctx.createPeriodicWave(re,im)
}
function init(){
 if(ctx)return true;
 const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return false;
 try{
  ctx=new Audio();
  master=ctx.createGain();master.gain.value=enabled?.62:0;
  let filter=ctx.createBiquadFilter();filter.type="lowpass";filter.frequency.value=3100;filter.Q.value=.25;
  master.connect(filter);filter.connect(ctx.destination);
  musicFx=ctx.createGain();musicFx.gain.value=.29;musicFx.connect(master);
  fx=ctx.createGain();fx.gain.value=.33;fx.connect(master);
  const delay=ctx.createDelay(.4),wet=ctx.createGain(),feedback=ctx.createGain();
  delay.delayTime.value=.135;wet.gain.value=.11;feedback.gain.value=.12;
  musicFx.connect(delay);delay.connect(wet);wet.connect(master);delay.connect(feedback);feedback.connect(delay);
  waves.pulse=pulseWave(.25);waves.soft=pulseWave(.125);
  noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.07),ctx.sampleRate);
  const a=noise.getChannelData(0);let lfsr=0x5ca7;for(let i=0;i<a.length;i++){lfsr=(lfsr>>1)|(((lfsr^(lfsr>>1))&1)<<14);a[i]=(lfsr&1)?1:-1}
  ctx.onstatechange=()=>{if(ctx.state==="running"&&enabled&&active&&!primed){primed=true;startScene();emit()}};
  return true
 }catch(e){ctx=null;return false}
}
function tone(note,t,len,level,voice="pulse",out=fx){
 if(!ctx||note==null||!out)return;
 const o=ctx.createOscillator(),g=ctx.createGain();
 if(voice==="triangle"||voice==="sine")o.type=voice;else o.setPeriodicWave(waves[voice]||waves.pulse);
 o.frequency.setValueAtTime(hz(note),t);
 const attack=Math.min(.012,len*.22),end=t+len;
 g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(level,t+attack);
 g.gain.exponentialRampToValueAtTime(Math.max(.0002,level*.50),Math.max(t+attack+.001,end-.025));g.gain.exponentialRampToValueAtTime(.0001,end+.025);
 o.connect(g);g.connect(out);o.start(t);o.stop(end+.035)
}
function tickNoise(t,level=.055,frequency=1240,length=.034){
 if(!ctx||!noise)return;
 const b=ctx.createBufferSource(),g=ctx.createGain(),f=ctx.createBiquadFilter();
 b.buffer=noise;f.type="bandpass";f.frequency.value=frequency;f.Q.value=.95;
 g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(level,t+.0025);
 g.gain.exponentialRampToValueAtTime(.0001,t+length);
 b.connect(f);f.connect(g);g.connect(fx);b.start(t);b.stop(t+length+.002)
}
function stopTheme(){
 if(timer){clearInterval(timer);timer=null}
 if(session){const old=session;session=null;const t=ctx.currentTime;
  old.bus.gain.cancelScheduledValues(t);old.bus.gain.setTargetAtTime(0,t,.035);setTimeout(()=>{try{old.bus.disconnect()}catch{}},300)}
}
function running(){return enabled&&active&&ctx?.state==="running"}
function scheduleBar(s,bar,t){
 const beat=60/s.theme.bpm,half=beat/2,quiet=s.name==="question"||s.name==="resultLoop",soft=s.name==="resultLoop"?.68:1;
 bar.bass.forEach((v,i)=>tone(v,t+i*beat,beat*(quiet?1.65:.82),(quiet?.10:.135)*soft,"triangle",s.bus));
 bar.harmony.forEach((v,i)=>{
  tone(v,t+i*beat+half,half*.74,(quiet?.035:.065)*soft,"soft",s.bus);
  if(!quiet)tone(v-12,t+i*beat,half*.68,.032,"soft",s.bus)
 });
 bar.lead.forEach((v,i)=>tone(v,t+i*half,half*(quiet?.64:.84),(quiet?.045:.115)*soft,"pulse",s.bus));
}
function startScene(){
 if(!running())return;
 stopTheme();
 const name=sceneName==="result"&&resultIntroDone?"resultLoop":sceneName,theme=themes[name];if(!theme)return;
 const bus=ctx.createGain();bus.gain.value=1;bus.connect(musicFx);
 const s={name,theme,bus,bar:0,next:ctx.currentTime+.09};session=s;
 function service(){
  if(!running()||session!==s)return;
  while(s.next<ctx.currentTime+.55){
   if(!s.theme.loop&&s.bar>=s.theme.bars.length){
    if(!s.theme.next){clearInterval(timer);timer=null;break}
    s.name=s.theme.next;s.theme=themes[s.name];s.bar=0;resultIntroDone=true;
   }
   scheduleBar(s,s.theme.bars[s.bar%s.theme.bars.length],s.next);s.bar++;s.next+=240/s.theme.bpm
  }
 }
 service();timer=setInterval(service,100)
}
async function unlock(){
 if(!enabled||!active||!init())return false;
 try{if(ctx.state!=="running")await ctx.resume()}catch{return false}
 if(ctx.state==="running"&&!primed){primed=true;startScene();emit()}
 return running()
}
function scene(name){
 const change=sceneName!==name;if(change&&name==="result")resultIntroDone=false;sceneName=name;
 if(change&&running())startScene()
}
function click(){
 if(!running())return;
 tickNoise(ctx.currentTime+.008,.075,1220,.035)
}
function themeCue(kind){
 if(!running())return;
 const t=ctx.currentTime+.012;
 if(kind==="question"){tone(69,t,.07,.07,"soft");tone(74,t+.09,.10,.09,"triangle")}
 else if(kind==="opening"){[62,69,76,78].forEach((m,i)=>tone(m,t+i*.09,.14,.12,"pulse"))}
}
function answer(v){
 // The quiz's two pulse voices and triangle bass continue uninterrupted.
 // Selection is handled by click() on the separate noise channel.
 if(sceneName!=="question")scene("question");
}
function word(){
 if(!running()||ctx.currentTime-lastWord<.049)return;
 lastWord=ctx.currentTime;
 const bands=[1550,1210,1700,1320,1450,1900,1280,1620],f=bands[voiceIndex++%bands.length];
 // Only the NES-like noise channel is used for the word typing effect.
 tickNoise(ctx.currentTime+.006,.085,f,.032);
}
function setEnabled(value){
 enabled=!!value;try{localStorage.setItem(KEY,enabled?"1":"0")}catch{}
 if(ctx){const t=ctx.currentTime;master.gain.cancelScheduledValues(t);master.gain.setTargetAtTime(enabled?.62:0,t,.025)}
 if(!enabled)stopTheme();else unlock().then(ok=>{if(ok&&!session)startScene()});
 emit()
}
function toggle(){
 if(enabled&&!primed){unlock();return}
 setEnabled(!enabled)
}
function pause(){
 active=false;stopTheme();
 if(ctx?.state==="running")ctx.suspend().catch(()=>{});
}
function resume(){
 active=!document.hidden;if(active&&primed&&enabled){unlock().then(ok=>{if(ok&&!session)startScene()})}
}
document.addEventListener("visibilitychange",()=>{document.hidden?pause():resume()});
window.addEventListener("pagehide",pause);
window.addEventListener("pageshow",resume);
window.PulseSound={
 state:()=>({enabled,primed,supported:!!(window.AudioContext||window.webkitAudioContext)}),unlock,scene,toggle,click,answer,word,themeCue,pause,resume,
 boot:()=>{if(enabled&&active&&navigator.getAutoplayPolicy?.("audiocontext")==="allowed")unlock()}
};
})();