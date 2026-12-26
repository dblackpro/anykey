import {RATE,defaults,controls,presets,normalizeSettings,wavBytes,snapshot,readPreset,CPU} from "./engine.mjs";
const $=id=>document.getElementById(id);
let settings={...defaults},pcm=null,worker=null,active=false,audio=null,url=null,saved={},audioCtx=null,source=null,playing=false;
const key="anykey-rech8-presets-v1";
const canvas=$("wave"),ctx=canvas.getContext("2d");
const bindings=new Map();
function state(message){$("status").textContent=message;}
function invalidate(){if(pcm){pcm=null;stop();draw();$("duration").textContent="00.00 s";}buttons();if(!active)state("ГОТОВ К РАБОТЕ");}
function buttons(){$("synth").disabled=active;$("synth").classList.toggle("busy",active);for(const id of ["play","wav","mp3"])$(id).disabled=active||!pcm;$("stop").disabled=!playing&&(!audio||audio.paused);$("reset").disabled=active;for(const id of ["phrase","preset","language","variant","load","saved","savePreset","removePreset"])if(id!=="removePreset")$(id).disabled=active;$("removePreset").disabled=active||!$("saved").value;for(const {input} of bindings.values())input.disabled=active;}
function display(key){const {input,output,dial,spec}=bindings.get(key);let [, ,lo,hi,step,unit,dec]=spec;let value=settings[key];input.value=value;let part=(value-lo)/(hi-lo);if(key==="period")part=1-part;dial.style.setProperty("--angle",(part*270)+"deg");dial.style.setProperty("--rotate",(-135+part*270)+"deg");output.value=key==="period"?(CPU/value/1000).toFixed(1)+" kHz":Number(value).toFixed(dec)+(unit?" "+unit:"");input.setAttribute("aria-valuetext",output.value);}
function apply(s,which="custom"){settings=normalizeSettings(s);$("language").value=settings.language;$("variant").value=settings.variant;$("preset").value=which;for(const k of bindings.keys())display(k);invalidate();}
for(const spec of controls){const [k,label,lo,hi,step]=spec;const box=document.createElement("div");box.className="knob";const l=document.createElement("label");l.className="knob-label";l.htmlFor="knob-"+k;l.textContent=label;const dial=document.createElement("div");dial.className="knob-dial";const marker=document.createElement("span");marker.className="knob-indicator";const input=document.createElement("input");input.type="range";input.id=l.htmlFor;input.min=lo;input.max=hi;input.step=step;if(k==="period")input.dir="rtl";input.setAttribute("aria-label",label);dial.append(marker,input);const out=document.createElement("output");out.htmlFor=input.id;box.append(l,dial,out);$("knobs").append(box);bindings.set(k,{input,output:out,dial,spec});input.addEventListener("input",()=>{settings[k]=Number(input.value);$("preset").value="custom";display(k);invalidate()});display(k);}
function draw(){
 const w=canvas.width,h=canvas.height;ctx.fillStyle="#0b1420";ctx.fillRect(0,0,w,h);ctx.strokeStyle="#233849";ctx.lineWidth=1;for(let i=0;i<w;i+=40){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,h);ctx.stroke()}for(let j=0;j<h;j+=14){ctx.beginPath();ctx.moveTo(0,j);ctx.lineTo(w,j);ctx.stroke()}ctx.strokeStyle="#75e4f2";ctx.lineWidth=2;ctx.beginPath();
 if(!pcm){ctx.moveTo(0,h/2);ctx.lineTo(w,h/2);}else{for(let x=0;x<w;x++){let a=Math.floor(x*pcm.length/w),b=Math.max(a+1,Math.floor((x+1)*pcm.length/w)),lo=0,hi=0;for(let i=a;i<b&&i<pcm.length;i++){lo=Math.min(lo,pcm[i]);hi=Math.max(hi,pcm[i]);}ctx.moveTo(x,h/2-lo/32768*h*.47);ctx.lineTo(x,h/2-hi/32768*h*.47);}}
 ctx.stroke();
}
function stop(){if(source){source.onended=null;try{source.stop()}catch{}source=null;}playing=false;if(audio){audio.pause();audio.currentTime=0;}buttons();}
function unlock(){try{const AC=window.AudioContext||window.webkitAudioContext;if(AC&&!audioCtx)audioCtx=new AC();if(audioCtx?.state==="suspended")audioCtx.resume().catch(()=>{});}catch{}}
function setupAudio(){if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(new Blob([wavBytes(pcm)],{type:"audio/wav"}));audio=new Audio(url);audio.addEventListener("ended",()=>{buttons();state("ГОТОВО")});audio.addEventListener("pause",buttons);audio.addEventListener("play",buttons);}
async function play(){if(!audio||!pcm)return;stop();unlock();try{if(audioCtx&&audioCtx.state==="running"){const b=audioCtx.createBuffer(1,pcm.length,RATE),f=b.getChannelData(0);for(let i=0;i<pcm.length;i++)f[i]=pcm[i]/32768;source=audioCtx.createBufferSource();source.buffer=b;source.connect(audioCtx.destination);playing=true;source.onended=()=>{playing=false;source=null;state("ГОТОВО");buttons()};source.start()}else{audio.currentTime=0;await audio.play();}state("ВОСПРОИЗВЕДЕНИЕ");buttons();}catch(e){state("НАЖМИТЕ PLAY");buttons();}}
function getWorker(){if(!worker){worker=new Worker("./voice-worker.mjs",{type:"module"});worker.onerror=()=>{active=false;worker.terminate();worker=null;state("ОШИБКА ДВИЖКА · ПОВТОРИТЕ");buttons()};worker.onmessage=({data})=>{
 active=false;
 if(data.type==="synth"){pcm=new Int16Array(data.pcm);setupAudio();draw();$("duration").textContent=(pcm.length/RATE).toFixed(2)+" s";state("ГОТОВО · "+data.lang.toUpperCase());buttons();play();}
 else if(data.type==="mp3"){save(new Blob([data.bytes],{type:"audio/mpeg"}),"mp3");state("MP3 СОХРАНЁН");buttons();}
 else{state("ОШИБКА: "+data.message.slice(0,60));buttons();}
 };}return worker}
