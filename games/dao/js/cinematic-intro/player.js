/* Playback and integration API. Browser and offline render use showreel.js. */
(function(g){'use strict';
if(typeof URL!=='function'||!g.document?.baseURI)return;
const base=new URL('./',document.currentScript?.src||document.baseURI);
function fetchJSON(url){return fetch(url).then(r=>{if(!r.ok)throw Error(r.status+' '+url);return r.json();});}
function loadImage(url){return new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(Error('Image '+url));i.src=url;});}
function createPlayer({canvas,startButton,skipButton,status,onFinish=()=>{},mode='preview',assetBase,environment,volume=()=>1,autoplay=false}){
 const embedded=g.DAO_EMBEDDED||{},assetRoot=assetBase?new URL(assetBase,document.baseURI):new URL('../../assets/',base);
 const url=p=>embedded[p]||new URL(g.DAO_ASSET_URLS?.[p]||p,assetRoot).href;
 const json=p=>embedded[p]?Promise.resolve(embedded[p]):fetchJSON(url(p));
 const metadata=p=>embedded['@intro/'+p]?Promise.resolve(embedded['@intro/'+p]):fetchJSON(new URL(p,base));
 let b,timeline,raf,startedAt,finished=false,prepared=false,playing=false,usingAudio=false,starting=false,hiddenAt=null;
 const audio=new Audio(url('cinematic-intro/audio/'+(mode==='handoff'?'game-intro.mp3':'showreel-mix.mp3')));
 audio.preload='auto';
 function finish(skipped){if(finished)return;finished=true;playing=false;cancelAnimationFrame(raf);audio.pause();document.removeEventListener('visibilitychange',visibility);onFinish({skipped,mode,audio:usingAudio?audio:null});}
 function frame(now){if(!playing||finished||hiddenAt!==null)return;
  const elapsed=usingAudio&&!audio.ended?audio.currentTime:(now-startedAt)/1000;
  const end=mode==='handoff'?timeline.titleStart:timeline.duration;
  DAO_SHOWREEL.render(b,canvas,Math.min(elapsed,end-.001));
  if(elapsed>=end){if(mode==='handoff'){finish(false);return;}playing=false;audio.pause();if(startButton){startButton.textContent='Начать';startButton.hidden=false;startButton.onclick=()=>finish(false);}if(skipButton)skipButton.hidden=true;return;}
  raf=requestAnimationFrame(frame);
 }
 async function start(gesture=true){if(!prepared||finished||playing||starting)return;starting=true;startedAt=performance.now();audio.volume=Math.max(0,Math.min(1,volume()));
  if(startButton){startButton.hidden=true;}if(status)status.textContent='';
  try{audio.currentTime=0;await audio.play();usingAudio=true;}catch(e){usingAudio=false;if(!gesture&&!finished){starting=false;if(startButton){startButton.hidden=false;startButton.disabled=false;}return;}if(status)status.textContent='';}
  starting=false;if(finished){audio.pause();return;}playing=true;startedAt=performance.now();raf=requestAnimationFrame(frame);
 }
 function visibility(){if(!playing||finished)return;if(document.hidden){hiddenAt=performance.now();cancelAnimationFrame(raf);audio.pause();}else if(hiddenAt!==null){startedAt+=performance.now()-hiddenAt;hiddenAt=null;if(usingAudio)audio.play().catch(()=>{usingAudio=false;startedAt=performance.now()-audio.currentTime*1000;});raf=requestAnimationFrame(frame);}}
 document.addEventListener('visibilitychange',visibility);
 async function prepare(){try{const [t,traces]=await Promise.all([metadata('timeline.json'),metadata('combat-traces.json')]);timeline=t;if(finished)return;
  b=await DAO_SHOWREEL.prepare({loadJSON:json,loadImage:p=>loadImage(url(p)),makeCanvas:(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h}),timeline,traces,environment,handoff:mode==='handoff'});
  if(finished)return;prepared=true;DAO_SHOWREEL.render(b,canvas,0);if(startButton){startButton.disabled=false;startButton.onclick=()=>start(true);}if(status)status.textContent='';if(autoplay)start(false);
 }catch(e){if(finished)return;if(status)status.textContent='Интро не загрузилось. Можно пропустить.';console.error(e);if(mode==='handoff')finish(true);}}
 if(skipButton)skipButton.onclick=()=>finish(true);
 return {prepare,start:()=>start(true),skip:()=>finish(true),destroy:()=>{finished=true;playing=false;cancelAnimationFrame(raf);audio.pause();document.removeEventListener('visibilitychange',visibility);}};
}
function mount({assetBase,environment,language='ru',volume,onFinish}){
 const overlay=document.getElementById('cinematic-intro');if(!overlay)return null;
 const canvas=document.getElementById('cinematic-canvas'),startButton=document.getElementById('cinematic-start'),skipButton=document.getElementById('cinematic-skip'),status=document.getElementById('cinematic-status');
 const en=language==='en';startButton.textContent=en?'Tap to play intro':'Смотреть интро';skipButton.textContent=en?'Skip intro':'Пропустить интро';status.textContent=en?'Loading intro…':'Загрузка интро…';startButton.hidden=true;overlay.hidden=false;
 let player,done=false;
 const finish=(result)=>{if(done)return;done=true;clearTimeout(timer);overlay.hidden=true;onFinish(result);};
 const timer=setTimeout(()=>{if(!done&&startButton.disabled)player.skip();},30000);
 startButton.disabled=true;
 player=createPlayer({canvas,startButton,skipButton,status,mode:'handoff',assetBase,environment,volume,autoplay:true,onFinish:finish});
 player.prepare();
 return {action:a=>{if(a==='back'||a==='pause'||a==='select')player.skip();else if(a==='confirm')player.start();},skip:player.skip};
}
g.DAO_INTRO={createPlayer,mount};
})(window);
