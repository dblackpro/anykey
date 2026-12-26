/* Playback of the project's original pre-rendered audio bank. No composition at runtime. */
(function(global){
'use strict';
const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v)),mod=(v,n)=>((v%n)+n)%n;
const STARTUP='startup.title',STARTUP_PATH='audio/startup/startup.wav',TITLE_CONTINUOUS='startup.continuous';
const UI={title:'ui-title',menu:'ui-main-menu',hero:'ui-fighter-select',enemy:'ui-enemy-select',arena:'ui-arena-select',difficulty:'ui-main-menu',map:'ui-campaign-map',opponent:'ui-campaign-map',versus:'ui-versus',loading:'ui-loading',victory:'ui-victory',defeat:'ui-defeat',campaignWin:'ui-campaign-victory',credits:'ui-campaign-victory'};
const manifests=['audio/music/manifest.json','audio/music/ui/manifest.json','audio/sfx/manifest.json','audio/voice/manifest.json','audio/matchups/manifest.json','audio/matchups/cues.json'];
const AMBIENT={0:'ambience.wind.loop',4:'ambience.wind.loop',7:'ambience.rain.loop',8:'ambience.wind.loop',10:'ambience.factory.loop',15:'ambience.river.loop'};
const USED_SFX=['ui.cursor','ui.confirm','ui.back','ui.denied','ui.toggle','ui.slider','round.ready','round.fight','round.countdown','round.time_up','round.victory','round.defeat','round.pause','round.resume','attack.punch.light.whiff','attack.punch.heavy.whiff','attack.kick.whiff'];
const USED_VOICE=['announcer.round_one','announcer.round_two','announcer.round_three','announcer.ready','announcer.fight','announcer.time_out','announcer.champion','announcer.game_over'];
function catalog(arena,ui,sfx,voice,matchups={entries:[]},cues={entries:[]}){const m={};for(const [folder,items,bus] of [['audio/music/',arena.entries,'music'],['audio/music/ui/',ui.entries,'music'],['audio/sfx/',sfx.effects,'sfx'],['audio/voice/',voice.entries,'voice']])for(const x of items){m[x.id]={...x,url:folder+(x.path||x.file),bus:x.category==='ambience'?'ambience':bus,loop:x.loop??(folder==='audio/music/')};}
for(const actor of Object.keys(m).filter(id=>/^name[.]0[1-9]-/.test(id)))for(const prefix of ['boo-khoy.','special.en.']){
 const id=prefix+actor.slice(5);
 m[id]={id,url:'audio/voice/'+id+'.mp3',bus:'voice',loop:false,gain_db:-4};
}
for(const x of matchups.entries)m['matchup.'+x.id]={...x,id:'matchup.'+x.id,url:'audio/matchups/'+x.file,bus:'voice',loop:false};
m[STARTUP]={id:STARTUP,url:STARTUP_PATH,bus:'voice',loop:false,duration_seconds:3.244979};m[TITLE_CONTINUOUS]={id:TITLE_CONTINUOUS,url:'audio/startup/startup-with-title.wav',bus:'voice',loop:false};for(const x of cues.entries)m[x.id]={...x,url:'audio/matchups/'+x.file};return m}
function usedPaths(m){return Object.values(m).filter(x=>x.bus==='music'||x.id===STARTUP||USED_SFX.includes(x.id)||/^(attack\.|block\.|hit\.|move\.|super\.|round\.ko$)/.test(x.id)||USED_VOICE.includes(x.id)||x.id.startsWith('boo-khoy.')||x.id.startsWith('special.')||x.id.startsWith('name.')||x.id.startsWith('winner.')||x.id.startsWith('matchup.')||['match.versus.rise','announcer.round_two','announcer.round_three'].includes(x.id)).map(x=>x.url)}
function duration(x){return x.duration_seconds??(x.duration_ms||0)/1000}
function create(meta,loadBytes,options={}){
 const C=options.AudioContext||global.AudioContext||global.webkitAudioContext, trace=[],buffers=new Map();let ctx=null,master,buses={},unlocked=false,unlockTask=null,paused=false,hidden=false;
 let titleNodes=[],titleGeneration=0,titleMusicAt=Infinity,titleStartedAt=0,titleOffset=0;
 let desire={music:null,ambient:null},tracks={music:null,ambient:null},tokens={music:0,ambient:0},voice=null,voiceToken=0,sceneToken=0,fxs=new Set(),startupDone=false,starting=false;
 const levels={master:.8,music:.7,sounds:.8},log=(kind,id,extra={})=>{trace.push({kind,id,...extra});if(trace.length>300)trace.shift()};
 const time=()=>ctx?.currentTime||0;
 function setGain(node,value,seconds=.045){if(!node)return;const p=node.gain,t=time();p.cancelScheduledValues(t);p.setTargetAtTime(value,t,seconds)}
 function mix(){setGain(master,levels.master*.8);setGain(buses.music,levels.music*.62*(voice ? .39 : 1));setGain(buses.sfx,levels.sounds*.66);setGain(buses.ambience,levels.sounds*.21);setGain(buses.voice,levels.sounds*.89);}
 function duck(on){setGain(buses.music,levels.music*.62*(on ? .39 : 1),.035)}
 function volume(v){for(const k of Object.keys(levels))if(Number.isFinite(v[k]))levels[k]=clamp(v[k]);mix();log('volume',null,{...levels})}
 function build(){ctx=new C();master=ctx.createGain();master.gain.value=0;const limiter=ctx.createDynamicsCompressor();limiter.threshold.value=-7;limiter.knee.value=6;limiter.ratio.value=8;limiter.attack.value=.003;limiter.release.value=.15;master.connect(limiter);limiter.connect(ctx.destination);
 for(const bus of ['music','sfx','ambience','voice']){const g=ctx.createGain();g.gain.value=0;g.connect(master);buses[bus]=g;}mix();}
 function buffer(id){if(!meta[id])return Promise.reject(Error('Unknown audio ID '+id));if(!ctx)return Promise.reject(Error('Audio context unavailable'));if(!buffers.has(id)){const p=Promise.resolve(loadBytes(meta[id].url)).then(bytes=>ctx.decodeAudioData(bytes.slice(0))).catch(e=>{buffers.delete(id);throw e});buffers.set(id,p)}return buffers.get(id)}
 function preload(ids){if(!unlocked)return;for(const id of ids)if(meta[id])buffer(id).catch(e=>log('decode-error',id,{error:String(e)}))}
 const stopNode=(node,fade=0)=>{if(!node?.source)return;const source=node.source;source.onended=null;try{if(fade){node.gain.gain.cancelScheduledValues(time());node.gain.gain.setTargetAtTime(0,time(),Math.max(.005,fade/4));source.stop(time()+fade)}else source.stop()}catch{}node.source=null;node.resolve?.(false);};
 function position(t){if(!t)return 0;let v=t.offset+(t.source?Math.max(0,time()-t.started):0);if(t.loop&&t.duration>0)v=mod(v,t.duration);return Math.min(v,t.duration||v)}
 function stopTrack(kind,keep=false){++tokens[kind];const t=tracks[kind];if(t){t.offset=keep?position(t):0;stopNode(t,.07);t.pending=false;if(!keep)tracks[kind]=null;}}
 function launch(kind){const id=desire[kind];if(!id||!meta[id]||!unlocked||paused||hidden||starting)return;
 let t=tracks[kind];if(t?.id===id&&(t.source||t.ended||t.pending))return;
 if(!t||t.id!==id)t=tracks[kind]={id,offset:0,started:0,duration:duration(meta[id]),loop:!!meta[id].loop,source:null,ended:false};
 const token=++tokens[kind];t.pending=true;buffer(id).then(b=>{if(token!==tokens[kind]||desire[kind]!==id)return;t.pending=false;if(paused||hidden||starting)return;const x=ctx.createBufferSource(),g=ctx.createGain();x.buffer=b;x.loop=t.loop;if(x.loop){x.loopStart=(meta[id].loop_start_frame||0)/(meta[id].sample_rate||b.sampleRate);x.loopEnd=(meta[id].loop_end_frame_exclusive||0)/(meta[id].sample_rate||b.sampleRate)||b.duration}t.duration=b.duration;
 const offset=t.loop?mod(t.offset,b.duration):Math.min(t.offset,b.duration);if(!x.loop&&offset>=b.duration){t.ended=true;return;}g.gain.value=0;x.connect(g);g.connect(buses[kind==='music'?'music':'ambience']);x.onended=()=>{if(t.source===x){t.source=null;t.ended=true;t.offset=t.duration;log('ended',id)}};t.source=x;t.gain=g;t.offset=offset;t.started=time();x.start(0,offset);setGain(g,Math.pow(10,(meta[id].gain_db||0)/20),.025);log('play',id,{bus:kind,offset,loop:x.loop});}).catch(e=>{if(token===tokens[kind])t.pending=false;log('decode-error',id,{error:String(e)})})}
 function track(kind,id,restart=false){if(id===desire[kind]&&!restart){if(!tracks[kind]?.source&&!tracks[kind]?.ended)launch(kind);return;}stopTrack(kind);desire[kind]=id||null;log('route',id,{bus:kind});launch(kind)}
 // The intro and its following loop share one PCM buffer and the common mixer.
 // Schedule both on the same AudioContext clock: no gap, no HTMLMediaElement volume.
 function titleStop(){titleGeneration++;for(const node of titleNodes)stopNode(node);titleNodes=[];titleMusicAt=Infinity;}
 async function titlePlay({boundary,end,offset=()=>0}){
  titleStop();const mark=titleGeneration;
  try{
   if(!await unlock(false)||mark!==titleGeneration)return false;
   const b=await buffer(TITLE_CONTINUOUS);if(mark!==titleGeneration||hidden)return false;
   const split=clamp(boundary,0,b.duration),last=clamp(end,split,b.duration);
   if(last<=split)return false;
   const pos=clamp(typeof offset==='function'?offset():offset,0,split),at=time()+.015;
   titleStartedAt=at;titleOffset=pos;titleMusicAt=at+split-pos;
   function node(bus,loop,when,from,duration){
    const source=ctx.createBufferSource(),gain=ctx.createGain();source.buffer=b;source.loop=loop;
    if(loop){source.loopStart=split;source.loopEnd=last;}
    gain.gain.value=1;source.connect(gain);gain.connect(buses[bus]);const n={source,gain};titleNodes.push(n);
    source.onended=()=>{n.source=null;};
    if(loop)source.start(when,from);else source.start(when,from,duration);
   }
   if(pos<split){node('voice',false,at,pos,split-pos);log('play',STARTUP,{bus:'voice',offset:pos});}
   node('music',true,titleMusicAt,split);log('play','ui-title',{bus:'music',loop:true,offset:split,scheduledAt:titleMusicAt});
   return true;
  }catch(e){if(mark===titleGeneration){titleStop();log('decode-error',TITLE_CONTINUOUS,{error:String(e)});}return false;}
 }
 function titlePosition(){return titleNodes.length?Math.max(titleOffset,time()-titleStartedAt+titleOffset):null;}
 function stopVoice(){++voiceToken;stopNode(voice,.025);voice=null;duck(false)}
 function stopEffects(){for(const f of fxs)stopNode(f,.03);fxs.clear()}
 function play(id,{type=null,guard=sceneToken,allowPaused=false,onStart=null}={}){
  if(!meta[id])return Promise.resolve(false);const isVoice=(type||meta[id].bus)==='voice';log('cue',id,{bus:isVoice?'voice':meta[id].bus});
  if(!unlocked||hidden||(!allowPaused&&paused))return Promise.resolve(false);
  const mark=isVoice?++voiceToken:0;if(isVoice){stopNode(voice,.025);voice=null;duck(false);}
  return buffer(id).then(b=>{if(guard!==sceneToken||(isVoice&&mark!==voiceToken)||hidden||(!allowPaused&&paused))return false;
   const source=ctx.createBufferSource(),gain=ctx.createGain(),bus=isVoice?'voice':(meta[id].bus==='ambience'?'ambience':'sfx');source.buffer=b;gain.gain.value=Math.pow(10,(meta[id].gain_db||0)/20);source.connect(gain);gain.connect(buses[bus]);const n={source,gain,id};
   if(isVoice){voice=n;duck(true)}else fxs.add(n);
   return new Promise(resolve=>{n.resolve=resolve;source.onended=()=>{if(isVoice&&voice===n){voice=null;duck(false)}else fxs.delete(n);resolve(true)};source.start();onStart?.();log('play',id,{bus,loop:false})})
  }).catch(e=>{log('decode-error',id,{error:String(e)});return false})
 }
 function scene(){sceneToken++;starting=false;stopVoice();stopEffects();return sceneToken}
 function pause(){if(paused)return;paused=true;starting=false;stopTrack('music',true);stopTrack('ambient',true);stopVoice();stopEffects();log('pause',desire.music)}
 function resume(){if(!paused)return;paused=false;launch('music');launch('ambient');log('resume',desire.music)}
 function stopStartup(){if(!starting)return;starting=false;stopVoice();launch('music');launch('ambient')}
 function unlock(onTitle=false){if(unlocked)return Promise.resolve(true);if(!C)return Promise.resolve(false);if(unlockTask){if(ctx?.state!=='running')ctx.resume().catch(()=>{});return unlockTask;}
 try{if(!ctx)build();unlockTask=Promise.resolve(ctx.resume()).then(async()=>{if(ctx.state!=='running')return false;unlocked=true;log('unlock',null);preload(USED_SFX.concat(USED_VOICE,Object.keys(meta).filter(id=>id.startsWith('super.'))));if(onTitle&&!startupDone&&desire.music===UI.title){startupDone=true;starting=true;const g=sceneToken;preload([UI.title]);play(STARTUP,{guard:g}).then(()=>{if(starting&&sceneToken===g){starting=false;launch('music')}});}else{launch('music');launch('ambient')}return true}).catch(e=>{log('unlock-error',null,{error:String(e)});return false}).finally(()=>unlockTask=null);return unlockTask}catch(e){log('unlock-error',null,{error:String(e)});return Promise.resolve(false)}
 }
 async function visibility(h){hidden=h;if(!unlocked||!ctx)return;if(h){try{await ctx.suspend()}catch{}}else{try{await ctx.resume()}catch{};launch('music');launch('ambient')}}
 const engine={catalog:meta,prepare:ids=>unlocked?Promise.all(ids.filter(id=>meta[id]).map(id=>buffer(id).catch(e=>{log('decode-error',id,{error:String(e)});return null}))):Promise.resolve([]),trace:()=>trace.slice(),status:()=>({unlocked,starting,paused,music:titleNodes.length?'ui-title':desire.music,ambient:desire.ambient,musicPosition:titleNodes.length?Math.max(0,time()-titleMusicAt):position(tracks.music),musicPlaying:titleNodes.length?time()>=titleMusicAt:!!tracks.music?.source,levels:{...levels}}),available:!!C,titlePlay,titleStop,titlePosition,volume,preload,unlock,visibility,scene,pause,resume,stopStartup,track,play,position:()=>position(tracks.music),token:()=>sceneToken};
 return engine
}
global.DAO_AUDIO={create,catalog,usedPaths,manifests,UI,AMBIENT,USED_SFX,USED_VOICE,STARTUP,STARTUP_PATH,TITLE_CONTINUOUS};
})(typeof window==='undefined'?globalThis:window);
