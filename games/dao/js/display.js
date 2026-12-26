/* Browser shell: fullscreen after a real user gesture, landscape-only play on touch devices. */
(function(g){'use strict';
if(!g.document?.querySelector||typeof g.matchMedia!=='function')return;
const d=g.document,shell=d.getElementById('shell'),gate=d.getElementById('orientation-gate'),fsButton=d.getElementById('game-fullscreen');
if(!shell||!gate)return;
const portrait=g.matchMedia('(orientation: portrait)'),touch=g.matchMedia('(pointer: coarse)');
let blocked=false,attempted=false,requesting=false;const waiters=[];
const installed=()=>g.navigator.standalone===true||g.matchMedia('(display-mode: fullscreen)').matches||g.matchMedia('(display-mode: standalone)').matches;
const isFullscreen=()=>!!(d.fullscreenElement||d.webkitFullscreenElement||g.Telegram?.WebApp?.isFullscreen);
function isMobile(){return touch.matches||(/Android|iPhone|iPad|iPod/i.test(g.navigator.userAgent||''))||(g.navigator.platform==='MacIntel'&&g.navigator.maxTouchPoints>1);}
function update(){
 const next=isMobile()&&portrait.matches,change=next!==blocked;
 blocked=next;gate.hidden=!next;gate.setAttribute('aria-hidden',String(!next));
 if(change){d.dispatchEvent(new CustomEvent('dao:display-block',{detail:{blocked}}));}
 if(!blocked){while(waiters.length)waiters.shift()();}
  if(fsButton){const full=isFullscreen();fsButton.setAttribute('aria-pressed',String(full));const label=full?'Свернуть полноэкранный режим':'Развернуть на весь экран';fsButton.setAttribute('aria-label',label);fsButton.title=label;}
}
async function landscape(){if(!isMobile())return;try{await g.screen.orientation?.lock?.('landscape');}catch{}update();}
async function activate(explicit=false){
 if(requesting||(!explicit&&attempted))return;attempted=true;requesting=true;
 try{
  if((explicit||!installed())&&!isFullscreen()&&!g.matchMedia('(display-mode: fullscreen)').matches){
   const tg=g.Telegram?.WebApp;
   if(tg&&typeof tg.requestFullscreen==='function'){try{tg.requestFullscreen();}catch{}}
   else{const request=shell.requestFullscreen||shell.webkitRequestFullscreen;if(request)try{await request.call(shell);}catch{}}
  }
  await landscape();
 }finally{requesting=false;update();}
}
// A click runs after the game's pointerup handler, so fullscreen cannot invalidate hit coordinates.
d.addEventListener('click',e=>{if(e.target?.closest?.('a,#fullscreen,#orientation-fullscreen,#game-fullscreen'))return;activate();});
d.addEventListener('keydown',e=>{if(!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&['Enter',' ','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))activate();});
for(const event of ['selectstart','copy','cut','contextmenu','dragstart'])d.addEventListener(event,e=>e.preventDefault(),{capture:true});
d.getElementById('orientation-fullscreen')?.addEventListener('click',()=>activate(true));
 fsButton?.addEventListener('click',async()=>{if(isFullscreen()){try{const tg=g.Telegram?.WebApp;if(tg?.isFullscreen)tg.exitFullscreen?.();else await (d.exitFullscreen||d.webkitExitFullscreen)?.call(d);}catch{}update();}else activate(true);});
for(const event of ['resize','orientationchange','pageshow'])g.addEventListener(event,update);
portrait.addEventListener?.('change',update);touch.addEventListener?.('change',update);g.screen.orientation?.addEventListener?.('change',update);
for(const event of ['fullscreenchange','webkitfullscreenchange'])d.addEventListener(event,()=>{if(isFullscreen())landscape();else update();});
g.DAO_DISPLAY={get blocked(){return blocked;},activate:()=>activate(true),waitLandscape:()=>blocked?new Promise(r=>waiters.push(r)):Promise.resolve()};
update();if(installed())landscape();
if(g.navigator.serviceWorker&&g.isSecureContext)g.navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(()=>{});
})(window);
