/* NES speech processing: portable adaptation of DAO-PEZDIN tools/nes-audio/voice_synth.py. */
export const RATE=48000, CPU=1789773;
export const defaults=Object.freeze({speed:.6,pitch:24,range:30,resonance:.82,period:106,level:28,drive:2.15,growl:.18,noise:.20,tail:.065,echo:.16,attack:4,cutoff:4800,volume:88,language:"auto",variant:"m3"});
export const controls=[
 ["speed","Скорость",.35,1.4,.05,"×",2],["pitch","Высота",0,70,1,"",0],["range","Интонация",0,70,1,"",0],["resonance","Тембр",.6,1.2,.02,"×",2],
 ["period","DMC частота",54,428,1,"",0],["level","Амплитуда",8,58,1,"",0],["drive","Перегруз",1,3.8,.05,"×",2],["growl","Рык",0,.45,.01,"",2],
 ["noise","Шум",0,.65,.01,"",2],["tail","Хвост",0,.40,.005,"",3],["echo","Эхо",0,.6,.01,"",2],["attack","Атака",0,80,1,"мс",0],
 ["cutoff","Фильтр",1800,8000,100,"Гц",0],["volume","Громкость",15,95,1,"%",0]
];
export const presets={
 dao:{name:"DAO ANNOUNCER",...defaults},
 radio:{name:"РАДИО",...defaults,speed:.83,pitch:37,resonance:.98,period:202,cutoff:2900,noise:.22,tail:.03,growl:.08,drive:1.75,echo:.05},
 robot:{name:"РОБОТ",...defaults,speed:.8,pitch:42,range:4,resonance:1.0,period:160,growl:.42,noise:.06,tail:.08,drive:2.8,echo:.33},
 low:{name:"БАС",...defaults,speed:.5,pitch:15,range:20,resonance:.68,noise:.14,drive:2.6,period:106}
};
export function normalizeSettings(obj={}){
 const x={...defaults};
 for(const [k,,lo,hi,step] of controls){const n=Number(obj[k]);if(Number.isFinite(n))x[k]=Math.max(lo,Math.min(hi,Math.round((n-lo)/step)*step+lo));}
 if(["auto","ru","en"].includes(obj.language))x.language=obj.language;
 if(["m3","m1","m4","f3"].includes(obj.variant))x.variant=obj.variant;
 return x;
}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function clip(x){return clamp(x,-1,1)}
function peak(x){let m=1e-8;for(const e of x)m=Math.max(m,Math.abs(e));return m;}
function scale(x,v){for(let i=0;i<x.length;i++)x[i]*=v;return x;}
function interp(x,i){if(i<=0)return x[0];if(i>=x.length-1)return x[x.length-1];const k=Math.floor(i),f=i-k;return x[k]*(1-f)+x[k+1]*f;}
function resample(x,from,to){let n=Math.max(1,Math.round(x.length*to/from)),out=new Float32Array(n);for(let i=0;i<n;i++)out[i]=interp(x,i*from/to);return out;}
function trim(x){let a=0,b=x.length-1;while(a<b&&Math.abs(x[a])<.0009)a++;while(b>a&&Math.abs(x[b])<.0009)b--;return x.slice(Math.max(0,a-400),Math.min(x.length,b+851));}
// Waveform-similarity overlap/add: shifts resonance and pitch without changing phrase duration.
function wsola(x,target){
 if(x.length===target)return x;
 if(x.length<2048||target<2048){return resample(x,x.length,target);}
 const hop=768,win=1536,search=288,out=new Float32Array(target+win),weight=new Float32Array(target+win);
 let prev=0;const ratio=x.length/target;
 for(let pos=0;pos<target;pos+=hop){
  let expected=Math.min(x.length-win,Math.max(0,Math.round(pos*ratio))),best=expected;
  if(pos>0){
   let score=-Infinity;const start=Math.max(0,expected-search),end=Math.min(x.length-win,expected+search);
   for(let j=start;j<=end;j+=8){let cross=0,aa=1e-8,bb=1e-8;for(let i=0;i<hop;i+=8){const a=x[Math.min(x.length-1,prev+hop+i)],b=x[j+i];cross+=a*b;aa+=a*a;bb+=b*b;}const s=cross/Math.sqrt(aa*bb)-.00002*Math.abs(j-expected);if(s>score){score=s;best=j}}
  }
  for(let i=0;i<win&&pos+i<out.length;i++){const w=(pos===0&&i<hop)?1:(i<hop?i/hop:(win-i)/hop);out[pos+i]+=x[Math.min(x.length-1,best+i)]*w;weight[pos+i]+=w;}
  prev=best;
 }
 const y=new Float32Array(target);for(let i=0;i<target;i++)y[i]=weight[i]>.0001?out[i]/weight[i]:0;return y;
}
function biquad(x,hz,high){
 const w=2*Math.PI*hz/RATE,c=Math.cos(w),alpha=Math.sin(w)/Math.sqrt(2),a0=1+alpha;
 const b0=(high?(1+c):(1-c))/2/a0,b1=(high?-(1+c):1-c)/a0,b2=b0,a1=-2*c/a0,a2=(1-alpha)/a0;
 let x1=0,x2=0,y1=0,y2=0;for(let i=0;i<x.length;i++){let p=x[i],q=b0*p+b1*x1+b2*x2-a1*y1-a2*y2;x2=x1;x1=p;y2=y1;y1=q;x[i]=q;}return x;
}
const noisePeriods=[4,8,16,32,64,96,128,160,202,254,380,508,762,1016,2034,4068];
const noise=(()=>{let r=1,a=new Float32Array(32767),pre=new Float64Array(32768);for(let i=0;i<a.length;i++){a[i]=1-(r&1);pre[i+1]=pre[i]+a[i];r=(r>>1)|(((r^(r>>1))&1)<<14);}return {a,pre}})();
function integrated(t){let z=Math.floor(t),i=z%32767;return Math.floor(z/32767)*noise.pre[32767]+noise.pre[i]+(t-z)*noise.a[i];}
function effect(y,at,duration,gain,a,b){let start=Math.round(at*RATE),n=Math.min(y.length-start,Math.round(duration*RATE)),edge=1373;
 for(let i=0;i<n;i++){let q=i/RATE,delta=CPU/RATE/noisePeriods[clamp(Math.round(a+(b-a)*i/Math.max(1,n-1)),0,15)],z=(integrated(edge+delta)-integrated(edge))/delta;edge+=delta;
 let env=(1-Math.exp(-q/.002))*Math.exp(-q/(duration*.23))*Math.min(1,(duration-q)/.005);y[start+i]+=gain*(z-.5)*2*env;}
}
function dpcm(x,s){const hz=CPU/s.period,n=Math.round(x.length*hz/RATE),dac=new Uint8Array(n);let level=64;for(let i=0;i<n;i++){const target=64+s.level*interp(x,i*RATE/hz);level=clamp(level+(target>=level?2:-2),0,126);dac[i]=level;}
 const len=Math.round(n*RATE/hz),y=new Float32Array(len);let mean=0;for(let i=0;i<len;i++){y[i]=(dac[Math.min(n-1,Math.floor(i*hz/RATE))]-64)/32;mean+=y[i];}mean/=len;for(let i=0;i<len;i++)y[i]-=mean;scale(y,.81/peak(y));const k=Math.min(Math.round(s.attack*RATE*.001),Math.floor(len/3));for(let i=0;i<k;i++){let f=i/Math.max(1,k-1);y[i]*=f;y[len-i-1]*=f;}return y;}
