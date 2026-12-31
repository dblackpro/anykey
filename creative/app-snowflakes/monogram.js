/* Local vector monograms. Glyphs are individual, never mirrored or duplicated. */
(function(G){
'use strict';
const maxRays=32, frames=['none','circle','double','iron'], separators=['star-4','fir','snowman','gingerbread','deer','geo-heart','plain','none'];
function layout(text,through,n){
 const value=String(text).trim().replace(/\s+/gu,' ').toUpperCase();
 if(!value)return{error:'Введи имя или короткую фразу.'};
 const tokens=Array.from(value);
 if(tokens.some(t=>t!==' '&&!Object.hasOwn(window.SnowGlyphs,t)))return{error:'Используй русские или латинские буквы и цифры.'};
 const required=Math.max(3,tokens.length*(through?2:1)),count=Math.max(n,required);
 if(count>maxRays)return{error:'Для этой фразы нужно больше '+maxRays+' лучей. Сократи текст или выбери каждый сектор.'};
 const slots=Array(count).fill(null);tokens.forEach((v,i)=>{slots[i*(through?2:1)]=v===' '?null:v});
 return{value,required,n:count,slots};
}
function ring(r,w){const o=G.circle(0,0,r,80),i=G.circle(0,0,Math.max(.05,r-w),80).reverse();return r>w?[o,i]:[o];}
function monogram(op,c){
 const plan=layout(op.text,op.through,c.n);if(plan.error||plan.n!==c.n)return[];
 const R=c.D/2,cy=.68*R,r=Math.min(.285*R,cy*Math.sin(Math.PI/c.n)*.94),w=Math.min(r*.32,Math.max(c.min*1.35,R*.044));
 const root=Math.max(.12*R,Math.min(.20*R,2*w)),parts=[...ring(root,w)];
 const bridge=(a,b,width=w)=>G.stroke([a,b],width), add=(arr,p)=>arr.push(...p);
 const frame=op.frame,outer=r*.96;
 for(let i=0;i<c.n;i++){
  const t=plan.slots[i],motif=!t&&op.separator!=='none'&&op.separator!=='plain'?op.separator:null;
  const local=[], at=(x,y)=>({x,y});
  if(frame!=='none'){
   add(local,ring(outer,w));
   if(frame==='double'||frame==='iron'){
    const ir=r*.70,iw=w*.86;add(local,ring(ir,iw));
    for(let ang of [0,Math.PI/2,Math.PI,3*Math.PI/2]){
     let a=at(Math.cos(ang)*(ir-iw*.5),Math.sin(ang)*(ir-iw*.5)),b=at(Math.cos(ang)*(outer-w*.5),Math.sin(ang)*(outer-w*.5));add(local,bridge(a,b,iw));
    }
    if(frame==='iron'&&r>3*w){
     for(let sign of [-1,1])for(let side of [-1,1]){
      const a=at(sign*r*.50,side*r*.50), b=at(sign*r*.76,side*r*.37),d=at(sign*r*.80,side*r*.17);
      add(local,G.stroke(G.bezier([a,b,d]),w*.85));
     }
    }
   }
  }
  let glyph=[];
  if(t){
   const contours=window.SnowGlyphs[t],maxR=Math.max(1,...contours.flat().map(([x,y])=>Math.hypot(x,y))),scale=r*(frame==='double'||frame==='iron'?.60/maxR:frame==='circle'?.78/maxR:.79);
   glyph=G.clip(contours.map(p=>p.map(([x,y])=>G.point(x*scale,y*scale))));
   const thickening=Math.min(.40,scale*.075,Math.max(.13,c.min*.27));
   glyph=G.offset(glyph,thickening);
  }else if(motif){
   const scale=r*(frame==='double'||frame==='iron'?.50:.65);
   glyph=[G.sampleShape(motif).map(q=>G.point(q.X/G.S*scale,q.Y/G.S*scale))];
   glyph=G.offset(G.offset(glyph,Math.min(.48,scale*.17)),Math.min(.12,scale*.03));
   const prune=G.offset(glyph,-c.min*.57);if(prune.length)glyph=G.offset(prune,c.min*.57);
  }else{
   if(op.separator==='plain')glyph=[G.circle(0,0,Math.min(r*.22,w),36)];
  }
  add(local,glyph);
  // One short attachment to each letter component (also dots and accents).
  // Main letter receives two attachments in the direction of its radial axis.
  const components=G.tree(glyph).filter(q=>q.depth%2===0);
  for(let j=0;j<components.length;j++){
   let verts=components[j].p.map(G.xy),bot=verts.reduce((a,b)=>b.y<a.y?b:a),top=verts.reduce((a,b)=>b.y>a.y?b:a);
   const target=frame==='double'||frame==='iron'?r*.66:outer-w*.45;
   const connect=(v,sign)=>{
    if(frame==='none'){
     const end=sign===-1?at(0,-r-w*.1):at(0,r*.91);
     add(local,bridge(v,end,w));return;
    }
    const x=Math.max(-target*.88,Math.min(target*.88,v.x)),y=sign*Math.sqrt(Math.max(0,target*target-x*x));
    add(local,bridge(v,at(x,y),w));
   };
   if(j===0){connect(bot,-1);if(frame!=='none')connect(top,1);}
   else{
    // Accent pieces join the nearest rim rather than crossing counters.
    if(frame!=='none'){const v=verts.reduce((a,b)=>Math.hypot(b.x,b.y)>Math.hypot(a.x,a.y)?b:a),d=Math.hypot(v.x,v.y)||1;add(local,bridge(v,at(v.x/d*target,v.y/d*target),w));}
    else {let a=verts.reduce((u,v)=>v.y<u.y?v:u), b=components[0].p.map(G.xy).reduce((u,v)=>G.dist(a,v)<G.dist(a,u)?v:u);add(local,bridge(a,b,w));}
   }
  }
  if(frame==='none'&&!glyph.length)add(local,bridge(at(0,-r),at(0,r*.7),w));
  // Radial scaffold stops at the frame/letter; never crosses the letter counter.
  const stop=cy-r+w*.42,ang=-i*G.TAU/c.n;
  let shape=G.clip(local).map(path=>path.map(p=>{const q=G.rotate({x:p.X/G.S,y:p.Y/G.S+cy},ang);return G.point(q.x,q.y)}));
  add(parts,shape);
  const a=G.rotate(at(0,root-w*.42),ang),b=G.rotate(at(0,frame==='none'?cy-r-w*.05:stop),ang);add(parts,bridge(a,b,w));
  if(c.n<=10&&frame!=='none'){const y=root+w*.6,z=Math.min(cy-r-w*.4,y+R*.12),side=Math.min(R*.095,z*Math.sin(Math.PI/c.n)*.48);if(z>y+w*.45&&side>w*.58)for(let sign of [-1,1]){const u=G.rotate(at(0,y),ang),v=G.rotate(at(sign*side,z),ang);add(parts,bridge(u,v,w*.88));}}
 }
 const joined=G.clip(parts),polish=Math.min(.10,r*.018);
 return G.clip(G.offset(G.offset(joined,polish),-polish));
}
Object.assign(G,{maxRays,frames,separators,textLayout:layout,monogram});
})(window.SnowGeo);