function synth(){const phrase=$("phrase").value.trim();if(!phrase){state("ВВЕДИТЕ ТЕКСТ");$("phrase").focus();return}if(active)return;unlock();stop();pcm=null;draw();active=true;state("СИНТЕЗ…");buttons();try{getWorker().postMessage({type:"synth",text:phrase,settings})}catch(e){active=false;state("ОШИБКА ДВИЖКА");buttons()}}
function save(blob,ext){const u=URL.createObjectURL(blob),a=document.createElement("a");a.href=u;const n=$("presetName").value.trim().replace(/[^\p{L}\p{N}_-]+/gu,"-").slice(0,48)||"rech8";a.download=n+"."+ext;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000);}
function choosePreset(obj){$("phrase").value=obj.text;$("presetName").value=obj.name;apply(obj.settings);count();}
function count(){$("charcount").textContent=$("phrase").value.length+" / 500";}
function readSaved(){try{const data=JSON.parse(localStorage.getItem(key)||"{}");if(data&&typeof data==="object"&&!Array.isArray(data))for(const [id,p] of Object.entries(data)){try{saved[id]=readPreset(p)}catch{}}}catch{}}
function writeSaved(){try{localStorage.setItem(key,JSON.stringify(saved));return true}catch{state("ЛОКАЛЬНОЕ ХРАНИЛИЩЕ НЕДОСТУПНО · JSON");return false}}
function rebuildSaved(selected=""){const el=$("saved");el.replaceChildren(new Option("Не выбрано",""));for(const [id,p] of Object.entries(saved)){el.append(new Option(p.name,id))}el.value=selected;buttons();}
$("phrase").addEventListener("input",()=>{count();invalidate()});
$("preset").addEventListener("change",()=>{const p=presets[$("preset").value];if(p)apply(p,$("preset").value)});
$("language").addEventListener("change",()=>{settings.language=$("language").value;$("preset").value="custom";invalidate()});
$("variant").addEventListener("change",()=>{settings.variant=$("variant").value;$("preset").value="custom";invalidate()});
$("reset").onclick=()=>apply(defaults,"dao");
$("synth").onclick=synth;$("play").onclick=play;$("stop").onclick=()=>{stop();state("СТОП")};
$("wav").onclick=()=>{if(pcm){save(new Blob([wavBytes(pcm)],{type:"audio/wav"}),"wav");state("WAV СОХРАНЁН")}};
$("mp3").onclick=()=>{if(pcm&&!active){active=true;buttons();state("КОДИРОВАНИЕ MP3…");const copy=pcm.slice();getWorker().postMessage({type:"mp3",pcm:copy.buffer},[copy.buffer])}};
$("json").onclick=()=>{const p=snapshot($("presetName").value,$("phrase").value,settings);save(new Blob([JSON.stringify(p,null,2)],{type:"application/json"}),"json");state("ПРЕСЕТ JSON СОХРАНЁН")};
$("load").onclick=()=>$("import").click();
$("import").onchange=async e=>{const f=e.target.files?.[0];if(f)try{if(f.size>100000)throw Error("Файл слишком большой");choosePreset(readPreset(JSON.parse(await f.text())));state("ПРЕСЕТ ЗАГРУЖЕН");}catch(err){state("ОШИБКА JSON: "+err.message.slice(0,45))}e.target.value=""};
$("savePreset").onclick=()=>{const p=snapshot($("presetName").value,$("phrase").value,settings);const id=Object.keys(saved).find(k=>saved[k].name===p.name)||String(Date.now());saved[id]=p;const ok=writeSaved();rebuildSaved(id);if(ok)state("ГОЛОС СОХРАНЁН")};
$("saved").onchange=()=>{const p=saved[$("saved").value];if(p){choosePreset(p);state("ГОЛОС ЗАГРУЖЕН")}buttons()};
$("removePreset").onclick=()=>{const id=$("saved").value;if(id&&confirm("Удалить пресет «"+saved[id].name+"»?")){delete saved[id];writeSaved();rebuildSaved();state("ПРЕСЕТ УДАЛЁН")}};
readSaved();rebuildSaved();count();draw();buttons();