function envelope(t){let ts=[0,.08,.23,.55,.80,1],vs=[.85,1.15,1.50,1.25,1.05,.60];let i=0;while(i<4&&t>ts[i+1])i++;return vs[i]+(vs[i+1]-vs[i])*(t-ts[i])/(ts[i+1]-ts[i]);}
export function processVoice(raw,sourceRate,opts){
 const s=normalizeSettings(opts);let x=trim(resample(raw,sourceRate,RATE));if(x.length<100||peak(x)<1e-5)throw new Error("Синтезатор не создал звук");
 const target=x.length;if(s.resonance!==1)x=wsola(resample(x,RATE,RATE/s.resonance),target);
 biquad(x,78,true);biquad(x,s.cutoff,false);let env=0;const att=Math.exp(-1/(.001*RATE)),rel=Math.exp(-1/(.035*RATE));for(let i=0;i<x.length;i++){const v=Math.abs(x[i]),k=v>env?att:rel;env=k*env+(1-k)*v;if(env>.055)x[i]*=Math.pow(.055/env,.75);}
 scale(x,1/peak(x));const drive=s.drive;for(let i=0;i<x.length;i++){const t=i/x.length;x[i]=Math.tanh(x[i]*drive*envelope(t))/Math.tanh(drive);x[i]*=1-s.growl+s.growl*Math.cos(2*Math.PI*52*i/RATE);x[i]=Math.tanh(x[i]*1.6);}
 const d=Math.round(.018*RATE);for(let i=x.length-1;i>=d;i--)x[i]+=.19*x[i-d];scale(x,1/peak(x));
 const z=dpcm(x,s),start=Math.round(.025*RATE),y=new Float32Array(start+z.length+Math.round(.15*RATE));y.set(z,start);effect(y,0,.15,s.noise,3,11);effect(y,Math.max(0,(start+z.length)/RATE-.055),.16,s.tail,3,8);const off=Math.round(.065*RATE);for(let i=0;i<z.length;i++)y[off+i]+=z[i]*s.echo*.23;scale(y,(s.volume/100)/Math.max(.88,peak(y)));
 const pcm=new Int16Array(y.length);for(let i=0;i<y.length;i++)pcm[i]=Math.round(clip(y[i])*32767);return pcm;
}
export function wavBytes(pcm){
 let b=new ArrayBuffer(44+pcm.length*2),v=new DataView(b);const s=(i,t)=>{for(let k=0;k<t.length;k++)v.setUint8(i+k,t.charCodeAt(k));};
 s(0,"RIFF");v.setUint32(4,b.byteLength-8,true);s(8,"WAVE");s(12,"fmt ");v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,RATE,true);v.setUint32(28,RATE*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);s(36,"data");v.setUint32(40,pcm.length*2,true);for(let i=0;i<pcm.length;i++)v.setInt16(44+2*i,pcm[i],true);return b;
}
export function snapshot(name,text,settings){return {schema:"anykey.rech8.voice-preset",version:1,name:String(name||"Мой голос").trim().slice(0,64),text:String(text||"").slice(0,500),settings:normalizeSettings(settings)};}
export function readPreset(value){if(value?.schema!=="anykey.rech8.voice-preset"||value.version!==1||typeof value.text!=="string"||!value.settings||typeof value.settings!=="object")throw new Error("Неверный формат пресета");return snapshot(value.name,value.text,value.settings);}
