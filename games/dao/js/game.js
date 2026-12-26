/* DAO-PEZDIN — game scenes, input and rendering. */
(async () => {
'use strict';
const DEVELOPER=false;
const W=1000,H=563,c=document.getElementById('game'),ctx=c.getContext('2d',{alpha:false}),stage=document.getElementById('stage');
ctx.imageSmoothingEnabled=false;
const root=window.DAO_ASSET_ROOT||'../assets/',resources=window.DAO_EMBEDDED||{};
window.DAO_BOOT?.progress('Загрузка ресурсов игры…');
const canonical=resources['characters/roster.json']||await (await fetch(root+'characters/roster.json')).json();const data={roster:canonical,en:Object.fromEntries(canonical.map(r=>[r.id,r.name_en]))};
const heroes=data.roster.filter(r=>r.team==='hero'),enemies=data.roster.filter(r=>r.team==='enemy'),byId=Object.fromEntries(data.roster.map(r=>[r.id,r]));
const I={}, J={}; const status=document.getElementById('status'),hint=document.getElementById('hint');
const text={ru:{start:'НАЧАТЬ',campaign:'ТУРНИР',free:'СВОБОДНЫЙ БОЙ',random:'СЛУЧАЙНЫЙ БОЙ',training:'ТРЕНИРОВКА',settings:'НАСТРОЙКИ',hero:'ВЫБОР БОЙЦА',enemy:'ВЫБОР ВРАГА',back:'НАЗАД',confirm:'ВЫБРАТЬ',language:'ЯЗЫК',super:'СУПЕРСИЛА',ready:'БОЙЦЫ ВЫБРАНЫ',next:'СЛЕДУЮЩИЙ ЭКРАН: АРЕНА',test:'ПРОТОТИП',title:'ЗАСТАВКА',menu:'ГЛАВНОЕ МЕНЮ',first:'ПЕРВЫЙ ПРОТИВНИК',randomEnemy:'СЛУЧАЙНЫЙ ПРОТИВНИК',selected:'ВЫБРАН',hint:'← ↑ ↓ → выбор · Enter / × подтвердить · Esc / ○ назад · L язык'},en:{start:'START',campaign:'TOURNAMENT',free:'FREE FIGHT',random:'RANDOM FIGHT',training:'TRAINING',settings:'SETTINGS',hero:'SELECT FIGHTER',enemy:'SELECT ENEMY',back:'BACK',confirm:'CONFIRM',language:'LANGUAGE',super:'SUPER POWER',ready:'FIGHTERS SELECTED',next:'NEXT SCREEN: ARENA',test:'PROTOTYPE',title:'TITLE SCREEN',menu:'MAIN MENU',first:'FIRST OPPONENT',randomEnemy:'RANDOM OPPONENT',selected:'SELECTED',hint:'← ↑ ↓ → select · Enter / × confirm · Esc / ○ back · L language'}};
const superNames={'01-pu-fu':['ПИВНАЯ ЯРОСТЬ','BEER RAGE'],'02-fa-zan':['ДЕВЯТЫЙ ШКВАЛ','NINTH SQUALL'],'03-sega':['ЗОЛОТАЯ ЦЕПЬ','GOLD CHAIN'],'04-gao-gol':['ХЕТ-ТРИК','HAT TRICK'],'05-vladislav':['АГРЕССОР','AGGRESSOR'],'06-di-mon':['ЦИФРОВОЙ КЛОН','DIGITAL CLONE'],'07-ba-tian':['БАННЫЙ ДЕНЬ','BATH DAY'],'08-gao-lan-cha':['ТЕСТ-ДРАЙВ','TEST DRIVE'],'09-chi-pei':['ПЬЯНЫЙ МАСТЕР','DRUNKEN MASTER']};
let language='ru';try{if(localStorage.getItem('dao-language')==='en')language='en'}catch{};
const s={scene:'title',menu:0,hero:0,enemy:0,mode:'free',overlay:null,modal:0,pressedUntil:0,pressKey:null};
const T=k=>text[language][k]||k, name=r=>language==='ru'?r.name.toUpperCase():(data.en[r.id]||r.name_en||r.name.toUpperCase()), mode=()=>T(s.mode);
// Allocate this roster only at the ninth victory. No hidden slots in a new tournament.
let rivals=null,roundArena=null;
function resetRun(){rivals=null;roundArena=null;s.camStep=0;s.enemy=0;s.arena=0}
const bracket=()=>s.mode==='campaign'&&rivals?rivals:enemies;
const foe=()=>bracket()[s.enemy];
function unlockRivals(){
 rivals=[...heroes.filter((_,i)=>i!==s.hero),heroes[s.hero]].map(r=>({...r,shadow:true,team:'enemy'}));
 s.camStep=s.enemy=0;roundArena=null;
}
const shadowFrames=new WeakMap();
const eyes=[[[51,45],[72,44]],[[50,43],[71,42]],[[54,43],[77,43]],[[54,42],[75,41]],[[48,39],[70,39]],[[47,43],[69,43]],[[60,38],[77,38]],[[53,40],[70,40]],[[33,48],[55,47]]];
// Palette swap cached per source crop. Keep transparent edges, hair and black contours intact.
function rivalArt(im,id,kind,p=null,pose=''){
 let cache=shadowFrames.get(im);if(!cache)shadowFrames.set(im,cache=new Map());
 const key=p?p.x+':'+p.y:kind;if(cache.has(key))return cache.get(key);
 const tile=document.createElement('canvas'),w=tile.width=p?.w||im.width,h=tile.height=p?.h||im.height;
 const g=tile.getContext('2d');g.drawImage(im,p?.x||0,p?.y||0,w,h,0,0,w,h);
 if(g.getImageData&&g.putImageData){
 const data=g.getImageData(0,0,w,h),v=data.data,index=parseInt(id,10)-1;
 const portrait=kind==='portrait';
 const fabric=new Uint8Array(w*h),skin=new Uint8Array(w*h);
 for(let i=0;i<v.length;i+=4){
  const r=v[i],b=v[i+2],z=v[i+1];if(!v[i+3]||Math.max(r,z,b)<25)continue;
  const l=.3*r+.55*z+.15*b;
  if(r>z*1.12&&r>b*1.18&&r>115){
   skin[i/4]=1;v[i]=r*.90;v[i+1]=z*.72;v[i+2]=b*.83+6;
  }else{
   fabric[i/4]=1;v[i]=r*.62+l*.15+13;v[i+1]=z*.64;v[i+2]=b*.69+7;
  }
 }
 // Seed stains and torn seams in local torso/leg coordinates. Never mark empty pixels.
 const worn=[[41,35],[46,63],[50,41],[43,32],[44,41],[52,37],[45,33],[40,36],[44,38]][index];
 const dx=(p?.anchor?.[0]??48)-48,dy=(p?.anchor?.[1]??92)-92;
 function patch(x,y,pixels){
  const shades={d:[67,44,32],s:[106,70,44],t:[34,17,25],h:[186,125,85],f:[124,98,78]};
  pixels.forEach((row,j)=>[...row].forEach((ch,k)=>{
   const a=x+k,b=y+j,l=b*w+a,c=shades[ch];
   if(!c||a<0||a>=w||b<0||b>=h||!fabric[l])return;
   v.set(c,l*4);
  }));
 }
 if(!portrait){
  patch(worn[0]+dx,worn[1]+dy,['....s.dd','.s.ddds.','..sdddds','s.ddds..','...s..d.']);
  patch(32+index%4+dx,65+dy,['.....ff','...fttt','ftttth.','.hhf...','f...s..']);
  patch(52+dx,47+dy,['....ftt','..ftth.','ftth...','.h...d.']);
  patch(54+dx,77+dy,['.d..s','ddss.','.sddd','..d.s']);
 }
 g.putImageData(data,0,0);g.globalCompositeOperation='source-atop';
 function rect(x,y,a,b,color){g.fillStyle=color;g.fillRect(Math.round(x),Math.round(y),a,b)}
 function eye(x,y,u){rect(x-u,y-u,u*3,u*2,'#981c2d');rect(x-u,y-u,u*3,u,'#ff1825');rect(x,y-u,u,u,'#ffdda0')}
 if(portrait){
  const pair=eyes[index],unit=w/100;
  for(let n=0;n<2;n++){
   const [u,v]=pair[n],x=Math.round(u*unit),y=Math.round(v*unit),dir=n?1:-1;
   rect(x-7,y-4,15,8,'#5d2229');rect(x-6,y-2,12,6,'#220f1c');
   eye(x,y,3);
   for(let j=0;j<5;j++)rect(x+dir*(j*3-6)-2,y-5-j*2,5,5,'#261521');
  }
  const cheek=pair[0][0]*unit-14,top=pair[0][1]*unit+6;
  for(let t=0;t<4;t++){rect(cheek-t*2,top+t*3,3,4,'#7c302d');rect(cheek+6-t*2,top+3+t*2,2,3,'#9b4537')}
  // Individual mouth positions preserve the sideburns, glasses, moustaches and beard.
  const [mx,my,mw]=[[62,62,23],[61,60,21],[67,61,23],[65,64,16],[59,59,17],[60,63,18],[70,57,15],[61,61,16],[47,65,16]][index];
  const x=Math.round((mx-mw/2)*unit),y=Math.round(my*unit),a=Math.round(mw*unit);
  rect(x-2,y-2,a+4,7,'#361421');rect(x+2,y-5,a-4,4,'#361421');
  rect(x+2,y-2,a-4,4,'#ffdaac');rect(x+Math.floor(a*.57),y-2,2,2,'#86554a');
  rect(x-4,y+2,4,5,'#461f1f');rect(x+a,y+2,4,4,'#461f1f');
 }else if(!/flip|fall|ground|down|defeat|thrown|roll|fx_|prop_/.test(pose)){
  // Track ink surrounded by skin in the upper face, relative to each fighter's eye line.
  const [left,top,gap]=[[50,17,5],[49,15,7],[49,17,7],[57,17,4],[49,15,7],[48,16,7],[52,14,4],[51,15,5],[48,18,6]][index];
  let best=-1,ex=0,ey=0;
  for(let y=5;y<h*.46;y++)for(let x=6;x<w-gap-1;x++){
   const i=y*w+x;if(!v[4*i+3]||v[4*i]>85||!skin[i-2*w]||!skin[i+3*w])continue;
   let score=0;
   for(let j=0;j<gap+1;j++){
    const a=i+j;
    if(skin[a-2*w]&&skin[a+3*w]&&v[4*a]<85)score+=2;
    if(skin[a-4*w])score++;
   }
   score-=(Math.abs(x-left-dx)+Math.abs(y-top-dy))*.36;
   if(score>best){best=score;ex=x;ey=y}
  }
  if(kind==='body'||pose==='idle_base'){ex=left;ey=top;best=30}
  if(best>=6){
   rect(ex-2,ey-2,4,1,'#37151a');rect(ex+1,ey-1,2,1,'#37151a');
   rect(ex+gap-1,ey-2,3,1,'#37151a');
   eye(ex,ey+1,1);eye(ex+gap,ey+1,1);
   rect(ex-5,ey+3,2,1,'#952b20');rect(ex-6,ey+4,2,1,'#952b20');
  }
 }
 }
 cache.set(key,tile);return tile;
}
const superVoice=id=>'special.en.'+id;
function announceSuper(id,allowPaused=false){audio?.play(superVoice(id),{allowPaused})}

let hits=[],ready=false,textChecks=[];
let battle=null,combatBank=null,frameRate=0;const SCALE=206/96;
// Introductions use exact animation atlas crops instead of articulated still sprites.
let introBank=null;
const INTRO_CLIPS=['punch','strong_punch','kick'];
async function loadIntro(getJSON){
 const prefix='characters/animations/intro/',bank=await getJSON(prefix+'index.json');
 await Promise.all(data.roster.map(async r=>{const m=bank[r.id];if(!m)throw Error('Missing intro atlas: '+r.id);m.image=await image(prefix+m.asset)}));
 introBank=bank;
}
const durationOf=frames=>frames.reduce((ms,f)=>ms+f.duration_ms,0);
function introDemoMs(r){const m=introBank?.[r.id];return m?INTRO_CLIPS.reduce((ms,k)=>ms+durationOf(m.clips[k]),0):0}
function introFrame(r,clip,ms,loop=false){
 const m=introBank?.[r.id],frames=m?.clips[clip];if(!frames?.length)return null;
 const duration=durationOf(frames);let t=loop?Math.max(0,ms)%duration:Math.min(Math.max(0,ms),duration-1);
 for(const frame of frames){if(t<frame.duration_ms)return frame.pose;t-=frame.duration_ms}
 return frames[frames.length-1].pose;
}
function introDraw(r,cx,feet,h,face,clip,ms,loop=false){
 const m=introBank?.[r.id],pose=introFrame(r,clip,ms,loop),p=m?.poses[pose];
 if(!p){fighter(r,cx,feet,h,face);return;}
 const k=h/96;ctx.save();ctx.translate(Math.round(cx),Math.round(feet));if(m.source_facing!==face)ctx.scale(-1,1);
 ctx.imageSmoothingEnabled=false;ctx.drawImage(r.shadow?rivalArt(m.image,r.id,'intro',p,pose):m.image,r.shadow?0:p.x,r.shadow?0:p.y,p.w,p.h,-p.anchor[0]*k,-p.anchor[1]*k,p.w*k,p.h*k);ctx.restore();
}
function introDemo(r,cx,feet,h,face,elapsed,duration){
 const m=introBank?.[r.id];if(!m){fighter(r,cx,feet,h,face);return}
 let t=Math.min(introDemoMs(r)-1,Math.max(0,elapsed/duration*introDemoMs(r)));
 for(const clip of INTRO_CLIPS){const length=durationOf(m.clips[clip]);if(t<length){introDraw(r,cx,feet,h,face,clip,t);return;}t-=length}
 introDraw(r,cx,feet,h,face,'idle',0);
}
const labOptions={immortal:false,ai:true,speed:1,boxes:false,paused:false,difficulty:1,fps:false};
let labSuperTest=false,labEditFighters=false,labPickerRole=null,labSwapBusy=false;
const dummy={id:'training-dummy',team:'enemy',name:'МАНЕКЕН',name_en:'DUMMY',source_facing:'left'};
const pairActive=()=>heroes[s.hero].id==='01-pu-fu'&&foe().id==='16-mu-dak';
const assetUrl=path=>window.DAO_ASSET_URLS?.[path]?root+window.DAO_ASSET_URLS[path]:root+path;
function combatSound(id){
 audio?.play(id);
 if(settings.vibration&&(/^(hit[.]|block[.])/.test(id)||id.includes('.hit.')||id.endsWith('.impact'))){
  try{navigator.vibrate?.(id==='hit.knockdown'?30:12)}catch{}
 }
}
function newBattle(){const training=s.mode==='training',heroId=heroes[s.hero].id,enemyId=training?dummy.id:foe().id;
 battle=combatBank?.manifests[heroId]&&combatBank?.manifests[enemyId]&&window.DAO_COMBAT?DAO_COMBAT.create({...combatBank,heroId,enemyId,training,shadow:!!foe().shadow,onSuper:id=>announceSuper(id),width:W/SCALE,ground:FIGHT_GROUND_Y/SCALE,sound:combatSound,onEnd:won=>completeRound(won)}):null;
 if(battle)Object.assign(battle.options,labOptions,{difficulty:s.difficulty},training?{ai:false,immortal:true,speed:1,paused:false}:{});s.superEnergy=1;}
async function loadCombat(getJSON){if(!window.DAO_COMBAT)return;const pre='characters/animations/',ids=['01-pu-fu','16-mu-dak'],manifests={},atlas={},pairedImages={};const [profile,paired]=await Promise.all([getJSON(pre+'motion-profile.json'),getJSON(pre+'paired/manifest.json')]);await Promise.all([...ids,dummy.id].map(async id=>{manifests[id]=await getJSON(pre+id+'/manifest.json');atlas[id]=await image(pre+id+'/atlas.png')}));I['p'+dummy.id]=await image(pre+dummy.id+'/portrait.png');await Promise.all(paired.pairs.filter(p=>ids.includes(p.attacker_id)&&ids.includes(p.defender_id)).map(async p=>pairedImages[p.atlas]=await image(pre+'paired/'+p.atlas)));combatBank={profile,paired,manifests,atlas,pairedImages,propsImages:{},getJSON};}
async function loadTrainingHero(id){if(!combatBank)throw Error('Combat assets unavailable');const pre='characters/animations/'+id+'/';if(!combatBank.manifests[id]||!combatBank.atlas[id]){const [manifest,atlas]=await Promise.all([combatBank.getJSON(pre+'manifest.json'),image(pre+'atlas.png')]);combatBank.manifests[id]=manifest;combatBank.atlas[id]=atlas;}await Promise.all(Object.entries(combatBank.manifests[id].props||{}).filter(([k,p])=>(p.file||p.path)&&!combatBank.propsImages[id+'/'+k]).map(async ([k,p])=>combatBank.propsImages[id+'/'+k]=await image(pre+(p.file||p.path))));}
function fightAssetIds(){return [heroes[s.hero].id,s.mode==='training'?dummy.id:foe().id]}
function fightPairs(ids){return [...(combatBank?.paired?.pairs||[]),...(combatBank?.paired?.super_pairs||[])].filter(p=>ids.includes(p.attacker_id)&&ids.includes(p.defender_id))}
function fightAssetsReady(ids=fightAssetIds()){return !!combatBank&&ids.every(id=>combatBank.manifests[id]&&combatBank.atlas[id]&&Object.entries(combatBank.manifests[id].props||{}).every(([k,p])=>!(p.file||p.path)||combatBank.propsImages[id+'/'+k]))&&fightPairs(ids).every(p=>combatBank.pairedImages[p.atlas]);}
async function loadFightAssets(ids=fightAssetIds()){await Promise.all([...[...new Set(ids)].map(loadTrainingHero),...fightPairs(ids).filter(p=>!combatBank.pairedImages[p.atlas]).map(async p=>combatBank.pairedImages[p.atlas]=await image('characters/animations/paired/'+p.atlas))]);}


function image(path){return new Promise((resolve,reject)=>{const a=new Image(),timeout=setTimeout(()=>reject(new Error('Image timeout: '+path)),25000);a.onload=()=>{clearTimeout(timeout);window.DAO_BOOT?.asset();resolve(a)};a.onerror=()=>{clearTimeout(timeout);reject(new Error('Image: '+path))};a.src=resources[path]||assetUrl(path);})}
async function loadFont(family,path){try{if(typeof FontFace!=='function'||!document.fonts)return;const ff=new FontFace(family,'url("'+(resources[path]||assetUrl(path))+'")');let timer;try{await Promise.race([ff.load(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Font timeout')),6000)})]);document.fonts.add(ff)}finally{clearTimeout(timer)}}catch(e){window.DAO_BOOT?.note('Шрифт не загрузился, используется запасной.');}}
const draw=(img,x,y,w=img.width,h=img.height)=>ctx.drawImage(img,Math.round(x),Math.round(y),Math.round(w),Math.round(h));
const skin={normal:[19,46,184,57,18],selected:[213,44,187,59,19],pressed:[408,45,181,58,18],wide:[17,159,236,63,18],panel:[261,126,212,141,22],card:[486,157,75,78,15],cardSelected:[565,155,77,82,17],small:[656,161,110,65,16],arrowL:[909,55,26,38],arrowR:[954,55,26,38]};
function clipChamfer(x,y,w,h,k){ctx.beginPath();ctx.moveTo(x+k,y);ctx.lineTo(x+w-k,y);ctx.lineTo(x+w,y+k);ctx.lineTo(x+w,y+h-k);ctx.lineTo(x+w-k,y+h);ctx.lineTo(x+k,y+h);ctx.lineTo(x,y+h-k);ctx.lineTo(x,y+k);ctx.closePath();ctx.clip()}
function frame(id,x,y,w,h){const [sx,sy,sw,sh,m]=skin[id],k=Math.min(m,Math.floor(w/3),Math.floor(h/3));const sc=[sx,sx+m,sx+sw-m],sr=[sy,sy+m,sy+sh-m],sws=[m,sw-2*m,m],shs=[m,sh-2*m,m];const dc=[x,x+k,x+w-k],dr=[y,y+k,y+h-k],dws=[k,w-2*k,k],dhs=[k,h-2*k,k];ctx.save();clipChamfer(x,y,w,h,Math.min(k,9));for(let j=0;j<3;j++)for(let i=0;i<3;i++)ctx.drawImage(I.skin,sc[i],sr[j],sws[i],shs[j],dc[i],dr[j],dws[i],dhs[j]);ctx.restore()}
function accentFrame(x,y,w,h,enemy,strong=false){ctx.save();clipChamfer(x,y,w,h,8);ctx.strokeStyle=enemy?(strong?'#f5544d':'#92504d'):(strong?'#f6c94b':'#9f8751');ctx.lineWidth=strong?4:2;ctx.strokeRect(x+2,y+2,w-4,h-4);if(strong){ctx.strokeStyle=enemy?'#ffc0a5':'#fff0ad';ctx.lineWidth=1;ctx.strokeRect(x+4,y+4,w-8,h-8)}ctx.restore()}
function arrow(x,y,w,h,dir){const [sx,sy,sw,sh]=skin[dir==='left'?'arrowL':'arrowR'];ctx.drawImage(I.skin,sx,sy,sw,sh,x,y,w,h)}
// NES tile typography: one character occupies exactly 8x8 logical pixels on
// our 400x225 UI grid. No per-label font scaling. The separate touch UI is system text.
const LOGICAL_W=400,LOGICAL_H=225,FONT_CELL=8,PIXEL=W/LOGICAL_W,CELL=PIXEL*FONT_CELL,LINE=CELL+PIXEL;
const FIGHT_GROUND_Y=492;
const glyphCache=new Map(),glyphInk=new Map();
function glyph(ch,color){
 const key=ch+'|'+color;if(glyphCache.has(key))return glyphCache.get(key);
 const cv=document.createElement('canvas');cv.width=cv.height=FONT_CELL;const g=cv.getContext('2d');
 g.font=FONT_CELL+'px "DAO UI", monospace';g.textAlign='left';g.textBaseline='alphabetic';g.fillStyle=color;g.fillText(ch,0,8);
 // Binary coverage keeps the original Google font pixel-crisp in every browser.
 const d=g.getImageData(0,0,8,8);let top=8,bottom=-1;for(let i=3;i<d.data.length;i+=4){d.data[i]=d.data[i]>=128?255:0;if(d.data[i]){const row=Math.floor((i-3)/32);top=Math.min(top,row);bottom=Math.max(bottom,row)}}g.putImageData(d,0,0);glyphInk.set(ch,{top,bottom});
 glyphCache.set(key,cv);return cv;
}
function width(t,size=16,role='ui'){if(role!=='system')return Array.from(t).length*CELL;ctx.save();ctx.font=size+'px Arial, system-ui, sans-serif';const w=Math.ceil(ctx.measureText(t).width);ctx.restore();return w}
function lines(t,max){const limit=Math.max(1,Math.floor(max/CELL)),rows=[];for(const paragraph of String(t).split('\n')){let line='';for(const word of paragraph.split(' ')){if(!word)continue;const candidate=line?line+' '+word:word;if(candidate.length<=limit){line=candidate;continue}if(line){rows.push(line);line=''}let rest=word;while(rest.length>limit){rows.push(rest.slice(0,limit));rest=rest.slice(limit)}line=rest}if(line||!paragraph)rows.push(line)}return rows}
function label(t,x,y,w,h,opts={}){
 const {color='#ffeac2',role='ui',shadow=true}=opts;if(role==='system'){const fs=opts.size||22;ctx.save();ctx.font=fs+'px Arial, system-ui, sans-serif';ctx.textAlign='center';ctx.textBaseline='alphabetic';ctx.fillStyle=color;const m=ctx.measureText(t),asc=m.actualBoundingBoxAscent||0,desc=m.actualBoundingBoxDescent||0;ctx.fillText(t,x+w/2,y+h/2+(asc-desc)/2);ctx.restore();textChecks.push({text:t,width:width(t,fs,role),available:w,size:fs,role});return;}
 const rows=lines(t,w),height=rows.length?CELL+(rows.length-1)*LINE:0;
 // One baseline for every character in a line; only the full visible ink block is centered.
 let top=Infinity,bottom=-Infinity;for(let j=0;j<rows.length;j++)for(const ch of rows[j]){if(ch===' ')continue;glyph(ch,color);const q=glyphInk.get(ch);if(q.bottom<q.top)continue;top=Math.min(top,j*LINE+q.top*PIXEL);bottom=Math.max(bottom,j*LINE+(q.bottom+1)*PIXEL+(shadow?PIXEL:0))}
 if(!Number.isFinite(top)){top=0;bottom=height}
 const yy0=Math.round((y+h/2-(top+bottom)/2)/PIXEL)*PIXEL;
 textChecks.push({text:t,width:Math.max(0,...rows.map(v=>width(v))),available:w,height,availableHeight:h,size:FONT_CELL,role,rows:rows.slice(),centerError:Math.abs(yy0+(top+bottom)/2-(y+h/2))});
 ctx.save();ctx.imageSmoothingEnabled=false;
 for(let j=0;j<rows.length;j++){const row=rows[j],xx=Math.round((opts.align==='left'?x:opts.align==='right'?x+w-width(row):x+(w-width(row))/2)/PIXEL)*PIXEL,yy=yy0+j*LINE;Array.from(row).forEach((ch,i)=>{if(ch===' ')return;const gx=xx+i*CELL;if(shadow)ctx.drawImage(glyph(ch,'#171219'),gx+PIXEL,yy+PIXEL,CELL,CELL);ctx.drawImage(glyph(ch,color),gx,yy,CELL,CELL)})}
 ctx.restore();
}
function multiline(t,x,y,w,h,size=14,color='#ffeac2',shadow=true){label(t,x,y,w,h,{color,shadow})}
function hit(x,y,w,h,fn,tag,circle){hits.push({x,y,w,h,fn,tag,circle})}
function button(t,x,y,w,h,sel,fn,tag,disabled=false,opts={}){const pressed=performance.now()<s.pressedUntil&&s.pressKey===tag;frame(pressed?'pressed':sel&&opts.accent!=='red'?'selected':'normal',x,y,w,h);if(sel&&opts.accent==='red')accentFrame(x,y,w,h,true,true);let reserve=opts.arrow===false?0:30;const show=sel||opts.arrowAlways;if(show&&reserve){arrow(x+8,y+(h-26)/2,21,26,opts.left?'left':'right')};label(t,x+reserve+5,y+2,w-reserve-10,h-4,{size:opts.size||22,color:disabled?'#8a949d':sel?'#fff1c4':'#e8e1cc',min:10});if(!disabled)hit(x,y,w,h,fn,tag)}
function background(key){draw(I[key],0,0,W,H)}
function logo(x,y,w,h){const im=I['logo'+language];draw(im,x,y,w,h)}
function panelTitle(t,x,y,w,h,opts={}){ctx.save();clipChamfer(x,y,w,h,7);colorRect(x,y,w,h,'rgba(9,20,30,.89)');colorRect(x+8,y+h-3,w-16,2,opts.rule||'#9babb0');ctx.restore();label(t,x+15,y+2,w-30,h-4,{color:opts.color||'#ffeac2'})}
const TITLE_LOGO=Object.freeze({x:251,y:-3,w:498,h:159}),LOADING_LOGO=Object.freeze({x:251,y:42,w:498,h:159});
function titleSizeLogo(placement=TITLE_LOGO,pulse=1){const {x,y,w,h}=placement;logo(x+(w-w*pulse)/2,y+(h-h*pulse)/2,w*pulse,h*pulse)}
const SECONDARY_LOGO=Object.freeze({x:16,y:6,w:180,h:90}),SCREEN_HEADING=Object.freeze({x:205,y:9,w:590,h:51});
function screenHeader(title,opts={}){const l=SECONDARY_LOGO,h=SCREEN_HEADING;logo(l.x,l.y,l.w,l.h);if(title)panelTitle(title,h.x,h.y,h.w,h.h,opts)}
function identityCard(r,side='left',caption=name(r),enemy=r.team==='enemy'){const x=side==='right'?807:12;frame('panel',x,104,181,222);frame(enemy?'card':'cardSelected',x+11,113,159,164);colorRect(x+19,121,143,148,'#102331');portrait(r,x+19,121,143,148);accentFrame(x+11,113,159,164,enemy,true);label(caption,x+.5,280,180,44,{color:enemy?'#ffc7ad':'#ffe6a0'});}
function fighter(r,cx,feet,h,face,versus=false){const base=(versus&&I['v'+r.id])||I['s'+r.id],im=r.shadow?rivalArt(base,r.id,'body'):base;const w=Math.round(h*im.width/im.height);ctx.save();ctx.translate(Math.round(cx),Math.round(feet));if(r.source_facing!==face)ctx.scale(-1,1);draw(im,-Math.round(w/2),-h,w,h);ctx.restore()}
// Damp ground reflects the exact active fighter art, not a separately drawn silhouette.
const footCache=new WeakMap();
function spriteFoot(im){if(footCache.has(im))return footCache.get(im);const q=document.createElement('canvas');q.width=im.width;q.height=im.height;const g=q.getContext('2d');g.drawImage(im,0,0);const a=g.getImageData(0,0,im.width,im.height).data;let bottom=im.height;outer:for(let y=im.height-1;y>=0;y--)for(let x=0;x<im.width;x++)if(a[(y*im.width+x)*4+3]>100){bottom=y+1;break outer}footCache.set(im,bottom);return bottom}
function fighterReflection(r,cx,feet,h,face,surface){
 if(!surface||!surface.opacity)return;const im=I['s'+r.id],w=Math.round(h*im.width/im.height),bottom=spriteFoot(im),base=Math.round(feet-h+bottom*h/im.height),depth=Math.min(H-base,Math.round(h*surface.compression)),rows=Math.ceil(depth/3);
 if(depth<=0)return;ctx.save();ctx.translate(Math.round(cx),base);if(r.source_facing!==face)ctx.scale(-1,1);
 // Reflected shoes meet the ground; the distorted image fades rapidly into wet paving.
 for(let i=0;i<rows;i++){const y=i*3,hh=Math.min(3,depth-y),p=y/depth,sy1=Math.max(0,Math.floor(bottom-(y+hh)/depth*bottom)),sy2=Math.max(sy1+1,Math.ceil(bottom-y/depth*bottom)),offset=Math.round(2*Math.sin(i*1.74+s.arenaClock*.7)*p);
  ctx.globalAlpha=surface.opacity*Math.pow(1-p,1.35)*(i%4===2?.76:1);ctx.imageSmoothingEnabled=true;ctx.save();ctx.translate(0,y+hh);ctx.scale(1,-1);ctx.drawImage(im,0,sy1,im.width,sy2-sy1,-Math.round(w/2)+offset,0,w,hh);ctx.restore();
 }
 ctx.restore();
}
function portrait(r,x,y,w,h){const raw=I['p'+r.id],im=r.shadow?rivalArt(raw,r.id,'portrait'):raw;let d=Math.min(w,h);let dx=Math.round(x+(w-d)/2),dy=Math.round(y+(h-d)/2);const flip=r.shadow?r.source_facing!=='left':r.team==='enemy'&&r.id!=='10-sha-kal';ctx.save();ctx.translate(dx+(flip?d:0),dy);if(flip)ctx.scale(-1,1);draw(im,0,0,d,d);ctx.restore()}
function titleButton(){button(T('start'),367,458,266,48,true,()=>startTitle(),'start',false,{arrow:false});}
function showTitle(){
 if(!startup||startup.state().finished){background('introBg');draw(I.titleHeroes,0,0,W,H);titleSizeLogo();titleButton();return}
 const ms=startup.progress(),v=startupVisual,rate=startupSampleRate,sec=n=>n/rate*1000;
 const step=(a,b)=>Math.max(0,Math.min(1,(ms-a)/Math.max(1,b-a)));
 const ease=x=>x*x*(3-2*x);
 const bg=ease(step(0,sec(v.fade_to_full_frame))),g=ease(step(sec(v.group_enter_start_frame),sec(v.group_enter_end_frame))),lp=step(sec(v.logo_enter_start_frame),sec(v.logo_settle_frame)),bp=ease(step(sec(v.button_enter_start_frame),sec(v.button_enter_end_frame)));
 ctx.fillStyle='#000';ctx.fillRect(0,0,W,H);ctx.save();ctx.globalAlpha=bg;background('introBg');ctx.restore();
 // The complete group reaches its final position once and remains unchanged.
 if(g>0){const offset=H*(1-g);ctx.save();ctx.globalAlpha=Math.min(1,g*4);draw(I.titleHeroes,0,Math.round(offset),W,H);ctx.restore()}
 if(lp>0){const pop=1-.28*Math.pow(1-lp,3)+.11*Math.sin(Math.PI*lp)*Math.pow(1-lp,.6);const w=498*pop,h=159*pop;ctx.save();ctx.globalAlpha=Math.min(1,lp*5);logo(500-w/2,76-h/2,w,h);ctx.restore()}
 if(bp>0){ctx.save();ctx.beginPath();ctx.rect(205,0,590,511);ctx.clip();ctx.translate(0,Math.round((1-bp)*155));titleButton();ctx.restore()}
 if(bp<1)hits=[];
}
function selectMode(i){s.menu=i;if(i===4){s.settingsFrom='menu';to('settings');return;}s.mode=['free','random','campaign','training'][i];s.hero=0;resetRun();to(s.mode==='training'?'hero':'difficulty');}
function menuShell(rows=4){background('menuBg');titleSizeLogo();frame('panel',358,165,284,10+rows*43);}
function menuRow(key,i,selected,fn,tag){button(T(key),363,171+i*43,274,40,selected,fn,tag,false,{arrow:false});}
function showMenu(){menuShell(5);['free','random','campaign','training','settings'].forEach((op,i)=>menuRow(op,i,s.menu===i,()=>selectMode(i),'menu'+i));}
function card(r,x,y,w,h,sel,enemy,locked,i,register=true){frame(sel&&!enemy?'cardSelected':'card',x,y,w,h);const inner=7;ctx.fillStyle='#dedacf';ctx.fillRect(x+inner,y+inner,w-2*inner,h-2*inner);portrait(r,x+inner,y+inner,w-2*inner,h-2*inner);if(sel)accentFrame(x,y,w,h,enemy,true);if(register&&(!locked||sel))hit(x,y,w,h,()=>{if(enemy)s.enemy=i;else s.hero=i},'card'+i)}
function previewSelect(r,enemy,locked,demonstrating){
 frame('panel',526,66,268,399);accentFrame(526,66,268,399,enemy,demonstrating);
 // Name gets the prime slot; the move is subordinate, with the same 8px tile.
 frame('wide',535,76,250,57);label(name(r),540,79,240,51,{color:enemy?'#ffc7ad':'#ffe6a0'});
 if(demonstrating){const demo=s.selectionDemo;introDemo(r,660,386,225,enemy?'left':'right',demo.motionClock,demo.duration)}
 else fighter(r,660,386,225,enemy?'left':'right');
 const info=enemy?(locked?(language==='ru'?(s.mode==='campaign'?'ПЕРВЫЙ ВРАГ':'СЛУЧАЙНЫЙ ВРАГ'):(s.mode==='campaign'?'FIRST ENEMY':'RANDOM ENEMY')):(language==='ru'?'МЕРЗКИЙ ТИП':'NASTY GUY')):superNames[r.id][language==='ru'?0:1];
 label(info,540,399,240,58,{color:enemy?'#ffc7ad':'#e8e1cc'});
}
function showSelect(enemy){
 stageArt(7,0,.24);const items=enemy?enemies:heroes,idx=enemy?s.enemy:s.hero,r=items[idx],locked=enemy&&s.mode!=='free',demo=!!s.selectionDemo;
 frame('panel',205,62,590,405);screenHeader(T(enemy?'enemy':'hero'),{rule:enemy?'#92504d':'#9f8751'});
 frame('panel',208,66,314,399);accentFrame(208,66,314,399,enemy,false);
 const pos=i=>[213+(i%3)*103,79+Math.floor(i/3)*125];
 for(let i=0;i<9;i++)card(items[i],...pos(i),100,120,i===idx,enemy,locked,i,!demo);
 previewSelect(r,enemy,locked,false);
 button(T('back'),207,480,200,30,false,back,'back',demo,{arrow:false});
 button(T('confirm'),476,469,318,41,true,confirm,'confirm',demo,{size:14,accent:enemy?'red':'gold'});
 if(demo){darken(.58);card(r,...pos(idx),100,120,true,enemy,locked,idx,false);previewSelect(r,enemy,locked,s.selectionDemo.started);hits=[];}
}
const arenaNames=[
['ЗИМНИЙ ПАРК','WINTER PARK'],['ДВОР','COURTYARD'],['ПОДЪЕЗД','ENTRANCE'],['СТУПЕНЬКИ','STEPS'],['СПОРТПЛОЩАДКА','SPORTS COURT'],['АВТОСЕРВИС','AUTO SHOP'],['ЛАРЁК','KIOSK'],['ГАРАЖИ','GARAGES'],['РЫНОК','MARKET'],['ОСТАНОВКА','BUS STOP'],['ПРОХОДНАЯ','FACTORY GATE'],['СПОРТЗАЛ','GYM'],['ПЛАТФОРМА','PLATFORM'],['СТРОЙКА','BUILD SITE'],['ДИСКОТЕКА','DISCO'],['ПЛЯЖ','BEACH']];
const more={ru:{arena:'ВЫБОР ЛОКАЦИИ',difficulty:'СЛОЖНОСТЬ',map:'ТУРНИР',versus:'VS',game:'БОЙ',victory:'ПОБЕДА!',defeat:'ПОРАЖЕНИЕ',campaignWin:'ТУРНИР ПРОЙДЕН!',credits:'ТИТРЫ',pause:'ПАУЗА',controls:'УПРАВЛЕНИЕ',loading:'ЗАГРУЗКА...',novice:'НОВИЧОК',fighter:'ПРОФЕССИОНАЛ',master:'МАСТЕР',resume:'ПРОДОЛЖИТЬ',again:'ЗАНОВО',exit:'ВЫХОД',nextFight:'ДАЛЕЕ',main:'В МЕНЮ',fight:'БОЙ',of:'ИЗ',time:'ВРЕМЯ',combo:'КОМБО',damage:'УРОН',music:'МУЗЫКА',sounds:'ЗВУКИ',vibration:'ВИБРАЦИЯ',on:'ВКЛ',off:'ВЫКЛ',health:'ЗДОРОВЬЕ',round:'РАУНД',randomArena:'СЛУЧАЙНАЯ ЛОКАЦИЯ',demo:'ПРОВЕРКА',winDemo:'РАУНД +',loseDemo:'РАУНД −',chooseScreen:'ЭКРАН',punch:'РУКА',kick:'НОГА',block:'БЛОК',throw:'ПРИЁМ',superCombo:'ВНИЗ, ВПЕРЁД, ВНИЗ,',wait:' ',gameHint:'ПРОБЕЛ — РУКА · C — НОГА · X — БЛОК · Z — БРОСОК',loadingHint:'Загрузка ресурсов и минимальная длительность сцены',audioHint:'Громкость меняется сразу; настройки сохраняются'},en:{arena:'SELECT ARENA',difficulty:'DIFFICULTY',map:'TOURNAMENT',versus:'VS',game:'FIGHT',victory:'VICTORY!',defeat:'DEFEAT',campaignWin:'TOURNAMENT COMPLETE!',credits:'CREDITS',pause:'PAUSE',controls:'CONTROLS',loading:'LOADING...',novice:'NOVICE',fighter:'PROFESSIONAL',master:'MASTER',resume:'CONTINUE',again:'RESTART',exit:'EXIT',nextFight:'NEXT',main:'MAIN MENU',fight:'FIGHT',of:'OF',time:'TIME',combo:'COMBO',damage:'DAMAGE',music:'MUSIC',sounds:'SOUNDS',vibration:'VIBRATION',on:'ON',off:'OFF',health:'HEALTH',round:'ROUND',randomArena:'RANDOM ARENA',demo:'PREVIEW',winDemo:'ROUND +',loseDemo:'ROUND −',chooseScreen:'SCREEN',punch:'PUNCH',kick:'KICK',block:'BLOCK',throw:'THROW',superCombo:'DOWN, FORWARD, DOWN,',wait:' ',gameHint:'Esc / PAUSE — pause · use preview buttons for round results',loadingHint:'Asset loading and minimum scene duration',audioHint:'Volume is applied immediately; preferences are saved'}};
Object.assign(text.ru,more.ru);Object.assign(text.en,more.en);
const screens=['title','menu','difficulty','hero','enemy','arena','map','versus','game','victory','defeat','campaignWin','pause','settings','controls','loading','credits'];
const arenaName=()=>arenaNames[s.arena][language==='ru'?0:1];
let env=null;const LOAD_SECONDS=3.4;const settings={master:8,music:7,sounds:8,vibration:true};
try{Object.assign(settings,JSON.parse(localStorage.getItem('dao-settings')||'{}'))}catch{};
for(const k of ['master','music','sounds'])settings[k]=Math.max(0,Math.min(10,Number.isFinite(settings[k])?settings[k]:8));
Object.assign(s,{round:1,roundWins:0,roundLosses:0,roundIntroTime:null,roundPhase:-1,lastCountdown:-1,timeOut:false,gameOver:false,gameOverClock:0,arena:0,difficulty:0,difficultyFocus:0,camStep:0,pauseChoice:0,defeatChoice:0,settingsRow:0,settingsFrom:'menu',controlsFrom:'settings',arenaReturn:'enemy',arenaClock:0,loadingClock:0,loadProgress:1,loadReady:true,gameTime:0,resultTime:0,resultClock:0,pressAction:null,pressActionUntil:0,superEnergy:1,pendingButton:null,selectionDemo:null,touchControls:true});
function saveSettings(){if(settings.master>0)settings.lastMaster=settings.master;try{localStorage.setItem('dao-settings',JSON.stringify(settings))}catch{}applyVolume();updateAudioPanel();}
// Audio state belongs to the prototype, not to the render loop. The approved WAVs
// remain in the project asset bank; only the currently reachable cues are embedded.
let cinematic=null;let startup=null,startupVisual=null,startupSampleRate=48000;function startTitle(){if(startup)startup.requestEnter();else requestStart()}
let audio=null,startPending=false,oldMaster=settings.master||Math.max(1,Math.min(10,Number(settings.lastMaster)||8)),trainPhase=null,cranePhase=-1;
const INTRO_SECONDS=4.05;
let roundPlayback=null;const roundIds=['announcer.round_one','announcer.round_two','announcer.round_three'];
function timedCue(id,fallback){const silent=!audio?.status().unlocked;const cue={id,elapsed:0,duration:audio?.catalog?.[id]?.duration_seconds??fallback,done:silent,started:silent};if(audio)audio.play(id,{onStart:()=>cue.started=true}).then(()=>{cue.started=true;cue.done=true},()=>{cue.started=true;cue.done=true});return cue;}
function cueComplete(cue,dt){if(!cue)return true;cue.waited=(cue.waited||0)+dt;if(cue.waited>cue.duration+2){cue.started=cue.done=true;return true}if(cue.started)cue.elapsed+=dt;return cue.done&&cue.elapsed+1e-8>=cue.duration;}
function startRound(){newBattle();s.roundIntroTime=0;s.roundPhase=-1;s.lastCountdown=-1;s.timeOut=false;s.gameTime=0;if(s.mode==='training'){s.roundPhase=3;roundPlayback=null}else roundCue(0);}
const uiSound=id=>audio?.play(id,{allowPaused:true});
const arenaTrack=()=>env?.index?.[s.arena]?.id;
const volumes=()=>({master:settings.master/10,music:settings.music/10,sounds:settings.sounds/10});
function applyVolume(){audio?.volume(volumes());cinematic?.setVolume?.();}
function getAudioBytes(path){const v=resources[path];if(v){const b=atob(v.slice(v.indexOf(',')+1)),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return Promise.resolve(u.buffer)}return fetch(assetUrl(path)).then(r=>{if(!r.ok)throw Error(path);return r.arrayBuffer()})}
function beginSound(){if(s.scene==='title'&&!cinematic)startup?.ensureSound();if(!audio)return Promise.resolve(false);return audio.unlock(s.scene==='title'&&!startup).then(ok=>{updateAudioPanel();return ok})}
function requestStart(){
 if(!audio?.available){to('menu');return;}
 if(!audio.status().unlocked){startPending=true;beginSound().then(ok=>{if(!ok&&startPending&&s.scene==='title'){startPending=false;to('menu')}});return}
 if(audio.status().starting){startPending=true;return;}to('menu')
}
function updateSoundSwitches(){
 const inIntro=!!cinematic,active=settings.master>0&&(inIntro?!cinematic.needsSound():!!audio?.status().unlocked);
 const title=language==='en'?(active?'Mute sound':'Enable sound'):(active?'Выключить звук':'Включить звук');
 for(const id of ['fight-sound']){
  const el=document.getElementById(id);if(!el)continue;
  el.hidden=inIntro||!['game','pause','controls'].includes(s.scene);
  el.dataset.muted=String(!active);el.setAttribute('aria-pressed',String(active));el.setAttribute('aria-label',title);el.title=title;
 }
}
function toggleGameSound(){
 const locked=cinematic?cinematic.needsSound():!audio?.status().unlocked;
 if(settings.master===0){settings.master=oldMaster||8;saveSettings();}
 else if(!locked){oldMaster=settings.master;settings.master=0;saveSettings();return;}
 if(cinematic){cinematic.enableSound();updateSoundSwitches();}
 else beginSound();
}
function updateAudioPanel(){
 const key=[s.scene,language,!!cinematic,technicalOpen,!!audio?.status().unlocked,settings.master,settings.music,settings.sounds].join('|');
 if(key===panelKey)return;panelKey=key;updateSoundSwitches();const en=language==='en',status=audio?.status(),el=document.getElementById('audio-enable');if(!el)return;
 const title=(!status?.unlocked?(en?'Enable sound':'Включить звук'):settings.master===0?(en?'Unmute':'Включить звук'):(en?'Mute':'Выключить звук'));
 if(el.textContent!==title)el.textContent=title;el.disabled=!!audio&&!audio.available;el.setAttribute('data-locked',String(!status?.unlocked));
 for(const [k,ru,eng] of [['master','Общая','Master'],['music','Музыка','Music'],['sounds','Эффекты','Effects']]){const n=settings[k],field=document.getElementById('audio-'+k),out=document.getElementById('out-'+k),label=document.getElementById('label-'+k);if(String(field.value)!==String(n))field.value=String(n);if(out.textContent!==n*10+'%')out.textContent=n*10+'%';if(label.textContent!==(en?eng:ru))label.textContent=en?eng:ru;}
}
function activeMusic(scene=s.scene){if(scene==='versus')return null;if(scene==='title'&&startup)return null;if(scene==='game')return arenaTrack();if(scene==='victory'&&s.mode==='campaign'&&rivals&&s.camStep===8)return 'ui-campaign-victory';if(scene==='defeat'&&s.gameOver)return 'ui-game-over';return DAO_AUDIO.UI[scene]||'ui-main-menu'}
function syncScene(prev,scene){
 if(!audio){if(scene==='versus')beginVS();if(scene==='game'&&prev!=='pause')startRound();return;}
 const pausedContext=scene==='pause'||scene==='settings'&&s.settingsFrom==='pause'||scene==='controls'&&s.controlsFrom==='pause';
 const overlay=(scene==='settings'||scene==='controls')&&!pausedContext;
 if(scene==='title')startPending=false;
 audio.scene();
 if(pausedContext){audio.pause();if(scene==='pause'&&prev==='game')uiSound('round.pause');return;}
 if(overlay){if(prev==='pause')audio.pause();return;} // keep context music across settings and controls
 const resuming=(prev==='pause'||prev==='settings'||prev==='controls')&&scene==='game'&&s.roundIntroTime!==null;
 const freshFight=scene==='game'&&!resuming;
 audio.track('ambient',null);
 if(freshFight){s.superEnergy=1;trainPhase=null;cranePhase=-1;}
 const music=activeMusic(scene);
 audio.track('music',music,freshFight||scene==='loading'||(scene==='victory'&&prev==='game')||(scene==='defeat'&&prev==='game')||(scene==='versus'&&prev!=='versus'));
 if(scene==='game'){if(resuming){audio.resume();uiSound('round.resume');if(s.roundPhase<3)roundCue(Math.max(0,s.roundPhase));return}}
 audio.resume();
 if(scene==='hero'||scene==='enemy')audio.preload((scene==='hero'?heroes:enemies).map(r=>'name.'+r.id));
 if(scene==='enemy')audio.preload(enemies.map(e=>'matchup.'+heroes[s.hero].id+'--'+e.id));
 if(freshFight){if(s.mode!=='training')audio.preload([...roundIds,'announcer.fight','round.countdown','announcer.time_out']);startRound();}
 if(scene==='victory'||scene==='defeat'){const won=scene==='victory';audio.play(won?'round.victory':'round.defeat');audio.play('winner.'+(won?heroes[s.hero].id:foe().id));}
 if(scene==='campaignWin')audio.play('announcer.champion');
 if(scene==='versus')beginVS();
}
function roundCue(phase){s.roundPhase=phase;if(phase===0)roundPlayback=timedCue(roundIds[s.round-1],1.4);else if(phase===2)roundPlayback=timedCue('announcer.fight',.8);else roundPlayback=null;}
function updateFight(dt){s.arenaClock+=dt;s.roundIntroTime+=dt;if(s.roundPhase<3){if(cueComplete(roundPlayback,dt)){if(s.roundPhase===0)roundCue(2);else{s.roundPhase=3;roundPlayback=null}}}
 else {const current=battle;let live;if(current){current.advance(dt*1000);if(battle!==current||s.scene!=='game')return;live=current.snapshot();s.superEnergy=live.actors[0].energy/100;}if(s.mode!=='training'&&!s.timeOut&&!current?.options.paused&&!live?.special&&!live?.pair){s.gameTime=Math.min(99,s.gameTime+dt*(current?.options.speed??1));const left=Math.max(0,99-Math.floor(s.gameTime));if(left<=10&&left>0&&left!==s.lastCountdown){s.lastCountdown=left;audio?.play('round.countdown')}if(s.gameTime>=99){s.timeOut=true;current?.finishByTime();if(audio){const token=audio.token();audio.play('round.time_up').then(()=>{if(token===audio.token()&&s.scene==='game')audio.play('announcer.time_out')})}}}}
 if(s.pressAction&&performance.now()>s.pressActionUntil)s.pressAction=null;
}
function gameOver(){if(s.gameOver)return;s.gameOver=true;s.gameOverClock=0;if(audio){audio.scene();audio.track('music','ui-game-over',true);audio.play('announcer.game_over')};render()}
function openArenaPreview(i){
 if(!Number.isInteger(i)||i<0||i>=arenaNames.length)return;
 // A direct technical jump is an independent free-fight preview, not campaign progress.
 s.mode='free';s.arena=i;trainPhase=null;cranePhase=-1;jumpScreen('game');
}
function selectionState(){return JSON.stringify([s.scene,s.menu,s.hero,s.enemy,s.arena,s.difficulty,s.difficultyFocus,s.pauseChoice,s.defeatChoice,s.settingsRow,settings.music,settings.sounds,settings.vibration,language]);}
function playInteractive(id,onStart,onDone){
 const done=()=>onDone?.();
 if(!audio?.available){audio?.play(id,{allowPaused:true});onStart?.();done();return;}
 const guard=audio.token();function play(){if(audio.token()!==guard){done();return;}audio.play(id,{allowPaused:true,guard,onStart}).then(ok=>{if(!ok)onStart?.();done()});}
 if(audio.status().unlocked)play();else beginSound().then(ok=>{if(ok)play();else{onStart?.();done()}});
}
function queueButton(fn,tag='confirm',cue='ui.confirm'){
 if(s.pendingButton||s.selectionDemo)return;
 const p={fn,tag,clock:0,done:false,min:(audio?.catalog?.[cue]?.duration_ms||235)/1000};
 s.pendingButton=p;s.pressKey=tag;s.pressedUntil=performance.now()+Math.max(250,p.min*1000);
 // A scene change used to cancel this cue. Wait for onended before invoking fn.
 playInteractive(cue,null,()=>{if(s.pendingButton===p)p.done=true});render();
}
function updateButton(dt){const p=s.pendingButton;if(!p)return;p.clock+=dt;if(p.clock>=p.min&&(p.done||p.clock>1.5)){s.pendingButton=null;p.fn();render()}}
function beginFighterSelection(){
 if(s.selectionDemo)return;const enemy=s.scene==='enemy',r=(enemy?enemies:heroes)[enemy?s.enemy:s.hero],id='name.'+r.id;
 const d={enemy,id,clock:0,motionClock:0,started:false,done:false,duration:Math.max(.95,introDemoMs(r)/1000,audio?.catalog?.[id]?.duration_seconds||1.1)};
 s.selectionDemo=d;
 playInteractive(id,()=>{if(s.selectionDemo===d)d.started=true},()=>{if(s.selectionDemo===d){d.started=true;d.done=true}});
 render();
}
function updateSelection(dt){const d=s.selectionDemo;if(!d)return;d.clock+=dt;if(!d.started&&d.clock>1.5)d.started=true;if(d.started)d.motionClock+=dt;if(d.motionClock>=d.duration&&(d.done||d.clock>d.duration+2.5)){s.selectionDemo=null;if(d.enemy)to('arena');else{rivals=null;roundArena=null;s.camStep=0;s.enemy=s.mode==='random'?Math.floor(Math.random()*9):0;if(s.mode==='random'){s.arena=Math.floor(Math.random()*16);startMatch()}else to(s.mode==='campaign'?'map':s.mode==='training'?'arena':'enemy')}}}
function action(a){if(!ready||window.DAO_DISPLAY?.blocked)return;if(cinematic){cinematic.action(a);return;}if(labPickerRole){if(['back','pause','select'].includes(a))closeLabPicker();return;}if(a==='select'){if(DEVELOPER)toggleTechnical();return;}if(a==='pause'&&!['game','pause','controls'].includes(s.scene))return;if(technicalOpen){if(a==='back'||a==='pause')toggleTechnical(false);return;}
 const waiting=s.scene==='title'&&startup?.needsGesture();beginSound();if(waiting&&a!=='lang'){render();return;}
 if(s.pendingButton||s.selectionDemo)return;const old=s.scene,prev=selectionState();
 if(a==='confirm'&&old==='versus')return;
 if(a==='confirm'&&old!=='game'&&old!=='loading'){queueButton(confirm,'confirm');return;}
 if((a==='pause'||a==='back')&&(old==='game'||old==='pause'||old==='controls')){queueButton(back,'pause');return;}
 if(a==='back'&&old!=='title'){queueButton(back,'back','ui.back');return;}
 actionCore(a);let cue=null;
 if(old==='game'){cue=null;}
 else if(a==='lang')cue='ui.toggle';else if(a==='back'||a==='pause')cue='ui.denied';else if(old==='settings'&&(a==='left'||a==='right'))cue=s.settingsRow<2?'ui.slider':'ui.toggle';
 else cue=prev!==selectionState()?'ui.cursor':'ui.denied';
 if(cue&&!(old==='title'&&startPending))uiSound(cue);
}
function clickItem(item){
 if(s.pendingButton||s.selectionDemo)return;
 const tag=item.tag,old=s.scene;if(old!=='game'&&(/^(dpad-|fight-)/.test(tag))){item.fn();return;}
 if(old==='game'&&tag!=='pause'){item.fn();return;}
 if((old==='hero'||old==='enemy')&&/^card\d+$/.test(tag)){
  item.fn();queueButton(confirm,tag);return; // direct touch selection confirms that fighter
 }
 if(/^arena\d+$|Enemy$/.test(tag)){item.fn();uiSound('ui.cursor');return;}
 if(/^volume|^setting-(left|right)[01]/.test(tag)){item.fn();uiSound('ui.slider');return;}
 if(/^setting-/.test(tag)){item.fn();uiSound('ui.toggle');return;}
 if(tag==='back')queueButton(item.fn,tag,'ui.back');else queueButton(item.fn,tag);
}

function stageArt(index=s.arena,t=0,dark=0){const sync=index===14&&audio?.status().music===arenaTrack()&&(audio.status().musicPlaying||audio.status().musicPosition>0)&&['game','pause'].includes(s.scene);const beat=sync?audio.position():t;const scene=env.render(index,t,beat);draw(scene,0,0,W,H);if(dark){ctx.fillStyle='rgba(6,9,15,'+dark+')';ctx.fillRect(0,0,W,H)}}
function regionArt(index,x,y,w,h,t=0){const scene=env.render(index,t);ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.drawImage(scene,x,y,w,h);ctx.restore()}
function darken(alpha=.30){ctx.fillStyle='rgba(0,0,0,'+alpha+')';ctx.fillRect(0,0,W,H)}
function colorRect(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
function checkIcon(x,y,size=23){ctx.save();ctx.fillStyle='#173813';ctx.fillRect(x,y,size,size);ctx.strokeStyle='#a5ed38';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(x+4,y+size*.50);ctx.lineTo(x+size*.38,y+size-5);ctx.lineTo(x+size-4,y+4);ctx.stroke();ctx.restore()}
function lockIcon(x,y,size=23){ctx.save();ctx.strokeStyle='#c6c7c1';ctx.lineWidth=4;ctx.strokeRect(x+5,y+2,size-10,15);ctx.fillStyle='#b9b8b2';ctx.fillRect(x+2,y+12,size-4,size-10);ctx.fillStyle='#27313c';ctx.fillRect(x+size/2-2,y+16,4,8);ctx.restore()}
function footer(backFn,confirmFn,centerName=null,confirmText=T('nextFight')){if(centerName){frame('wide',205,413,590,57);multiline(centerName,215,414,570,54,13)}button(T('back'),205,481,190,29,false,backFn,'back',false,{arrow:false});button(confirmText,550,474,245,36,true,confirmFn,'confirm',false,{arrow:false});}
function showArena(){
 stageArt(s.arena,0,.26);const locked=s.mode==='random';screenHeader(T('arena'));
 identityCard(heroes[s.hero]);identityCard(s.mode==='training'?dummy:foe(),'right');
 frame('panel',205,62,590,350);
 for(let i=0;i<16;i++){const x=211+(i%4)*146,y=70+Math.floor(i/4)*83,sel=s.arena===i;frame(sel?'cardSelected':'card',x,y,140,80);ctx.drawImage(env.thumb(i),x+8,y+5,124,70);if(sel){ctx.strokeStyle='#ffd651';ctx.lineWidth=3;ctx.strokeRect(x+5,y+4,130,72)}if(!locked||sel)hit(x,y,140,80,()=>s.arena=i,'arena'+i)}
 footer(back,confirm,arenaName());
}
function chooseDifficulty(i){s.difficulty=i;to('hero')}
function showDifficulty(){menuShell(3);['novice','fighter','master'].forEach((k,i)=>menuRow(k,i,s.difficultyFocus===i,()=>chooseDifficulty(i),'level'+i));button(T('back'),400,339,200,40,s.difficultyFocus===3,back,'back',false,{arrow:false})}
function campaignTiles(){return bracket().map((r,i)=>({step:i,status:i<s.camStep?'defeated':i===s.camStep?'current':'locked',id:i<=s.camStep?r.id:null}))}
function mapGo(){s.enemy=s.camStep;if(roundArena===null)roundArena=s.camStep===0&&!rivals?Math.floor(Math.random()*16):(s.arena+1+Math.floor(Math.random()*15))%16;s.arena=roundArena;startMatch()}
function tournamentGrid(completed=false){
 const pos=i=>[213+(i%3)*192,69+Math.floor(i/3)*112];
 const tiles=completed?bracket().map((r,i)=>({step:i,status:'defeated',id:r.id})):campaignTiles();
 for(const tile of tiles){const i=tile.step,[x,y]=pos(i),sel=tile.status==='current',done=tile.status==='defeated';
  frame(sel?'cardSelected':'card',x,y,182,108);
  if(tile.status==='locked'){colorRect(x+8,y+8,166,92,'#142733');lockIcon(x+71,y+29,40);}
  else{colorRect(x+8,y+8,166,92,done?'#a7a9a3':'#d7d2c4');if(done){ctx.save();ctx.filter='grayscale(1)'}portrait(bracket()[i],x+40,y+7,105,92);if(done){ctx.restore();checkIcon(x+147,y+65,26)}else{accentFrame(x,y,182,108,false,true);hit(x,y,182,108,mapGo,'campaignCurrent');}}
 }
}
const reflectionTitle=()=>language==='ru'?'БУ ХОЙ':'BOO KHOY';
function showMap(){stageArt(2,0,.13);frame('panel',205,62,590,400);screenHeader(rivals?(language==='ru'?'ТУРНИР '+reflectionTitle():reflectionTitle()+' TOURNAMENT'):T('map'),rivals?{color:'#ff8276'}:{});identityCard(heroes[s.hero],'left',(s.camStep+1)+'/9');
 tournamentGrid();
 frame('wide',205,410,590,52);label((s.camStep+1)+'/9 '+(rivals?reflectionTitle()+' ':'')+name(bracket()[s.camStep]),215,413,570,46);
 button(T('nextFight'),550,465,245,45,true,mapGo,'continue',false,{arrow:false});if(!rivals&&s.camStep===0)button(T('back'),205,480,190,30,false,back,'back',false,{arrow:false})
}
function streaks(x,y,w,h,c){ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();for(let i=0;i<50;i++){let p=((i*91)%w),yy=y+((i*37)%h),l=40+(i*19)%120;ctx.fillStyle=i%4===0?c:'#091120';ctx.globalAlpha=.35+(i%5)*.11;ctx.beginPath();ctx.moveTo(x+p,yy);ctx.lineTo(x+p+l,yy-75);ctx.lineTo(x+p+l+14,yy-75);ctx.lineTo(x+p+7,yy+11);ctx.fill()}ctx.restore()}
const VS_ENTER=1.64,VS_IMPACT=1.18,VS_HOLD=2;
const vsImpact=()=>audio?.catalog?.['match.versus.rise']?.impact_seconds??VS_IMPACT;
function matchupId(){if(foe().shadow)return 'name.'+heroes[s.hero].id;return 'matchup.'+heroes[s.hero].id+'--'+foe().id}
function beginVS(){const id=matchupId();s.vs={id,clock:0,announced:false,phase:0,hold:0,cue:timedCue('match.versus.rise',VS_ENTER)};audio?.preload(foe().shadow?[id,'boo-khoy.'+foe().id]:[id]);}
function updateVS(dt){
 const v=s.vs;if(!v)return;if(v.cue?.started||v.phase!==0)v.clock+=dt;
 if(v.phase===0&&cueComplete(v.cue,dt)){v.announced=true;v.phase=1;v.cue=timedCue(v.id,foe().shadow?1.1:2.4);}
 else if(v.phase===1&&cueComplete(v.cue,dt)){if(foe().shadow&&!v.second){v.second=true;v.cue=timedCue('boo-khoy.'+foe().id,1.6)}else{v.phase=2;v.hold=0;}}
 else if(v.phase===2){v.hold+=dt;if(v.hold+1e-8>=VS_HOLD){startLoading();}}
}
function showVS(){stageArt(s.arena,0,.18);ctx.save();ctx.translate(0,-32);frame('panel',10,151,980,238);const v=s.vs||{clock:0},t=Math.min(1,v.clock/vsImpact()),ease=1-Math.pow(1-t,3),off=(1-ease)*520,foeX=foe().shadow?817:758;
 ctx.save();clipChamfer(22,159,956,221,14);colorRect(22,159,478,221,'#103a53');colorRect(500,159,478,221,'#5e1524');streaks(22,159,478,221,'#218ca8');streaks(500,159,478,221,'#c82b36');if(t<1){introDraw(heroes[s.hero],242-off,374,221,'right','dash',v.clock*1000,true);introDraw(foe(),foeX+off,374,221,'left','dash',v.clock*1000,true)}else{fighter(heroes[s.hero],242,380,221,'right',true);fighter(foe(),foeX,380,221,'left',true);}ctx.restore();
 if(v.announced||v.clock>=vsImpact()){frame('wide',205,389,285,46);label(name(heroes[s.hero]),211,391,273,42);frame('wide',510,389,285,46);label(name(foe()),516,391,273,42);if(foe().shadow){frame('wide',554,242,190,42);label(reflectionTitle(),564,243,170,40,{color:'#ff6a62'})}frame('selected',455,236,90,54);label('VS',461,239,78,48,{color:'#ffd044'});}
 frame('wide',205,439,590,36);multiline(arenaName(),215,441,570,32,14);ctx.restore();titleSizeLogo();
 button(T('back'),400,480,200,30,false,back,'back',false,{arrow:false});}
function segmentBar(x,y,w,h,p,color='#f4bf27',count=14,reverse=false){frame('wide',x,y,w,h);const pad=12,cell=(w-2*pad)/count;for(let i=0;i<count;i++){const active=reverse?i>=count-Math.round(count*p):i<Math.round(count*p),xx=x+pad+i*cell;ctx.fillStyle=active?color:'#273542';ctx.fillRect(Math.round(xx)+1,y+8,Math.max(1,Math.floor(cell)-3),h-16);if(active){ctx.fillStyle='rgba(255,255,255,.25)';ctx.fillRect(Math.round(xx)+2,y+9,Math.max(1,Math.floor(cell)-5),2)}}}
// Mobile controls are a neutral translucent input overlay, not part of the arena art.
// Four cardinal arms and four separate corner petals in combat.
const DIRECTION_KEYS={up:['up'],down:['down'],left:['left'],right:['right'],'up-left':['left','up'],'up-right':['right','up'],'down-left':['left','down'],'down-right':['right','down']};
const directionKeys=k=>DIRECTION_KEYS[k]||[k];
const heldTouch=k=>[...combatPointers.values()].some(p=>p.k===k);
function arrowOutline(cx,cy,angle,d,active){
 ctx.save();ctx.translate(cx,cy);ctx.rotate(angle);ctx.strokeStyle='#fff';ctx.lineWidth=active?3:2;const q=d*.22;ctx.beginPath();
 ctx.moveTo(0,-q);ctx.lineTo(q,q*.7);ctx.lineTo(-q,q*.7);ctx.closePath();ctx.stroke();ctx.restore();
}
function dpad(x,y,size=150,interactive=false,menu=false){
 const d=size/3;ctx.save();ctx.strokeStyle='#fff';ctx.lineWidth=2.2;ctx.lineJoin='round';
 ctx.beginPath();ctx.moveTo(x+d,y);ctx.lineTo(x+d*2,y);ctx.lineTo(x+d*2,y+d);ctx.lineTo(x+size,y+d);ctx.lineTo(x+size,y+d*2);ctx.lineTo(x+d*2,y+d*2);ctx.lineTo(x+d*2,y+size);ctx.lineTo(x+d,y+size);ctx.lineTo(x+d,y+d*2);ctx.lineTo(x,y+d*2);ctx.lineTo(x,y+d);ctx.lineTo(x+d,y+d);ctx.closePath();ctx.stroke();
 const opts=[['up',1,0,0],['right',2,1,Math.PI/2],['down',1,2,Math.PI],['left',0,1,-Math.PI/2]];
 opts.push(['up-left',0,0,-Math.PI/4],['up-right',2,0,Math.PI/4],['down-left',0,2,-3*Math.PI/4],['down-right',2,2,3*Math.PI/4]);
 for(const [dir,col,row,angle] of opts){const cx=x+(col+.5)*d,cy=y+(row+.5)*d,active=heldTouch(dir)||s.pressAction===dir;
  if(dir.includes('-')){ctx.save();ctx.translate(cx,cy);ctx.rotate(angle);ctx.strokeStyle='#fff';ctx.lineWidth=active?3:2;const w=d*.29,h=d*.38,k=d*.09;ctx.beginPath();ctx.moveTo(-w+k,-h);ctx.lineTo(w-k,-h);ctx.lineTo(w,-h+k);ctx.lineTo(w,h-k);ctx.lineTo(w-k,h);ctx.lineTo(-w+k,h);ctx.lineTo(-w,h-k);ctx.lineTo(-w,-h+k);ctx.closePath();ctx.stroke();ctx.restore();}
  arrowOutline(cx,cy,angle,d,active);
  if(interactive)hit(x+col*d,y+row*d,d,d,()=>menu?action(dir):flashAction(dir),'dpad-'+dir);
 }
 ctx.restore()
}
// Geometric face buttons use the same positions and semantic actions as a
// standard four-button gamepad: X=0, circle=1, square=2, triangle=3.
const FACE_BUTTONS=[
 ['D','triangle',.5,-.61],
 ['C','square',-.36,.25],
 ['B','circle',1.36,.25],
 ['A','cross',.5,1.11]
];
function faceIcon(shape,cx,cy,r){
 ctx.save();ctx.strokeStyle='#ffffff';ctx.lineWidth=Math.max(2,r*.16);ctx.lineJoin='round';ctx.lineCap='round';ctx.beginPath();
 if(shape==='triangle'){ctx.moveTo(cx,cy-r);ctx.lineTo(cx+r*.92,cy+r*.66);ctx.lineTo(cx-r*.92,cy+r*.66);ctx.closePath()}
 else if(shape==='square'){ctx.rect(cx-r*.75,cy-r*.75,r*1.5,r*1.5)}
 else if(shape==='circle'){ctx.arc(cx,cy,r*.84,0,Math.PI*2)}
 else{const q=r*.69;ctx.moveTo(cx-q,cy-q);ctx.lineTo(cx+q,cy+q);ctx.moveTo(cx+q,cy-q);ctx.lineTo(cx-q,cy+q)}
 ctx.stroke();ctx.restore()
}
function actionPad(x,y,size=75,interactive=false,menu=false,combat=false){
 for(const [key,shape,dx,dy] of FACE_BUTTONS){const ox=combat?({D:.5,C:.5-.96,B:.5+.96,A:.5})[key]:dx,oy=combat?({D:.25-.96,C:.25,B:.25,A:.25+.96})[key]:dy,xx=x+ox*size,yy=y+oy*size,cx=xx+size/2,cy=yy+size/2,r=size/2-1.25,active=heldTouch(key)||s.pressAction===key;
 ctx.save();ctx.strokeStyle='#fff';ctx.lineWidth=active?3.5:2.5;ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.fillStyle=({D:'#18c595',C:'#e967ae',B:'#ea473e',A:'#4476e6'})[key]+(active?'ad':'52');ctx.fill();ctx.stroke();ctx.restore();faceIcon(shape,cx,cy,size*.235);
 if(interactive)hit(xx,yy,size,size,()=>menu?action(['A','C'].includes(key)?'confirm':'back'):flashAction(key),'fight-'+key,{cx,cy,r:size/2})}
}
function flashAction(a){s.pressAction=a;s.pressActionUntil=performance.now()+240;if(s.scene==='controls'&&practiceBattle){for(const k of directionKeys(a))practiceBattle.input(0,k,true,true);render();return;}if(battle&&s.scene==='game'){if(s.roundPhase>=3)for(const k of directionKeys(a))battle.input(0,k,true,true);render();return;}if(s.scene==='game'&&['A','B','C','D'].includes(a)){const cue={A:'attack.punch.light.whiff',B:'attack.kick.whiff',D:'attack.punch.heavy.whiff'}[a];if(cue&&s.roundPhase>=3)audio?.play(cue)}render()}
function thinPower(x,y,w,p,reverse=false){ctx.fillStyle='#101d2b';ctx.fillRect(x,y,w,12);ctx.strokeStyle='#7d9eae';ctx.lineWidth=1;ctx.strokeRect(x+.5,y+.5,w-1,11);const fill=Math.round((w-6)*p);ctx.fillStyle='#36c8df';ctx.fillRect(reverse?x+w-3-fill:x+3,y+3,fill,6);if(fill){ctx.fillStyle='#b8f1ef';ctx.fillRect(reverse?x+w-3-fill:x+3,y+3,fill,1)}}
// Canonical HUD 07: 640×360 reference coordinates scaled to the visible frame.
const U=W/640, COMBAT_PAD={x:21,y:346,d:170,faceD:62};
function hudPortrait(r,x,y,size){
 ctx.save();clipChamfer(x,y,size,size,9);colorRect(x,y,size,size,'#101d2b');portrait(r,x+3,y+3,size-6,size-6);ctx.restore();
 ctx.save();ctx.strokeStyle='#e7c56e';ctx.lineWidth=2.5;ctx.beginPath();const k=8;ctx.moveTo(x+k,y);ctx.lineTo(x+size-k,y);ctx.lineTo(x+size,y+k);ctx.lineTo(x+size,y+size-k);ctx.lineTo(x+size-k,y+size);ctx.lineTo(x+k,y+size);ctx.lineTo(x,y+size-k);ctx.lineTo(x,y+k);ctx.closePath();ctx.stroke();ctx.restore();
}
function hudBar(x,y,w,h,progress,reverse,color,edge){
 colorRect(x,y,w,h,'#101d2b');ctx.strokeStyle=edge;ctx.lineWidth=1.5;ctx.strokeRect(x+.75,y+.75,w-1.5,h-1.5);
 const n=Math.max(0,Math.round((w-4)*Math.max(0,Math.min(1,progress))));if(n)colorRect(reverse?x+w-2-n:x+2,y+2,n,h-4,color);
}
function hudDots(x,y,n,reverse=false){for(let i=0;i<2;i++){ctx.beginPath();ctx.arc(x+(reverse?-1:1)*i*17,y,5.3,0,Math.PI*2);ctx.fillStyle=i<n?'#eecb56':'#101d2b';ctx.fill();ctx.strokeStyle='#e7c56e';ctx.lineWidth=1.3;ctx.stroke()}}
const showTouchControls=()=>!DEVELOPER||s.touchControls;
function drawHUD(interactive=true){
 const training=s.mode==='training',opponent=training?dummy:foe();hudPortrait(heroes[s.hero],12*U,9*U,52*U);hudPortrait(opponent,576*U,9*U,52*U);
 if(DEVELOPER&&labEditFighters&&interactive&&battle&&!technicalOpen&&!labPickerRole){for(const [role,x] of [['hero',12*U],['enemy',576*U]]){ctx.strokeStyle='#fff';ctx.lineWidth=1.5;ctx.strokeRect(x-2,9*U-2,52*U+4,52*U+4);hit(x,9*U,52*U,52*U,()=>openLabPicker(role),'lab-avatar-'+role);}}
 label(name(heroes[s.hero]),73*U,7*U,211*U,20*U,{align:'left'});label(name(opponent),356*U,7*U,211*U,20*U,{align:'right'});
 if(opponent.shadow){const x=356*U,y=52*U,w=width(reflectionTitle())+16; colorRect(x,y,w,28,'rgba(24,7,12,.87)');label(reflectionTitle(),x+8,y,w-16,28,{color:'#ff8276'})}
 const live=battle?.snapshot();const bars=[[73*U,false,(live?.actors[0].energy??100)/100,(live?.actors[0].hp??100)/100]];if(!training)bars.push([356*U,true,(live?.actors[1].energy??100)/100,(live?.actors[1].hp??100)/100]);for(const [x,reverse,energy,hp] of bars){
  hudBar(x,28*U,211*U,13*U,hp,reverse,'#e7cb62','#e7c56e');hudBar(x,45*U,211*U,5*U,energy,reverse,'#61cbd5','#7094a1')
 }
 if(training){label('--',292*U,9*U,56*U,32*U,{color:'#ffe5a0'});label(T('damage')+' '+(live?.stats.damage??0),356*U,29*U,211*U,20*U,{align:'right'});label(T('combo')+' '+(live?.stats.combo??0),356*U,46*U,211*U,20*U,{align:'right'});}else{hudDots(77*U,58*U,s.roundWins);hudDots(563*U,58*U,s.roundLosses,true);label(String(Math.max(0,99-Math.floor(s.gameTime))).padStart(2,'0'),292*U,9*U,56*U,32*U,{color:'#ffe5a0'});label((language==='ru'?'Р':'R')+s.round,292*U,46*U,56*U,19*U,{color:'#ffeac2'});}
 if(showTouchControls()&&interactive){const d=COMBAT_PAD.faceD,cx=W-20-d*(.5+.96),cy=H-25-d*(.5+.96);dpad(COMBAT_PAD.x,COMBAT_PAD.y,COMBAT_PAD.d,true);actionPad(cx-d,cy-.75*d,d,true,false,true)}
 if(DEVELOPER&&labSuperTest&&interactive&&battle&&!technicalOpen&&!labPickerRole&&s.roundPhase>=3){const d=COMBAT_PAD.faceD,cx=COMBAT_PAD.x+COMBAT_PAD.d/2,cy=COMBAT_PAD.y-d/2-13,r=d/2-1.25;ctx.save();ctx.fillStyle=s.pressAction==='S'?'rgba(246,192,50,.72)':'rgba(246,192,50,.35)';ctx.strokeStyle='#fff';ctx.lineWidth=2.5;ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.restore();label('S',cx-d/2,cy-d/2,d,d,{role:'system',size:32,color:'#fff',shadow:false});hit(cx-d/2,cy-d/2,d,d,triggerLabSuper,'lab-super-trigger',{cx,cy,r:d/2});}
}
let tintBuffer=null;
// Uniform ground-anchored calibration: true crouches, or falls, are never stretched.
// Props and transparencies do not set the actor's scale.
function combatPixelScale(m,a,p){
  const box=p.alpha_bounds,idle=m.poses.idle_base?.alpha_bounds;if(!box||!idle||a.absolute)return 1;
  const h=box[3]-box[1],reference=idle[3]-idle[1];if(!h)return 1;
  let target=0;
  if(a.clip==='dash'){const i=m.animations.dash.frames.findIndex(z=>z.pose===a.pose);target=reference-([4,7,5,4,4,7,5,4][i]??5);}
  else if(a.clip==='super_can'&&/^(wave_(open|drink|toss|inflated|waddle))/.test(a.pose))target=reference-3;
  else if(a.clip==='super_bath_whisks'&&/^(whip_|combo_whisks|spec_whisks)/.test(a.pose))target=reference-4;
  else if(a.clip==='super_test_drive'&&/^(super_key_proud|super_key_flash)$/.test(a.pose))target=reference-3;
  return target?Math.max(1,target/h):1;
}
const BAO_COAT={
 whip_right_side_windup:[[35,30],[31,31],[26,36],[27,41],[37,41],[39,58],[53,58],[55,52],[60,56],[61,58],[64,57],[56,49],[56,39],[53,35],[48,34],[45,31]],
 whip_right_side_arc:[[27,33],[23,33],[16,39],[12,47],[15,50],[20,45],[26,39],[27,56],[39,58],[43,45],[55,43],[55,37],[44,37],[40,34],[34,31]],
 whip_right_side_snap:[[29,34],[25,34],[20,38],[17,46],[20,52],[23,52],[27,44],[25,57],[39,60],[45,48],[58,57],[62,56],[58,50],[50,41],[43,38],[38,35]],
 whip_right_side_follow:[[30,35],[26,34],[24,40],[19,36],[16,40],[17,46],[23,48],[29,44],[27,58],[41,59],[44,46],[54,55],[60,59],[63,56],[53,45],[49,39],[43,36],[39,34]],
 whip_left_rise_windup:[[47,36],[43,37],[38,42],[32,53],[32,56],[35,60],[39,56],[48,45],[51,49],[50,58],[64,59],[65,54],[66,51],[64,47],[62,41],[57,37]],
 whip_left_overhead_snap:[[34,34],[29,32],[22,33],[19,38],[14,45],[17,50],[24,46],[28,42],[28,55],[39,58],[45,45],[56,53],[60,55],[63,52],[57,43],[49,38],[43,35]],
 whip_right_high_follow:[[42,36],[38,37],[34,40],[32,48],[33,59],[39,62],[42,61],[41,50],[43,52],[43,60],[52,60],[57,55],[60,55],[60,52],[55,51],[54,41],[50,37]],
 whip_double_snap:[[35,34],[29,35],[27,40],[28,47],[24,54],[22,57],[30,58],[39,62],[44,61],[43,56],[39,48],[43,49],[44,55],[50,58],[54,55],[50,46],[58,53],[63,54],[65,51],[60,44],[53,38],[46,35],[44,34]]
};
function drawBaoCoat(a,p){const poly=a.id==='07-ba-tian'?BAO_COAT[a.pose]:null;if(!poly)return;ctx.save();ctx.fillStyle='#48404d';ctx.beginPath();poly.forEach(([x,y],i)=>{const xx=(x-p.anchor[0])*SCALE,yy=(y-p.anchor[1])*SCALE;i?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy)});ctx.closePath();ctx.fill();ctx.restore();}
function exposedSkin(r,g,b){return r>=185&&r-g>=33&&g-b>=18&&g>=r*.56&&g<=r*.88&&b>=r*.32&&b<=g*.90;}
function drawCombat(surface,engine=battle){const snap=engine.snapshot(),order=snap.actors.slice().sort((a,b)=>Number(!!a.hitbox)-Number(!!b.hitbox));
function art(a,reflection=false){const m=combatBank.manifests[a.id],p=m.poses[a.pose];if(!p)return;ctx.save();ctx.translate(Math.round(a.x*SCALE),Math.round((reflection?2*FIGHT_GROUND_Y/SCALE-a.y:a.y)*SCALE));if(!a.absolute&&m.source_facing!==a.mirrorBasis)ctx.scale(-1,1);ctx.globalAlpha=a.opacity??1;if(reflection){ctx.globalAlpha*=surface.opacity*.8;ctx.scale(1,-surface.compression);}const spriteScale=combatPixelScale(m,a,p);ctx.scale(spriteScale,spriteScale*(a.squash||1));if(a.rotation){const px=(p.w/2-p.anchor[0])*SCALE,py=(p.h/2-p.anchor[1])*SCALE;ctx.translate(px,py);ctx.rotate(a.rotation*Math.PI/180);ctx.translate(-px,-py)}
let src=combatBank.atlas[a.id],sx=p.x,sy=p.y;if(a.shadow){src=rivalArt(src,a.id,"combat",p,a.pose);sx=sy=0;}
if(a.skinTint){if(!tintBuffer)tintBuffer=document.createElement('canvas');tintBuffer.width=p.w;tintBuffer.height=p.h;const tc=tintBuffer.getContext('2d',{willReadFrequently:true});tc.drawImage(src,sx,sy,p.w,p.h,0,0,p.w,p.h);if(tc.getImageData&&tc.putImageData){const data=tc.getImageData(0,0,p.w,p.h),v=data.data,mix=.78*Math.min(1,a.skinTint);for(let i=0;i<v.length;i+=4){const r=v[i],g=v[i+1],b=v[i+2];if(v[i+3]&&exposedSkin(r,g,b)){const l=(r+g+b)/3;v[i]=Math.round(r+(l*.62-r)*mix);v[i+1]=Math.round(g+(l*.35-g)*mix);v[i+2]=Math.round(b+(l*1.03-b)*mix)}}tc.putImageData(data,0,0);}src=tintBuffer;sx=sy=0;}
else if(a.tint){if(!tintBuffer)tintBuffer=document.createElement('canvas');tintBuffer.width=p.w;tintBuffer.height=p.h;const tc=tintBuffer.getContext('2d');tc.drawImage(src,sx,sy,p.w,p.h,0,0,p.w,p.h);tc.globalCompositeOperation='source-atop';tc.globalAlpha=.48;tc.fillStyle=a.tint;tc.fillRect(0,0,p.w,p.h);src=tintBuffer;sx=sy=0;}
drawBaoCoat(a,p);ctx.drawImage(src,sx,sy,p.w,p.h,-p.anchor[0]*SCALE,-p.anchor[1]*SCALE,p.w*SCALE,p.h*SCALE);if(a.pixels&&!reflection){ctx.fillStyle='#43d8e5';for(let i=0;i<16;i++){const x=((i*41+Math.floor(snap.clock/75)*13)%49)-24,y=-12-((i*37)%77);ctx.fillRect(x*SCALE,y*SCALE,2*SCALE,2*SCALE)}}ctx.restore();}
function gold(points){ctx.strokeStyle='#583711';ctx.lineWidth=4*SCALE;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();ctx.strokeStyle='#edbd48';ctx.lineWidth=2*SCALE;ctx.stroke();ctx.fillStyle='#ffe583';points.forEach(([x,y])=>ctx.fillRect(x-SCALE,y-SCALE,2*SCALE,2*SCALE));}
function chainArt(a){
  const x=a.x*SCALE,y=a.y*SCALE,ex=a.x2*SCALE,ey=a.y2*SCALE,dist=Math.hypot(ex-x,ey-y),links=Math.max(2,Math.ceil(dist/(4*SCALE)));
  const px=(v)=>Math.round(v/SCALE)*SCALE;
  for(let i=0;i<=links;i++){
    const u=i/links,xx=px(x+(ex-x)*u),yy=px(y+(ey-y)*u+Math.sin(Math.PI*u)*2*SCALE);
    ctx.fillStyle='#44270d';ctx.fillRect(xx-2*SCALE,yy-SCALE,4*SCALE,3*SCALE);
    ctx.fillStyle=i%2?'#f7d365':'#c89030';ctx.fillRect(xx-SCALE,yy,3*SCALE,SCALE);
    if(!(i%2)){ctx.fillStyle='#fff0a0';ctx.fillRect(xx-SCALE,yy-SCALE,SCALE,SCALE);}
  }
  if(a.collar){const cx=px(a.collar.x*SCALE),cy=px(a.collar.y*SCALE);
    
    ctx.fillStyle='#543513';ctx.fillRect(cx-7*SCALE,cy,14*SCALE,3*SCALE);
    ctx.fillStyle='#ffcf53';ctx.fillRect(cx-7*SCALE,cy,14*SCALE,SCALE);
    ctx.fillStyle='#ffe9a1';for(let i=-6;i<7;i+=3)ctx.fillRect(cx+i*SCALE,cy+SCALE,SCALE,SCALE);
  }
}
function smokeRingArt(a){ctx.save();ctx.globalAlpha=a.opacity;ctx.fillStyle='#dedee0';const r=Math.max(2,Math.round(a.radius)),cx=Math.round(a.x)*SCALE,cy=Math.round(a.y)*SCALE;for(let i=0;i<16;i++){const angle=i*Math.PI/8,x=Math.round(Math.cos(angle)*r*.82),y=Math.round(Math.sin(angle)*r);ctx.fillRect(cx+x*SCALE,cy+y*SCALE,SCALE,SCALE);}ctx.restore();}
function propArt(a){if(a.smokeRing){smokeRingArt(a);return;}if(a.chain){chainArt(a);return;}if(a.line){gold([[a.x*SCALE,a.y*SCALE],[(a.x+a.x2)*SCALE/2,(a.y+a.y2)*SCALE/2],[a.x2*SCALE,a.y2*SCALE]]);return;}const m=combatBank.manifests[a.id],p=m.poses[a.pose],spec=m.props?.[a.key],img=combatBank.propsImages?.[a.id+'/'+a.key];ctx.save();ctx.translate(Math.round(a.x*SCALE),Math.round(a.y*SCALE));ctx.globalAlpha=a.opacity??1;if(a.rotation)ctx.rotate(a.rotation*Math.PI/180);if(spec?.source_facing&&spec.source_facing!==a.facing)ctx.scale(-1,1);
if(img){let [w,h]=spec.render_size||[img.width,img.height],anchor=spec.anchor||[w/2,h/2];if(a.key==='beer_can'){anchor=[w/2,h/2];}ctx.drawImage(img,-anchor[0]*SCALE,-anchor[1]*SCALE,w*SCALE,h*SCALE);}
else if(p){const [l,t,r,b]=p.alpha_bounds||[0,0,p.w,p.h],w=r-l,h=b-t;ctx.drawImage(combatBank.atlas[a.id],p.x+l,p.y+t,w,h,-w*SCALE/2,-h*SCALE/2,w*SCALE,h*SCALE);}ctx.restore();}
const props=[...(snap.props||[]),...(snap.fx?[snap.fx]:[])];props.filter(a=>a.behind).forEach(propArt);
if(snap.pair?.mode==='paired'){const a=snap.pair,p=a.frame,img=combatBank.pairedImages[a.atlas];if(img){ctx.save();ctx.translate(a.x*SCALE,a.y*SCALE);if(a.mirror)ctx.scale(-1,1);ctx.drawImage(img,p.x,p.y,p.w,p.h,-p.anchor[0]*SCALE,-p.anchor[1]*SCALE,p.w*SCALE,p.h*SCALE);if(a.overlay)gold(a.overlay.points.map(([x,y])=>[(x-p.anchor[0])*SCALE,(y-p.anchor[1])*SCALE]));ctx.restore();}}
else if(snap.pair?.mode==='individual'){const q=snap.pair,roles=[{...q.attacker,id:q.attackerId,shadow:snap.actors[q.attackerIndex]?.shadow},{...q.defender,id:q.defenderId,shadow:snap.actors[1-q.attackerIndex]?.shadow}].sort((a,b)=>a.layer-b.layer);if(surface?.opacity)roles.forEach(a=>art(a,true));roles.forEach(a=>art(a));}
else {if(surface?.opacity)order.forEach(a=>art(a,true));order.forEach(a=>art(a));if(snap.clone)art(snap.clone);}
props.filter(a=>!a.behind).forEach(propArt);
if(snap.special&&snap.special.elapsed<1550){const actor=snap.actors[snap.special.attacker];
 const title=superNames[actor.id][language==='ru'?0:1];
 frame('wide',287,106,426,40);label(title,296,106,408,40,{color:actor.shadow?'#ff8b7b':'#ffe180'})}
if(snap.options.boxes)for(const a of snap.actors)for(const [box,color] of [[a.body,'#42dce6'],[a.hitbox,'#fa5348']])if(box){ctx.strokeStyle=color;ctx.lineWidth=2;ctx.strokeRect(box.x*SCALE,box.y*SCALE,box.w*SCALE,box.h*SCALE);}
if(snap.options.fps)label(Math.round(frameRate)+' FPS',430,95,140,20,{role:'system',size:14,color:'#fff'});
}
function showGame(interactive=true){stageArt(s.arena,s.arenaClock);const surface=env.manifests[s.arena].surface_reflection;if(battle){drawCombat(surface);}else{if(surface){fighterReflection(heroes[s.hero],337,FIGHT_GROUND_Y,206,'right',surface);fighterReflection(foe(),666,FIGHT_GROUND_Y,206,'left',surface)}fighter(heroes[s.hero],337,FIGHT_GROUND_Y,206,'right');fighter(foe(),666,FIGHT_GROUND_Y,206,'left');}drawHUD(interactive);if(s.roundIntroTime!==null&&s.roundPhase<3||s.timeOut){const labels=language==='ru'?['РАУНД '+s.round,'','БОЙ!','ВРЕМЯ ВЫШЛО']:['ROUND '+s.round,'','FIGHT!','TIME OUT'];label(labels[s.timeOut?3:Math.max(0,s.roundPhase)],140,198,720,110,{size:49,min:26,color:'#ffe067'});}}
function fmtTime(sec){sec=Math.max(0,Math.floor(sec));return String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0')}

function finish(won){if(s.scene!=='game')return;s.resultTime=s.gameTime;s.pressAction=null;to(won?'victory':'defeat');}
function completeRound(won){if(s.mode==='training'||s.scene!=='game'||s.roundPhase<3)return;if(won)s.roundWins++;else s.roundLosses++;if(s.roundWins===2||s.roundLosses===2){finish(s.roundWins>s.roundLosses);return;}s.round++;s.superEnergy=1;audio?.scene();startRound();render();}

function onVictory(){if(s.mode==='campaign'){if(s.camStep===8&&rivals){to('campaignWin');return}if(s.camStep===8)unlockRivals();else{s.camStep++;s.enemy=s.camStep;roundArena=null}to('map')}else to('menu')}
// Result portraits are dedicated 96x96 sprites sharing the approved atlas foot anchor.
function resultFighter(r,cx,feet,h,won){const pose=won&&s.resultClock<.12?I['s'+r.id]:I[(won?'win':'loss')+r.id],scale=h/96;ctx.save();ctx.translate(Math.round(cx),Math.round(feet));if(r.source_facing==='left'&&won)ctx.scale(-1,1);draw(pose,-48*scale,-92*scale,h,h);ctx.restore()}
function resultShell(title,won){stageArt(s.arena,s.arenaClock,.13);screenHeader(title,{rule:won?'#d4ad50':'#ad5750',color:won?'#ffde65':'#ffb2a1'});identityCard(heroes[s.hero]);frame('panel',205,62,590,400);frame('panel',216,74,263,376);resultFighter(heroes[s.hero],347,420,277,won);}
function resultStat(key,value,i){
 const y=114+i*100;colorRect(493,y,290,82,'rgba(7,18,26,.76)');colorRect(497,y+80,282,1,'#667b83');
 label(T(key),500,y+5,276,28,{align:'left'});label(value,500,y+33,276,43,{align:'right',color:'#ffd65d'});
}
function showVictory(){resultShell(T('victory'),true);[['time',fmtTime(s.resultTime)],['combo',String(battle?.snapshot().stats.maxCombo??0)],['damage',String(battle?.snapshot().stats.damage??0)+'%']].forEach(([k,v],i)=>resultStat(k,v,i));button(s.mode==='campaign'?T('nextFight'):T('main'),550,465,245,45,true,onVictory,'next',false,{arrow:false});}
function defeatChoice(i){s.defeatChoice=i;if(s.gameOver){to('menu');return;}if(i===0)startMatch();else gameOver()}
function showDefeat(){
 if(s.gameOver){stageArt(s.arena,s.arenaClock,.26);screenHeader(language==='ru'?'ИГРА ОКОНЧЕНА':'GAME OVER',{rule:'#ad5750',color:'#ffb2a1'});resultFighter(heroes[s.hero],500,376,277,false);button(T('main'),275,390,450,62,true,()=>to('menu'),'exit',false,{arrow:false});return;}
 resultShell(T('defeat'),false);label(language==='ru'?'Поверженные,\nно непокорённые.':'Defeated, but\nunbowed.',493,94,290,91,{color:'#ffc7ad'});button(language==='ru'?'РЕВАНШ':'REMATCH',493,207,290,58,s.defeatChoice===0,()=>defeatChoice(0),'retry',false,{arrow:false});button(T('exit'),493,282,290,58,s.defeatChoice===1,()=>defeatChoice(1),'exit',false,{arrow:false});
}
function showCampaignWin(){stageArt(2,s.arenaClock,.13);frame('panel',205,62,590,400);screenHeader(T('campaignWin'),{rule:'#d4ad50',color:'#ffde65'});frame('panel',12,104,181,222);frame('cardSelected',23,113,159,164);colorRect(31,121,143,148,'#102331');resultFighter(heroes[s.hero],102,267,150,true);accentFrame(23,113,159,164,false,true);label(rivals?'18/18':'9/9',12.5,280,180,44,{color:'#ffe6a0'});tournamentGrid(true);frame('wide',205,410,590,52);label(name(heroes[s.hero]),215,413,570,46,{color:'#ffe6a0'});button(T('credits'),550,465,245,45,true,()=>to('credits'),'main',false,{arrow:false});}
const buildCounts=[509, 189, 261, 1624];
function showCredits(){background('introBg');darken(.66);const en=language==='en';screenHeader(null);frame('panel',205,62,590,400);
 label(en?'Idea and development:':'Идея и разработка:',215,87,570,36);
 label(en?'Dmitry Chyorny':'Дмитрий Черный',215,130,570,36,{color:'#ffd660'});
 label('any-key.[click!]',215,169,570,36,{color:'#ffd660'});
 const titles=en?['Game files','Images','Audio files','Lines of code']:['Файлов игры','Изображений','Аудиофайлов','Строк кода'];
 for(let i=0;i<4;i++){const y=231+i*34;label(titles[i],272,y,355,30,{align:'left'});label(String(buildCounts[i]),624,y,100,30,{align:'right',color:'#ffd660'})}
 label(en?'Thanks for playing!':'Спасибо за игру!',215,365,570,58,{color:'#ffe2a1'});
 button(T('main'),320,463,360,47,true,()=>to('menu'),'main',false,{arrow:false});}
function pauseChoice(i){s.pauseChoice=i;if(i===0)to('game');else if(i===1)startMatch();else if(i===2){s.controlsFrom='pause';to('controls')}else if(i===3){s.settingsFrom='pause';to('settings')}else to('menu')}
function showPause(){showGame(false);darken(.57);frame('panel',283,85,434,409);panelTitle(T('pause'),362,65,276,54);['resume','again','controls','settings','exit'].forEach((k,i)=>button(T(k),299,131+i*68,402,57,s.pauseChoice===i,()=>pauseChoice(i),'pause'+i,false,{size:16}))}
function settingAdjust(row,delta){if(row===0||row===1){const key=row===0?'music':'sounds';settings[key]=Math.max(0,Math.min(10,settings[key]+delta))}else if(row===2)settings.vibration=!settings.vibration;else if(row===3){setLanguage(language==='ru'?'en':'ru')}else if(row===4)back();saveSettings();render()}
function settingsBackdrop(){background('menuBg');darken(.21)}
function showSettings(){settingsBackdrop();frame('panel',205,62,590,350);screenHeader(T('settings'));const opts=['music','sounds','vibration','language'];for(let i=0;i<4;i++){const y=79+i*68;frame(s.settingsRow===i?'selected':'normal',205,y,590,54);label(T(opts[i]),200,y+3,278,48,{size:16,min:12});arrow(486,y+14,18,25,'left');arrow(765,y+14,18,25,'right');hit(477,y,36,54,()=>{s.settingsRow=i;settingAdjust(i,-1)},'setting-left'+i);hit(755,y,40,54,()=>{s.settingsRow=i;settingAdjust(i,1)},'setting-right'+i);if(i<2){const n=i===0?settings.music:settings.sounds;segmentBar(518,y+9,230,36,n/10,'#edc235',10);for(let j=0;j<10;j++)hit(530+j*20.8,y+10,21,34,()=>{settings[i===0?'music':'sounds']=j+1;s.settingsRow=i;saveSettings()},'volume'+i+'-'+j)}else label(i===2?T(settings.vibration?'on':'off'):(language==='ru'?'РУССКИЙ':'ENGLISH'),518,y+3,230,48,{size:16,min:11});if(i>=2)hit(516,y+3,234,48,()=>{s.settingsRow=i;settingAdjust(i,1)},'setting-row'+i)}button(T('back'),366,465,268,45,s.settingsRow===4,back,'back',false,{left:true,arrowAlways:true,size:14})}
let practiceBattle=null;
function openPractice(){
 practiceBattle=null;const heroId=heroes[s.hero].id,enemyId=dummy.id;
 const make=()=>{if(s.scene!=='controls'||!combatBank?.manifests[heroId]||!combatBank?.manifests[enemyId]||!window.DAO_COMBAT)return;
   practiceBattle=DAO_COMBAT.create({...combatBank,heroId,enemyId,training:true,onSuper:id=>announceSuper(id,true),width:W/SCALE,ground:FIGHT_GROUND_Y/SCALE,sound:id=>audio?.play(id,{allowPaused:true})});
   practiceBattle.options.ai=false;practiceBattle.options.immortal=true;practiceBattle.fill();render();};
 if(combatBank?.manifests[heroId])make();else if(combatBank)loadTrainingHero(heroId).then(make).catch(()=>{});
}
const CONTROL_GUIDE={
 ru:[
 [['ХОДЬБА','← / →'],['БЕГ','→, →'],['ПРИСЕСТЬ','↓'],['ПРЫЖОК','↑'],['ПРЫЖОК ВДАЛЬ','←/→ + ↑'],['РУКА','ПРОБЕЛ'],['СИЛЬНАЯ РУКА','→ + ПРОБЕЛ'],['НИЖНЯЯ РУКА','↓ + ПРОБЕЛ'],['АППЕРКОТ','↓,→,ПРОБЕЛ'],['НОГА','C'],['БЛОК','X']],
 [['ВЕРХНЯЯ НОГА','→ + C'],['ПОДСЕЧКА','↓ + C'],['РАЗВОРОТ','БЕГ + C'],['НИЖНИЙ БЛОК','↓ + X'],['БРОСОК','Z ВБЛИЗИ'],['РУКА В ПРЫЖ.','↑, ПРОБЕЛ'],['НОГА В ПРЫЖ.','↑, C'],['НОГА НАЗАД','←+C В ПРЫЖ.'],['ПОСЛЕ ПРЫЖКА','←+C СРАЗУ'],['СУПЕРУДАР','↓,→,↓,Z'],['ПОДКАТ','↓→ + C']]],
 en:[
 [['WALK','← / →'],['RUN','→, →'],['CROUCH','↓'],['JUMP','↑'],['LONG JUMP','←/→ + ↑'],['PUNCH','SPACE'],['HEAVY PUNCH','→ + SPACE'],['LOW PUNCH','↓ + SPACE'],['UPPERCUT','↓,→,SPACE'],['KICK','C'],['BLOCK','X']],
 [['HIGH KICK','→ + C'],['SWEEP','↓ + C'],['SPIN KICK','RUN + C'],['LOW BLOCK','↓ + X'],['THROW','Z CLOSE'],['AIR PUNCH','↑, SPACE'],['AIR KICK','↑, C'],['BACK KICK','←+C IN AIR'],['AFTER LAND','←+C QUICK'],['SUPER','↓,→,↓,Z'],['SLIDE','↓→ + C']]]
};
function showControls(){
 settingsBackdrop();darken(.62);frame('panel',5,4,990,332);const ru=language==='ru';
 button(T('back'),12,8,152,34,false,back,'back',false,{arrow:false});
 label(T('controls'),175,5,650,40,{color:'#ffd660'});label(ru?'→ ВПЕРЁД':'→ FORWARD',790,8,193,30,{color:'#a9bfcc'});
 // Single full-width reference; the original play controls are rendered below it once.
 for(let col=0;col<2;col++)for(let row=0;row<11;row++){
   const [move,command]=CONTROL_GUIDE[language][col][row],x=col===0?20:512,y=44+row*23;
   if(row%2===0)colorRect(x-4,y,476,23,'rgba(255,255,255,.035)');
   label(move,x,y,244,23,{align:'left'});label(command,x+245,y,226,23,{align:'right',color:'#ffdf77'});
 }
 label(ru?'КРЕСТ: ПРОБЕЛ  КРУГ: C':'CROSS: SPACE  CIRCLE: C',20,301,468,25,{color:'#b8d3e2'});
 label(ru?'КВАДРАТ: X  ТРЕУГ.: Z':'SQUARE: X  TRIANGLE: Z',512,301,468,25,{color:'#b8d3e2'});
 // The live match remains paused. A separate, always-charged dummy practice fight is interactive.
 colorRect(226,339,548,188,'rgba(6,16,24,.82)');
 ctx.save();clipChamfer(226,339,548,188,6);if(practiceBattle){ctx.translate(258,523-FIGHT_GROUND_Y*.48);ctx.scale(.48,.48);drawCombat(null,practiceBattle);}else fighter(heroes[s.hero],500,522,108,'right');ctx.restore();
 if(showTouchControls()){const d=COMBAT_PAD.faceD,cx=W-20-d*(.5+.96),cy=H-25-d*(.5+.96);dpad(COMBAT_PAD.x,COMBAT_PAD.y,COMBAT_PAD.d,true);actionPad(cx-d,cy-.75*d,d,true,false,true)}
}

function startMatch(){s.round=1;s.roundWins=0;s.roundLosses=0;s.gameTime=0;s.arenaClock=0;s.roundIntroTime=null;if(s.mode==='training')startLoading();else to('versus')}
let loadingTicket=0,readGameJSON;
function waitForSound(task){let timer;return Promise.race([task,new Promise(resolve=>{timer=setTimeout(resolve,4500)})]).finally(()=>clearTimeout(timer))}
function startLoading(){s.loadError=false;s.round=1;s.roundWins=0;s.roundLosses=0;s.arenaClock=0;s.gameTime=0;s.loadingClock=0;s.loadProgress=env ? .9 : 0;s.loadReady=false;to('loading');
 const ticket=++loadingTicket,ids=fightAssetIds(),jobs=[];if(!combatBank)jobs.push(loadCombat(readGameJSON).then(()=>loadFightAssets(ids)));else if(!fightAssetsReady(ids))jobs.push(loadFightAssets(ids));
 if(audio?.status().unlocked)jobs.push(waitForSound(audio.prepare([...(s.mode==='training'?[arenaTrack()]:[arenaTrack(),'announcer.round_one','announcer.round_two','announcer.round_three','announcer.fight','round.fight']),...ids.flatMap(id=>[superVoice(id)]),...Object.keys(audio.catalog).filter(id=>id.startsWith('super.'))])));
 const finish=()=>{if(s.scene==='loading'&&ticket===loadingTicket){s.loadReady=!!env;s.loadProgress=env?1:0;render()}};
 if(jobs.length)Promise.all(jobs).then(finish).catch(e=>{console.error('Fight assets:',e);if(s.scene==='loading'&&ticket===loadingTicket){s.loadError=true;render()}});else finish();
}
function showLoading(){background('loadingBg');const pulse=1+.025*Math.sin(Math.PI*2*s.loadingClock/1.65);titleSizeLogo(LOADING_LOGO,pulse);label(s.loadError?(language==='ru'?'ОШИБКА ЗАГРУЗКИ':'LOADING ERROR'):T('loading'),205,204,590,54,{color:'#ffeac2'});if(s.loadError){button(language==='ru'?'ПОВТОРИТЬ':'RETRY',325,284,350,48,true,startLoading,'retry');return}const t=Math.min(1,s.loadingClock/LOAD_SECONDS),x=-95+1190*t,r=heroes[s.hero];if(t<1){ctx.fillStyle='rgba(8,12,23,.32)';ctx.fillRect(Math.round(x)-28,456,56,5);introDraw(r,x,465,154,'right','dash',s.loadingClock*1000,true)}segmentBar(205,473,590,35,Math.min(s.loadProgress,t),'#ecb92d',24)}

function render(){if(!ready)return;stage.setAttribute?.('data-title-animating',String(s.scene==='title'&&!!startup&&!startup.state().finished));hits=[];textChecks=[];ctx.imageSmoothingEnabled=false;switch(s.scene){
case'title':showTitle();break;case'menu':showMenu();break;case'hero':showSelect(false);break;case'enemy':showSelect(true);break;case'arena':showArena();break;case'difficulty':showDifficulty();break;case'map':showMap();break;case'versus':showVS();break;case'game':showGame();break;case'victory':showVictory();break;case'defeat':showDefeat();break;case'campaignWin':showCampaignWin();break;case'credits':showCredits();break;case'pause':showPause();break;case'settings':showSettings();break;case'controls':showControls();break;case'loading':showLoading();break;}
if(showTouchControls()&&!technicalOpen&&!['game','controls'].includes(s.scene)&&!(s.scene==='title'&&startup&&!startup.state().finished)){const active=(!['loading','versus'].includes(s.scene)||s.scene==='loading'&&s.loadError)&&!(s.scene==='title'&&startup&&!startup.state().finished);const d=COMBAT_PAD.faceD;dpad(COMBAT_PAD.x,COMBAT_PAD.y,COMBAT_PAD.d,active,true);actionPad(W-20-2.46*d,H-25-2.21*d,d,active,true,true);}updateToolbar();updateAudioPanel();}
function to(scene){const prev=s.scene;if(scene==='menu'||scene==='title'){rivals=null;roundArena=null;s.camStep=0;}clearCombatPointers();if(prev==='controls'){practiceBattle?.clear();practiceBattle=null;}if(scene!=='game')battle?.clear();if(prev==='title'&&scene!=='title')startup?.cancel();if(scene==='title'&&prev!=='title')startup?.returnTitle();if(scene!=='defeat'){s.gameOver=false;s.gameOverClock=0}if(scene==='defeat'&&prev!==scene){s.gameOver=false;s.gameOverClock=0}if(scene==='loading')s.roundIntroTime=null;s.pendingButton=null;s.selectionDemo=null;s.scene=scene;if(scene!=='versus')s.vs=null;if(scene==='difficulty')s.difficultyFocus=s.difficulty;s.overlay=null;s.pressKey=null;if(scene==='pause')s.pauseChoice=0;if(['victory','defeat','campaignWin'].includes(scene))s.resultClock=0;if(scene==='defeat')s.defeatChoice=0;if(scene==='settings')s.settingsRow=0;syncScene(prev,scene);if(scene==='controls')openPractice();render()}
function setLanguage(l){language=l;s.modal=l==='ru'?0:1;try{localStorage.setItem('dao-language',l)}catch{}render();resize()}
function toggleLanguage(){setLanguage(language==='ru'?'en':'ru')}
function back(){switch(s.scene){case'title':break;case'menu':to('title');break;case'hero':to(s.mode==='training'?'menu':'difficulty');break;case'enemy':to('hero');break;case'arena':to(s.mode==='training'?'hero':'enemy');break;case'difficulty':to('menu');break;case'map':if(s.mode!=='campaign'||(!rivals&&s.camStep===0))to('hero');break;case'versus':to(s.mode==='campaign'?'map':s.mode==='random'?'hero':'arena');break;case'loading':to(s.mode==='campaign'?'map':s.mode==='random'?'hero':'arena');break;case'game':to('pause');break;case'pause':to('game');break;case'settings':to(s.settingsFrom);break;case'controls':to(s.controlsFrom);break;case'defeat':defeatChoice(1);break;case'victory':onVictory();break;case'credits':to('menu');break;case'campaignWin':to('credits');break}}
function confirm(){switch(s.scene){case'title':startTitle();break;case'menu':selectMode(s.menu);break;case'hero':case'enemy':beginFighterSelection();break;case'arena':startMatch();break;case'difficulty':if(s.difficultyFocus===3)back();else chooseDifficulty(s.difficultyFocus);break;case'map':mapGo();break;case'versus':break;case'game':flashAction('A');break;case'victory':onVictory();break;case'defeat':defeatChoice(s.defeatChoice);break;case'campaignWin':to('credits');break;case'credits':to('menu');break;case'pause':pauseChoice(s.pauseChoice);break;case'settings':settingAdjust(s.settingsRow,1);break;case'controls':back();break;case'loading':if(s.loadError)startLoading();break}}
function actionCore(a){if(!ready)return;
 if(a.includes('-')&&DIRECTION_KEYS[a]&&s.scene!=='game'){
  const [horizontal,vertical]=directionKeys(a);
  if(['hero','enemy','arena'].includes(s.scene))actionCore(horizontal);
  a=vertical;
 }if(a==='back'||a==='pause'){back();return;}if(a==='confirm'){confirm();render();return;}if(a==='lang'){toggleLanguage();return;}if(s.scene==='game'){flashAction(a);return}if(s.scene==='menu'){if(a==='up')s.menu=(s.menu+4)%5;if(a==='down')s.menu=(s.menu+1)%5;}
 else if(s.scene==='hero'||(s.scene==='enemy'&&s.mode==='free')||(s.scene==='arena'&&s.mode!=='random')){const key=s.scene,cols=key==='arena'?4:3,rows=cols;let i=s[key],r=Math.floor(i/cols),col=i%cols;if(a==='left')col=(col+cols-1)%cols;if(a==='right')col=(col+1)%cols;if(a==='up')r=(r+rows-1)%rows;if(a==='down')r=(r+1)%rows;s[key]=r*cols+col;}
 else if(s.scene==='difficulty'){if(a==='up')s.difficultyFocus=(s.difficultyFocus+3)%4;if(a==='down')s.difficultyFocus=(s.difficultyFocus+1)%4;}
 else if(s.scene==='defeat'){if(a==='up'||a==='down')s.defeatChoice=1-s.defeatChoice;}
 else if(s.scene==='pause'){if(a==='up')s.pauseChoice=(s.pauseChoice+4)%5;if(a==='down')s.pauseChoice=(s.pauseChoice+1)%5;}
 else if(s.scene==='settings'){if(a==='up')s.settingsRow=(s.settingsRow+4)%5;if(a==='down')s.settingsRow=(s.settingsRow+1)%5;if(s.settingsRow<4&&(a==='left'||a==='right'))settingAdjust(s.settingsRow,a==='left'?-1:1);}
 render()}
function jumpScreen(scene){if(!DEVELOPER||!screens.includes(scene))return;s.pressAction=null;if(scene==='arena'||scene==='enemy')s.mode='free';if(['map','campaignWin'].includes(scene))s.mode='campaign';if(scene==='map')resetRun();if(scene==='game'){s.mode='free';if(combatBank&&!fightAssetsReady()){startLoading();return;}battle=null;s.round=1;s.roundWins=0;s.roundLosses=0;s.arenaClock=0;s.gameTime=0;s.superEnergy=1;s.roundIntroTime=null}if(scene==='settings'||scene==='controls'){s.settingsFrom=s.scene==='pause'||s.scene==='game'?'pause':'menu';s.controlsFrom=s.scene==='game'||s.scene==='pause'?'pause':'menu';audio?.track('music','ui-main-menu');audio?.track('ambient',null);audio?.resume()}if(scene==='pause'&&s.scene!=='game'&&s.scene!=='pause'){if(!fightAssetsReady()){startLoading();return}newBattle();audio?.track('music',arenaTrack(),true);s.roundIntroTime=INTRO_SECONDS;s.roundPhase=3;s.gameTime=0;}if(scene==='loading'){startLoading();return}to(scene)}
let toolbarLanguage=null,toolbarScene=null,toolbarArena=null,technicalOpen=false,expanded=false;
function toggleTechnical(force){if(!DEVELOPER||!ready||labPickerRole)return;clearCombatPointers();practiceBattle?.clear();battle?.clear();technicalOpen=typeof force==='boolean'?force:!technicalOpen;const panel=document.getElementById('technical-panel');if(panel)panel.hidden=!technicalOpen;document.getElementById('overlay-select')?.setAttribute('aria-expanded',String(technicalOpen));if(technicalOpen){labLang=null;if(panel)panel.scrollTop=0;beginSound();uiSound('ui.toggle')}else c.focus({preventScroll:true});render()}

let hudKey='',panelKey='';
function updateToolbar(){
 const key=[s.scene,language,s.touchControls,technicalOpen,expanded,!!nativeFullscreen(),s.mode,s.roundPhase,s.arena,!!startup?.needsGesture()].join('|');
 if(key===hudKey){if(technicalOpen)updateLab();return}
 hudKey=key;const isGame=s.scene==='game',onFight=isGame||s.scene==='pause'||s.scene==='controls';const desc=(DEVELOPER?T('test')+' · ':'')+T(s.scene);if(status.textContent!==desc)status.textContent=desc;let message=s.scene==='title'&&startup?.needsGesture()?(language==='ru'?'КОСНИТЕСЬ ЭКРАНА ДЛЯ ЗВУКА':'TAP TO ENABLE SOUND'):isGame?T('gameHint'):s.scene==='loading'?T('loadingHint'):s.scene==='settings'?T('audioHint'):T('hint');if(expanded&&!nativeFullscreen())message=language==='ru'?'Игра занимает доступную область. Для полного экрана откройте ссылку в браузере вне ChatGPT.':'The game fills the available viewport. For full screen, open the link in your browser outside ChatGPT.';if(hint.textContent!==message)hint.textContent=message;
 document.documentElement.lang=language;stage.setAttribute?.('data-fight',String(onFight));const techTitle=document.getElementById('technical-title');if(techTitle)techTitle.textContent=language==='ru'?'Техническое меню':'Developer menu';const pauseButton=document.getElementById('overlay-pause');if(pauseButton){pauseButton.textContent=s.scene==='controls'?T('back'):s.scene==='pause'?(language==='ru'?'ПРОДОЛЖИТЬ':'RESUME'):'PAUSE';pauseButton.disabled=!onFight;}const touchButton=document.getElementById('touch-toggle');touchButton.textContent=language==='ru'?'Управление':'Touch controls';touchButton.setAttribute?.('aria-pressed',String(s.touchControls));const fsButton=document.getElementById('fullscreen');fsButton.textContent=(nativeFullscreen()||expanded)?(language==='ru'?'Свернуть':'Exit fullscreen'):(language==='ru'?'Полный экран':'Fullscreen');document.getElementById('language').textContent=language.toUpperCase()+' / '+(language==='ru'?'EN':'RU');
 const sceneEl=document.getElementById('scene-select'),arenaEl=document.getElementById('arena-select'),winEl=document.getElementById('demo-win'),lossEl=document.getElementById('demo-loss'),pauseEl=document.getElementById('demo-pause'),demo=document.getElementById('demo-controls');
 if(toolbarLanguage!==language){sceneEl.innerHTML='<option value="" selected disabled>'+(language==='ru'?'Выбрать экран…':'Choose screen…')+'</option>'+screens.map(k=>'<option value="'+k+'">'+T(k)+'</option>').join('');arenaEl.innerHTML='<option value="" selected disabled>'+(language==='ru'?'Бой на арене…':'Fight at arena…')+'</option>'+arenaNames.map((x,i)=>'<option value="'+i+'">'+x[language==='ru'?0:1]+'</option>').join('');sceneEl.value='';arenaEl.value='';winEl.textContent=T('winDemo');lossEl.textContent=T('loseDemo');pauseEl.textContent=T('pause');sceneEl.setAttribute?.('aria-label',language==='ru'?'Перейти на экран':'Jump to screen');arenaEl.setAttribute?.('aria-label',language==='ru'?'Бой на арене':'Fight at arena');toolbarLanguage=language;toolbarScene=null;toolbarArena=null;}
 if(toolbarScene!==s.scene){demo.hidden=!onFight;document.getElementById('touch').setAttribute?.('data-game-overlay',String(onFight));winEl.disabled=!isGame;lossEl.disabled=!isGame;pauseEl.textContent=isGame?T('pause'):T('resume');toolbarScene=s.scene;resize()}if(isGame){winEl.disabled=lossEl.disabled=s.mode==='training'||s.roundPhase<3;}if(toolbarArena!==s.arena){toolbarArena=s.arena}if(technicalOpen)updateLab();
}

const keys={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',w:'up',s:'down',a:'left',d:'right',Enter:'confirm',' ':'confirm',Escape:'back',Backspace:'back',l:'lang',L:'lang',F2:'select',p:'pause',P:'pause'};
const physicalKey=e=>/^Key[WASDZXC]$/.test(e.code||'')?e.code.slice(3).toLowerCase():e.key?.length===1?e.key.toLowerCase():e.key;
const battleKey=k=>({' ':'A',c:'B',x:'C',z:'D'}[k]||(['up','down','left','right'].includes(keys[k])?keys[k]:null));
const canFight=()=>s.scene==='game'&&battle&&s.roundPhase>=3&&!technicalOpen&&!labPickerRole;
const inputBattle=()=>!window.DAO_DISPLAY?.blocked&&!technicalOpen&&!labPickerRole&&(s.scene==='controls'?practiceBattle:canFight()?battle:null);
window.addEventListener('keyup',e=>{const k=battleKey(physicalKey(e));if(k){battle?.input(0,k,false);practiceBattle?.input(0,k,false)}});
window.addEventListener('blur',()=>{clearCombatPointers();battle?.clear();practiceBattle?.clear()});
window.addEventListener('keydown',e=>{if(window.DAO_DISPLAY?.blocked)return;if(labPickerRole){if(e.key==='Escape'){e.preventDefault();closeLabPicker()}return;}if(technicalOpen){if(e.key==='Escape'){e.preventDefault();toggleTechnical(false)}return;}if(e.ctrlKey||e.metaKey||e.altKey||e.target?.tagName==='SELECT'||e.target?.tagName==='INPUT')return;const key=physicalKey(e);if(inputBattle()&&battleKey(key)){e.preventDefault();beginSound();const k=battleKey(key);if(!e.repeat){inputBattle()?.input(0,k,true);s.pressAction=k;s.pressActionUntil=performance.now()+240;}return;}if(s.scene==='game'&&['z','x','c'].includes(key)){e.preventDefault();beginSound();flashAction(({z:'D',x:'C',c:'B'})[key]);return;}if(s.scene==='game'&&key==='Enter')return;if(!keys[key])return;if(e.target instanceof HTMLButtonElement&&['Enter',' '].includes(e.key))return;e.preventDefault();if(e.repeat&&['confirm','back','lang'].includes(keys[key]))return;action(keys[key]);});
const combatPointers=new Map(),cancelledPointers=new Set();
function pointerItem(e){const rect=c.getBoundingClientRect(),x=(e.clientX-rect.left)*W/rect.width,y=(e.clientY-rect.top)*H/rect.height;return [...hits].reverse().find(a=>x>=a.x&&x<a.x+a.w&&y>=a.y&&y<a.y+a.h&&(!a.circle||Math.hypot(x-a.circle.cx,y-a.circle.cy)<=a.circle.r))}
const pointerKey=item=>item?.tag.startsWith('dpad-')?item.tag.slice(5):item?.tag.startsWith('fight-')?item.tag.slice(6):null;
function anotherHolds(id,engine,key){return [...combatPointers.entries()].some(([i,p])=>i!==id&&p.engine===engine&&p.keys.includes(key));}
function setPointerKeys(id,p,k){
 const next=k?directionKeys(k):[];
 for(const key of p.keys)if(!next.includes(key)&&!anotherHolds(id,p.engine,key))p.engine.input(0,key,false);
 // Horizontal input must be held BEFORE up triggers the jump.
 for(const key of next)if(!p.keys.includes(key)&&!anotherHolds(id,p.engine,key))p.engine.input(0,key,true);
 p.k=k;p.keys=next;s.pressAction=k;s.pressActionUntil=performance.now()+240;
}
function clearCombatPointers(){for(const [id,p] of combatPointers){cancelledPointers.add(id);for(const key of p.keys)p.engine.input(0,key,false);}combatPointers.clear();}
c.addEventListener('pointerdown',e=>{cancelledPointers.delete(e.pointerId);const active=inputBattle();if(!active)return;const item=pointerItem(e),k=pointerKey(item);if(!k)return;
 const p={k:null,keys:[],engine:active,directional:item.tag.startsWith('dpad-')};combatPointers.set(e.pointerId,p);c.setPointerCapture?.(e.pointerId);beginSound();setPointerKeys(e.pointerId,p,k);render();
});
c.addEventListener('pointermove',e=>{const p=combatPointers.get(e.pointerId);if(!p||!p.directional||p.engine!==inputBattle())return;const item=pointerItem(e),k=item?.tag.startsWith('dpad-')?pointerKey(item):null;if(k!==p.k){setPointerKeys(e.pointerId,p,k);render();}});
function releasePointer(e){if(cancelledPointers.delete(e.pointerId))return true;const p=combatPointers.get(e.pointerId);if(!p)return false;setPointerKeys(e.pointerId,p,null);combatPointers.delete(e.pointerId);return true;}
c.addEventListener('pointercancel',releasePointer);c.addEventListener('lostpointercapture',releasePointer);
function canvasHit(e){if(releasePointer(e)||window.DAO_DISPLAY?.blocked||technicalOpen||labPickerRole)return;const waiting=s.scene==='title'&&startup?.needsGesture();beginSound();if(waiting){render();c.focus({preventScroll:true});return}const rect=c.getBoundingClientRect(),x=(e.clientX-rect.left)*W/rect.width,y=(e.clientY-rect.top)*H/rect.height;const item=[...hits].reverse().find(a=>x>=a.x&&x<a.x+a.w&&y>=a.y&&y<a.y+a.h&&(!a.circle||Math.hypot(x-a.circle.cx,y-a.circle.cy)<=a.circle.r));if(item){beginSound();s.pressKey=item.tag;s.pressedUntil=performance.now()+120;clickItem(item);render();}c.focus({preventScroll:true});}c.addEventListener('pointerup',canvasHit);
let lastPad={},padTimes={},lastTick=null,lastDraw=0;function pollPad(t){
let dt=lastTick===null?0:Math.min(.25,Math.max(0,(t-lastTick)/1000));lastTick=t;if(dt>0)frameRate=frameRate?frameRate*.9+(.1/dt):1/dt;
if(!document.hidden&&!window.DAO_DISPLAY?.blocked){if(technicalOpen||labPickerRole)dt=0;const previousScene=s.scene,previousDemo=s.selectionDemo;updateButton(dt);if(previousDemo)updateSelection(dt);if(s.scene!==previousScene)dt=0;if(s.scene==='game'){if(!technicalOpen&&!labPickerRole)updateFight(dt);}else if(s.scene==='controls'&&practiceBattle&&!technicalOpen){practiceBattle.advance(dt*1000);}else if(['victory','defeat','campaignWin'].includes(s.scene)){s.arenaClock+=dt;s.resultClock+=dt;if(s.scene==='defeat'&&s.gameOver){s.gameOverClock+=dt;if(s.gameOverClock>=5.1)to('menu')}}else if(s.scene==='versus'){updateVS(dt)}else if(s.scene==='loading'){s.loadingClock+=dt;if(s.loadReady&&s.loadingClock>=LOAD_SECONDS){s.arenaClock=0;s.gameTime=0;to('game')}}if(s.scene==='title'&&startPending&&audio?.status().unlocked&&!audio.status().starting){startPending=false;to('menu')}if(t-lastDraw>16&&(['game','controls','victory','defeat','campaignWin','loading','versus'].includes(s.scene)||s.pendingButton||s.selectionDemo||(s.scene==='title'&&(startup?.tick()||stage.getAttribute?.('data-title-animating')==='true'&&startup?.state().finished)))){lastDraw=t;render()}}
const p=Array.from(navigator.getGamepads?.()||[]).find(Boolean);if(p){const inGame=['game','controls'].includes(s.scene),v={select:p.buttons[8]?.pressed,left:p.buttons[14]?.pressed||p.axes[0]<-.5,right:p.buttons[15]?.pressed||p.axes[0]>.5,up:p.buttons[12]?.pressed||p.axes[1]<-.5,down:p.buttons[13]?.pressed||p.axes[1]>.5,...(inGame?{A:p.buttons[0]?.pressed,B:p.buttons[1]?.pressed,C:p.buttons[2]?.pressed,D:p.buttons[3]?.pressed,pause:p.buttons[9]?.pressed}:{confirm:p.buttons[0]?.pressed||p.buttons[9]?.pressed,back:p.buttons[1]?.pressed,lang:p.buttons[3]?.pressed})};for(const a of Object.keys(v)){if(inputBattle()&&['left','right','up','down','A','B','C','D'].includes(a)){if(!!v[a]!==!!lastPad[a])inputBattle().input(0,a,!!v[a]);continue;}if(v[a]&&(!lastPad[a]||(['left','right','up','down'].includes(a)&&t>padTimes[a]))){action(a);padTimes[a]=t+(lastPad[a]?150:350)}}lastPad=v;}else{if(Object.keys(lastPad).length){battle?.clear();practiceBattle?.clear()}lastPad={}}requestAnimationFrame(pollPad)}
const touch=document.getElementById('touch');touch.hidden=true;
document.getElementById('touch-toggle').onclick=()=>{s.touchControls=!s.touchControls;document.getElementById('touch-toggle').setAttribute?.('aria-pressed',String(s.touchControls));uiSound('ui.toggle');render()};
touch.querySelectorAll('button').forEach(b=>b.onclick=()=>action(b.dataset.action));
document.getElementById('language').onclick=()=>{beginSound();toggleLanguage();uiSound('ui.toggle')};
const selectBtn=document.getElementById('overlay-select'),pauseBtn=document.getElementById('overlay-pause'),closeBtn=document.getElementById('technical-close');
if(selectBtn){selectBtn.hidden=!DEVELOPER;selectBtn.disabled=!DEVELOPER;selectBtn.onclick=()=>{if(DEVELOPER)toggleTechnical()};}if(closeBtn)closeBtn.onclick=()=>toggleTechnical(false);if(pauseBtn)pauseBtn.onclick=()=>action('pause');
for(const id of ['fight-sound']){const el=document.getElementById(id);if(el)el.onclick=toggleGameSound;}
const lab=id=>document.getElementById('lab-'+id);let labLang=null;
function startLab(h,e,close=true){if(!DEVELOPER)return;const training=e===-1;if(!heroes[h]||!training&&!enemies[e])return;s.hero=h;if(!training)s.enemy=e;s.mode=training?'training':'free';const begin=()=>{if(s.hero!==h||(!training&&s.enemy!==e))return;if(training){s.round=1;s.roundWins=s.roundLosses=0;s.roundIntroTime=null;s.arenaClock=0;to('game')}else jumpScreen('game');s.roundPhase=3;s.roundIntroTime=INTRO_SECONDS;roundPlayback=null;if(close)toggleTechnical(false);render()};if(combatBank&&!fightAssetsReady()){loadFightAssets().then(begin).catch(e=>console.error('Fight assets:',e));}else begin();}
function triggerLabSuper(){if(!DEVELOPER||!labSuperTest||!canFight())return;const snap=battle.snapshot();if(snap.special||snap.pair||snap.finished)return;const move=battle.moves.find(k=>k.startsWith('super_')&&combatBank.manifests[snap.actors[0].id]?.animations[k]);if(!move)return;if(battle.force(0,move)){labSet('paused',false);if(lab('speed')?.value==='0')lab('speed').value='1';s.superEnergy=0;s.pressAction='S';s.pressActionUntil=performance.now()+240;render()}}
function openLabPicker(role){if(!DEVELOPER||!labEditFighters||s.scene!=='game'||!battle||technicalOpen||labPickerRole)return;const panel=lab('picker');if(!panel)return;labPickerRole=role;const opponent=role==='enemy',en=language==='en',select=lab('picker-fighter');battle.clear();combatPointers.clear();lab('picker-title').textContent=opponent?(en?'Choose opponent':'Выбор противника'):(en?'Choose fighter':'Выбор бойца');select.innerHTML=(opponent?'<option value="-1">'+name(dummy)+'</option>':'')+(opponent?enemies:heroes).map((r,i)=>'<option value="'+i+'">'+name(r)+'</option>').join('');select.value=String(opponent?(s.mode==='training'?-1:s.enemy):s.hero);lab('picker-active-row').hidden=!opponent;lab('picker-active-label').textContent=en?'Enemy active':'Враг активен';lab('picker-active').checked=select.value!=='-1'&&labOptions.ai;lab('picker-active').disabled=opponent&&select.value==='-1';lab('picker-apply').textContent=en?'Apply':'Применить';lab('picker-close').setAttribute?.('aria-label',en?'Close':'Закрыть');lab('picker-status').hidden=true;panel.hidden=false;select.focus?.();render()}
function closeLabPicker(){if(!labPickerRole||labSwapBusy)return;labPickerRole=null;lab('picker').hidden=true;c.focus({preventScroll:true});render()}
async function applyLabPicker(){if(!DEVELOPER||!labEditFighters||!labPickerRole||labSwapBusy||s.scene!=='game')return;const role=labPickerRole,index=Number(lab('picker-fighter').value),oldTraining=s.mode==='training',h=role==='hero'?index:s.hero,e=role==='enemy'?index:oldTraining?-1:s.enemy,training=e===-1;if(!heroes[h]||!training&&!enemies[e])return;const nextAI=role==='enemy'?lab('picker-active').checked:labOptions.ai,change=h!==s.hero||training!==oldTraining||(!training&&e!==s.enemy);if(!change){if(role==='enemy'&&!training)labSet('ai',nextAI);closeLabPicker();return;}labSwapBusy=true;const status=lab('picker-status');status.hidden=false;status.textContent=language==='en'?'Loading fighter…':'Загрузка бойца…';for(const id of ['picker-fighter','picker-active','picker-close','picker-apply'])lab(id).disabled=true;
 try{const ids=[heroes[h].id,training?dummy.id:enemies[e].id];if(!fightAssetsReady(ids))await loadFightAssets(ids);if(s.scene!=='game'||!labPickerRole)return;const arenaClock=s.arenaClock;audio?.scene();s.hero=h;if(!training)s.enemy=e;s.mode=training?'training':'free';if(!training)labOptions.ai=nextAI;Object.assign(s,{round:1,roundWins:0,roundLosses:0,gameTime:0,superEnergy:1,timeOut:false,lastCountdown:-1,roundPhase:3,roundIntroTime:INTRO_SECONDS,pressAction:null});roundPlayback=null;newBattle();s.arenaClock=arenaClock;}catch(err){status.textContent=language==='en'?'Could not load fighter. Try again.':'Не удалось загрузить бойца. Повторите попытку.';console.warn('Lab fighter assets:',err);return;}finally{labSwapBusy=false;for(const id of ['picker-fighter','picker-active','picker-close','picker-apply'])lab(id).disabled=false;lab('picker-active').disabled=lab('picker-fighter').value==='-1';}closeLabPicker();}

function updateLab(){if(!lab('readout'))return;const en=language==='en';
if(labLang!==language){labLang=language;document.querySelectorAll?.('#combat-lab [data-ru]').forEach(x=>x.textContent=en?x.dataset.en:x.dataset.ru);lab('title').textContent=en?'Combat lab':'Боевой стенд';for(const [id,list] of [['hero',heroes],['enemy',enemies]])lab(id).innerHTML=(id==='enemy'?'<option value="-1">'+name(dummy)+'</option>':'')+list.map((r,i)=>'<option value="'+i+'">'+name(r)+'</option>').join('');lab('move').innerHTML=(window.DAO_COMBAT?.moves||[]).map(k=>'<option value="'+k+'">'+k==='super_digital_double'?superNames['06-di-mon'][en?1:0]:k.replaceAll('_',' ')+'</option>').join('');lab('difficulty').innerHTML=(en?['Beginner','Professional','Master']:['Новичок','Профессионал','Мастер']).map((v,i)=>'<option value="'+i+'">'+v+'</option>').join('');lab('hero').value=String(s.hero);lab('enemy').value=String(s.mode==='training'?-1:s.enemy);lab('difficulty').value=String(s.difficulty);lab('speed').value=labOptions.paused?'0':String(labOptions.speed).replace(/^0[.]/,'.');}
const snap=battle?.snapshot(),live=!!snap&&s.scene==='game';
 const who=Number(lab('actor').value)||0,manifest=combatBank?.manifests[snap?.actors[who]?.id],moves=lab('move');
 for(const opt of Array.from(moves.options||[]))opt.disabled=!live||who===1&&s.mode==='training'||!manifest?.animations[opt.value]&&opt.value!=='throw';
 if(moves.selectedOptions?.[0]?.disabled)moves.value=Array.from(moves.options).find(o=>!o.disabled)?.value||'';
 if(lab('ai')){lab('ai').disabled=live&&s.mode==='training';lab('ai').checked=!lab('ai').disabled&&labOptions.ai;}for(const key of ['super','step','force','reset'])lab(key).disabled=!live;lab('force').disabled=!live||!moves.value;
const pad=Array.from(navigator.getGamepads?.()||[]).find(Boolean);lab('readout').textContent=(live?(en?'LIVE · ':'БОЙ · ')+snap.actors.map(a=>a.clip+' '+Math.round(a.hp)+' HP').join(' / ')+' · '+Math.round(snap.clock)+' ms':en?'Choose any fighter and enemy.':'Выберите любого бойца и противника.')+'\n'+Math.round(frameRate)+' FPS · '+(pad?pad.id:en?'No gamepad':'геймпад не подключён')+' · '+(s.pressAction||'—');}
function labSet(k,v){if(!DEVELOPER)return;labOptions[k]=v;if(battle){battle.options[k]=k==='ai'&&s.mode==='training'?false:v;if(k==='ai')battle.clear();}}
if(DEVELOPER&&lab('start')){
if(lab('super-test'))lab('super-test').onchange=e=>{labSuperTest=e.target.checked;render()};
if(lab('edit-fighters'))lab('edit-fighters').onchange=e=>{labEditFighters=e.target.checked;render()};
if(lab('picker')){lab('picker-close').onclick=closeLabPicker;lab('picker-apply').onclick=applyLabPicker;lab('picker-fighter').onchange=()=>{if(labPickerRole!=='enemy')return;const field=lab('picker-active'),wasDisabled=field.disabled;field.disabled=lab('picker-fighter').value==='-1';if(field.disabled)field.checked=false;else if(wasDisabled)field.checked=labOptions.ai;};}

lab('start').onclick=()=>startLab(Number(lab('hero').value),Number(lab('enemy').value));lab('pair').onclick=()=>{lab('hero').value='0';lab('enemy').value='6';startLab(0,6)};
for(const k of ['ai','immortal','boxes','fps'])lab(k).onchange=e=>{labSet(k,e.target.checked);render()};
lab('speed').onchange=e=>{const v=Number(e.target.value);labSet('speed',v||1);labSet('paused',!v);render()};
lab('difficulty').onchange=e=>{s.difficulty=Number(e.target.value);labSet('difficulty',s.difficulty);render()};
lab('super').onclick=()=>{battle?.fill();s.superEnergy=1;render()};
lab('step').onclick=()=>{labSet('paused',true);lab('speed').value='0';battle?.step();if(battle)s.superEnergy=battle.snapshot().actors[0].energy/100;render()};
lab('actor').onchange=updateLab;lab('force').onclick=()=>{if(battle){const actor=Number(lab('actor').value),move=lab('move').value;labSet('ai',false);lab('ai').checked=false;const ok=battle.force(actor,move);if(ok){labSet('paused',false);if(lab('speed').value==='0')lab('speed').value='1';toggleTechnical(false)}else lab('readout').textContent='Unsupported action: '+move;}};
lab('reset').onclick=()=>{battle?.reset();s.gameTime=0;s.round=1;s.roundWins=s.roundLosses=0;s.superEnergy=1;s.timeOut=false;s.roundPhase=3;render()};}
function nativeFullscreen(){return document.fullscreenElement||document.webkitFullscreenElement}
document.getElementById('fullscreen').onclick=async()=>{const shell=document.getElementById('shell');if(nativeFullscreen()){try{const exit=document.exitFullscreen||document.webkitExitFullscreen;await exit?.call(document)}catch{}expanded=false;}else if(expanded){expanded=false;}else{try{const enter=shell.requestFullscreen||shell.webkitRequestFullscreen;if(enter)await enter.call(shell);expanded=!nativeFullscreen();}catch{expanded=true;}}shell.setAttribute?.('data-expanded',String(expanded));resize();render()};
if(DEVELOPER){document.getElementById('scene-select').onchange=e=>{const scene=e.target.value;if(!screens.includes(scene))return;e.target.value='';beginSound();jumpScreen(scene);toggleTechnical(false);uiSound('ui.confirm')};
document.getElementById('arena-select').onchange=e=>{const value=e.target.value;e.target.value='';if(value===''||!Number.isInteger(Number(value))||Number(value)<0||Number(value)>=arenaNames.length)return;beginSound();openArenaPreview(Number(value));toggleTechnical(false);uiSound('ui.confirm')};
document.getElementById('demo-win').onclick=()=>{beginSound();toggleTechnical(false);queueButton(()=>completeRound(true),'confirm')};document.getElementById('demo-loss').onclick=()=>{beginSound();toggleTechnical(false);queueButton(()=>completeRound(false),'confirm')};document.getElementById('demo-pause').onclick=()=>{beginSound();toggleTechnical(false);action('pause')};}

for(const k of ['master','music','sounds']){const el=document.getElementById('audio-'+k);el.oninput=e=>{beginSound();settings[k]=Math.max(0,Math.min(10,Number(e.target.value)));if(k==='master'&&settings.master>0)oldMaster=settings.master;saveSettings();render()};el.onchange=()=>uiSound('ui.slider')};document.getElementById('audio-enable').onclick=()=>{if(!audio?.status().unlocked||startup?.needsGesture()){if(settings.master===0){settings.master=oldMaster||8;saveSettings()}beginSound();return;}if(settings.master===0)settings.master=oldMaster||8;else{oldMaster=settings.master;settings.master=0;}saveSettings();uiSound('ui.toggle');render()};function applyDisplayVisibility(){const hidden=document.hidden||!!window.DAO_DISPLAY?.blocked;lastTick=null;audio?.visibility(hidden);if(hidden){clearCombatPointers();battle?.clear();practiceBattle?.clear();}if(s.scene==='title'&&!cinematic)startup?.visibility?.(hidden);}
document.addEventListener('visibilitychange',applyDisplayVisibility);document.addEventListener('dao:display-block',applyDisplayVisibility);
function resize(){const view=window.visualViewport;const vw=view?.width||document.documentElement.clientWidth||innerWidth,vh=view?.height||document.documentElement.clientHeight||innerHeight;const shell=document.getElementById('shell');shell.style.width=vw+'px';shell.style.height=vh+'px';shell.style.left=(view?.offsetLeft||0)+'px';shell.style.top=(view?.offsetTop||0)+'px';const fit=Math.min(vw/W,vh/H);if(fit>0){stage.style.width=Math.floor(W*fit)+'px';stage.style.height=Math.floor(H*fit)+'px';}}
function settleViewport(){resize();setTimeout(resize,120);setTimeout(resize,500)}
window.addEventListener('resize',resize);window.visualViewport?.addEventListener('resize',resize);window.visualViewport?.addEventListener('scroll',resize);window.addEventListener('orientationchange',settleViewport);window.addEventListener('pageshow',settleViewport);for(const event of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(event,()=>{if(nativeFullscreen())expanded=false;settleViewport();render()});resize();

window.DAO=Object.freeze({ready:()=>ready});
(async()=>{try{await loadFont('DAO UI','fonts/PressStart2P-Regular.ttf');const files={skin:'ui/metal-skin.webp',logoru:'ui/logo-ru.webp',logoen:'ui/logo-en.webp',titleBg:'ui/title-scene.webp',introBg:'ui/title-intro-background.webp',titleHeroes:'ui/title-heroes-layer.png',menuBg:'ui/menu-scene.webp',loadingBg:'ui/loading-scene.webp'};for(const r of data.roster){files['p'+r.id]='characters/'+r.portrait;files['s'+r.id]='characters/'+r.sprite;if(r.versus_sprite)files['v'+r.id]='characters/'+r.versus_sprite;if(r.team==='hero'){files['win'+r.id]='characters/results/'+r.id+'-victory.png';files['loss'+r.id]='characters/results/'+r.id+'-defeat.png';}}const getJSON=readGameJSON=async path=>{if(resources[path])return resources[path];const res=await fetch(root+path);if(!res.ok&&res.ok!==undefined)throw Error('Asset HTTP '+res.status+': '+path);return await res.json()};await Promise.all([Promise.all(Object.entries(files).map(async([k,v])=>I[k]=await image(v))),DAO_ENV.create(getJSON,image).then(v=>env=v),loadIntro(getJSON),loadCombat(getJSON).catch(e=>{console.warn('Combat bank:',e);window.DAO_BOOT?.note('Боевой банк недоступен: '+e.message)}),Promise.all(DAO_AUDIO.manifests.map(getJSON)).then(m=>{audio=DAO_AUDIO.create(DAO_AUDIO.catalog(...m),getAudioBytes);applyVolume();}).catch(e=>{window.DAO_BOOT?.note('Звук недоступен: '+e.message);console.warn(e)})]);if(window.DAO_STARTUP){try{const manifest=await getJSON('audio/startup/manifest.json');startupVisual=manifest.visual;startupSampleRate=manifest.sample_rate;startup=window.DAO_STARTUP.create({manifest,mixer:audio,onEnter:()=>to('menu')})}catch{startup=null}}ready=true;syncScene(null,'title');render();window.DAO_BOOT?.ready();
const finishCinematic=result=>{cinematic=null;startup?.begin(true);render();c.focus?.({preventScroll:true});};
if(window.DAO_DISPLAY?.blocked)await window.DAO_DISPLAY.waitLandscape();
if(window.DAO_INTRO?.mount){cinematic=window.DAO_INTRO.mount({assetBase:root,environment:env,language,volume:()=>settings.master*settings.music/100,onFinish:finishCinematic,onAudioState:updateSoundSwitches,onGesture:()=>{if(settings.master===0){settings.master=oldMaster||8;saveSettings();}audio?.unlock(false).then(ok=>{if(ok)audio.prepare([DAO_AUDIO.TITLE_CONTINUOUS])});}});updateSoundSwitches();}
if(!cinematic)finishCinematic();requestAnimationFrame(pollPad);}catch(e){status.textContent='Asset error: '+e.message;window.DAO_BOOT?.error(e.message);console.error(e)}})();
})();


