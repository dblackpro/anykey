/* Deterministic two-fighter combat runtime. Simulation never depends on display frames. */
(function(g){
'use strict';
const SUPER_COOLDOWN_MS=10000,STEP=1000/60,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),sign=f=>f==='right'?1:-1,face=(a,b)=>a.x<=b.x?'right':'left';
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
function create({manifests,profile,paired,heroId='01-pu-fu',enemyId='16-mu-dak',training=false,shadow=false,onSuper=()=>{},width=466,ground=229.3,sound=()=>{},onEnd=()=>{}}){
 const C=g.DAO_CONTRACT;if(!C)throw Error('Missing motion contract');
 const options={immortal:training,ai:!training,aiHero:false,speed:1,boxes:false,paused:false,difficulty:1,fps:false,seed:713};
 let actors=[],pair=null,special=null,fx=null,acc=0,clock=0,ending=null,finished=false,stats={damage:0,combo:0,maxCombo:0,lastHit:-1e9},rng=713;
 const rand=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296};
 const beep=id=>{if(id)sound(id)};const duration=clip=>clip.frames.reduce((t,f)=>t+f.duration_ms,0);
 const make=(id,x,facing)=>({id,manifest:manifests[id],x,y:ground,facing,mirrorBasis:facing,hp:100,energy:100,superReadyAt:0,clip:'idle',pose:'idle_base',t:0,held:{},pulse:{},lastDirection:{},dashUntil:0,dashDirection:null,contacts:0,attackHit:false,frame:-1,grounded:true,aiAt:0,aiHoldUntil:0,head:null,guard:false,sequence:[],lockedFacing:facing,rotation:0,velocity:0,grace:0,buffer:null,aiAt:0});
 function reset(){actors=[make(heroId,width*.34,'right'),make(enemyId,width*.665,'left')];pair=null;special=null;fx=null;rng=options.seed>>>0;acc=clock=0;ending=null;finished=false;stats={damage:0,combo:0,maxCombo:0,lastHit:-1e9};return snapshot()}
 reset();
 // Only the player and tournament reflections have an active meter. A null
 // deadline keeps it empty through the fall, floor time and get-up frames.
 function drainOnFall(a){
  if(a!==actors[0]&&!shadow)return;
  a.energy=0;a.superReadyAt=null;
 }
 const set=(a,clip)=>{
  if(!a.manifest.animations[clip])return false;
  if(clip==='knockdown'||clip==='grounded'||clip==='get_up')drainOnFall(a);
  else if(a.superReadyAt===null)a.superReadyAt=clock+SUPER_COOLDOWN_MS;
  a.clip=clip;a.t=0;a.frame=-1;a.contacts=0;a.attackHit=false;a.guard=false;a.slide=null;a.lockedFacing=a.facing;a.rotation=0;a.absolute=false;return true};
 const busy=a=>pair||special||a.hp<=0||jumpClips.has(a.clip)||ATTACKS[a.clip]||SUPER_MOVES.includes(a.clip)||['grab','throw','hit_high','hit_body','hit_low','hit_air','knockdown','grounded','get_up','dizzy','victory','defeat'].includes(a.clip);
 function held(a,k){return !!a.held[k]||(a.pulse[k]||0)>clock}
 // A human sprint lasts as long as the second forward press is held. AI retains its timed bursts.
 const running=a=>(a.dashDirection===a.facing&&held(a,a.facing))||a.dashUntil>clock;
 const other=a=>actors[1-actors.indexOf(a)];
 function body(a){const p=a.manifest.poses[a.pose],idle=a.manifest.poses.idle_base,down=['knockdown','grounded'].includes(a.clip);let h=down?24:a.clip.startsWith('crouch')||a.clip==='block_low'?53:Math.min(86,idle?.alpha_bounds?idle.anchor[1]-idle.alpha_bounds[1]:81);const w=down?56:clamp((idle?.alpha_bounds?idle.alpha_bounds[2]-idle.alpha_bounds[0]:42)*.77,29,44);return {x:a.x-w/2,y:a.y-h,w,h}}
 function hitBox(a,spec){const d=sign(a.lockedFacing)*(spec.rear?-1:1),top=spec.zone==='low'?a.y-29:spec.zone==='high'?a.y-80:a.y-60;return {x:d>0?a.x+4:a.x-spec.reach,y:top,w:spec.reach-4,h:spec.zone==='low'?29:32}}
 const overlap=(a,b)=>a.x+a.w>b.x&&a.x<b.x+b.w&&a.y+a.h>b.y&&a.y<b.y+b.h;
 function react(a,source,damage,zone,fall=false,force=false){if(a.hp<=0||ending||!force&&(a.grace>clock||['knockdown','grounded','get_up'].includes(a.clip)))return false;
  const front=(source.x-a.x)*sign(a.facing)>=0,blocking=a.grounded&&front&&(a.clip==='block_high'||a.clip==='block_low'||!busy(a)&&held(a,'C'));
  const low=a.clip==='block_low'||held(a,'down');const protectedZone=zone==='low'?low:zone==='body'||!low;
  if(blocking&&protectedZone){beep(zone==='low'?'block.low':'block.high');a.hp=Math.max(1,a.hp-Math.ceil(damage*.12));a.guardUntil=clock+145;return false}
  damage=Math.min(a.hp,Math.round(damage*traits(source).power/traits(a).defense));a.hp=training&&a===actors[1]?100:Math.max(options.immortal?1:0,a.hp-damage);
  if(source===actors[0]){stats.damage+=damage;stats.combo=clock-stats.lastHit<=950?stats.combo+1:1;stats.lastHit=clock;stats.maxCombo=Math.max(stats.maxCombo,stats.combo)}
  a.facing=face(a,source);a.mirrorBasis=a.facing;a.head=a.x<source.x?'left':'right';const airborne=!a.grounded;a.y=airborne?a.y:ground;a.grounded=!airborne;a.velocity=training&&a===actors[1]?0:(a.x<source.x?-1:1)*(fall?95:38);
  if(a.hp===0||fall||airborne){set(a,'knockdown');beep('hit.knockdown');if(a.hp===0)endRound(source===actors[0]);}else{set(a,zone==='low'?'hit_low':zone==='high'?'hit_high':'hit_body');if(!(training&&a===actors[1]))a.x=clamp(a.x+(a.x<source.x?-1:1)*2,24,width-24)}
  return true;
 }
 function endRound(won){if(training||ending)return;ending={won,at:clock+1200};beep('round.ko')}
 function performHit(a,spec){if(a.attackHit)return;const b=other(a);if(training&&b===actors[1]&&['knockdown','grounded','get_up'].includes(b.clip))return;if(overlap(hitBox(a,spec),body(b))){a.attackHit=true;const hit=react(b,a,spec.damage,spec.zone,spec.fall);if(hit)beep(spec.hit)}}
 function jumpTarget(a,b,base,limit){const d=sign(a.lockedFacing);return clamp(clamp(b.x-d*32,base+(d<0?-limit:0),base+(d>0?limit:0)),24,width-24)}
 function startJump(a,clip,travel=a.facing){const b=other(a),d=sign(travel),moving=clip.includes('long')||clip==='jump_back_kick';set(a,clip);a.jump={startX:a.x,travel,impactX:moving?clamp(a.x+d*profile.jump.long_travel_logical,24,width-24):clip==='jump_punch'||clip==='jump_kick'?jumpTarget(a,b,a.x,26):a.x,impactY:ground-9};beep('move.jump');}
 // Changing a jump into a strike must never rewind the flight at the input frame.
 function retarget(a){
   const b=other(a),long=a.clip.includes('long');
   if(a.jump.travel===a.lockedFacing && (b.x-a.x)*sign(a.lockedFacing)>0)
     a.jump.impactX=jumpTarget(a,b,a.x,long?Math.max(0,profile.jump.long_travel_logical-Math.abs(a.x-a.jump.startX)):26);
   a.jump.redirect={at:a.t,x:a.x,y:a.y};
 }
 function startThrow(a){const b=other(a);if(Math.abs(a.x-b.x)>57||!b.grounded||b.hp<=0||!a.grounded||b.grace>clock||['knockdown','grounded','get_up'].includes(b.clip)){set(a,'grab');return false}if(training){if(['knockdown','grounded','get_up'].includes(b.clip))return false;beep('attack.throw.grab');return set(a,'throw')}const damage=Math.round(17*traits(a).power/traits(b).defense),ko=!options.immortal&&b.hp<=damage;const plan=C.createThrowPlan({attacker:a,defender:b,attackerX:a.x,defenderX:b.x,groundY:ground,arenaMin:0,arenaMax:width,knockout:ko,pairedManifest:paired});a.x=plan.gripAttackerX;b.x=plan.gripDefenderX;pair={a,b,plan,t:0,impact:false,damage,sample:C.throwSample(plan,0)};beep('attack.throw.grab');return true}
 function start(a,k,force=false){
  if(!a||finished||ending&&!force||pair||special||!force&&busy(a))return false;
  const b=other(a);a.facing=k==='rear_kick_after_landing'?(a.lastLongFacing||face(b,a)):face(a,b);a.mirrorBasis=a.facing;
  if(k==='throw'){startThrow(a);return true;}
  if(jumpClips.has(k)){startJump(a,k);return true;}
  if(SUPER_MOVES.includes(k))return beginSpecial(a,k,force);
  if(!set(a,k))return false;if(ATTACKS[k])beep(ATTACKS[k].whiff);return true
 }
 function action(a,k){
  if(k==='left'||k==='right'){const forward=k===a.facing;if(forward&&clock-(a.lastDirection[k]??-1e9)<=350)a.dashDirection=k;else if(a.dashDirection!==k)a.dashDirection=null;a.lastDirection[k]=clock;return;}
  if(k==='down'){remember(a,'down');beep('move.crouch');return}
  if(k==='up'){if(!busy(a)){const dir=held(a,'right')?'right':held(a,'left')?'left':null;startJump(a,dir?'jump_long':'jump_takeoff',dir||a.facing);}return}
  if(k==='C')return;
  if(k==='A'&&['jump_takeoff','jump_long'].includes(a.clip)&&a.t<750){a.clip=a.clip==='jump_long'?'jump_long_punch':'jump_punch';retarget(a);beep('attack.air.whiff');return}
  if(k==='B'&&['jump_takeoff','jump_long'].includes(a.clip)&&a.t<750){const rear=a.clip==='jump_long'&&a.jump.travel===a.lockedFacing&&held(a,a.lockedFacing==='right'?'left':'right');a.clip=rear?'jump_back_kick':a.clip==='jump_long'?'jump_long_kick':'jump_kick';if(!rear)retarget(a);beep('attack.air.whiff');return}
  if(busy(a)){if(['A','B','D'].includes(k)&&!special&&!pair)a.buffer={k,until:clock+170};return;}
  if(k==='D'){const seq=a.sequence.filter(z=>clock-z.t<1000).map(z=>z.k).join(',');const superMove=SUPER_MOVES.find(k=>a.manifest.animations[k]);if(seq.endsWith('down,forward,down')&&superMove){if(a.energy>=100)start(a,superMove);a.sequence=[];}else start(a,'throw');return}
  const seq=a.sequence.filter(z=>clock-z.t<650).map(z=>z.k).join(',');
  if(k==='A')start(a,held(a,'down')?'crouch_punch':seq.endsWith('down,forward')?'uppercut':held(a,a.facing)?'strong_punch':'punch');
  if(k==='B'&&a.lastLongLand&&clock-a.lastLongLand<450&&held(a,a.lastLongFacing==='right'?'left':'right')){start(a,'rear_kick_after_landing');a.lastLongLand=null;return;}
  if(k==='B'){const slide=held(a,'down')&&held(a,a.facing);if(start(a,held(a,'down')?'sweep':held(a,a.facing)&&running(a)?'spin_kick':held(a,a.facing)?'high_kick':'kick')&&slide)a.slide={startX:a.x,direction:sign(a.lockedFacing)};}
 }
 function remember(a,k){a.sequence=a.sequence.filter(z=>clock-z.t<1000).slice(-2);a.sequence.push({k,t:clock})}
 function input(which,k,down=true,pulse=false){const a=actors[which];if(!a||training&&which===1)return;if(down){if(!pulse&&a.held[k])return;if(k===a.facing)remember(a,'forward');if(pulse){a.pulse[k]=clock+(k==='left'||k==='right'||k==='C'||k==='down'?220:90);action(a,k)}else if(!a.held[k]){a.held[k]=true;action(a,k)}}else{if(a.held[k]&&k===a.facing&&a.held.down&&a.sequence.at(-1)?.k==='forward')remember(a,'down');delete a.held[k];if(a.dashDirection===k)a.dashDirection=null;}}
 function clear(){for(const a of actors){a.held={};a.pulse={};a.buffer=null;a.dashDirection=null;a.dashUntil=0;a.lastDirection={};a.sequence=[];}}
 const fighterTraits=[
 [1.05,1.04,'punch'],[1.10,1.11,'throw'],[1.02,1.01,'strong_punch'],[1,1,'kick'],[1.10,1.08,'high_kick'],[.95,.96,'sweep'],[1,.99,'punch'],[.98,.96,'spin_kick'],[1.02,.99,'sweep'],
 [1,1,'punch'],[.98,.96,'kick'],[1.05,1.02,'strong_punch'],[1.02,.99,'sweep'],[.98,1.02,'high_kick'],[1.06,1.06,'throw'],[1.03,1.05,'punch'],[.96,.97,'kick'],[1.02,1.02,'strong_punch']];
 function traits(a){const f=fighterTraits[parseInt(a.id)-1]||[1,1,'punch'];return {power:f[0],defense:f[1],favor:f[2]}}
 function ai(a,b){if(training||!(a===actors[0]?options.aiHero:options.ai)||a.hp<=0||ending)return;
   if(busy(a))return;
   const level=clamp(Number(options.difficulty)||0,0,2),dist=Math.abs(a.x-b.x);
   const rival=shadow&&a===actors[1];
   // Rivals use normal move startup, range, charge, interruption and recovery rules.
   if(rival&&clock>=[2550,2100,1700][level]&&a.energy===100&&clock>=a.aiAt&&b.grounded&&b.hp>0){
     const move=SUPER_MOVES.find(k=>a.manifest.animations[k]);
     if(move&&start(a,move)){a.held={};return;}
   }
   if(clock<a.aiAt){if(a.held[face(a,b)]&&dist<45)a.held={};return;}
   a.aiAt=clock+[540,300,150][level]+rand()*[240,180,120][level];a.held={};
   if(b.clip==='knockdown'||b.clip==='grounded'||b.clip==='get_up'){if(dist>60)a.held[face(a,b)]=true;return;}
   if(rival&&dist>65&&dist<169&&rand()<.25){
     const choices=dist>112?['jump_long_punch','jump_long_kick','jump_long']:['jump_back_kick','jump_long','jump_long_kick'];
     start(a,choices[Math.floor(rand()*choices.length)]);return;
   }
   if(rival&&a.lastLongLand&&clock-a.lastLongLand<450&&face(a,b)!==a.lastLongFacing){start(a,'rear_kick_after_landing');a.lastLongLand=null;return}
   if(dist>58){a.held[face(a,b)]=true;if(dist>100&&rand()<.16+level*.05)a.dashUntil=clock+300;return;}
   if(ATTACKS[b.clip]&&rand()<[.10,.28,.52][level]){a.held.C=true;if(ATTACKS[b.clip].zone==='low')a.held.down=true;return;}
   if(rand()<.11){a.held[face(b,a)]=true;return;}
   const favorite=traits(a).favor,choices=dist>48?['kick','high_kick','sweep']:['punch','kick','strong_punch','sweep','throw',favorite,favorite];
   if(rival)choices.push('uppercut','crouch_punch','jump_punch','jump_kick','spin_kick','high_kick','sweep','throw');
   const k=choices[Math.floor(rand()*choices.length)];if(start(a,k)&&rival&&k==='sweep'&&rand()<.5)a.slide={startX:a.x,direction:sign(a.lockedFacing)};
 }
 function updateActor(a,b,dt){
  if(pair||special)return;a.t+=dt;if(a.velocity){a.x=clamp(a.x+a.velocity*dt/1000,24,width-24);a.velocity*=Math.pow(.08,dt/1000);if(Math.abs(a.velocity)<2)a.velocity=0}if(!a.grounded&&!jumpClips.has(a.clip)){a.y=Math.min(ground,a.y+dt*.19);a.grounded=a.y>=ground}
  const c=a.clip,m=a.manifest;
  if(jumpClips.has(c)){const j=C.jumpSample(profile,m,{clipName:c,time_ms:a.t,facing:a.lockedFacing,startX:a.jump.startX,impactX:a.jump.impactX,impactY:a.jump.impactY,groundY:ground});const r=a.jump.redirect;
  if(r&&j.impact_ms&&a.t<j.impact_ms){
   const q=clamp((a.t-r.at)/Math.max(1,j.impact_ms-r.at),0,1);
   j.x=lerp(r.x,a.jump.impactX,q);
   if(!r.offset&&r.offset!==0)r.offset=r.y-j.y;
   j.y+=r.offset*(1-q);
  }
  a.x=clamp(j.x,24,width-24);a.y=j.y;a.pose=j.pose;a.grounded=j.grounded;a.mirrorBasis=j.mirrorBasis;if(j.hit&&ATTACKS[c])performHit(a,ATTACKS[c]);if(a.t>=Math.max(j.land_ms+160,(j.impact_ms||0)+300)){beep('move.land.light');a.y=ground;a.grounded=true;if(c==='jump_long'){a.lastLongLand=clock;a.lastLongFacing=a.lockedFacing;}set(a,'idle')}return;}
  if(ATTACKS[c]){if(c==='sweep'&&a.slide){const d=a.slide.direction,target=clamp(a.slide.startX+d*28*Math.min(1,a.t/180),24,width-24);if((target-a.x)*d>0){const limit=b.grounded&&(b.x-a.x)*d>0?Math.max(0,(b.x-a.x)*d-31):Infinity;a.x+=d*Math.min(Math.abs(target-a.x),limit);}}const f=C.clipFrame(m.animations[c],a.t,false);a.pose=f.pose;a.mirrorBasis=a.lockedFacing;const spec=ATTACKS[c];const event=m.animations[c].events?.find(e=>e.event.includes('window'));const impact=event?.frame_index??spec.frame;if(f.index===impact)performHit(a,spec);if(a.t>=f.duration_total_ms)set(a,'idle');return;}
  if(['knockdown','grounded','get_up','defeat'].includes(c)){const f=C.clipFrame(m.animations[c],a.t,false),p=f.pose;const head=a.head|| (a.x<b.x?'left':'right');a.pose=m.poses[p+'_head_'+head]?p+'_head_'+head:p;a.absolute=!!m.poses[p+'_head_'+head];if(a.hp===0){if(a.t>=f.duration_total_ms&&c!=='grounded')set(a,'grounded');return}if(a.t>=f.duration_total_ms){set(a,c==='knockdown'?'get_up':'idle');if(c==='get_up'){a.grace=clock+280;beep('hit.get_up')}}return}
  if(['grab','throw','hit_high','hit_body','hit_low','hit_air','dizzy','victory'].includes(c)){const f=C.clipFrame(m.animations[c],a.t,false);a.pose=f.pose;if(training&&a===actors[0]&&c==='throw'&&!a.attackHit&&a.t>=Math.min(400,f.duration_total_ms*.55)){a.attackHit=true;react(b,a,20,'body',true);beep('attack.throw.impact')}if(a.t>=f.duration_total_ms&&c!=='victory')set(a,'idle');return;}
  if(training&&a===actors[1]){a.facing=face(a,b);a.mirrorBasis=a.facing;a.pose=C.clipFrame(m.animations.idle,a.t,true).pose;return}
  if(ending){a.held={};set(a,'idle');return}
  if(a.buffer){const q=a.buffer;a.buffer=null;if(q.until>=clock){action(a,q.k);if(busy(a))return}}a.absolute=false;a.facing=face(a,b);a.mirrorBasis=a.facing;
  let next='idle',dir=held(a,'right')?1:held(a,'left')?-1:0;if(a.dashDirection&&(!held(a,a.dashDirection)||a.dashDirection!==a.facing))a.dashDirection=null;
  if(held(a,'C'))next=held(a,'down')?'block_low':'block_high';
  else if(held(a,'down'))next='crouch_idle';
  else if(dir){next=dir===sign(a.facing)?(running(a)?'dash':'walk_forward'):'walk_backward'}
  if(c!==next){set(a,next);a.t=dt}
  if(profile.locomotion[next]){const v=C.locomotionSample(profile,m,next,a.t,a.facing);const desired=clamp(a.x+v.speed*dt/1000,24,width-24);if(Math.abs(desired-a.x)>1e-6&&(Math.abs(desired-b.x)>=31||!b.grounded||Math.abs(desired-b.x)>Math.abs(a.x-b.x))){a.x=desired;if(v.contact_count>a.contacts)beep('move.land.light');a.contacts=v.contact_count;a.pose=v.pose}else{set(a,'idle');a.pose=C.clipFrame(m.animations.idle,0,true).pose}}
  else {
    const guard=next==='block_high'?'block_hit':next==='block_low'?'block_low_hit':null;
    if(guard&&a.guardUntil>clock&&m.animations[guard])a.pose=C.clipFrame(m.animations[guard],145-a.guardUntil+clock,false).pose;
    else if(next==='crouch_idle'&&a.t<100&&m.animations.crouch_enter)a.pose=C.clipFrame(m.animations.crouch_enter,a.t,false).pose;
    else a.pose=C.clipFrame(m.animations[next],a.t,true).pose;
  }
 }
 // All choreography uses the approved frame/event data, not a generic hit loop.
 const specialDamage=[39,44,40,42,46,40,42,43,44];
 const specialRange=[210,240,200,260,235,250,195,260,240];
 const testGap=[184,210,175,226,205,220,165,226,205];
 const lerp=(a,b,t)=>a+(b-a)*clamp(t,0,1),progress=(t,a,b)=>clamp((t-a)/Math.max(1,b-a),0,1);
 const eventHit=e=>e.hit===true||e.hit_window===true||['hit','hit_window','slam_contact','comic_final_hit','cartoon_hit','cartoon_final_hit_head','super_contact','down'].includes(e.event);
 const poseOf=(a,k)=>a.manifest.poses[k]?k:a.manifest.animations[k]?.frames[0]?.pose||'idle_base';
 const timed=(clip,events)=>{let t=0;const starts=clip.frames.map(f=>{let at=t;t+=f.duration_ms;return at});return {starts,total:t,events:events.map(e=>({...e,at:starts[e.frame_index]}))}};
 const prop=(s,key,x,y,extra={})=>({id:s.a.id,key,pose:s.a.manifest.props?.[key]?.pose||key,x,y,facing:s.a.lockedFacing,...extra});
 function beginSpecial(a,k,force){
   const b=other(a),idx=SUPER_MOVES.indexOf(k),d=sign(a.facing);
   if(!a.manifest.animations[k]||!force&&(a.energy<99.99||!a.grounded||!b.grounded||b.hp<=0||['knockdown','grounded','get_up'].includes(b.clip)||Math.abs(a.x-b.x)>specialRange[idx]))return false;
   a.energy=0;a.superReadyAt=clock+SUPER_COOLDOWN_MS;set(a,k);set(b,'idle');b.held={};b.pulse={};b.facing=face(b,a);b.mirrorBasis=b.facing;
   const chain=k==='super_chain'?paired?.super_pairs?.find(p=>p.attacker_id===a.id):null;
   const exact=chain?.defender_id===b.id;let clip=chain?.animations[k]||a.manifest.animations[k];
   if(k==='super_bath_whisks')clip={...clip,frames:clip.frames.map((f,i)=>i>=3&&i<=42?{...f,duration_ms:[58,48,66,68][(i-3)%4]}:f)};
   // Increasing shot velocity: 250 / 175 / 115 ms from kick to impact.
   // Retiming authored kick/retract poses also retimes their damage and sound events.
   if(k==='super_football'){const shotMs={5:70,6:180,10:55,11:120,17:40,18:75};clip={...clip,frames:clip.frames.map((f,i)=>shotMs[i]?{...f,duration_ms:shotMs[i]}:f)};}

   // Three discrete exhalations, then the cigarette projectile, then the drunken attack.
   if(k==='super_drunken_master')clip={...clip,frames:clip.frames.map((f,i)=>i===11?{...f,duration_ms:1400}:f)};
   const timeline=timed(clip,chain?.events||clip.events||[]);
   const hits=timeline.events.filter(eventHit),weights=hits.map(e=>e.strength==='strong'||e.event==='slam_contact'||e.event==='down'||e.event.includes('final')?3:e.strength==='weak'||e.strength==='light'?1:2),sum=weights.reduce((a,b)=>a+b,0);
   let dealt=0;hits.forEach((e,i)=>{const target=Math.round(specialDamage[idx]*weights.slice(0,i+1).reduce((a,b)=>a+b,0)/sum);e.damage=target-dealt;dealt=target;});
   a.velocity=b.velocity=0;a.buffer=b.buffer=null;onSuper(a.id);special={a,b,k,idx,d,x:a.x,bx:b.x,t:0,clip,chain,exact,...timeline,hits:0,next:0,props:[],clone:null,paired:null,lastHit:null,finalHit:false};
   return true;
 }
 function relativeFall(b,d){drainOnFall(b);const head=d>0?'right':'left';const p=b.manifest.animations.knockdown?.frames.at(-1)?.pose||'idle_base';b.pose=b.manifest.poses[p+'_head_'+head]?p+'_head_'+head:p;b.absolute=!!b.manifest.poses[p+'_head_'+head];b.head=head;}
 function specialTick(dt){
   const s=special,{a,b,k,d,x,bx,starts,clip}=s;s.t=Math.min(s.total,s.t+dt);const t=s.t,f=C.clipFrame(clip,t,false),q=(i,j)=>progress(t,starts[i],starts[j]),push=(i,j,px)=>px*q(i,j);
   a.t=t;a.pose=poseOf(a,f.pose);a.mirrorBasis=a.lockedFacing;a.x=x;a.y=ground;b.x=bx;b.y=ground;b.absolute=false;b.tint=null;b.skinTint=0;b.squash=1;b.pose=C.clipFrame(b.manifest.animations.idle,t,true).pose;s.props=[];s.clone=null;s.paired=null;
   const melee=clamp(bx-d*41,24,width-24),approach=(i,j)=>a.x=lerp(x,melee,q(i,j));
   if(k==='super_mug')approach(9,11);
   if(k==='super_kick_flurry')approach(5,14);
   if(k==='super_bath_whisks'){
     // Use the authored lateral strokes; no prop goes above the character's crown.
     const right=['whip_right_side_windup','whip_right_side_arc','whip_right_side_snap','whip_right_side_follow'];
     const left=['whip_left_rise_windup','whip_right_side_arc','whip_left_overhead_snap','whip_right_high_follow'];
     if(f.index>=3&&f.index<=42){const strike=Math.floor((f.index-3)/4),phase=(f.index-3)%4;a.pose=poseOf(a,strike===9?['whip_right_side_windup','whip_right_side_arc','whip_double_snap','whip_double_snap'][phase]:(strike%2?left:right)[phase]);}
     if(f.index===43)a.pose=poseOf(a,'combo_whisks_ready');
     approach(2,5);
   }
   if(k==='super_drunken_master'){
     approach(15,21);if(f.index>=15&&f.index<=20)a.x+=Math.sin(t/85)*2;
     if(f.index===11){
       // The old exhale art has baked-in wisps. Use the clean hand-lowered pose and
       // animate three independent pixel rings from the mouth, one after another.
       a.pose=poseOf(a,'super_cigarette_lower');
       for(let n=0;n<3;n++){const age=t-starts[11]-n*265;if(age<0)continue;
         if(!(s.ringsPlayed||[]).includes(n)){(s.ringsPlayed??=[]).push(n);beep('super.chi_pei.exhale');}
         if(age<820){const u=age/820;s.props.push({smokeRing:true,ring:n,x:a.x+d*(13+25*Math.min(1,u*2)),y:ground-73-14*Math.min(1,u*2),radius:3+5*Math.min(1,u*2),opacity:Math.min(1,age/80)*(1-u*u)});}
       }
     }
   }
   if(k==='super_can'){
     const picked=s.events.filter(e=>e.event==='can_pickup'&&e.at<=t);
     // Six detached props placed in two compact rows directly in front of the fighter.
     // Their bounding boxes must never influence the actor's rendering scale.
     if(f.index===1)a.pose=poseOf(a,'idle_base');
     for(let i=0;i<6;i++){
       // Stack bottom-up, but take the three upper cans before the supporting row.
       const appeared=starts[1]+i*55,pickup=picked[(i+3)%6];
       if(t>=appeared&&(!pickup||t<pickup.at+145)){
         const u=pickup?progress(t,pickup.at,pickup.at+145):0,packX=clamp(x+d*21,d>0?8:36,d>0?width-36:width-8),xx=packX+d*(i%3)*14,yy=ground-12-Math.floor(i/3)*24;
         s.props.push(prop(s,'beer_can',lerp(xx,x+d*25,u),lerp(yy,ground-36,u),{behind:false}));
       }
       if(t>=appeared&&!(s.cansPlayed||[]).includes(i)){(s.cansPlayed??=[]).push(i);beep('super.fao.can_appear');}
     }
     if(f.index>=28&&f.index<=31)a.x=x+d*(f.index%2?3:-3);
     if(f.index>=33){approach(33,46);for(const [i,j,height] of [[38,42,18],[42,45,38],[45,46,70]])if(f.index>=i&&f.index<j)a.y=ground-height*Math.sin(Math.PI*q(i,j));if(f.index>=46){a.x=lerp(melee,x,q(46,48));b.squash=f.index===46?.48:1;}}
   }
   if(k==='super_football'&&f.index>=1){
     // The football is one independently rendered object for the entire trick.
     // Straight shots; the return arcs vault above the hit point before descending.
     // Each segment begins exactly where its predecessor ends, including contact.
     const reach=Math.abs(bx-x),handX=x+d*Math.min(26,reach*.32),dropX=x+d*Math.min(21,reach*.27),kickX=x+d*Math.min(37,reach*.42);
     const idle=b.manifest.poses.idle_base,headHeight=clamp(idle.anchor[1]-idle.alpha_bounds[1]-10,54,78);
     const hand=[handX,ground-69],lower=[dropX,ground-42],floor=[dropX,ground-8],kick=[kickX,ground-64],head=[bx-d*8,ground-headHeight];
     const landing=[clamp(bx+d*32,8,width-8),ground-8],exit=[d>0?width+9:-9,ground-8];
     let ball=hand;
     const arc=(i,j,from,to,bend=0)=>{const u=q(i,j);return [lerp(from[0],to[0],u),lerp(from[1],to[1],u)+Math.sin(Math.PI*u)*bend];};
     if(f.index===1)ball=arc(1,2,hand,lower);
     else if(f.index===2)ball=lower;
     else if(f.index===3)ball=arc(3,4,lower,floor);
     else if(f.index===4)ball=arc(4,5,floor,kick);
     else if(f.index<=6)ball=arc(5,7,kick,head);
     else if(f.index<=8)ball=arc(7,9,head,floor,-72);
     else if(f.index===9)ball=arc(9,10,floor,kick);
     else if(f.index<=11)ball=arc(10,12,kick,head);
     else if(f.index<=13)ball=arc(12,14,head,floor,-80);
     else if(f.index<=16)ball=arc(14,17,floor,kick,-12);
     else if(f.index<=18)ball=arc(17,19,kick,head);
     else if(f.index===19)ball=arc(19,20,head,landing,-65);
     else {const u=progress(t,starts[20],s.total);ball=[lerp(landing[0],exit[0],u),landing[1]];}
     s.props.push(prop(s,'football',ball[0],ball[1]));
   }
   if(k==='super_chain'){
     // Pair the approved individual Sega poses with the real opposing fighter.
     // The link is a separately drawn arcade prop, so every matchup uses its own silhouette.
     const map=['idle_base','chain_hold','chain_lift','chain_step','chain_open','chain_reach','chain_pull','chain_pull','chain_return','chain_return','chain_return','chain_wear','chain_wear'];
     a.pose=poseOf(a,map[f.index]);approach(2,5);
     if(f.index>=5&&f.index<=7){
       if(f.index>=6)b.pose=poseOf(b,'hit_body');
       const necks={'10-sha-kal':[-9,-65],'11-ssy-klo':[-9,-65],'12-gan-don':[-3,-65],'13-gov-nyuk':[-11,-57],'14-su-ka':[-8,-67],'15-nar-kot':[-9,-65],'16-mu-dak':[8,-65],'17-de-bil':[8,-65],'18-kham-lo':[12,-64],'training-dummy':[0,-69]};
       const [nx,ny]=f.index===5?[-3,-67]:(necks[b.id]||[0,-65]);const mirror=b.manifest.source_facing===b.mirrorBasis?1:-1;
       const hx=a.x+d*(f.index===5?34:31),hy=ground-(f.index===5?65:53),cx=b.x+nx*mirror,cy=ground+ny;
       const u=f.index===5?q(5,6):1;
       s.props.push({line:true,chain:true,x:hx,y:hy,x2:lerp(hx,cx,u),y2:lerp(hy,cy,u),collar:u>.84?{x:cx,y:cy,dx:mirror,purple:f.index===7}:null});
     }
     // Build the tint during the cartoon chain contact; only exposed skin is recolored.
     if(f.index>=6&&f.index<=10)b.skinTint=f.index<=7?progress(t,starts[6],starts[8]):1-progress(t,starts[9],starts[11])*.2;
     if(f.index===8)b.pose=poseOf(b,'dizzy');
     if(f.index===9||f.index===10)b.pose=poseOf(b,'crouch');
     if(f.index>=11){relativeFall(b,d);b.skinTint=.8*(1-progress(t,starts[11],starts[12]));}
   }
   if(k==='super_digital_double'&&f.index>=6&&f.index<=28){
     const hit=s.events.filter(e=>e.attacker==='clone'&&e.at<=t).at(-1);let p=hit&&t-hit.at<180?hit.clone_pose:'idle_base';if(!b.manifest.poses[p]&&hit)p=b.manifest.animations[hit.attack_clip]?.frames[1]?.pose||'idle_base';
     s.clone={id:b.id,pose:poseOf(b,p),x:lerp(x+d*35,bx-d*39,q(6,9)),y:ground,facing:a.lockedFacing,mirrorBasis:a.lockedFacing,tint:'#29c8e3',opacity:f.index===28?1-q(28,29):Math.max(.15,q(6,8)),pixels:f.index===6||f.index===28};
   }
   if(k==='super_test_drive'&&f.index>=1&&f.index<=3){
     // Key stays at hip/face level, using the existing face-height key pose.
     a.pose=poseOf(a,f.index===1?'super_key_proud':'super_key_flash');
   }
   if(k==='super_test_drive'&&f.index>=6&&f.index<=12){
     const h=112;a.y=ground-h*(f.index===6?q(6,7):f.index<=8?1:f.index===9?1-q(9,10):0);a.grounded=a.y>=ground;
     const cX=f.index<8?lerp(d>0?-105:width+105,bx-d*58,q(6,8)):lerp(bx-d*58,d>0?width+105:-105,q(8,12));
     const bump=f.index>=9&&f.index<11?Math.sin(Math.PI*q(9,11))*9:0;
     s.props.push(prop(s,f.index===6?'fx_car_arrive':f.index===10?'fx_car_brake':f.index===12?'fx_car_disappear':'fx_car_speed',cX,ground-bump,{behind:true}));
     if(f.index>=8)b.x=clamp(bx+d*45*q(8,9),24,width-24);
   }
   for(const e of s.events){const elapsed=t-e.at;if(elapsed<0)continue;
     if(k!=='super_football'&&e.prop_projectile&&e.flight_duration_ms&&elapsed<e.flight_duration_ms){const u=elapsed/e.flight_duration_ms,low=k==='super_can';s.props.push(prop(s,e.prop_projectile,lerp(a.x+d*27,bx,u),lerp(ground-(low?48:63),ground-(low?43:68),u)-Math.sin(Math.PI*u)*(low?7:13),{rotation:low?u*300:k==='super_drunken_master'?u*360:0}));}
     if(e.steam_fx&&elapsed<e.steam_fx.total_ms){let n=0,r=elapsed;while(n<e.steam_fx.frames.length-1&&r>=e.steam_fx.durations_ms[n]){r-=e.steam_fx.durations_ms[n++]}s.props.push(prop(s,e.steam_fx.frames[n],bx-d*14,ground-(e.hit_region==='head'?68:e.hit_region==='low'?20:43)+6,{opacity:1-.35*elapsed/e.steam_fx.total_ms}));}

     if(k==='super_mug'&&e.event==='glass_shatter_fx'&&elapsed<350&&a.manifest.animations.fx_glass_shatter)s.props.push(prop(s,C.clipFrame(a.manifest.animations.fx_glass_shatter,elapsed,false).pose,bx,ground-65));
   }
   while(s.next<s.events.length&&s.events[s.next].at<=t){const e=s.events[s.next++];let sound=e.sound_id;
     if(k==='super_mug')sound=({prop_appear:'super.pu_fu.mug',pour_start:'super.pu_fu.mug',drink:'super.pu_fu.drink',cartoon_hit:'super.pu_fu.mug_hit',cartoon_final_hit_head:'super.pu_fu.mug_hit',glass_shatter_fx:'super.pu_fu.glass_break'})[e.event];
     if(k==='super_chain')sound=({chain_removed:'super.sega.chain_rattle',super_contact:'super.sega.chain_rattle',down:'hit.knockdown'})[e.event];
     if(k==='super_vlad'||k==='super_kick_flurry'){if(e.event==='cloth_tear')sound='super.vlad.cloth_tear';if(e.event==='transformed')sound='super.vlad.transform';}
     if(k==='super_can'&&e.event==='can_pickup')sound='super.fao.can_pickup';
     if(k==='super_bath_whisks'&&e.event==='whisk_arc')sound='super.bao.whisk_swing';
     if(k==='super_test_drive'){sound=({key_glow:'super.kao.alarm',key_activation_flash:'super.kao.key',car_pass_under_hero:'super.kao.car_horn',car_bump_and_pass:'super.kao.car_brake',car_exit:'super.kao.car_disappear'})[e.event]||sound;}
     if(k==='super_drunken_master'){sound=({smoke_inhale:'super.chi_pei.inhale',drunken_approach_start:'move.land.light'})[e.event]||sound;}
     
     if(sound)beep(sound);
     if(e.damage){const damage=Math.min(e.damage,b.hp);b.hp=training&&b===actors[1]?100:Math.max(options.immortal?1:0,b.hp-damage);s.hits++;s.lastHit=e;s.finalHit=s.hits===s.events.filter(z=>z.damage).length;if(s.finalHit||b.hp===0)drainOnFall(b);if(a===actors[0]){stats.damage+=damage;stats.combo=s.hits;stats.maxCombo=Math.max(stats.maxCombo,s.hits);stats.lastHit=clock;}}
   }
   if(k!=='super_chain'&&s.lastHit){if(s.finalHit&&t-s.lastHit.at>=100){relativeFall(b,d);b.x=clamp(b.x+d*(k==='super_test_drive'?0:15*progress(t,s.lastHit.at,s.lastHit.at+300)),24,width-24);}else if(t-s.lastHit.at<200){b.pose=poseOf(b,s.lastHit.hit_region==='low'?'hit_low':s.lastHit.hit_region==='head'||s.lastHit.hit_region==='high'?'hit_high':'hit_body');b.x=clamp(b.x+d*3,24,width-24);}}
   if(t>=s.total){a.y=ground;a.grounded=true;set(a,'idle');b.tint=null;b.skinTint=0;b.squash=1;b.y=ground;b.grounded=true;b.head=d>0?'right':'left';set(b,b.hp<=0?'grounded':'knockdown');if(b.hp<=0)endRound(a===actors[0]);special=null;}
 }

 function tick(dt=STEP){if(finished)return;clock+=dt;
  for(const a of actors){if(a.superReadyAt===null)continue;const left=a.superReadyAt-clock;a.energy=left<=1e-6?100:clamp(100*(1-left/SUPER_COOLDOWN_MS),0,100);}
  if(special){specialTick(dt)}else if(pair){let p=pair;p.t+=dt;p.sample=C.throwSample(p.plan,p.t);if(!p.impact&&p.t>=p.plan.duration*.69){p.impact=true;drainOnFall(p.b);beep('attack.throw.impact');{const priorHP=p.b.hp;p.b.hp=Math.max(options.immortal?1:0,p.b.hp-p.damage);if(p.a===actors[0]){stats.damage+=Math.min(p.damage,priorHP);stats.maxCombo=Math.max(1,stats.maxCombo)}}}
   if(p.sample.done){Object.assign(p.a,{x:p.sample.finalAttacker.x,y:ground,facing:p.sample.finalAttacker.facing});Object.assign(p.b,{x:p.sample.finalDefender.x,y:ground,facing:p.sample.finalDefender.facing,head:p.sample.finalDefender.head||null});set(p.a,'idle');set(p.b,p.b.hp<=0?'grounded':'get_up');if(p.b.hp<=0)endRound(p.a===actors[0]);pair=null;} }
  else{ai(actors[0],actors[1]);ai(actors[1],actors[0]);updateActor(actors[0],actors[1],dt);if(!pair)updateActor(actors[1],actors[0],dt);}
  if(ending&&clock>=ending.at&&!pair&&actors.every(a=>!SUPER_MOVES.includes(a.clip))){finished=true;onEnd(ending.won)}
 }
 function advance(ms){if(options.paused)return;acc+=Math.min(250,Math.max(0,ms))*options.speed;while(acc+1e-8>=STEP){acc-=STEP;tick();if(finished)break}}
 function step(){tick();}
 function force(which,move){if(training&&which===1)return false;const a=actors[which],b=actors[1-which];if(!moves.includes(move)||!a.manifest.animations[move]&&!jumpClips.has(move)&&move!=='throw')return false; if(pair||special||finished||ending)reset();const who=actors[which],op=actors[1-which];clear();set(who,'idle');set(op,'idle');who.velocity=op.velocity=0;who.grace=op.grace=0;who.y=op.y=ground;who.grounded=op.grounded=true;who.facing=face(who,op);if(move==='throw'||ATTACKS[move]||SUPER_MOVES.includes(move)){const d=sign(who.facing),idx=SUPER_MOVES.indexOf(move),gap=idx>=0?Math.min(testGap[idx],width-64):44;op.x=clamp(width/2+d*gap/2,24,width-24);who.x=clamp(width/2-d*gap/2,24,width-24)}if(['walk_forward','walk_backward','dash','crouch_idle','block_high','block_low'].includes(move)){if(move==='crouch_idle')who.pulse.down=clock+1600;else if(move.startsWith('block')){who.pulse.C=clock+1600;if(move==='block_low')who.pulse.down=clock+1600}else{who.pulse[move==='walk_backward'?(who.facing==='right'?'left':'right'):who.facing]=clock+1400;if(move==='dash')who.dashDirection=who.facing}return true}return start(who,move,true);}
 function snapshot(){return {clock,training,actors:actors.map((a,i)=>({shadow:i===1&&shadow,id:a.id,x:a.x,y:a.y,pose:a.pose,facing:a.facing,mirrorBasis:a.mirrorBasis,absolute:a.absolute,rotation:a.rotation,tint:a.tint,skinTint:a.skinTint||0,squash:a.squash,hp:a.hp,energy:a.energy,clip:a.clip,t:a.t,grounded:a.grounded,body:body(a),hitbox:ATTACKS[a.clip]&&!a.attackHit?hitBox(a,ATTACKS[a.clip]):null})),special:special?{attacker:actors.indexOf(special.a),key:special.k,elapsed:special.t,duration:special.total,hits:special.hits,frame:C.clipFrame(special.clip,special.t,false).index}:null,clone:special?.clone||null,pair:special?.paired|| (pair?{...pair.sample,attackerIndex:actors.indexOf(pair.a),attackerId:pair.a.id,defenderId:pair.b.id}:null),fx:fx&&clock-fx.t<(fx.duration||450)?{id:fx.actor.id,x:fx.travel?fx.fromX+(fx.x-fx.fromX)*Math.min(1,(clock-fx.t)/fx.duration):fx.x,y:fx.travel?fx.fromY+(fx.y-fx.fromY)*Math.min(1,(clock-fx.t)/fx.duration):fx.y,pose:fx.pose||C.clipFrame(fx.actor.manifest.animations[fx.clip||'fx_glass_shatter'],clock-fx.t,false).pose}:null,props:special?.props||[],stats:{...stats},options:{...options},finished}}
 return {reset,input,clear,advance,step,force,snapshot,options,fill:()=>{actors[0].superReadyAt=clock;actors[0].energy=100;return 100;},finishByTime:()=>{if(!ending&&!special&&!pair)endRound(actors[0].hp>=actors[1].hp)},moves};
}
g.DAO_COMBAT={create,moves,STEP};
})(typeof window!=='undefined'?window:globalThis);

