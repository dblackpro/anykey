/* One-time cold-start reveal, continuous offline intro + first title-music loop. */
(function(global){
'use strict';
function create({asset,manifest,volume=()=>1,musicVolume=()=>1,onEnter=()=>{},now=()=>performance.now(),makeAudio=typeof global.Audio==='function'?(src)=>new global.Audio(src):null}){
 const duration=manifest.duration_seconds*1000,visual=manifest.visual,sampleRate=manifest.sample_rate;
 const fadeMs=visual.fade_to_full_frame/sampleRate*1000;
 const boundary=manifest.continuous_title.title_loop_start_frame/manifest.continuous_title.sample_rate;
 let hiddenAt=null;let audio=null,phase='idle',at=null,attemptAt=null,finished=false,serial=0,triedGesture=false,wasIncomplete=true,independentVisual=false;
 const elapsed=(start,t=now())=>start===null?0:Math.max(0,t-start);
 const clamp=v=>Math.max(0,Math.min(1,v));
 const setVolume=v=>{audio.muted=clamp(v)===0;audio.volume=clamp(v);};
 function ensureAudio(){
   if(audio||!makeAudio)return audio;
   audio=makeAudio(asset);audio.preload='auto';audio.loop=false;
   audio.addEventListener?.('ended',()=>{if(phase==='music')playMusic();else if(phase==='playing')finishIntro();});
   return audio;
 }
 function playMusic(){
   if(!makeAudio)return;
   try{ensureAudio();setVolume(musicVolume());audio.currentTime=boundary;phase='music';
    const token=++serial;Promise.resolve(audio.play()).catch(()=>{if(token===serial)phase='done'});}catch{phase='done'}
 }
 function finishIntro(){
   if(finished)return;
   finished=true;
   // The next sample in the SAME WAV already belongs to the title loop.
   if(phase==='playing'&&audio&&!audio.ended){setVolume(musicVolume());phase='music';}
   else {phase='done';if(triedGesture)playMusic();}
 }
 function attempt(gesture){
   if(gesture)triedGesture=true;
   if(!independentVisual||at===null)at=now();attemptAt=now();
   if(!makeAudio){phase='silent';return;}
   const token=++serial;
   try{
     ensureAudio();setVolume(volume());if(independentVisual&&gesture){try{audio.currentTime=Math.min(duration-1,elapsed(at))/1000;}catch{}}phase='attempting';
     Promise.resolve(audio.play()).then(()=>{
       if(token!==serial)return;if(finished){audio.pause();return;}
       phase='playing';if(!independentVisual)at=now();else try{audio.currentTime=Math.min(duration-1,elapsed(at))/1000;}catch{}
     },()=>{
       if(token!==serial||finished)return;
       // First blocked autoplay waits for activation; a second denial runs silent.
       phase=gesture||independentVisual?'silent':'blocked';if(gesture&&!independentVisual)at=now();
     });
   }catch{if(token===serial){phase=gesture||independentVisual?'silent':'blocked';if(gesture&&!independentVisual)at=now()}}
 }
 const self={
   begin(animateRegardlessOfAudio=false){if(phase!=='idle')return;independentVisual=animateRegardlessOfAudio;attempt(false);},
   updateVolume(){if(audio)setVolume(phase==='music'?musicVolume():volume());},
   visibility(hidden){if(!audio)return;if(hidden){hiddenAt=now();audio.pause();}else if(hiddenAt!==null){if(at!==null)at+=now()-hiddenAt;hiddenAt=null;if(phase==='playing'||phase==='music')Promise.resolve(audio.play()).catch(()=>{});}},
   needsGesture(){return !finished&&!triedGesture&&(phase==='blocked'||phase==='attempting'||independentVisual&&phase==='silent')},
   activate(){if(self.needsGesture())attempt(true);},
   progress(){
     if(finished)return duration;
     const e=elapsed(at);
     if(!independentVisual&&(phase==='blocked'||phase==='attempting'))return Math.min(e,fadeMs);
     return Math.min(e,duration);
   },
   // One initial activation lights the title; START is available once its intro appears.
   requestEnter(){if(self.needsGesture()){self.activate();return}if(finished)onEnter();},
   tick(){
     if(finished)return false;
     if(phase==='attempting'&&triedGesture&&elapsed(attemptAt)>2200){serial++;phase='silent';if(!independentVisual)at=now()}
     if((independentVisual||phase==='playing'||phase==='silent')&&elapsed(at)>=duration)finishIntro();
     const redraw=wasIncomplete||!finished;wasIncomplete=!finished;return redraw;
   },
   cancel(){serial++;finished=true;phase='done';audio?.pause();},
   returnTitle(){if(finished)playMusic()},
   state(){return {phase,finished,progress:self.progress(),needsGesture:self.needsGesture()}}
 };
 return self;
}
global.DAO_STARTUP={create};
if(typeof module!=='undefined'&&module.exports)module.exports={create};
})(typeof window!=='undefined'?window:globalThis);

