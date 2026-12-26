import Factory from "./vendor/espeak-ng.mjs";
import {Mp3Encoder} from "./vendor/lamejs.mjs";
import {processVoice,normalizeSettings,RATE} from "./engine.mjs";
let instance;
async function load(){
 if(!instance)instance=(async()=>{const parts=await Promise.all(Array.from({length:5},(_,i)=>fetch(new URL("./vendor/voice-data-"+String(i).padStart(2,"0")+".bin",import.meta.url)).then(r=>{if(!r.ok)throw Error("Файл голоса не загрузился");return r.arrayBuffer()})));
 const gzip=new Blob(parts),decoded=await new Response(gzip.stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
 const module=await Factory({getPreloadedPackage:()=>decoded,print:()=>{},printErr:()=>{}});
 return new module.eSpeakNGWorker();})().catch(e=>{instance=null;throw e});
 return instance;
}
self.onmessage=async({data})=>{
 try{
 if(data.type==="synth"){
  const s=normalizeSettings(data.settings),text=String(data.text).trim();if(!text||text.length>500)throw Error("Введите от 1 до 500 символов");
  const w=await load(),lang=s.language==="auto"?(/[А-Яа-яЁё]/.test(text)?"ru":"en"):s.language;
  if(w.set_voice((lang==="ru"?"ru":"en-us")+"+"+s.variant,"")!==0)throw Error("Голос недоступен");
  w.set_rate(Math.round(175*s.speed));w.set_pitch(Math.round(s.pitch));w.set_range(Math.round(s.range));w.set_volume(110);
  const chunks=[];let total=0;w.synthesize(text,(pcm)=>{if(pcm.length){chunks.push(pcm);total+=pcm.length;}return total>w.get_samplerate()*100;});
  let raw=new Float32Array(total),k=0;for(const c of chunks){for(const v of c)raw[k++]=v/32768;}
  let pcm=processVoice(raw,w.get_samplerate(),s);self.postMessage({type:"synth",pcm:pcm.buffer,lang,rate:RATE},[pcm.buffer]);
 }else if(data.type==="mp3"){
  const pcm=new Int16Array(data.pcm),enc=new Mp3Encoder(1,RATE,128),parts=[];for(let i=0;i<pcm.length;i+=1152){const b=enc.encodeBuffer(pcm.subarray(i,i+1152));if(b.length)parts.push(b);}const last=enc.flush();if(last.length)parts.push(last);
  const length=parts.reduce((n,p)=>n+p.length,0),out=new Uint8Array(length);let off=0;for(const p of parts){out.set(p,off);off+=p.length;}self.postMessage({type:"mp3",bytes:out.buffer},[out.buffer]);
 }
 }catch(e){self.postMessage({type:"error",message:e?.message||String(e)});}
};
