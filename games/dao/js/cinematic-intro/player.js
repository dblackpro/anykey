/* Playback and integration API. Browser and offline render use showreel.js. */
(function(g){'use strict';
if(typeof URL!=='function'||!g.document?.baseURI)return;
const base=new URL('./',document.currentScript?.src||document.baseURI);
function fetchJSON(url){return fetch(url).then(r=>{if(!r.ok)throw Error(r.status+' '+url);return r.json();});}
function loadImage(url){return new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(Error('Image '+url));i.src=url;});}
function createPlayer({canvas,startButton,skipButton,status,onFinish=()=>{},mode='preview',assetBase,environment,volume=()=>1,autoplay=false,onAudioState=()=>{},externalSound=false,onGesture=()=>{}}){
 const embedded=g.DAO_EMBEDDED||{},assetRoot=assetBase?new URL(assetBase,document.baseURI):new URL('../../assets/',base);
 const url=p=>embedded[p]||new URL(g.DAO_ASSET_URLS?.[p]||p,assetRoot).href;
 const json=p=>embedded[p]?Promise.resolve(embedded[p]):fetchJSON(url(p));
 const metadata=p=>embedded['@intro/'+p]?Promise.resolve(embedded['@intro/'+p]):fetchJSON(new URL(p,base));
 let b,timeline,raf,startedAt,finished=false,prepared=false,playing=false,usingAudio=false,starting=false,hiddenAt=null,blackSince=null;
 const bar=document.getElementById('game-utility');
 const audio=new Audio(url('cinematic-intro/audio/'+(mode==='handoff'?'game-intro.mp3':'showreel-mix.mp3')));
 audio.preload='auto';
 const applyVolume=()=>{const v=Math.max(0,Math.min(1,volume()));audio.muted=v===0;audio.volume=v;};
 const visualTime=()=>Math.max(0,(performance.now()-startedAt)/1000);
 const blackStart=()=>timeline.shots.find(x=>x.kind==='black')?.start??timeline.titleStart-.4;
 function cleanup(){document.removeEventListener('visibilitychange',visibility);document.removeEventListener('dao:display-block',visibility);canvas.removeEventListener?.('click',canvasSound);}
 function finish(skipped){if(finished)return;finished=true;playing=false;cancelAnimationFrame(raf);audio.pause();cleanup();onFinish({skipped,mode,audio:usingAudio?audio:null});}
 function frame(){if(!playing||finished||hiddenAt!==null)return;const now=performance.now();
  // The actual cinematic concludes on pure black; the game title belongs to a different renderer.
  // Hold a visible black frame for 850 ms even if the device dropped frames.
  const elapsed=Math.max(0,usingAudio&&!audio.ended?audio.currentTime:visualTime());
  if(mode==='handoff'&&(blackSince!==null||elapsed>=blackStart())){
   if(blackSince===null){blackSince=now;audio.pause();const ctx=canvas.getContext('2d');ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#000';ctx.fillRect(0,0,canvas.width,canvas.height);if(startButton)startButton.hidden=true;if(skipButton)skipButton.hidden=true;if(bar)bar.dataset.black='true';}
   if(now-blackSince>=850){finish(false);return;}raf=requestAnimationFrame(frame);return;
  }
  const end=timeline.duration;DAO_SHOWREEL.render(b,canvas,Math.min(elapsed,end-.001));
  if(elapsed>=end){playing=false;audio.pause();if(startButton){startButton.textContent='Начать';startButton.hidden=false;startButton.onclick=()=>finish(false);}if(skipButton)skipButton.hidden=true;return;}
  raf=requestAnimationFrame(frame);
 }
 async function enableSound(){
  if(!playing||finished||usingAudio||starting||blackSince!==null)return;
  starting=true;
  try{
   applyVolume();
   audio.currentTime=visualTime();
   await audio.play();
   if(finished||blackSince!==null){audio.pause();return;}
   // Align audio to the already-running silent visual clock, never restart the intro.
   audio.currentTime=visualTime();usingAudio=true;onAudioState();if(startButton)startButton.hidden=true;
   if(document.hidden||g.DAO_DISPLAY?.blocked)audio.pause();
  }catch(e){onAudioState();if(!externalSound&&!finished&&blackSince===null&&startButton&&mode==='handoff'){startButton.textContent='Включить звук';startButton.classList?.add('sound-activation');startButton.disabled=false;startButton.hidden=false;startButton.onclick=enableSound;}}
  finally{starting=false;}
 }
 function canvasSound(){if(mode==='handoff'&&blackSince===null&&!finished){onGesture();if(playing&&!usingAudio)enableSound();}}
 async function start(){
  if(!prepared||finished||playing)return;
  if(g.DAO_DISPLAY?.blocked){await g.DAO_DISPLAY.waitLandscape();if(finished||playing)return;}
  startedAt=performance.now();playing=true;if(startButton)startButton.hidden=true;if(status)status.textContent='';
  if(document.hidden||g.DAO_DISPLAY?.blocked)visibility();else raf=requestAnimationFrame(frame);
  enableSound();
 }
 function visibility(){
  if(!playing||finished)return;
  if(document.hidden||g.DAO_DISPLAY?.blocked){if(hiddenAt===null){hiddenAt=performance.now();cancelAnimationFrame(raf);audio.pause();}}
  else if(hiddenAt!==null){const pause=performance.now()-hiddenAt;startedAt+=pause;if(blackSince!==null)blackSince+=pause;hiddenAt=null;
   if(usingAudio&&blackSince===null)audio.play().catch(()=>{usingAudio=false;startedAt=performance.now()-audio.currentTime*1000;});
   raf=requestAnimationFrame(frame);}
 }
 document.addEventListener('visibilitychange',visibility);document.addEventListener('dao:display-block',visibility);canvas.addEventListener?.('click',canvasSound);
 async function prepare(){
  try{
   const [t,traces]=await Promise.all([metadata('timeline.json'),metadata('combat-traces.json')]);timeline=mode==='handoff'?{...t,shots:t.shots.filter(s=>s.kind!=='title'),duration:t.titleStart}:t;if(finished)return;
   b=await DAO_SHOWREEL.prepare({loadJSON:json,loadImage:p=>loadImage(url(p)),makeCanvas:(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h}),timeline,traces,environment,handoff:mode==='handoff'});
   if(finished)return;prepared=true;DAO_SHOWREEL.render(b,canvas,0);if(startButton){startButton.disabled=false;startButton.onclick=start;}if(status)status.textContent='';if(autoplay)start();
  }catch(e){if(finished)return;if(status)status.textContent='Интро не загрузилось. Можно пропустить.';console.error(e);if(mode==='handoff')finish(true);}
 }
 if(skipButton)skipButton.onclick=()=>finish(true);
 return {prepare,start:()=>playing?enableSound():start(),needsSound:()=>!usingAudio,enableSound,setVolume:()=>{applyVolume();onAudioState();},skip:()=>finish(true),destroy:()=>{finished=true;playing=false;cancelAnimationFrame(raf);audio.pause();cleanup();}};
}
function mount({assetBase,environment,language='ru',volume,onFinish,onAudioState=()=>{},onGesture=()=>{}}){
 const overlay=document.getElementById('cinematic-intro'),bar=document.getElementById('game-utility');if(!overlay)return null;
 const canvas=document.getElementById('cinematic-canvas'),startButton=document.getElementById('cinematic-start'),skipButton=document.getElementById('cinematic-skip'),status=document.getElementById('cinematic-status');
 const hint=document.getElementById('intro-hint'),en=language==='en';if(hint){hint.textContent=en?'Tap the screen to enable sound and fullscreen':'Нажмите на экран, чтобы включить звук и развернуть на весь экран';hint.hidden=false;}startButton.textContent=en?'Enable sound':'Включить звук';skipButton.textContent=en?'Skip →':'Пропустить →';status.textContent=en?'Loading intro…':'Загрузка интро…';startButton.hidden=true;skipButton.hidden=false;overlay.hidden=false;if(bar){bar.dataset.intro='true';bar.dataset.black='false';}
 let player,done=false,gesture=false;
 const finish=(result)=>{if(done)return;done=true;clearTimeout(timer);overlay.hidden=true;skipButton.hidden=true;if(hint)hint.hidden=true;if(bar){bar.dataset.intro='false';bar.dataset.black='false';}onFinish(result);};
 const timer=setTimeout(()=>{if(!done&&startButton.disabled)player.skip();},30000);
 startButton.disabled=true;
 player=createPlayer({canvas,startButton,skipButton,status,mode:'handoff',assetBase,environment,volume,autoplay:true,onFinish:finish,onAudioState:()=>{if(hint&&gesture&&player&&!done)hint.hidden=!player.needsSound();onAudioState();},externalSound:!!bar,onGesture:()=>{gesture=true;if(hint)hint.hidden=true;onGesture();}});
 player.prepare();
 return {action:a=>{if(a==='back'||a==='pause'||a==='select')player.skip();else if(a==='confirm')player.start();},skip:player.skip,needsSound:player.needsSound,enableSound:player.enableSound,setVolume:player.setVolume};
}
g.DAO_INTRO={createPlayer,mount};
})(window);
