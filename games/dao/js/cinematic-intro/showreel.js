/* DAO cinematic: deterministic Canvas script, one fixed 320×180 logical pixel lattice.
   Wide backgrounds use current game layers; close views crop independent native masters at 1:1.
   Combat cuts come from the release engine's recorded deterministic sprite-state samples. */
(function(g){
'use strict';
const W=320,H=180;const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*clamp(t),ease=t=>{t=clamp(t);return t*t*(3-2*t)},round=Math.round;
const masterIds=['01-autumn-park','02-courtyard','04-apartment-lobby','05-yard-sports-ground','07-beer-kiosk','08-garages','09-clothes-market','10-bus-stop','13-railway-platform','15-soviet-disco'];
const originalMasters=new Set(['01-autumn-park','04-apartment-lobby','13-railway-platform','15-soviet-disco']);
const ppath='characters/animations/';
function signed(basis){return basis==='right'?1:-1}
function poseAt(m,clip,t,loop=true){const f=m.animations[clip].frames,sum=f.reduce((a,x)=>a+x.duration_ms,0);let q=loop?((t%sum)+sum)%sum:clamp(t,0,sum-.001);for(const x of f){if(q<x.duration_ms)return x.pose;q-=x.duration_ms;}return f.at(-1).pose;}
function pick(a,q){return a[Math.max(0,Math.min(a.length-1,Math.floor(q*a.length)))];}
async function prepare({loadJSON,loadImage,makeCanvas,timeline,traces,environment=null,handoff=false}){
 const narrativeDoc=await loadJSON('cinematic-intro/narrative.json'),roster=await loadJSON('characters/roster.json'),paired=await loadJSON(ppath+'paired/manifest.json'),masterManifest=await loadJSON('cinematic-intro/masters.json');
 const manifests={},atlas={},pairImages={},props={},narrative={},reactions={},masters={};
 const all=roster.filter(r=>r.animation_manifest);
 const usedProps=new Set(Object.values(traces).flatMap(ts=>ts.flatMap(f=>[...(f.props||[]),...(f.fx?[f.fx]:[])].map(p=>p.id+'/'+p.key))));
 await Promise.all(all.map(async r=>{const m=await loadJSON('characters/'+r.animation_manifest);manifests[r.id]=m;atlas[r.id]=await loadImage(ppath+r.id+'/'+m.atlas);await Promise.all(Object.entries(m.props||{}).map(async([k,p])=>{if((!handoff||usedProps.has(r.id+'/'+k))&&(p.file||p.path))props[r.id+'/'+k]=await loadImage(ppath+r.id+'/'+(p.file||p.path));}));}));
 const activePairs=new Set(Object.values(traces).flatMap(ts=>ts.map(f=>f.pair?.atlas).filter(Boolean)));
 await Promise.all([...(paired.pairs||[]),...(paired.super_pairs||[])].filter(p=>!handoff||activePairs.has(p.atlas)).map(async p=>{pairImages[p.atlas]=await loadImage(ppath+'paired/'+p.atlas);}));
 await Promise.all(Object.entries(narrativeDoc.narrative).map(async([id,d])=>{const pr={};await Promise.all(Object.entries(d.props).map(async([k,p])=>{pr[k]=await loadImage(p)}));narrative[id]={...d,image:await loadImage(d.atlas),close:d.closeup?await loadImage(d.closeup.image):null,propImages:pr};}));
 await Promise.all(Object.entries(narrativeDoc.reactions).map(async([id,d])=>{reactions[id]={...d,imageObj:await loadImage(d.image)};}));
 for(const [id,p] of Object.entries(masterManifest.arenas)){if(handoff&&id!=='01-autumn-park'&&!timeline.shots.some(s=>s.arena===id&&(s.view==='medium'||s.kind==='establish')))continue;const im=await loadImage(p);if(im.width!==640||im.height!==360)throw Error('Master not native 640x360: '+id);masters[id]=im;}
 const bench=await loadImage('cinematic-intro/props/courtyard-bench.png');
 const title=handoff?null:{bg:await loadImage('ui/title-intro-background.webp'),heroes:await loadImage('ui/title-heroes-layer.png'),logo:await loadImage('ui/logo-ru.webp'),reference:await loadImage('cinematic-intro/title-reference.webp'),manifest:await loadJSON('audio/startup/manifest.json')};
 const env=environment||await g.DAO_ENV.create(loadJSON,loadImage);
 const layerIndex=Object.fromEntries(env.index.map((v,i)=>[v.id,i]));
 const out={timeline,traces,makeCanvas,manifests,atlas,pairImages,props,narrative,reactions,masters,env,layerIndex,bench,title,logical:makeCanvas(W,H),tint:makeCanvas(96,96),fx:makeCanvas(W,H)};
 return out;
}
function drawImage(ctx,im,x,y,w=im.width,h=im.height){ctx.imageSmoothingEnabled=false;ctx.drawImage(im,round(x),round(y),Math.max(1,round(w)),Math.max(1,round(h)))}
function anchorImage(ctx,im,x,y,anchor=[im.width/2,im.height],scale=1,mirror=false){ctx.save();ctx.translate(round(x),round(y));if(mirror)ctx.scale(-1,1);drawImage(ctx,im,-anchor[0]*scale,-anchor[1]*scale,im.width*scale,im.height*scale);ctx.restore()}
function clippedMaster(ctx,b,arena,cx,cy,t=0){const im=b.masters[arena];if(!im)throw Error('No native master for '+arena);const x=round(clamp(cx,0,320)),y=round(clamp(cy,0,180));ctx.imageSmoothingEnabled=false;ctx.drawImage(im,x,y,W,H,0,0,W,H);
 // Disco close framing stays below obsolete top lamp bank; actual lower colored light is a live overlay, not a rescaled frame.
 if(arena==='15-soviet-disco'){ctx.save();ctx.globalAlpha=.055;const colors=['#c52846','#266bd4','#47ba66','#d0b328'];ctx.fillStyle=colors[Math.floor(t/2)%4];ctx.fillRect(0,0,W,H);ctx.restore();for(let j=0;j<12;j++){const q=(Math.sin(j*89.4+t*2.7)+1)/2;ctx.fillStyle=['#ffe2a2','#79aefa','#56d786'][j%3];ctx.globalAlpha=.12+.21*q;ctx.fillRect(round((j*53+t*17)%W),round(32+(j*19)%120),2,1);ctx.globalAlpha=1;}}
 return {x,y};
}
function wide(ctx,b,arena,t){if(arena==='01-autumn-park'){drawImage(ctx,b.masters[arena],0,0,W,H);return;}const c=b.env.render(b.layerIndex[arena],t,t);drawImage(ctx,c,0,0,W,H);}
function actorArt(ctx,b,a,tx=0,ty=0,scale=1,reflection=null){
 const m=b.manifests[a.id],p=m?.poses[a.pose];if(!p)return;
 ctx.save();ctx.translate(round(a.x+tx),round(a.y+ty));if(reflection){ctx.globalAlpha=reflection.opacity||.20;ctx.scale(1,-(reflection.compression||.24));}
 if(!a.absolute&&m.source_facing!==a.mirrorBasis&&a.mirrorBasis)ctx.scale(-1,1);
 ctx.globalAlpha*=a.opacity??1;ctx.scale(1,a.squash||1);
 if(a.rotation){const px=(p.w/2-p.anchor[0])*scale,py=(p.h/2-p.anchor[1])*scale;ctx.translate(px,py);ctx.rotate(a.rotation*Math.PI/180);ctx.translate(-px,-py);}
 let src=b.atlas[a.id],sx=p.x,sy=p.y;
 if(a.tint){
  if(b.tint.width!==p.w||b.tint.height!==p.h){b.tint.width=p.w;b.tint.height=p.h;}
  const tc=b.tint.getContext('2d');tc.clearRect(0,0,p.w,p.h);tc.imageSmoothingEnabled=false;tc.globalCompositeOperation='source-over';tc.drawImage(src,p.x,p.y,p.w,p.h,0,0,p.w,p.h);
  tc.globalCompositeOperation='source-atop';tc.globalAlpha=.48;tc.fillStyle=a.tint;tc.fillRect(0,0,p.w,p.h);tc.globalAlpha=1;tc.globalCompositeOperation='source-over';src=b.tint;sx=sy=0;
 }
 ctx.imageSmoothingEnabled=false;ctx.drawImage(src,sx,sy,p.w,p.h,round(-p.anchor[0]*scale),round(-p.anchor[1]*scale),round(p.w*scale),round(p.h*scale));ctx.restore();
}
function narrActor(ctx,b,id,pose,x,y,scale,facing){
 const m=b.narrative[id],p=m?.frames[pose];if(!p)return;
 const [sx,sy,w,h]=p.rect,[ax,ay]=p.anchor;ctx.save();ctx.translate(round(x),round(y));if(m.facing==='left'&&facing==='right'||m.facing==='right'&&facing==='left')ctx.scale(-1,1);ctx.imageSmoothingEnabled=false;ctx.drawImage(m.image,sx,sy,w,h,round(-ax*scale),round(-ay*scale),round(w*scale),round(h*scale));ctx.restore();
}
function propAt(ctx,b,id,k,x,y,scale=1,anchor,mirror=false){const im=b.narrative[id]?.propImages[k];if(!im)return;anchorImage(ctx,im,x,y,anchor||[im.width/2,im.height],scale,mirror)}
function idle(ctx,b,id,x,y,scale,facing,t){const m=b.manifests[id];actorArt(ctx,b,{id,x,y,pose:poseAt(m,'idle',t*1000),facing,mirrorBasis:facing},0,0,scale);}
function portraitOverlay(ctx,b,s,t){
 const m=b.reactions[s.hero];const end=s.hero==='04-gao-gol'?76:92;anchorImage(ctx,m.imageObj,round(end-17+17*ease(t/.26)),184,m.anchor,1,m.facing!=='right');
}
function discoCrowd(ctx,b,t,mainPair=false){
 const party=b.narrative['18-kham-lo'].propImages;
 ['party-a','party-b','party-c','party-d'].forEach((key,i)=>{
  const im=party[key];if(im)anchorImage(ctx,im,[39,82,145,289][i]+round(2*Math.sin(t*3+i)),[134,136,133,135][i],[im.width/2,im.height],.61,!!(i%2));
 });
 if(mainPair){for(const [key,x] of [['party-man',52],['party-woman',274]]){const im=party[key];if(im)anchorImage(ctx,im,x,136,[im.width/2,im.height],.61);}}
}
function regular(ctx,b,id,clip,x,y,facing,t,loop=true,scale=1){
 const m=b.manifests[id],c=m.animations[clip]?clip:'idle';
 actorArt(ctx,b,{id,x,y,pose:poseAt(m,c,t*1000,loop),mirrorBasis:facing},0,0,scale);
}
function runFrame(ctx,b,s,t,duration=s.duration){
 wide(ctx,b,s.arena,s.start+t);if(s.arena==='15-soviet-disco')discoCrowd(ctx,b,t,true);
 const q=clamp(t/duration),ground=s.ground||148;
 for(const [id,x,facing] of [[s.hero,lerp(49,128,q),'right'],[s.enemy,lerp(271,192,q),'left']]){
  regular(ctx,b,id,'dash',x,ground,facing,t*1.35,true,1);
 }
}
function spinProp(ctx,im,x,y,phase,scale=1){
 ctx.save();ctx.translate(round(x),round(y));ctx.rotate(round(phase*8)/8*Math.PI*2);drawImage(ctx,im,-im.width*scale/2,-im.height*scale/2,im.width*scale,im.height*scale);ctx.restore();
}
function jar(ctx,x,y){
 // Readable tiny pickle jar with a pale lid.
 x=round(x);y=round(y);ctx.fillStyle='#322b23';ctx.fillRect(x-4,y-8,8,11);ctx.fillStyle='#688746';ctx.fillRect(x-3,y-5,6,7);ctx.fillStyle='#c2d398';ctx.fillRect(x-2,y-4,2,4);ctx.fillStyle='#e2b45a';ctx.fillRect(x-4,y-9,8,2);
}
function vapor(ctx,x,y,t){
 for(let j=0;j<7;j++){
  const p=(t*1.5+j*.145)%1,ox=round(x+7*p+3*Math.sin(p*5+j)),oy=round(y-31*p);
  ctx.save();ctx.globalAlpha=(1-p)*.33;ctx.fillStyle='#d2c8bc';ctx.fillRect(ox,oy,round(2+4*p),round(2+3*p));ctx.restore();
 }
}
function prelude(out,b,s,time){
 const actionLen=s.actionUntil,faceUntil=s.faceUntil;
 if(s.action==='disco'&&time>=s.confrontUntil){runFrame(out,b,s,time-s.confrontUntil,s.duration-s.confrontUntil);return;}
 const react=time>=actionLen, villainClose=s.action==='disco'&&react&&time<faceUntil;
 const t=Math.min(time,actionLen-.001),p=clamp(t/actionLen),V=s.enemy,HERO=s.hero,g=s.ground;
 // One persistent world, rendered in real game coordinates. A camera crop magnifies the whole frame,
 // never the background alone. At reaction the exact same scene continues behind the portrait.
 b.stage ||= b.makeCanvas(W,H);const ctx=b.stage.getContext('2d');ctx.setTransform(1,0,0,1,0,0);ctx.imageSmoothingEnabled=false;ctx.globalAlpha=1;
 wide(ctx,b,s.arena,s.start+time);
 const act=(pose,x=s.x,y=g,face='left',scale=1)=>narrActor(ctx,b,V,pose,x,y,scale,face);
 const prop=(k,x,y,anchor,scale=1)=>propAt(ctx,b,V,k,x,y,scale,anchor);
 const hero=(x=57,y=g,walk=false)=>regular(ctx,b,HERO,walk?'walk_forward':'idle',x,y,'right',t*.85,true,1);
 switch(s.action){
 case 'park': {
  const x=lerp(232,271,ease(t/1.05)),back=t>=1.05;
  if(t<1.05)regular(ctx,b,V,'walk_forward',x,g,'right',t,true,.8);
  else act(back&&!(t>2.65&&t<3.10)?'back_to_tree':'noticed_over_shoulder',271,g,'left',.8);
  if(t>1.25){
   ctx.save();ctx.globalAlpha=.80;ctx.strokeStyle='#e2c47a';ctx.lineWidth=1;ctx.beginPath();
   ctx.moveTo(281,g-28);ctx.quadraticCurveTo(293,g-15,292,g-2);ctx.stroke();ctx.fillStyle='#ddbd82';
   for(let j=0;j<5;j++){const q=(time*4+j*.21)%1;ctx.fillRect(round(292+(j%2?1:-1)*q*8),round(g-2-9*Math.sin(q*Math.PI)),1,1);}ctx.restore();
  }break;
 }
 case 'market': {
  const walk=clamp((time-2)/(s.duration-2)),x=lerp(247,181,walk);
  const wallet=(xx,yy)=>{ctx.save();ctx.fillStyle='#2d211b';ctx.fillRect(round(xx)-5,round(yy)-4,10,7);ctx.fillStyle='#826344';ctx.fillRect(round(xx)-4,round(yy)-3,8,5);ctx.fillStyle='#c9d597';ctx.fillRect(round(xx)-3,round(yy)-5,6,2);ctx.restore();};
  narrActor(ctx,b,'13-elderly-bystander',t<2?'approach':'request_seat',278,145,1,'left');
  if(t<1.05){regular(ctx,b,V,'walk_forward',lerp(186,247,ease(t/1.05)),g,'right',t,true,1);wallet(266,108);}
  else if(t<2){act('reach_for_item',247,g,'right');wallet(lerp(266,232,ease((t-1.05)/.95)),109);}
  else {regular(ctx,b,V,'walk_forward',x,g,'left',time-2,true,1);wallet(x-14,g-43+round(Math.sin(time*9)));}
  break;
 }
 case 'kiosk': {
  const k=t>=.05&&t<.97;
  if(k)regular(ctx,b,V,'sweep',232,g,'left',(t-.05)*.56,false,1);
  else act(t<.05?'casual':'noticed',232,g);
  const a=b.narrative[V].propImages;
  for(let j=0;j<4;j++){
   const k=clamp((t-.22-j*.08)/1.9),x=232-34-j*13-92*ease(k),y=g-3;
   if(k<=0)anchorImage(ctx,a.bottle_upright,x,y,[a.bottle_upright.width/2,a.bottle_upright.height],1);
   else spinProp(ctx,a.bottle_fallen,x,y-round(4*Math.sin(Math.PI*k)),k*(2.5+j*.45),1);
  }
  if(time>.85){const q=clamp((time-.85)/(s.duration-.85-1/30));hero(lerp(-8,105,ease(q)),g,q<1);}
  break;
 }
 case 'smoke': {
  const x=221;
  act(t<.45?'casual_cigarette':t<1.5?'smoke':t<1.95?'litter_flick':'noticed',x,g);
  if(t<1.5){ctx.fillStyle='#e6d6c3';ctx.fillRect(x-14,g-61,5,1);ctx.fillStyle='#f48b52';ctx.fillRect(x-19,g-61,1,1);vapor(ctx,x-19,g-62,t);}
  else {
   const q=clamp((t-1.5)/.65),xx=lerp(x-20,x-48,q),yy=lerp(g-55,g-2,q)-7*Math.sin(Math.PI*q);
   ctx.save();ctx.translate(round(xx),round(yy));ctx.rotate(q*3.14);ctx.fillStyle='#e6d6c3';ctx.fillRect(-3,0,6,2);ctx.fillStyle='#e37339';ctx.fillRect(-3,0,1,2);ctx.restore();
   if(q<1)vapor(ctx,xx,yy,t);
  }
  break;
 }
 case 'garage':{
  const x=270,y=135;act(t<.25?'sneak':Math.floor(t*4)%2?'reach_handle':'tug_handle',x,y,'left',.584);
  if(t>.25){const wob=round(Math.sin(time*7)*2);ctx.save();ctx.strokeStyle='#25292c';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x-14,y-28);ctx.lineTo(x-23+wob,y-39);ctx.stroke();ctx.strokeStyle='#9da6a7';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x-14,y-29);ctx.lineTo(x-23+wob,y-40);ctx.stroke();ctx.restore();}
  break;
 }
 case 'football':{
  const x=225,childx=144,ball=b.narrative[V].propImages.football;
  prop('child',childx,g+(t>2.25?round(Math.sin(time*18)):0));
  if(t<.80){act('look_at_ball',x,g);const u=clamp(t/.8);spinProp(ctx,ball,lerp(163,205,ease(u)),g-7,u*3);}
  else if(t<1.36){act('reach_for_ball',x,g);const u=clamp((t-.8)/.56);spinProp(ctx,ball,lerp(205,x-12,ease(u)),lerp(g-7,g-36,ease(u)),0);}
  else if(t<1.63){act('hold_ball',x,g);spinProp(ctx,ball,x-16,g-38,0);}
  else if(t<2.10){act('hold_ball',x,g);const u=clamp((t-1.63)/.47);spinProp(ctx,ball,x-29,g-39-35*Math.sin(Math.PI*u),u*2);}
  else if(t<2.70){regular(ctx,b,V,'high_kick',x,g,'left',(t-2.10)*.75,false,1);const q=clamp((t-2.24)/.42);if(q<1)spinProp(ctx,ball,lerp(x-29,87,q),lerp(g-43,-13,q),q*6);}
  else act('taunt',x,g);
  if(t>2.7){ctx.fillStyle='#81c8f2';for(let j=0;j<3;j++){const q=(time*2+j*.25)%1;ctx.fillRect(childx-3+round(q*4),round(g-47+q*16),1,2);}}
  break;
 }
 case 'bench':{
  anchorImage(ctx,b.bench,200,g,[47,38],1);
  act(t<.72?'bench_sprawl':t<1.55?'dismissive':'refuse_seat',203,g,'right');
  const q=clamp(t/.75),x=lerp(303,256,ease(q));
  narrActor(ctx,b,'13-elderly-bystander',t<.75?'approach':t<1.55?'request_seat':'disappointed',x,g,1,'left');
  if(time>1.7){const q=clamp((time-1.7)/(s.duration-1.7-1/30));hero(lerp(-8,91,ease(q)),g,q<1);}
  break;
 }
 case 'scooter':{
  const ground=149,sidewalk=125,splashAt=1.28,q=clamp((time-.05)/2.65),rx=lerp(344,-48,q),hit=t>=splashAt,
   recoil=hit?7*ease((t-splashAt)/.35):0;
  prop(hit?'startled-woman':'first-woman-neutral',139-recoil,sidewalk,undefined,.62);
  prop(hit?'second-woman-startled':'second-woman-neutral',180+recoil,sidewalk,[48,94],.62);
  const sco=b.narrative[V].propImages.scooter;anchorImage(ctx,sco,rx,ground,[31,59],1,false);
  act(hit?'splash_ride':t<.35?'push':'ride',rx,ground-9,'left');
  if(hit&&t<splashAt+.52){
   const im=b.narrative[V].propImages['splash-atlas'],i=Math.min(5,Math.floor((t-splashAt)/.52*6));
   ctx.drawImage(im,i*96,0,96,48,121,ground-48,96,48);
   // Independent water droplets follow broad cartoon arcs from the wheel towards the two women.
   const u=clamp((t-splashAt)/.52);ctx.fillStyle='#badbf2';
   for(let j=0;j<20;j++){const spread=(j%2?1:-1)*(12+(j%10)*3),x=rx+spread*u,y=ground-1-(15+(j%5)*7)*Math.sin(Math.PI*u)-15*u;ctx.globalAlpha=(1-u)*.90;ctx.fillRect(round(x),round(y),j%3===0?2:1,2);}
   ctx.globalAlpha=1;
  }

  break;
 }
 case 'disco':{
  const x=236,party=b.narrative[V].propImages;
  discoCrowd(ctx,b,time,false);
  const kickTime=.8,recoil=clamp((t-1.05)/.55);
  prop(t<1.05?'party-man':'party-man-react',lerp(192,144,ease(recoil)),g);
  prop(Math.floor(t*2)%2?'party-woman-alt':'party-woman',266,g);
  if(t<kickTime)regular(ctx,b,V,'walk_forward',lerp(276,x,ease(t/kickTime)),g,'left',t,true,1);
  else if(t<1.38)regular(ctx,b,V,'kick',x,g,'left',(t-kickTime)*.58,false,1);
  else act('dance',x+round(2*Math.sin(t*5)),g,'left');

  break;
 }
 }
 // Medium camera magnifies the entire action composite uniformly. Return to the same whole stage,
 // with the same actors and objects still in place, before bringing the portrait into the frame.
 // Park remains on one locked wide camera throughout the incident and reaction.
 const medium=!react&&s.action==='garage';
 out.imageSmoothingEnabled=false;
 if(medium){
  const sw=214,sh=120,cx=106,cy=round(42+3*ease(t/actionLen));
  out.drawImage(b.stage,cx,cy,sw,sh,0,0,W,H);
 }else out.drawImage(b.stage,0,0,W,H);
 if(villainClose){const a=b.narrative[s.enemy];anchorImage(out,a.close,229,182,a.closeup.anchor,1,false);}
 else if(react&&s.action!=='kiosk'&&s.action!=='bench')portraitOverlay(out,b,s,time-faceUntil);

}
function gold(ctx,points){ctx.strokeStyle='#583711';ctx.lineWidth=3;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(round(x),round(y)):ctx.moveTo(round(x),round(y)));ctx.stroke();ctx.strokeStyle='#edbd48';ctx.lineWidth=1;ctx.stroke();ctx.fillStyle='#ffe583';points.forEach(([x,y])=>ctx.fillRect(round(x),round(y),2,2))}
function combatProp(ctx,b,a,tx,ty){
 if(a.line){gold(ctx,[[a.x+tx,a.y+ty],[(a.x+a.x2)/2+tx,(a.y+a.y2)/2+ty],[a.x2+tx,a.y2+ty]]);return}
 const m=b.manifests[a.id],p=m?.poses[a.pose],spec=m?.props?.[a.key],im=b.props[a.id+'/'+a.key];ctx.save();ctx.translate(round(a.x+tx),round(a.y+ty));ctx.globalAlpha=a.opacity??1;if(a.rotation)ctx.rotate(a.rotation*Math.PI/180);if(spec?.source_facing&&spec.source_facing!==a.facing)ctx.scale(-1,1);
 if(im){let[w,h]=spec.render_size||[im.width,im.height],aa=spec.anchor||[w/2,h/2];if(a.key==='beer_can'){w*=.5;h*=.5;aa=[w/2,h/2]}drawImage(ctx,im,-aa[0],-aa[1],w,h);
  // Spin the two original wheel hubs around their axle centers without moving the body.
  if(a.key.startsWith('fx_car_')&&Number.isFinite(a.wheelAngle)){
   const sx=w/im.width,sy=h/im.height;
   for(const [wx,wy] of [[45,74],[157,74]]){
    ctx.save();ctx.translate(wx*sx-aa[0],wy*sy-aa[1]);ctx.scale(sx,sy);
    ctx.beginPath();ctx.arc(0,0,11.5,0,Math.PI*2);ctx.clip();
    ctx.rotate(a.wheelAngle);ctx.imageSmoothingEnabled=false;
    ctx.drawImage(im,wx-12,wy-12,24,24,-12,-12,24,24);ctx.restore();
   }
  }
 }
 else if(p){const [l,t,r,bt]=p.alpha_bounds||[0,0,p.w,p.h];ctx.drawImage(b.atlas[a.id],p.x+l,p.y+t,r-l,bt-t,round(-(r-l)/2),round(-(bt-t)/2),r-l,bt-t);}ctx.restore();
}
function combat(ctx,b,s,t){
 const trace=b.traces[s.trace];const snap=trace[Math.min(trace.length-1,Math.floor(t*b.timeline.fps))];
 let a={...snap.actors[0]},d={...snap.actors[1]},clone=snap.clone?{...snap.clone}:null;
 let tx=0,ty=0;const hit=d.pose.includes('hit')||d.pose.includes('knock')||d.pose.includes('fall');const shake=hit?round(Math.sin(t*64)*1.5):0;
 if(s.view==='medium'&&b.masters[s.arena]){
  const cx=clamp(160+lerp(-17,17,ease(t/s.duration))+shake,0,320);const v=clippedMaster(ctx,b,s.arena,cx,154,s.start+t);tx=160-v.x;ty=0;
 }else wide(ctx,b,s.arena,s.start+t);
 if(s.arena==='15-soviet-disco')discoCrowd(ctx,b,s.start+t,true);
 let props=[...(snap.props||[]),...(snap.fx?[snap.fx]:[])].map(p=>({...p}));
 let car=null,hideHero=false;
 // Editorial staging of the real engine snapshots; do not modify gameplay logic.
 if(s.move==='super_chain'){
  a.x=d.x-34;if(snap.special?.frame>=7&&snap.special?.frame<=10)d.tint='#8b49ad';
  props=props.map(p=>p.line?{...p,x:a.x+21,x2:p.x2}:p);
 }
 if(s.move==='super_digital_double'){a.x=63;d.x=clamp(d.x,219,251);if(clone)clone.x=d.x-39;}
 if(s.move==='super_football'&&d.x-a.x<130){const oldA=a.x,oldD=d.x;a.x=68;d.x=246;props=props.map(p=>p.key==='football'?{...p,x:lerp(a.x+21,d.x-10,clamp((p.x-oldA-21)/Math.max(1,oldD-oldA-31)))}:p);}
 if(s.move==='super_drunken_master'){
  const oldA=a.x,oldD=d.x;a.x=72;d.x=242;
  props=props.map(p=>p.key==='fx_cigarette_flick'?{...p,x:lerp(a.x+23,d.x,clamp((p.x-oldA-23)/Math.max(1,oldD-oldA-23)))}:p.key==='fx_smoke_puff'?{...p,x:p.x+a.x-oldA}:p);
 }
 if(s.move==='super_test_drive'){
  car=props.find(p=>p.key?.startsWith('fx_car_'));props=props.filter(p=>p!==car);
  if(car)car.wheelAngle=car.x/13*(car.facing==='left'?-1:1);
  const index=Math.min(trace.length-1,Math.floor(t*b.timeline.fps));
  const contact=trace.findIndex(f=>f.props?.some(p=>p.key?.startsWith('fx_car_')&&p.x+84>=f.actors[1].x-10));
  if(contact>=0&&index>=contact){
    const dm=b.manifests[d.id],fall=dm.animations.knockdown.frames.at(-1).pose;
    d.pose=dm.poses[fall+'_head_right']?fall+'_head_right':fall;d.absolute=!!dm.poses[fall+'_head_right'];d.x=218;d.y=148;
    if(car&&car.x>145&&car.x<272)d.y=148-round(4*Math.sin((car.x-145)/127*Math.PI));
  }
  hideHero=a.y<90;a.x=65;
 }
 props.filter(p=>p.behind).forEach(p=>combatProp(ctx,b,p,tx,ty));
 if(snap.pair?.mode==='paired'){
  const p=snap.pair,r=p.frame,im=b.pairImages[p.atlas];if(im){ctx.save();ctx.translate(round(p.x+tx),round(p.y+ty));if(p.mirror)ctx.scale(-1,1);ctx.drawImage(im,r.x,r.y,r.w,r.h,-r.anchor[0],-r.anchor[1],r.w,r.h);if(p.overlay)gold(ctx,p.overlay.points.map(([x,y])=>[x-r.anchor[0],y-r.anchor[1]]));ctx.restore();}
 }else if(snap.pair?.mode==='individual'){
  const p=snap.pair;const roles=[{...p.attacker,id:p.attackerId},{...p.defender,id:p.defenderId}].sort((a,b)=>a.layer-b.layer);roles.forEach(a=>actorArt(ctx,b,a,tx,ty));
 }else{
  if(car){actorArt(ctx,b,d,tx,ty);combatProp(ctx,b,car,tx,ty);if(!hideHero)actorArt(ctx,b,a,tx,ty);}else{actorArt(ctx,b,d,tx,ty);actorArt(ctx,b,a,tx,ty);if(clone)actorArt(ctx,b,clone,tx,ty);}
 }
 props.filter(p=>!p.behind).forEach(p=>combatProp(ctx,b,p,tx,ty));
 // Fast sparks at real visible hits; no blood or invented technique. Pixel blocks remain 1 logical unit.
 if(hit&&Math.floor(t*30)%3!==2&&s.move!=='super_chain'){
  ctx.fillStyle='#ffe2a1';const xx=round(d.x+tx-13),yy=round(d.y-52);
  for(let j=0;j<4;j++){const px=xx+(j-2)*4,py=yy+(j%2?7:-5);ctx.fillRect(px,py,2,2);}
 }
 if(s.fadeTail&&t>s.duration-.22){ctx.fillStyle='rgba(0,0,0,'+clamp((t-s.duration+.22)/.22)+')';ctx.fillRect(0,0,W,H)}
}
function titleFrame(ctx,b,t,ow,oh){
 const v=b.title.manifest.visual,sr=b.title.manifest.sample_rate,sec=n=>n/sr,progress=(a,z)=>clamp((t-a)/Math.max(.001,z-a));
 ctx.save();ctx.setTransform(ow/1000,0,0,oh/563,0,0);ctx.imageSmoothingEnabled=false;ctx.fillStyle='#000';ctx.fillRect(0,0,1000,563);
 const bg=ease(progress(0,sec(v.fade_to_full_frame))),gg=ease(progress(sec(v.group_enter_start_frame),sec(v.group_enter_end_frame))),lp=progress(sec(v.logo_enter_start_frame),sec(v.logo_settle_frame)),bp=ease(progress(sec(v.button_enter_start_frame),sec(v.button_enter_end_frame)));
 ctx.globalAlpha=bg;ctx.drawImage(b.title.bg,0,0,1000,563);ctx.globalAlpha=Math.min(1,gg*4);ctx.drawImage(b.title.heroes,0,round(563*(1-gg)),1000,563);
 if(lp>0){const pop=1-.28*Math.pow(1-lp,3)+.11*Math.sin(Math.PI*lp)*Math.pow(1-lp,.6);const ww=498*pop,hh=159*pop;ctx.globalAlpha=Math.min(1,lp*5);ctx.drawImage(b.title.logo,500-ww/2,76-hh/2,ww,hh);}
 ctx.globalAlpha=1;
 if(bp>0){
  const yy=round(458+155*(1-bp));ctx.save();ctx.globalAlpha=bp;
  if(bp>=1){ctx.drawImage(b.title.reference,0,0,1000,563);}
  else ctx.drawImage(b.title.reference,367,458,266,48,367,yy,266,48);
  // Replace only the lettering within the original textured game button.
  for(let i=0;i<7;i++)ctx.drawImage(b.title.reference,390,471,32,24,386+i*32,yy+13,32,24);
  const glyphs={A:['01110','11011','11011','11111','11011','11011','11011'],N:['11001','11001','11101','11011','11011','11001','11001'],Y:['11011','11011','01110','00100','00100','00100','00100'],K:['11011','11011','11110','11100','11110','11011','11011'],E:['11111','11000','11000','11110','11000','11000','11111'],C:['01111','11000','11000','11000','11000','11000','01111'],L:['11000','11000','11000','11000','11000','11000','11111'],I:['11111','00100','00100','00100','00100','00100','11111'],'-':['00000','00000','00000','11111','00000','00000','00000'],'.':['00000','00000','00000','00000','00000','00110','00110']};
  const label='ANY-KEY.CLICK',scale=3,xx=500-round((label.length*6-1)*scale/2),top=yy+12;
  for(const [color,dx,dy] of [['#3a2218',2,3],['#fff2c4',0,0]]){ctx.fillStyle=color;for(let i=0;i<label.length;i++)for(let y=0;y<7;y++)for(let x=0;x<5;x++)if(glyphs[label[i]][y][x]==='1')ctx.fillRect(xx+i*18+x*scale+dx,top+y*scale+dy,scale,scale);}
  ctx.restore();
 }
 ctx.restore();
}
function render(b,canvas,t){
 const shot=b.timeline.shots.find(s=>t>=s.start&&t<s.end)||b.timeline.shots.at(-1),local=clamp(t-shot.start,0,shot.duration),q=canvas.getContext('2d');
 q.setTransform(1,0,0,1,0,0);q.imageSmoothingEnabled=false;
 if(shot.kind==='title'){titleFrame(q,b,local,canvas.width,canvas.height);return shot}
 const ctx=b.logical.getContext('2d');ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.imageSmoothingEnabled=false;ctx.fillStyle='#000';ctx.fillRect(0,0,W,H);
 if(shot.kind==='establish'){const [x0,x1,y]=shot.camera;clippedMaster(ctx,b,shot.arena,lerp(x0,x1,ease(local/shot.duration)),y,local);}
 else if(shot.kind==='prelude')prelude(ctx,b,shot,local);
 else if(shot.kind==='combat')combat(ctx,b,shot,local);
 else if(shot.kind==='run')runFrame(ctx,b,shot,local);
 if(t<.40){ctx.fillStyle='rgba(0,0,0,'+(1-ease(t/.4))+')';ctx.fillRect(0,0,W,H);}
 q.drawImage(b.logical,0,0,canvas.width,canvas.height);return shot;
}
const api={prepare,render,W,H};g.DAO_SHOWREEL=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
