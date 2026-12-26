/* Manifest-driven scenery renderer. Entire game field is 320×180. */
(function(global){
'use strict';
const W=320,H=180,TAU=Math.PI*2,mod=(a,b)=>((a%b)+b)%b,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t,rand=(n)=>{const a=Math.sin(n*127.1+311.7)*43758.5453;return a-Math.floor(a)};
const mix=(arr,i)=>lerp(arr[0],arr[1],rand(i));
function makeCanvas(w=W,h=H){const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').imageSmoothingEnabled=false;return c}
function pixLine(q,x0,y0,x1,y1,color,alpha=1){x0=Math.round(x0);y0=Math.round(y0);x1=Math.round(x1);y1=Math.round(y1);let dx=Math.abs(x1-x0),sx=x0<x1?1:-1,dy=-Math.abs(y1-y0),sy=y0<y1?1:-1,err=dx+dy;q.save();q.fillStyle=color;q.globalAlpha=alpha;while(true){q.fillRect(x0,y0,1,1);if(x0===x1&&y0===y1)break;const e2=2*err;if(e2>=dy){err+=dy;x0+=sx}if(e2<=dx){err+=dx;y0+=sy}}q.restore()}
function img(q,im,x,y,w=im.width,h=im.height){q.drawImage(im,Math.round(x),Math.round(y),Math.round(w),Math.round(h))}
function fill(q,x,y,w,h,color,alpha=1){q.save();q.fillStyle=color;q.globalAlpha=alpha;q.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));q.restore()}
function alphaMask(source){const c=makeCanvas(source.width,source.height),q=c.getContext('2d');q.drawImage(source,0,0);const im=q.getImageData(0,0,c.width,c.height);for(let i=0;i<im.data.length;i+=4){const a=Math.round(im.data[i]*im.data[i+3]/255);im.data[i]=im.data[i+1]=im.data[i+2]=255;im.data[i+3]=a}q.putImageData(im,0,0);return c}
function drawRain(q,l,t,seed){const [x,y,w,h]=l.region,rate=l.spawn_per_second,maxAge=(h+16)/l.speed_px_s[0],cycle=Math.ceil(maxAge*rate),end=Math.floor(t*rate);q.save();q.beginPath();q.rect(x,y,w,h);q.clip();for(let j=0;j<cycle;j++){const i=end-j,a=t-i/rate;const speed=mix(l.speed_px_s,i+seed),len=mix(l.length_px,i+seed+101),dy=speed*a-9,xx=x+mod(rand(i+seed+55)*w-dy/5,w);if(dy>=-8&&dy<h+8)pixLine(q,xx,y+dy,xx-len/5,y+dy+len,l.color,mix(l.opacity,i+seed+202))}q.restore()}
// Soft steady snowfall in the winter park, behind the runtime fighters and HUD.
function snowfall(q,l,t){const [x,y,w,h]=l.region;q.save();q.beginPath();q.rect(x,y,w,h);q.clip();
 for(let i=0;i<l.count;i++){const speed=mix(l.speed_px_s,i+744),size=i%9===0?2:1,yy=y+mod(rand(i+123)*h+t*speed,h),xx=x+mod(rand(i+227)*w+t*l.drift_px_s+Math.sin(t*.8+i)*2.5,w);
 fill(q,xx,yy,size,size,i%7===0?'#F0F6FF':'#D9E7F5',mix(l.opacity,i+631))}
 q.restore();
}
// Localized pixel-row animation: hands/shoulders/head shift slightly while feet and boxes stay still.
function vendorSway(q,l,t,im){const [x,y,w,h]=l.region,anchor=Math.round(w*(l.anchor_fraction||.5)),motion=Math.sin(TAU*(t/l.period_s+l.phase))+.28*Math.sin(TAU*(t/(l.period_s*.59)+l.phase*.43));q.save();q.beginPath();q.rect(x,y,w,h);q.clip();q.imageSmoothingEnabled=false;
 for(let row=0;row<h;row++){const p=row/(h-1),envelope=Math.sin(Math.PI*Math.pow(p,.65)),shift=Math.round(motion*l.amplitude_px*envelope);if(!shift)continue;
 q.drawImage(im,x,y+row,anchor,1,x,y+row,anchor+shift,1);
 q.drawImage(im,x+anchor,y+row,w-anchor,1,x+anchor+shift,y+row,w-anchor-shift,1)}
 q.restore();
}
function rippleRain(q,l,t){const [x,y,w,h]=l.region,rate=l.spawn_per_second,end=Math.floor(t*rate),count=Math.ceil(rate*l.lifetime_ms[1]/1000);for(let j=0;j<count;j++){let i=end-j,life=mix(l.lifetime_ms,i+702)/1000,p=(t-i/rate)/life;if(p<0||p>=1)continue;const xx=x+rand(i+77)*w,yy=y+rand(i+105)*h,ww=lerp(l.ellipses_width_px[0],l.ellipses_width_px[1],p),op=mix(l.opacity,i+2)*Math.sin(Math.PI*p);fill(q,xx-ww/2,yy,ww,1,'#B6D7EB',op);fill(q,xx-ww/3,yy+1,ww*.66,1,'#8DAFCB',op*.7)}}
function smoke(q,l,t,im){const span=l.lifetime_ms/1000,rate=1000/l.spawn_ms,end=Math.floor(t*rate),count=Math.ceil(span*rate);for(let j=count-1;j>=0;j--){let i=end-j,age=t-i/rate,p=age/span;if(p<0||p>=1)continue;const s=lerp(l.scale[0],l.scale[1],p),w=im.width*s,h=im.height*s,xx=l.origin[0]+age*l.velocity_px_s[0]+Math.sin(age*1.2+i)*1.3,yy=l.origin[1]+age*l.velocity_px_s[1];q.save();q.globalAlpha=lerp(l.opacity[0],l.opacity[1],p);img(q,im,xx-w/2,yy-h/2,w,h);q.restore()}}
function trainX(l,t){const pass=Math.abs(l.end_position[0]-l.position[0])/l.speed_px_s;let remain=t,cycle=0;while(remain>=pass){const pause=lerp(l.motion.pause_between_passes_s[0],l.motion.pause_between_passes_s[1],rand(cycle+31));if(remain<pass+pause)return l.end_position[0];remain-=pass+pause;cycle++}return Math.round(l.position[0]-remain*l.speed_px_s)}
function loadPose(l,t){const p=t/(l.cycle_ms/1000)*TAU;return [l.position[0]+Math.sin(p)*l.amplitude_px[0],l.position[1]+Math.sin(p*.5)*l.amplitude_px[1]]}
function lampAlpha(id,t,bpm){const colors=['red','yellow','blue','green'],patterns=[[1,0,0,1],[0,1,1,0],[1,1,0,0],[0,0,1,1],[1,1,1,1],[0,1,0,1]],beat=t*bpm/60,step=Math.floor(beat/2),phase=mod(beat,2),i=colors.indexOf(id),a=patterns[mod(step-1,patterns.length)][i],b=patterns[mod(step,patterns.length)][i],p=clamp(phase/.65);return lerp(a,b,p*p*(3-2*p))*.92+.08}
function glints(q,l,t,seed){const [x,y,w,h]=l.region;for(let i=0;i<l.max_particles;i++){
 const phase=mod(t*.42+rand(i+seed),1),xx=x+mod(rand(i+seed*3)*w+t*(9+rand(i+seed+4)*14),w),yy=y+mod(rand(i+seed+77)*h+Math.sin(t*1.1+i)*7,h),sz=Math.round(mix(l.pixel_size_range,i+seed+2)),a=mix(l.opacity,i+seed+33)*Math.pow(Math.sin(Math.PI*phase),.7),color=l.colors[i%l.colors.length];
 fill(q,xx,yy,sz,Math.max(1,sz-1),color,a);if(i%5===0&&sz>=2){fill(q,xx+1,yy-1,1,sz+1,'#F9FCFF',a*.8);fill(q,xx-1,yy+1,sz+2,1,'#F9FCFF',a*.65)}
}}
function masked(q,fx,mask,fn){const z=fx.getContext('2d');z.clearRect(0,0,W,H);z.globalCompositeOperation='source-over';z.imageSmoothingEnabled=false;fn(z);z.globalCompositeOperation='destination-in';z.drawImage(mask,0,0);z.globalCompositeOperation='source-over';q.drawImage(fx,0,0)}
function waterRipples(q,l,t,fx,mask){const m=l.motion,white='rgb('+m.highlight_rgb.join(',')+')',dark='rgb('+m.shadow_rgb.join(',')+')';masked(q,fx,mask,z=>{for(let i=0;i<m.active_streaks;i++){let p=mod(t/m.fade_period_seconds+rand(i+5000),1),x=mod(rand(i+88)*W+t*m.travel_px_per_sec,W),y=77+rand(i+123)*62,len=lerp(m.min_length_px,m.max_length_px,rand(i+6)),opacity=mix(m.opacity_range,i+404)*Math.sin(Math.PI*p);fill(z,x,y,len,1,white,opacity);fill(z,x+2,y+1,len*.8,1,dark,opacity*.55)}})}
function boat(q,l,t,im,fx,mask){const [x,y]=l.position,[px,py]=l.pivot,a=l.motion.degrees*Math.PI/180*Math.sin(TAU*t/l.motion.period_seconds);if(mask)masked(q,fx,mask,z=>{z.save();z.globalAlpha=.24;z.translate(x+px,y+py);z.scale(1,-1);z.rotate(a);z.drawImage(im,-px,-py);z.restore();z.save();z.globalCompositeOperation='source-atop';z.globalAlpha=.35;z.fillStyle='#476d9e';z.fillRect(0,0,W,H);z.restore()});q.save();q.translate(x+px,y+py);q.rotate(a);q.drawImage(im,-px,-py);q.restore()}
// One logical sample per arena pixel. Apply a small luminance-only edge lift once,
// never to the alpha fringe, hard edges or the rotating/swaying sprite layers.
function logicalArt(source){
 const c=makeCanvas(),q=c.getContext('2d');q.drawImage(source,0,0,W,H);
 const frame=q.getImageData(0,0,W,H),v=frame.data,luma=new Uint8Array(W*H);
 for(let i=0;i<luma.length;i++)luma[i]=(v[i*4]*3+v[i*4+1]*6+v[i*4+2])/10;
 for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
  const i=y*W+x,j=i*4;
  if(v[j+3]!==255||v[j-1]!==255||v[j+7]!==255||v[j+3-4*W]!==255||v[j+3+4*W]!==255)continue;
  const delta=luma[i]-(luma[i-1]+luma[i+1]+luma[i-W]+luma[i+W])/4;
  if(Math.abs(delta)<3||Math.abs(delta)>52)continue;
  const lift=clamp(delta*.36,-9,9);
  for(let k=0;k<3;k++)v[j+k]+=lift;
 }
 q.putImageData(frame,0,0);return c;
}
async function create(loadJSON,loadImage){
const base='arenas/layers/',index=await loadJSON(base+'index.json'),data=await Promise.all(index.arenas.map(async a=>{
 const prefix=base+a.id+'/',m=await loadJSON(base+a.manifest),im={};
 const names=new Set();for(const l of m.layers)for(const k of ['asset','asset_on','asset_off','mask'])if(l[k])names.add(l[k]);
 await Promise.all([...names].map(async n=>{im[n]=await loadImage(prefix+n)}));
 for(const l of m.layers)if(l.kind==='image')im[l.asset]=logicalArt(im[l.asset]);
 const still=m.layers.every(l=>l.kind==='image'||l.kind==='runtime_slot');
 const scale=1,canvas=makeCanvas(),mask=im['water-mask.png']?alphaMask(im['water-mask.png']):null;
 return {m,im,canvas,scale,still,fx:mask?makeCanvas():null,mask,thumb:null,ball:null,last:null};
}));
function render(i,t=0,beatTime=t){const d=data[i];if(!d)throw Error('arena index '+i);t=Math.floor(t*30)/30;beatTime=i===14?Math.floor(beatTime*60)/60:t;if(d.still&&d.last!==null||d.last===t&&d.lastBeat===beatTime)return d.canvas;d.last=t;d.lastBeat=beatTime;const {m,im,canvas,scale,mask,fx}=d,q=canvas.getContext('2d');q.save();q.setTransform(scale,0,0,scale,0,0);q.imageSmoothingEnabled=false;q.clearRect(0,0,W,H);
 const load=m.layers.find(l=>l.kind==='suspended-sprite'),pose=load?loadPose(load,t):null;
 for(const l of m.layers){const p=l.position||[0,0];switch(l.kind){
 case 'image': {img(q,im[l.asset],p[0],p[1],W,H);break}
 case 'cloud': {const o=l.motion,x=o.wrap_min_x+mod(p[0]-o.wrap_min_x+t*o.speed_px_per_sec*(o.direction==='left'?-1:1),o.wrap_period_px);img(q,im[l.asset],x,p[1],...l.render_size);break}
 case 'snowfall':snowfall(q,l,t);break;
 case 'vendor-sway':vendorSway(q,l,t,im[l.asset]);break;
 case 'particles':drawRain(q,l,t,l.id==='rain-background'?1000:3000);break;
 case 'procedural-water-ripples':rippleRain(q,l,t);break;
 case 'sprite-particles':smoke(q,l,t,im[l.asset]);break;
 case 'horizontal_pass':{let x=trainX(l,t);if(x>-l.width&&x<W)img(q,im[l.asset],x,p[1],l.width,l.height);break}
 case 'procedural-line':if(pose)pixLine(q,...l.from,pose[0]+load.pivot_local[0],pose[1]+load.pivot_local[1],l.color);break;
 case 'suspended-sprite':img(q,im[l.asset],pose[0],pose[1]);break;
 case 'sprite-with-facet-light-sweep':{
 const original=im[l.asset];if(!d.ball)d.ball=makeCanvas(original.width,original.height);const b=d.ball.getContext('2d');b.clearRect(0,0,original.width,original.height);b.globalCompositeOperation='source-over';b.drawImage(original,0,0);b.globalCompositeOperation='source-atop';
 // A rotating mosaic, not only a brightness tint: discrete facet tracks with a moving specular stripe.
 const phase=t/(l.rotation_period_ms/1000)*TAU;for(let yy=3;yy<original.height-1;yy+=3){const off=mod(Math.floor(phase*3+yy*.3),4);for(let xx=-3;xx<original.width;xx+=4){const x=xx+off,v=.5+.5*Math.sin(phase*1.8+xx*.36+yy*.20);fill(b,x,yy,2,2,v>.52?'#F3FAFF':'#42627D',.25+v*.54)}}
 b.globalCompositeOperation='source-over';img(q,d.ball,p[0],p[1],...(l.render_size||[original.width,original.height]));break}
 case 'disco-clear-upper':{
 // The old lamps were baked into the raw art: use the same clean beam material as a compositor layer.
 const bg=im['background.png'];for(const x of [89,140,191,239])q.drawImage(bg,20,0,25,22,x-1,0,25,22);break}
 case 'disco-lamp-bank':{const [w,h]=l.size;fill(q,p[0],p[1],w,h,'#201723');fill(q,p[0]+1,p[1]+1,w-2,2,'#947578');fill(q,p[0]+1,p[1]+h-2,w-2,1,'#543944');break}
 case 'lamp-binary-state':{const size=l.render_size||[im[l.asset_off].width,im[l.asset_off].height],a=lampAlpha(l.beat_color||l.id,beatTime,m.music_sync?.bpm||m.music_sync?.fallback_bpm||120);img(q,im[l.asset_off],p[0],p[1],...size);q.save();q.globalAlpha=a;img(q,im[l.asset_on],p[0],p[1],...size);q.restore();if(l.render_size){fill(q,p[0]+4,p[1]+size[1],size[0]-7,1,l.color,a*.85)}break}
 case 'procedural-reflected-light':glints(q,l,t,l.id==='floor-glints'?120:41);break;
 case 'water_ripples':waterRipples(q,l,t,fx,mask);break;
 case 'boat':boat(q,l,t,im[l.asset],fx,mask);break;
 case 'runtime_slot':break;
 default:throw Error('Unknown arena layer '+l.kind);
 }}q.restore();return canvas}
function thumb(i){const d=data[i];if(!d.thumb){const c=makeCanvas(W,H);c.getContext('2d').drawImage(render(i,i===12?6:1.75),0,0,W,H);d.thumb=c}return d.thumb}
return {index:index.arenas,manifests:data.map(d=>d.m),render,thumb};
}
global.DAO_ENV={create,trainX,lampAlpha};
})(window);
