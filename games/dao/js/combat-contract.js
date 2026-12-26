// Generated from the canonical motion contract. Do not edit by hand.
(function(global){
// Canonical deterministic movement contract for the arcade character atlases.
// Coordinates are logical sprite pixels; x grows right, y grows down.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const lerp=(a,b,p)=>a+(b-a)*clamp(p,0,1);
const smooth=p=>{p=clamp(p,0,1);return p*p*(3-2*p)};
const opposite=f=>f==='right'?'left':'right';
function clipFrame(clip,time_ms,loop=clip.loop){
  if(!clip?.frames?.length) throw new Error('Empty animation');
  const duration=clip.frames.reduce((n,f)=>n+f.duration_ms,0);
  let t=loop?((time_ms%duration)+duration)%duration:clamp(time_ms,0,duration-0.001);
  for(let i=0;i<clip.frames.length;i++){ const f=clip.frames[i];if(t<f.duration_ms)return {...f,index:i,elapsed_ms:t,duration_total_ms:duration};t-=f.duration_ms; }
  throw new Error('Invalid animation duration');
}
function locomotionSample(profile,manifest,clipName,time_ms,facing='right'){
  const spec=profile.locomotion[clipName], clip=manifest.animations[clipName];
  if(!spec||!clip)throw new Error('Unsupported locomotion '+clipName);
  const t=Math.max(0,time_ms), cycles=t/spec.cycle_ms, phase=cycles%1;
  // Drop the two exaggerated split-stride flight drawings; six compact frames
  // keep both alternating contacts while retaining rapid cadence.
  const active=clipName==='dash'&&spec.compact_run&&clip.frames.length===8?{...clip,frames:clip.frames.filter((_,i)=>i!==3&&i!==7)}:clip;
  const authored=active.frames.reduce((n,f)=>n+f.duration_ms,0);
  const sign=(facing==='right'?1:-1)*(clipName==='walk_backward'?-1:1);
  return {x_offset:sign*spec.stride_logical*cycles,phase,pose:clipFrame(active,phase*authored,false).pose,
    contact_count:Math.floor(cycles*spec.contacts_per_cycle),speed:sign*spec.stride_logical*1000/spec.cycle_ms,facing};
}
function getPose(m,...names){for(const n of names)if(m.poses[n])return n;throw new Error('Missing required pose: '+names.join('/'));}
function jumpSample(profile,m,{clipName,time_ms,facing='right',startX=0,impactX=null,impactY=0,groundY=0}){
  const cfg=profile.jump,t=Math.max(0,time_ms),t0=cfg.takeoff_ms;
  const long=['jump_long','jump_long_punch','jump_long_kick','jump_back_kick'].includes(clipName);
  const rear=clipName==='jump_back_kick'||clipName==='rear_kick_after_landing';
  const airborneAttack=clipName.startsWith('jump_')&&/(punch|kick)$/.test(clipName)&&!rear;
  const standaloneRear=clipName==='rear_kick_after_landing';
  const land=standaloneRear?0:airborneAttack?cfg.air_attack_land_ms:cfg.cross_over_land_ms;
  const impact=standaloneRear?230:rear?cfg.rear_kick_impact_ms:airborneAttack?cfg.air_attack_impact_ms:null;
  const sign=facing==='right'?1:-1, peak=groundY-cfg.peak_height_logical;
  const targetX=impactX??(startX+sign*(long?cfg.long_travel_logical:0));
  const q=clamp((t-t0)/Math.max(1,(airborneAttack?impact:land)-t0),0,1);
  const airQ=clamp((t-t0)/Math.max(1,land-t0),0,1);
  let x=long||airborneAttack?lerp(startX,targetX,q):startX, y=groundY;
  if(!standaloneRear){
    if(airborneAttack){
      const apex=t0+(impact-t0)*.52;const iy=clamp(impactY,peak+1,groundY);
      if(t>=t0&&t<apex)y=lerp(groundY,peak,Math.sin(Math.PI/2*clamp((t-t0)/(apex-t0),0,1)));
      else if(t>=apex&&t<=impact)y=lerp(peak,iy,smooth((t-apex)/(impact-apex)));
      else if(t>impact&&t<land)y=lerp(iy,groundY,smooth((t-impact)/(land-impact)));
    }else y=groundY-cfg.peak_height_logical*Math.sin(Math.PI*airQ);
  }
  const grounded=t<t0||t>=land||standaloneRear;
  const crouch=getPose(m,'crouch_half','crouch','jump_short_takeoff');
  const up=getPose(m,'jump_short_takeoff','jump_tuck'),tuck=getPose(m,'jump_short_apex','jump_tuck'),down=getPose(m,'jump_short_descend','jump_tuck');
  const idle=getPose(m,'idle_base','idle_breathe');
  let pose=idle;
  if(standaloneRear||rear&&t>=land){
    if(t<land+100)pose=crouch;
    else if(t<impact)pose=getPose(m,'back_kick_windup');
    else if(t<impact+150)pose=getPose(m,'back_kick_extend');
    else if(t<impact+290)pose=getPose(m,'back_kick_retract','back_kick_windup');
  }else if(t<t0)pose=crouch;
  else if(airborneAttack&&t>=impact&&t<impact+140)pose=getPose(m,clipName.endsWith('punch')?'air_punch':'air_kick');
  else if(t>=land)pose=t<land+150?getPose(m,'jump_short_land','crouch_half','crouch'):idle;
  else if(long&&t>=t0+130&&(!airborneAttack||t<impact-80)){
    const flips=m.animations[clipName].frames.map(f=>f.pose).filter(p=>p.startsWith('flip_'));
    const end=airborneAttack?impact-80:land-150;
    const spinQ=clamp((t-t0-130)/Math.max(1,end-t0-130),0,1);
    pose=spinQ<1&&flips.length?flips[Math.min(flips.length-1,Math.floor(spinQ*flips.length))]:down;
  }else pose=airQ<.18?up:airQ<.65?tuck:down;
  const correction=m.flip_pose_overrides?.[pose];const mirrorBasis=correction?.basis==='opposite'?opposite(facing):facing;if(correction)pose=getPose(m,correction.pose);
  return {x,y,pose,grounded,hit:impact!==null&&t>=impact&&t<impact+140&&(!rear||grounded),facing,mirrorBasis,rotation:0,land_ms:land,impact_ms:impact};
}
function createThrowPlan({attacker,defender,attackerX,defenderX,groundY=0,arenaMin=0,arenaMax=320,knockout=false,pairedManifest}){
  if(attacker.id===defender.id)throw new Error('Roles cannot share the same fighter');
  const side=attackerX<=defenderX?'left':'right',sign=side==='left'?1:-1,facing=sign===1?'right':'left';
  const pair=pairedManifest?.pairs?.find(p=>p.attacker_id===attacker.id&&p.defender_id===defender.id)||null;
  // A pair anchor stays fixed. Clamp the shared center, not individual actors, to preserve relative positions.
  const center=clamp((attackerX+defenderX)/2,arenaMin+80,arenaMax-80);
  const mirror=pair?pair.initial_attacker_side!==side:false;
  const pairedClip=pair?.animations[knockout?'hip_throw_ko':'hip_throw'];
  const duration=pairedClip?pairedClip.frames.reduce((n,f)=>n+f.duration_ms,0):knockout?1510:1380;
  const plan={attacker,defender,side,sign,facing,center,groundY,knockout,pair,pairedClip,mirror,duration,attackerX,defenderX};
  // Canonical separate-role landing: attacker stays on original side of center relative to
  // attack direction; defender crosses the pivot and lies with head toward attacker.
  plan.finalAttackerX=center+sign*20;plan.finalDefenderX=center-sign*40;
  plan.gripAttackerX=center-sign*26;plan.gripDefenderX=center+sign*25;
  if(pair?.layout){
    const grip=pair.layout.initial;if(grip){plan.gripAttackerX=center+(mirror?-1:1)*grip.attacker_x;plan.gripDefenderX=center+(mirror?-1:1)*grip.defender_x;}
    const l=knockout?pair.layout.ko_final:pair.layout.final;
    if(l){plan.finalAttackerX=center+(mirror?-1:1)*l.attacker_x;plan.finalDefenderX=center+(mirror?-1:1)*l.defender_x;}
  }
  return plan;
}
function throwSample(plan,time_ms){
  const t=clamp(time_ms,0,plan.duration),s=plan.sign,ground=plan.groundY,face=plan.facing;
  const landingHead=s===1?'right':'left',fall=getPose(plan.defender.manifest,'knocked_down_head_'+landingHead);
  const finalA={x:plan.finalAttackerX,y:ground,pose:getPose(plan.attacker.manifest,'idle_base','idle_breathe'),facing:opposite(face),mirrorBasis:opposite(face),rotation:0,layer:1};
  const finalD={x:plan.finalDefenderX,y:ground,pose:plan.knockout?fall:getPose(plan.defender.manifest,'idle_base','idle_breathe'),facing:face,mirrorBasis:face,absolute:plan.knockout,rotation:0,layer:0,head:landingHead};
  if(plan.pair&&plan.pairedClip){
    const frame=clipFrame(plan.pairedClip,t,false),pose=plan.pair.poses[frame.pose];
    return {mode:'paired',atlas:plan.pair.atlas,pose:frame.pose,frame:pose,mirror:plan.mirror,
      x:plan.center,y:ground,hideIndividuals:true,done:t>=plan.duration,finalAttacker:finalA,finalDefender:finalD};
  }
  const pivot=plan.center+s*20,gripX=pivot+s*34,landX=plan.finalDefenderX;
  const a=plan.attacker.manifest,d=plan.defender.manifest;
  let A={x:pivot,y:ground,pose:getPose(a,'grab_reach'),facing:face,mirrorBasis:face,rotation:0,layer:1};
  let D={x:gripX,y:ground,pose:getPose(d,'hit_recoil','dizzy','idle_base'),facing:opposite(face),mirrorBasis:opposite(face),rotation:0,layer:0};
  const basisFor=pose=>a.animations.throw.role_pose_basis?.[pose]==='opposite'?opposite(face):face;
  let phase='grip';
  if(t<170){A.x=lerp(plan.attackerX,pivot,smooth(t/170));D.x=lerp(plan.defenderX,gripX,smooth(t/170));}
  else if(t<440){phase='turn_load';A.pose=getPose(a,'throw_turn');A.facing=opposite(face);A.mirrorBasis=basisFor(A.pose);D.x=gripX-s*lerp(0,6,(t-170)/270);}
  else if(t<860){
    phase='over_hip';A.pose=getPose(a,'throw_over');A.facing=opposite(face);A.mirrorBasis=basisFor(A.pose);
    const q=clamp((t-440)/420,0,1);D.x=lerp(gripX-s*6,landX,q);D.y=ground-55*Math.sin(Math.PI*q);
    D.pose=getPose(d,'jump_tuck','jump_short_apex','hit_air');
    // A single mirrored visual tumble around the opaque sprite center; no independent flip of one paired atlas.
    D.rotation=-s*270*smooth(q);D.pivot='opaque_center';
  }else if(t<1160||plan.knockout){phase='landing';A=finalA;D={...finalD,pose:fall,absolute:true};}
  else {phase='recover';A=finalA;const dt=t-1160;const get={frames:d.animations.get_up.frames.filter(f=>!f.pose.includes('knocked_down')),loop:false};D={...finalD,pose:clipFrame(get,dt/220*get.frames.reduce((n,f)=>n+f.duration_ms,0),false).pose,absolute:false};}
  if(t>=plan.duration){A=finalA;D=finalD;}
  return {mode:'individual',phase,attacker:A,defender:D,done:t>=plan.duration,finalAttacker:finalA,finalDefender:finalD,hideIndividuals:false};
}

global.DAO_CONTRACT={clipFrame,locomotionSample,jumpSample,createThrowPlan,throwSample};
})(typeof window!=='undefined'?window:globalThis);
