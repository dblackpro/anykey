/* Deterministic two-fighter combat runtime. Simulation never depends on display frames. */
(function(g){
'use strict';
const STEP=1000/60,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),sign=f=>f==='right'?1:-1,face=(a,b)=>a.x<=b.x?'right':'left';
const ATTACKS={
 punch:{frame:1,damage:7,reach:35,zone:'body',whiff:'attack.punch.light.whiff',hit:'attack.punch.light.hit.v1'},
 strong_punch:{frame:1,damage:13,reach:38,zone:'body',whiff:'attack.punch.heavy.whiff',hit:'attack.punch.heavy.hit.v1'},
 uppercut:{frame:1,damage:12,reach:31,zone:'high',whiff:'attack.punch.heavy.whiff',hit:'attack.uppercut.hit'},
 crouch_punch:{frame:1,damage:6,reach:34,zone:'low',whiff:'attack.punch.light.whiff',hit:'attack.punch.light.hit.v2'},
 kick:{frame:1,damage:10,reach:47,zone:'body',whiff:'attack.kick.whiff',hit:'attack.kick.body.hit.v1'},
 high_kick:{frame:1,damage:15,reach:44,zone:'high',whiff:'attack.kick.whiff',hit:'attack.kick.head.hit'},
 sweep:{frame:1,damage:12,reach:44,zone:'low',whiff:'attack.kick.whiff',hit:'attack.sweep.hit',fall:true},
 spin_kick:{frame:3,damage:17,reach:47,zone:'high',whiff:'attack.kick.spin.whiff',hit:'attack.kick.head.hit',fall:true},
 jump_punch:{damage:10,reach:36,zone:'high',whiff:'attack.air.whiff',hit:'attack.punch.heavy.hit.v2'},
 jump_kick:{damage:14,reach:46,zone:'high',whiff:'attack.air.whiff',hit:'attack.kick.head.hit'},
 jump_long_punch:{damage:10,reach:36,zone:'high',whiff:'attack.air.whiff',hit:'attack.punch.heavy.hit.v2'},
 jump_long_kick:{damage:14,reach:46,zone:'high',whiff:'attack.air.whiff',hit:'attack.kick.head.hit'},
 jump_back_kick:{damage:15,reach:46,zone:'high',whiff:'attack.kick.spin.whiff',hit:'attack.kick.head.hit',rear:true},
 rear_kick_after_landing:{damage:15,reach:46,zone:'high',whiff:'attack.kick.spin.whiff',hit:'attack.kick.head.hit',rear:true}
};
const jumpClips=new Set(['jump_takeoff','jump_long','jump_punch','jump_kick','jump_long_punch','jump_long_kick','jump_back_kick','rear_kick_after_landing']);
const SUPER_MOVES=['super_mug','super_can','super_chain','super_football','super_kick_flurry','super_digital_double','super_bath_whisks','super_test_drive','super_drunken_master'];
const moves=['idle','walk_forward','walk_backward','dash','crouch_idle','jump_takeoff','jump_long','punch','strong_punch','uppercut','crouch_punch','kick','high_kick','sweep','spin_kick','jump_punch','jump_kick','jump_long_punch','jump_long_kick','jump_back_kick','rear_kick_after_landing','block_high','block_low','throw','hit_high','hit_body','hit_low','hit_air','knockdown','grounded','get_up','dizzy','victory','defeat',...SUPER_MOVES];
function create({manifests,profile,paired,heroId='01-pu-fu',enemyId='16-mu-dak',training=false,width=466,ground=229.3,sound=()=>{},onEnd=()=>{}}){
 const C=g.DAO_CONTRACT;if(!C)throw Error('Missing motion contract');
 const options={immortal:training,ai:!training,speed:1,boxes:false,paused:false,difficulty:1,fps:false};
 let actors=[],pair=null,fx=null,acc=0,clock=0,ending=null,finished=false,stats={damage:0,combo:0,maxCombo:0,lastHit:-1e9},rng=713;
 const rand=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296};
 const beep=id=>{if(id)sound(id)};const duration=clip=>clip.frames.reduce((t,f)=>t+f.duration_ms,0);
 const make=(id,x,facing)=>({id,manifest:manifests[id],x,y:ground,facing,mirrorBasis:facing,hp:100,energy:0,clip:'idle',pose:'idle_base',t:0,held:{},pulse:{},lastDirection:{},dashUntil:0,contacts:0,attackHit:false,frame:-1,grounded:true,aiAt:0,aiHoldUntil:0,head:null,guard:false,sequence:[],lockedFacing:facing,rotation:0});
 function reset(){actors=[make(heroId,width*.34,'right'),make(enemyId,width*.665,'left')];pair=null;fx=null;acc=clock=0;ending=null;finished=false;stats={damage:0,combo:0,maxCombo:0,lastHit:-1e9};return snapshot()}
 reset();
 const set=(a,clip)=>{if(!a.manifest.animations[clip])return false;a.clip=clip;a.t=0;a.frame=-1;a.contacts=0;a.attackHit=false;a.guard=false;a.lockedFacing=a.facing;a.rotation=0;a.absolute=false;return true};
 const busy=a=>pair||a.hp<=0||jumpClips.has(a.clip)||ATTACKS[a.clip]||SUPER_MOVES.includes(a.clip)||['grab','throw','hit_high','hit_body','hit_low','hit_air','knockdown','grounded','get_up','dizzy','victory','defeat'].includes(a.clip);
 function held(a,k){return !!a.held[k]||(a.pulse[k]||0)>clock}
 const other=a=>actors[1-actors.indexOf(a)];
 function body(a){let h=training&&a===actors[1]&&['knockdown','grounded','get_up'].includes(a.clip)?24:a.clip.startsWith('crouch')||a.clip==='block_low'?53:81;return {x:a.x-21,y:a.y-h,w:42,h}}
 function hitBox(a,spec){const d=sign(a.lockedFacing)*(spec.rear?-1:1),top=spec.zone==='low'?a.y-29:spec.zone==='high'?a.y-80:a.y-60;return {x:d>0?a.x+4:a.x-spec.reach,y:top,w:spec.reach-4,h:spec.zone==='low'?29:32}}
 const overlap=(a,b)=>a.x+a.w>b.x&&a.x<b.x+b.w&&a.y+a.h>b.y&&a.y<b.y+b.h;
 function react(a,source,damage,zone,fall=false,force=false){if(a.hp<=0||ending)return false;
  const front=(source.x-a.x)*sign(a.facing)>=0,blocking=a.grounded&&front&&(a.clip==='block_high'||a.clip==='block_low'||held(a,'C'));
  const protectedZone=zone==='low'?a.clip==='block_low':a.clip!=='block_low'||zone==='body';
  if(blocking&&protectedZone){beep(zone==='low'?'block.low':'block.high');a.hp=Math.max(1,a.hp-Math.ceil(damage*.12));a.energy=clamp(a.energy+4,0,100);return false}
  a.hp=training&&a===actors[1]?100:Math.max(options.immortal?1:0,a.hp-damage);a.energy=clamp(a.energy+damage*.55,0,100);source.energy=clamp(source.energy+damage*.8,0,100);
  if(source===actors[0]){stats.damage+=damage;stats.combo=clock-stats.lastHit<=950?stats.combo+1:1;stats.lastHit=clock;stats.maxCombo=Math.max(stats.maxCombo,stats.combo)}
  a.facing=face(a,source);a.mirrorBasis=a.facing;a.head=a.x<source.x?'left':'right';a.y=ground;a.grounded=true;
  if(a.hp===0||fall){set(a,'knockdown');beep('hit.knockdown');if(a.hp===0)endRound(source===actors[0]);}else{set(a,zone==='low'?'hit_low':zone==='high'?'hit_high':'hit_body');if(!(training&&a===actors[1]))a.x=clamp(a.x+sign(source.facing)*4,24,width-24)}
  return true;
 }
 function endRound(won){if(training||ending)return;ending={won,at:clock+1200};beep('round.ko')}
 function performHit(a,spec){if(a.attackHit)return;a.attackHit=true;const b=other(a);if(training&&b===actors[1]&&['knockdown','grounded','get_up'].includes(b.clip))return;if(overlap(hitBox(a,spec),body(b))){const hit=react(b,a,spec.damage,spec.zone,spec.fall);if(hit)beep(spec.hit)}}
 function startJump(a,clip){const b=other(a),d=sign(a.facing),moving=clip.includes('long')||clip==='jump_back_kick';set(a,clip);a.jump={startX:a.x,impactX:moving?clamp(a.x+d*profile.jump.long_travel_logical,24,width-24):clip==='jump_punch'||clip==='jump_kick'?clamp(b.x-d*32,24,width-24):a.x,impactY:ground-9};beep('move.jump');}
 function startThrow(a){const b=other(a);if(Math.abs(a.x-b.x)>57||!b.grounded||b.hp<=0||!a.grounded){set(a,'grab');return false}if(training){if(['knockdown','grounded','get_up'].includes(b.clip))return false;beep('attack.throw.grab');return set(a,'throw')}const damage=20,ko=!options.immortal&&b.hp<=damage;const plan=C.createThrowPlan({attacker:a,defender:b,attackerX:a.x,defenderX:b.x,groundY:ground,arenaMin:0,arenaMax:width,knockout:ko,pairedManifest:paired});a.x=plan.gripAttackerX;b.x=plan.gripDefenderX;pair={a,b,plan,t:0,impact:false,damage,sample:C.throwSample(plan,0)};beep('attack.throw.grab');return true}
 function start(a,k,force=false){
  if(!a||finished||ending&&!force||pair||!force&&busy(a))return false;
  const b=other(a);a.facing=face(a,b);a.mirrorBasis=a.facing;
  if(k==='throw')return startThrow(a);
  if(jumpClips.has(k)){startJump(a,k);return true;}
  if(SUPER_MOVES.includes(k)){if(!a.manifest.animations[k]||(!force&&a.energy<99.99))return false;a.energy=0;set(a,k);a.superEvents=new Set();a.superApproach=false;a.superTargetX=b.x;a.groundProps=null;return true;}
  if(!set(a,k))return false;if(ATTACKS[k])beep(ATTACKS[k].whiff);return true
 }
 function action(a,k){
  if(k==='left'||k==='right'){if(clock-(a.lastDirection[k]??-1e9)<260)a.dashUntil=clock+850;a.lastDirection[k]=clock;return;}
  if(k==='down'){a.sequence.push({k:'down',t:clock});beep('move.crouch');return}
  if(k==='up'){if(!busy(a))startJump(a,held(a,'left')||held(a,'right')?'jump_long':'jump_takeoff');return}
  if(k==='C')return;
  if(k==='A'&&['jump_takeoff','jump_long'].includes(a.clip)&&a.t<750){a.clip=a.clip==='jump_long'?'jump_long_punch':'jump_punch';a.jump.impactX=clamp(other(a).x-sign(a.lockedFacing)*32,24,width-24);beep('attack.air.whiff');return}
  if(k==='B'&&['jump_takeoff','jump_long'].includes(a.clip)&&a.t<750){const rear=a.clip==='jump_long'&&held(a,a.lockedFacing==='right'?'left':'right');a.clip=rear?'jump_back_kick':a.clip==='jump_long'?'jump_long_kick':'jump_kick';a.jump.impactX=clamp(other(a).x+sign(a.lockedFacing)*(rear?34:-32),24,width-24);beep('attack.air.whiff');return}
  if(busy(a))return;
  if(k==='D'){const seq=a.sequence.filter(z=>clock-z.t<1000).map(z=>z.k).join(',');const superMove=SUPER_MOVES.find(k=>a.manifest.animations[k]);if(seq.endsWith('down,forward,down')&&a.energy>=100&&superMove){start(a,superMove);a.sequence=[];}else start(a,'throw');return}
  const seq=a.sequence.filter(z=>clock-z.t<650).map(z=>z.k).join(',');
  if(k==='A')start(a,held(a,'down')?'crouch_punch':seq.endsWith('down,forward')?'uppercut':held(a,a.facing)?'strong_punch':'punch');
  if(k==='B'&&a.lastLongLand&&clock-a.lastLongLand<450&&held(a,a.facing==='right'?'left':'right')){start(a,'rear_kick_after_landing');return;}
  if(k==='B')start(a,held(a,'down')?'sweep':held(a,a.facing)&&a.dashUntil>clock?'spin_kick':held(a,a.facing)?'high_kick':'kick');
 }
 function input(which,k,down=true,pulse=false){const a=actors[which];if(!a||training&&which===1)return;if(down){if((k==='left'||k==='right')&&k===a.facing)a.sequence.push({k:'forward',t:clock});if(pulse){a.pulse[k]=clock+(k==='left'||k==='right'||k==='C'||k==='down'?220:90);action(a,k)}else if(!a.held[k]){a.held[k]=true;action(a,k)}}else delete a.held[k];}
 function clear(){for(const a of actors){a.held={};a.pulse={};}}
 function ai(a,b){if(training||!options.ai||a.hp<=0||ending)return;const dist=Math.abs(a.x-b.x);if(clock<a.aiAt)return;a.aiAt=clock+[540,320,160][options.difficulty]+rand()*200; a.held={}; if(busy(a))return;
  if(dist>57){a.held[face(a,b)]=true;return;}if(rand()<[.10,.22,.35][options.difficulty]&&ATTACKS[b.clip]){a.held.C=true;return;}const choices=['punch','kick','strong_punch','sweep','throw'];start(a,choices[Math.floor(rand()*choices.length)]);}
 function updateActor(a,b,dt){
  if(pair)return;a.t+=dt;
  const c=a.clip,m=a.manifest;
  if(jumpClips.has(c)){const j=C.jumpSample(profile,m,{clipName:c,time_ms:a.t,facing:a.lockedFacing,startX:a.jump.startX,impactX:a.jump.impactX,impactY:a.jump.impactY,groundY:ground});a.x=clamp(j.x,24,width-24);a.y=j.y;a.pose=j.pose;a.grounded=j.grounded;a.mirrorBasis=j.mirrorBasis;if(j.hit&&ATTACKS[c])performHit(a,ATTACKS[c]);if(a.t>=Math.max(j.land_ms+160,(j.impact_ms||0)+300)){beep('move.land.light');a.y=ground;a.grounded=true;if(c==='jump_long')a.lastLongLand=clock;set(a,'idle')}return;}
  if(c==='super_mug'){
   const f=C.clipFrame(m.animations[c],a.t,false);a.pose=f.pose;a.mirrorBasis=a.lockedFacing;
   const events=m.animations[c].events||[];for(const e of events){if(e.frame_index>f.index||a.superEvents.has(e.event+e.frame_index))continue;a.superEvents.add(e.event+e.frame_index);
    if(e.event==='prop_appear'||e.event==='pour_start')beep('super.pu_fu.mug');if(e.event==='drink')beep('super.pu_fu.drink');
    if(e.event.startsWith('cartoon_')&&Math.abs(a.x-b.x)<65){react(b,a,e.event.includes('final')?20:11,'high',e.event.includes('final'));beep('super.pu_fu.mug_hit')}
    if(e.event==='glass_shatter_fx'){beep('super.pu_fu.glass_break');fx={actor:a,x:b.x,y:b.y-70,t:clock}}}
   if(f.pose==='super_dash')a.x=clamp(a.x+clamp(b.x-sign(a.lockedFacing)*43-a.x,-profile.locomotion.dash.stride_logical*dt/400,profile.locomotion.dash.stride_logical*dt/400),24,width-24);
   if(a.t>=f.duration_total_ms)set(a,'idle');return;
  }
  if(SUPER_MOVES.includes(c)){
   const f=C.clipFrame(m.animations[c],a.t,false);a.pose=f.pose;a.mirrorBasis=a.lockedFacing;
   const events=m.animations[c].events||[];
   if(a.superApproach){const dx=b.x-sign(a.lockedFacing)*38-a.x;a.x=clamp(a.x+clamp(dx,-dt*.23,dt*.23),24,width-24);}
   for(let i=0;i<events.length;i++){const e=events[i];if(e.frame_index>f.index||a.superEvents.has(i))continue;a.superEvents.add(i);
    if(e.sound_id)beep(e.sound_id);
    if(e.event==='cans_appear')a.groundProps={start:clock,count:e.ground_can_count||6,picked:0,interval:e.spawn_interval_ms||90,x:a.x,d:sign(a.lockedFacing)};
    if(e.event==='can_pickup'&&a.groundProps)a.groundProps.picked=e.can_number||a.groundProps.picked+1;
    if(['dash','grab','drunken_approach_start','whisk_windup','roll_start','clone_spawn'].includes(e.event)){
      if(e.event!=='clone_spawn')a.superApproach=true;
      if(e.event==='grab')a.x=clamp(b.x-sign(a.lockedFacing)*36,24,width-24);
    }
    const projectile=e.prop_projectile||e.fx_clip;
    const propPose=projectile&&(m.poses[projectile]?projectile:m.poses['fx_'+projectile]?'fx_'+projectile:null);
    if(projectile&&(m.animations[projectile]||propPose)){fx={actor:a,x:b.x,y:b.y-(e.hit_region==='body'?45:65),t:clock,clip:m.animations[projectile]?projectile:null,pose:propPose,duration:e.flight_duration_ms||(m.animations[projectile]?duration(m.animations[projectile]):450),fromX:a.x,fromY:a.y-60,travel:!!e.prop_projectile||projectile.includes('car')};}
    if(e.event==='ball_rebound'&&m.poses.fx_football)fx={actor:a,x:a.x,y:a.y-5,t:clock,pose:'fx_football',duration:e.flight_duration_ms||320,fromX:b.x,fromY:b.y-65,travel:true};
    const hit=e.hit===true||e.hit_window===true||e.event==='hit_window'||e.event==='hit'||e.event==='slam_contact'||e.event==='comic_final_hit';
    if(hit){const range=['super_can','super_football','super_digital_double','super_test_drive','super_drunken_master'].includes(c)?width:68;
      if(Math.abs(a.x-b.x)<=range){const zone=['head','high'].includes(e.hit_region)?'high':e.hit_region==='low'?'low':'body',damage=e.strength==='strong'?15:e.strength==='medium'?10:e.event==='car_contact'?30:7,fall=!!e.knockdown||e.final===true||['slam_contact','car_contact','comic_final_hit'].includes(e.event);react(b,a,damage,zone,fall);if(!e.sound_id)beep('attack.punch.heavy.hit.v1');}
    }
   }
   if(a.t>=f.duration_total_ms){a.y=ground;a.grounded=true;a.groundProps=null;set(a,'idle')}return;
  }
  if(ATTACKS[c]){const f=C.clipFrame(m.animations[c],a.t,false);a.pose=f.pose;a.mirrorBasis=a.lockedFacing;if(f.index>=ATTACKS[c].frame)performHit(a,ATTACKS[c]);if(a.t>=f.duration_total_ms)set(a,'idle');return;}
  if(['knockdown','grounded','get_up','defeat'].includes(c)){const f=C.clipFrame(m.animations[c],a.t,false),p=f.pose;const head=a.head|| (a.x<b.x?'left':'right');a.pose=m.poses[p+'_head_'+head]?p+'_head_'+head:p;a.absolute=!!m.poses[p+'_head_'+head];if(a.hp===0){if(a.t>=f.duration_total_ms&&c!=='grounded')set(a,'grounded');return}if(a.t>=f.duration_total_ms){set(a,c==='knockdown'?'get_up':'idle');if(c==='get_up')beep('hit.get_up')}return}
  if(['grab','throw','hit_high','hit_body','hit_low','hit_air','dizzy','victory'].includes(c)){const f=C.clipFrame(m.animations[c],a.t,false);a.pose=f.pose;if(training&&a===actors[0]&&c==='throw'&&!a.attackHit&&a.t>=Math.min(400,f.duration_total_ms*.55)){a.attackHit=true;react(b,a,20,'body',true);beep('attack.throw.impact')}if(a.t>=f.duration_total_ms&&c!=='victory')set(a,'idle');return;}
  if(training&&a===actors[1]){a.facing=face(a,b);a.mirrorBasis=a.facing;a.pose=C.clipFrame(m.animations.idle,a.t,true).pose;return}
  if(ending){a.held={};set(a,'idle');return}
  a.absolute=false;a.facing=face(a,b);a.mirrorBasis=a.facing;
  let next='idle',dir=held(a,'right')?1:held(a,'left')?-1:0;
  if(held(a,'C'))next=held(a,'down')?'block_low':'block_high';
  else if(held(a,'down'))next='crouch_idle';
  else if(dir){next=dir===sign(a.facing)?(a.dashUntil>clock?'dash':'walk_forward'):'walk_backward'}
  if(c!==next){set(a,next);a.t=dt}
  if(profile.locomotion[next]){const v=C.locomotionSample(profile,m,next,a.t,a.facing);const desired=clamp(a.x+v.speed*dt/1000,24,width-24);if(Math.abs(desired-b.x)>=31||!b.grounded||Math.abs(desired-b.x)>Math.abs(a.x-b.x)){a.x=desired;if(v.contact_count>a.contacts)beep('move.land.light')}a.contacts=v.contact_count;a.pose=v.pose}
  else a.pose=C.clipFrame(m.animations[next],a.t,true).pose;
 }
 function tick(dt=STEP){if(finished)return;clock+=dt;
  if(pair){let p=pair;p.t+=dt;p.sample=C.throwSample(p.plan,p.t);if(!p.impact&&p.t>=p.plan.duration*.69){p.impact=true;beep('attack.throw.impact');{p.b.hp=Math.max(options.immortal?1:0,p.b.hp-p.damage);p.a.energy=clamp(p.a.energy+18,0,100);if(p.a===actors[0]){stats.damage+=p.damage;stats.maxCombo=Math.max(1,stats.maxCombo)}}}
   if(p.sample.done){Object.assign(p.a,{x:p.sample.finalAttacker.x,y:ground,facing:p.sample.finalAttacker.facing});Object.assign(p.b,{x:p.sample.finalDefender.x,y:ground,facing:p.sample.finalDefender.facing,head:p.sample.finalDefender.head||null});set(p.a,'idle');set(p.b,p.b.hp<=0?'grounded':'idle');if(p.b.hp<=0)endRound(p.a===actors[0]);pair=null;} }
  else{ai(actors[1],actors[0]);updateActor(actors[0],actors[1],dt);if(!pair)updateActor(actors[1],actors[0],dt);}
  if(ending&&clock>=ending.at&&!pair&&actors.every(a=>!SUPER_MOVES.includes(a.clip))){finished=true;onEnd(ending.won)}
 }
 function advance(ms){if(options.paused)return;acc+=Math.min(250,Math.max(0,ms))*options.speed;while(acc+1e-8>=STEP){acc-=STEP;tick();if(finished)break}}
 function step(){tick();}
 function force(which,move){if(training&&which===1)return false;const a=actors[which],b=actors[1-which];if(!moves.includes(move)||!a.manifest.animations[move]&&!jumpClips.has(move)&&move!=='throw')return false; if(pair||finished||ending)reset();const who=actors[which],op=actors[1-which];clear();set(who,'idle');set(op,'idle');who.facing=face(who,op);if(move==='throw'||ATTACKS[move]||SUPER_MOVES.includes(move)){const d=sign(who.facing);op.x=clamp(width/2+d*22,24,width-24);who.x=clamp(width/2-d*22,24,width-24)}if(['walk_forward','walk_backward','dash','crouch_idle','block_high','block_low'].includes(move)){if(move==='crouch_idle')who.pulse.down=clock+1600;else if(move.startsWith('block')){who.pulse.C=clock+1600;if(move==='block_low')who.pulse.down=clock+1600}else{who.pulse[move==='walk_backward'?(who.facing==='right'?'left':'right'):who.facing]=clock+1400;if(move==='dash')who.dashUntil=clock+1400}return true}return start(who,move,true);}
 function snapshot(){return {clock,training,actors:actors.map(a=>({id:a.id,x:a.x,y:a.y,pose:a.pose,facing:a.facing,mirrorBasis:a.mirrorBasis,absolute:a.absolute,rotation:a.rotation,hp:a.hp,energy:a.energy,clip:a.clip,t:a.t,grounded:a.grounded,body:body(a),hitbox:ATTACKS[a.clip]&&!a.attackHit?hitBox(a,ATTACKS[a.clip]):null})),pair:pair?{...pair.sample,attackerId:pair.a.id,defenderId:pair.b.id}:null,fx:fx&&clock-fx.t<(fx.duration||450)?{id:fx.actor.id,x:fx.travel?fx.fromX+(fx.x-fx.fromX)*Math.min(1,(clock-fx.t)/fx.duration):fx.x,y:fx.travel?fx.fromY+(fx.y-fx.fromY)*Math.min(1,(clock-fx.t)/fx.duration):fx.y,pose:fx.pose||C.clipFrame(fx.actor.manifest.animations[fx.clip||'fx_glass_shatter'],clock-fx.t,false).pose}:null,props:actors.flatMap(a=>{const p=a.groundProps;if(!p||a.clip!=='super_can')return [];return Array.from({length:Math.min(p.count,1+Math.floor((clock-p.start)/p.interval))},(_,i)=>i).filter(i=>i>=p.picked).map(i=>({id:a.id,pose:'fx_beer_can',x:clamp(p.x+p.d*(22+i*12),10,width-10),y:ground-7}));}),stats:{...stats},options:{...options},finished}}
 return {reset,input,clear,advance,step,force,snapshot,options,fill:()=>actors[0].energy=100,finishByTime:()=>{if(!ending)endRound(actors[0].hp>=actors[1].hp)},moves};
}
g.DAO_COMBAT={create,moves,STEP};
})(typeof window!=='undefined'?window:globalThis);
