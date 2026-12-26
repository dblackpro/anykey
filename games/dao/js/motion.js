/* Temporary articulated preview using the exact approved standing sprite pixels.
   Replace these poses with approved animation sheets in the production game. */
(function(global){
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),TAU=Math.PI*2;
const rigs=new WeakMap(),poses=new WeakMap();
function rig(im,sourceFacing){
 if(rigs.has(im))return rigs.get(im);
 const c=document.createElement('canvas');c.width=96;c.height=96;const q=c.getContext('2d');q.imageSmoothingEnabled=false;
 if(sourceFacing==='left'){q.translate(96,0);q.scale(-1,1)}q.drawImage(im,0,0,96,96);q.setTransform(1,0,0,1,0,0);
 const d=q.getImageData(0,0,96,96).data;let minX=95,maxX=0,minY=95,maxY=0;
 for(let y=0;y<96;y++)for(let x=0;x<96;x++)if(d[(y*96+x)*4+3]>100){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y)}
 const h=maxY-minY+1,w=maxX-minX+1,cx=Math.round((minX+maxX)/2),waist=Math.round(minY+h*.59),armY=Math.round(minY+h*.29),armBottom=Math.round(minY+h*.54);
 const art=(poly)=>{const a=document.createElement('canvas');a.width=96;a.height=96;const z=a.getContext('2d');z.imageSmoothingEnabled=false;z.beginPath();poly.forEach(([x,y],i)=>i?z.lineTo(x,y):z.moveTo(x,y));z.closePath();z.clip();z.drawImage(c,0,0);return a};
 const leftHip=cx-5,rightHip=cx+5;
 const near=art([[0,waist-2],[cx,waist-2],[cx,waist+11],[cx-2,96],[0,96]]);
 const far=art([[cx-1,waist-2],[96,waist-2],[96,96],[cx-2,96],[cx,waist+11]]);
 const top=art([[0,0],[96,0],[96,waist+2],[0,waist+2]]);
 const armCut=maxX-Math.max(9,Math.round(w*.22)),leftCut=minX+Math.round(w*.22);
 const punchBase=art([[0,0],[96,0],[96,armY],[armCut,armY],[armCut,armBottom],[96,armBottom],[96,96],[0,96]]);
 const fist=art([[armCut-2,armY],[96,armY],[96,armBottom],[armCut-2,armBottom]]);
 const leftArm=art([[0,armY],[leftCut+4,armY],[leftCut+4,armBottom],[0,armBottom]]);
 const celebrateBase=art([[0,0],[96,0],[96,armY],[armCut,armY],[armCut,armBottom],[96,armBottom],[96,96],[0,96],[0,armBottom],[leftCut,armBottom],[leftCut,armY],[0,armY]]);
 const result={c,near,far,top,waist,cx,leftHip,rightHip,minX,maxX,minY,maxY,armY,armBottom,armCut,leftCut,punchBase,fist,leftArm,celebrateBase};
 rigs.set(im,result);return result
}
function limb(q,a,x,y,angle){q.save();q.translate(x,y);q.rotate(angle);q.drawImage(a,-x,-y);q.restore()}
function paint(im,sourceFacing,kind,t){
 const key=kind+':'+(kind==='run'?Math.floor(t*12)%8:kind==='demo'?Math.min(17,Math.floor(t*18)):0);if(!poses.has(im))poses.set(im,new Map());const cache=poses.get(im);if(cache.has(key))return cache.get(key);const r=rig(im,sourceFacing),c=document.createElement('canvas');c.width=128;c.height=112;const q=c.getContext('2d');q.imageSmoothingEnabled=false;q.translate(16,12);
 if(kind==='run'){
  const p=Math.floor(t*12)%8*TAU/8,swing=Math.sin(p),bob=Math.round(Math.abs(Math.cos(p))*2);
  q.translate(0,-bob);
  // Individual legs alternate around hip pivots, not a sliding standing sprite.
  limb(q,r.far,r.rightHip,r.waist,.21+swing*.83);
  limb(q,r.near,r.leftHip,r.waist,-.23-swing*.83);
  q.save();q.translate(r.cx,r.waist);q.rotate(.095);q.drawImage(r.top,-r.cx,-r.waist);q.restore();
 }else if(kind==='demo'){
  const p=clamp(t,0,.9999)*3,which=Math.floor(p),a=Math.sin((p-which)*Math.PI);
  if(which===2){q.drawImage(r.near,0,0);limb(q,r.far,r.rightHip,r.waist,-1.23*a);q.drawImage(r.top,0,0);}
  else{
   const extend=Math.round(a*(which===0?13:18));q.translate(Math.round(a*2),0);
   q.drawImage(r.punchBase,0,0);
   // Preserve the actual front fist and stretch the preceding arm pixels into the extension.
   const sy=r.armY+Math.round((r.armBottom-r.armY)*.48),sh=Math.max(5,Math.round((r.armBottom-r.armY)*.34));
   if(extend>0)q.drawImage(r.c,r.armCut-3,sy,6,sh,r.armCut-3,sy,6+extend,sh);
   q.drawImage(r.fist,extend,-Math.round(a*(which===1?3:0)));
  }
 }else if(kind==='win'){
  // Provisional raised-arm silhouette; keep the approved head and torso.
  q.drawImage(r.celebrateBase,0,0);
  limb(q,r.leftArm,r.leftCut,r.armY+7,1.42);limb(q,r.fist,r.armCut,r.armY+7,-1.57);
 }else q.drawImage(r.c,0,0);
 cache.set(key,c);return c
}
function draw(q,im,sourceFacing,face,cx,feet,h,kind,t){
 const pose=paint(im,sourceFacing,kind,t);const unit=h/96;
 q.save();q.translate(Math.round(cx),Math.round(feet));if(face==='left')q.scale(-1,1);q.imageSmoothingEnabled=false;
 q.drawImage(pose,Math.round(-64*unit),Math.round(-(96+12)*unit),Math.round(128*unit),Math.round(112*unit));q.restore();
}
global.DAO_MOTION={draw,paint};
})(window);
