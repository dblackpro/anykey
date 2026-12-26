/* One-time title reveal: all audio is scheduled by the shared game mixer. */
(function(global){
'use strict';
function create({manifest,mixer,onEnter=()=>{},now=()=>performance.now()}){
 const duration=manifest.duration_seconds*1000,visual=manifest.visual,rate=manifest.sample_rate;
 const fadeMs=visual.fade_to_full_frame/rate*1000,c=manifest.continuous_title;
 const boundary=c.title_loop_start_frame/c.sample_rate,end=c.title_loop_end_frame_exclusive/c.sample_rate;
 let phase='idle',at=null,hiddenAt=null,finished=false,serial=0,triedGesture=false,independentVisual=false,attemptAt=null,audible=false;
 const elapsed=()=>at===null?0:Math.max(0,(hiddenAt??now())-at);
 function play(gesture,loopOnly=false){
  if(gesture)triedGesture=true;
  const token=++serial;if(!independentVisual||at===null)at=now();attemptAt=now();
  if(!mixer?.available){phase=finished?'done':'silent';return;}
  phase=finished?'music-pending':'attempting';
  mixer.titlePlay({boundary,end,offset:()=>loopOnly||finished?boundary:independentVisual?Math.min(boundary,elapsed()/1000):0}).then(ok=>{
   if(token!==serial)return;
   audible=!!ok;
   if(ok){phase=finished?'music':'playing';if(!independentVisual&&!finished)at=now();}
   else {phase=finished?'done':gesture||independentVisual?'silent':'blocked';if(gesture&&!independentVisual)at=now();}
  },()=>{if(token===serial){phase=finished?'done':gesture||independentVisual?'silent':'blocked';}});
 }
 function complete(){if(finished)return;finished=true;if(phase==='playing')phase='music';else if(phase!=='attempting')phase='done';}
 const self={
  begin(animateRegardlessOfAudio=false){if(phase!=='idle')return;independentVisual=animateRegardlessOfAudio;play(false);},
  visibility(hidden){if(hidden){if(hiddenAt===null)hiddenAt=now();}else if(hiddenAt!==null){if(at!==null)at+=now()-hiddenAt;hiddenAt=null;}},
  needsGesture(){return !finished&&!triedGesture&&['blocked','attempting','silent'].includes(phase);},
  activate(){if(self.needsGesture())play(true);},
  ensureSound(){if(self.needsGesture())self.activate();else if(finished&&phase==='done')play(true,true);},
  progress(){if(finished)return duration;if(!independentVisual&&['blocked','attempting'].includes(phase))return Math.min(elapsed(),fadeMs);return Math.min(elapsed(),duration);},
  requestEnter(){if(self.needsGesture()){self.activate();return;}if(finished)onEnter();},
  tick(){if(finished)return false;
   if(phase==='attempting'&&triedGesture&&now()-attemptAt>2200&&!independentVisual){++serial;mixer?.titleStop();phase='silent';at=now();}
   if((independentVisual||phase==='playing'||phase==='silent')&&elapsed()>=duration)complete();
   return true;
  },
  cancel(){++serial;finished=true;phase='done';audible=false;mixer?.titleStop();},
  returnTitle(){if(finished)play(true,true);},
  state(){return {phase,finished,progress:self.progress(),needsGesture:self.needsGesture(),audible};}
 };
 return self;
}
global.DAO_STARTUP={create};
if(typeof module!=='undefined'&&module.exports)module.exports={create};
})(typeof window!=='undefined'?window:globalThis);
