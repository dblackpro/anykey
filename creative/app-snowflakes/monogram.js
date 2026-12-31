/* Local vector monograms. Glyphs are individual, never mirrored or duplicated. */
(function(G){
'use strict';
const maxRays=32, frames=['none','circle','double','iron'], separators=['star-4','fir','snowman','gingerbread','deer','geo-heart','plain','none'];
function layout(text,through,n=3,auto=false){
 const value=String(text).normalize('NFC').trim().replace(/\s+/gu,' ').toUpperCase();
 if(!value)return{error:'Введи имя или короткую фразу.'};
 const tokens=Array.from(value);
 if(tokens.some(t=>t!==' '&&!Object.hasOwn(window.SnowGlyphs,t)))return{error:'Используй русские или латинские буквы и цифры.'};
 if(!auto){const required=Math.max(3,tokens.length*(through?2:1)),count=Math.max(n,required);
  if(count>maxRays)return{error:'Для этой фразы нужно больше '+maxRays+' лучей. Сократи текст или выбери каждый сектор.'};
  const slots=Array(count).fill(null);tokens.forEach((v,i)=>{slots[i*(through?2:1)]=v===' '?null:v});
  return{value,required,n:count,slots};
 }
 // In the alternating rhythm every letter owns exactly one divider; spaces
 // between words already occupy that divider and do not create extra empty rays.
 let seq=through?tokens.filter(t=>t!==' ').flatMap(t=>[t,null]):tokens.map(t=>t===' '?null:t);
 const required=Math.max(3,seq.length);
 if(required>maxRays)return{error:'Для этой фразы нужно больше '+maxRays+' лучей. Сократи текст или выбери каждый сектор.'};
 return{value,required,n:required,slots:[...seq,...Array(required-seq.length).fill(null)]};
}
function ring(r,w){const o=G.circle(0,0,r,80),i=G.circle(0,0,Math.max(.05,r-w),80).reverse();return r>w?[o,i]:[o];}
function monogram(op,c){
 const ref=G.referenceConfig(c);
 if(ref.D!==c.D)return G.scalePaths(monogram(op,ref),c.D/ref.D);
 const plan=layout(op.text,op.design===3?String(op.rhythm).endsWith('-alt'):op.through,c.n,op.design===2||op.design===3);if(plan.error||plan.n!==c.n)return[];
 if(op.design===3)return styledMonogram(op,c,plan);
 if(op.design===2&&op.frame==='circle')return fineMedallion(op,c,plan);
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
   glyph=op.design===2?G.motifShape(motif,scale,c):[G.legacySampleShape(motif).map(q=>G.point(q.X/G.S*scale,q.Y/G.S*scale))];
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
// The new medallion uses a thin outside ring, distinct from the glyph.
// Legacy project records without design:2 continue to use their old frames.
function fineMedallion(op,c,plan){
 const R=c.D/2,m=c.min??1.2,cy=(c.n>8?.75:.69)*R,r=Math.min(.29*R,cy*Math.sin(Math.PI/c.n)*.97),w=Math.min(Math.max(m*1.22,R*.028),r*.30),outer=r*.985,inner=outer-w;
 if(inner<=0)return[];
 const gap=Math.min(inner*.17,Math.max(.38,m*.46)),maxGlyph=Math.max(.12,inner-gap);
 const root=Math.max(.12*R,Math.min(.20*R,w*2.7)),parts=[...ring(root,w)],rim=outer-w*.46,stemW=Math.max(w,m*1.15);
 const add=(arr,p)=>arr.push(...p),pt=(x,y)=>({x,y}),bridge=(a,b,width=w)=>G.stroke([a,b],width),rotate=(p,a)=>G.rotate(p,a);
 for(let i=0;i<c.n;i++){
  const t=plan.slots[i],motif=!t&&op.separator!=='none'&&op.separator!=='plain'?op.separator:null;
  const local=ring(outer,w);let glyph=[];
  if(t){
   const contours=window.SnowGlyphs[t],maxR=Math.max(1,...contours.flat().map(([x,y])=>Math.hypot(x,y)));
   // Fit against the actual outline envelope, reserving space for the ring.
   const thick=Math.min(maxGlyph*.145,Math.max(.13,m*.36)),scale=Math.max(.08,maxGlyph-thick)/maxR;
   glyph=G.clip(contours.map(p=>p.map(([x,y])=>G.point(x*scale,y*scale))));
   const expanded=G.offset(glyph,thick);if(expanded.length&&G.tree(expanded).filter(x=>x.depth%2).length>=G.tree(glyph).filter(x=>x.depth%2).length)glyph=expanded;
  }else if(motif){glyph=G.motifShape(motif,maxGlyph*.83,c);
   const thick=G.offset(glyph,Math.min(maxGlyph*.13,m*.34));if(thick.length)glyph=thick;}
  else if(op.separator==='plain')glyph=[G.circle(0,0,Math.min(maxGlyph,w*.8),40)];
  add(local,glyph);
  const comps=G.tree(glyph).filter(q=>q.depth%2===0);
  // Connect each actual outer contour, including a detached dot or accent.
  // Prefer extremal serif ends, going outwards (never crossing the counter).
  for(let j=0;j<comps.length;j++){
   const vertices=comps[j].p.map(G.xy);
   const extend=v=>{
    const d=Math.hypot(v.x,v.y)||1,dx=v.x/d,dy=v.y/d,target=d<1e-4?pt(0,-rim):pt(dx*rim,dy*rim),width=Math.max(m*1.23,w*.98);
    add(local,bridge(pt(v.x-dx*width*.33,v.y-dy*width*.33),target,width));
   };
   if(j===0){
    // Top and bottom corners rather than a blanket thick glyph; preserve
    // open areas around each letter and use the tips like extended serifs.
    const bottom=vertices.reduce((a,b)=>a.y>b.y+.03||Math.abs(a.y-b.y)<.03&&Math.abs(a.x)<Math.abs(b.x)?b:a);
    const top=vertices.reduce((a,b)=>a.y<b.y-.03||Math.abs(a.y-b.y)<.03&&Math.abs(a.x)<Math.abs(b.x)?b:a);
    extend(bottom);extend(top);
   }else extend(vertices.reduce((a,b)=>Math.hypot(a.x,a.y)<Math.hypot(b.x,b.y)?b:a));
  }
  const a=-i*G.TAU/c.n;
  for(let path of G.clip(local))parts.push(path.map(p=>{const q=rotate(pt(p.X/G.S,p.Y/G.S+cy),a);return G.point(q.x,q.y)}));
  add(parts,bridge(rotate(pt(0,root-w*.42),a),rotate(pt(0,cy-rim),a),stemW));
  if(c.n<=10){const y=root+w*.6,z=Math.min(cy-outer-w*.24,y+R*.12),side=Math.min(R*.095,z*Math.sin(Math.PI/c.n)*.48);
   if(z>y+w*.45&&side>w*.58)for(let sign of [-1,1]) add(parts,bridge(rotate(pt(0,y),a),rotate(pt(sign*side,z),a),stemW*.88));
  }
 }
 const joined=G.clip(parts),polish=Math.min(.08,r*.012);
 return G.clip(G.offset(G.offset(joined,polish),-polish));
}
// Art-directed monogram families. The letter (rather than a continuous spoke
// behind it) carries load through two discreet joints. The middle rhythms
// continue beyond the letter with a matching crystalline / decorative ending.
function styledMonogram(op,c,plan,fixRoot=false){
 const R=c.D/2,m=c.min??1.2,n=c.n,center=String(op.rhythm).startsWith('center'),frame=op.frame==='circle',family=G.families.includes(op.family)?op.family:'crystal';
 const cy=(center?(n>8?.655:.53):(n>8?.76:.71))*R,clearance=cy*Math.sin(Math.PI/n)*.95;
 const rad=Math.min(center?.235*R:.27*R,clearance),w=Math.min(Math.max(m*1.22,R*.027),rad*.34),
 outer=rad*.985,inner=outer-w,stem=Math.max(m*1.2,w),rim=outer-w*.46,letterRad=frame?Math.max(.05,inner-Math.min(inner*.10,Math.max(.28,m*.3))):rad*.89;
 if(letterRad<=0||w<.08)return[];
 const pt=(x,y)=>({x,y}),add=(a,p)=>a.push(...p),move=(paths,x,y)=>paths.map(p=>p.map(v=>G.point(v.X/G.S+x,v.Y/G.S+y))),turn=(paths,a)=>paths.map(p=>p.map(v=>{const q=G.rotate(G.xy(v),a);return G.point(q.x,q.y)}));
 const line=(p,width=stem,curve=false)=>G.stroke(curve?G.bezier(p):p,width),shape=(id,r,x=0,y=0)=>move(G.motifShape(id,r,c),x,y);
 const rootRadius=Math.max(m*1.7,Math.min(R*.13,cy-rad-stem*.7)),rootShape=family==='crystal'?'center-star':family==='botanical'?'center-concave':family==='lace'?'center-circle':family==='gothic'?'center-star':family==='ornament'?'center-rosette':'center-rosette';
 const root=shape(rootShape,rootRadius),hole=G.circle(0,0,Math.max(.1,rootRadius-stem),64);
 // Keep a genuinely open center if the remaining annulus is thick enough.
 let core=G.clip(root,[hole],'diff');if(!G.analyze(core,c).valid||G.tree(core).filter(q=>!q.depth).length!==1)core=root;
 const parts=[...core],rootJoint=rootRadius-stem*.45;
 // A spoke must meet the real perimeter, including valleys of a rosette/star.
 // Use the physical ray/segment intersection instead of a circumcircle.
 function jointAt(angle){
  const u=G.rotate(pt(0,1),angle),cross=(a,b)=>a.x*b.y-a.y*b.x;let outerHit=0;
  for(let ringPath of root)for(let k=0;k<ringPath.length;k++){
   const a=G.xy(ringPath[k]),b=G.xy(ringPath[(k+1)%ringPath.length]),v=pt(b.x-a.x,b.y-a.y),den=cross(u,v);if(Math.abs(den)<1e-8)continue;
   const t=cross(a,v)/den,s=cross(a,u)/den;if(t>0&&s>=-1e-8&&s<=1+1e-8)outerHit=Math.max(outerHit,t);
  }
  return outerHit>0?Math.min(rootJoint,Math.max(0,outerHit-stem*.60)):rootJoint;
 }
 const tipIds={crystal:'star-4',botanical:'geo-drop',lace:'geo-circle',gothic:'spire',ornament:'center-rosette',fairytale:'fir'};
 for(let i=0;i<n;i++){
  const t=plan.slots[i],divider=!t&&op.separator!=='none'&&op.separator!=='plain'?op.separator:null,local=[],glyphs=[];
  if(frame)add(local,ring(outer,w));
  let raw=[];
  if(t){
   const contours=window.SnowGlyphs[t],maxR=Math.max(1,...contours.flat().map(([x,y])=>Math.hypot(x,y)));
   // Use slightly less outline expansion than design 2, especially at larger D.
   // Preserve the topology of A, O, B, P etc. and of separate accents.
   const thick=Math.min(letterRad*(n>8?(center?.195:.17):center&&frame&&n>=7?.165:.145),Math.max(.075,m*(n>8?(center?.46:.40):center&&frame&&n>=7?.39:.29))),scale=Math.max(.07,letterRad-thick)/maxR;
   raw=G.clip(contours.map(p=>p.map(([x,y])=>G.point(x*scale,y*scale))));
   const expanded=G.offset(raw,thick);if(expanded.length&&G.tree(expanded).filter(x=>x.depth%2).length>=G.tree(raw).filter(x=>x.depth%2).length)raw=expanded;
  }else if(divider){
   raw=shape(divider,letterRad*.81);const thick=G.offset(raw,Math.min(letterRad*.15,m*.36));if(thick.length)raw=thick;
  }else if(op.separator==='plain')raw=[G.circle(0,0,Math.min(letterRad,w*.9),40)];
  add(local,raw);
  const comps=G.tree(raw).filter(q=>q.depth%2===0),ext=(vertices,sign)=>vertices.reduce((a,b)=>sign*b.y>sign*a.y+.025||Math.abs(a.y-b.y)<.025&&Math.abs(a.x)>Math.abs(b.x)?b:a);
  const low=frame?-rim:-rad-stem*.13,high=frame?rim:rad+stem*.08;
  for(let j=0;j<comps.length;j++){
   const vertices=comps[j].p.map(G.xy);
   function join(v,sign){
    const d=Math.hypot(v.x,v.y)||1,dx=v.x/d,dy=v.y/d,endpoint=frame?pt(dx*rim,dy*rim):pt(0,sign<0?low:high),width=Math.max(m*1.23,w);
    add(local,line([pt(v.x-dx*width*.34,v.y-dy*width*.34),endpoint],width));
   }
   if(j===0){join(ext(vertices,-1),-1);if(frame||center)join(ext(vertices,1),1);}
   else if(frame){const v=vertices.reduce((a,b)=>Math.hypot(a.x,a.y)<Math.hypot(b.x,b.y)?b:a);join(v,1);}
   else {const v=ext(vertices,-1),nearest=comps[0].p.map(G.xy).reduce((a,b)=>G.dist(a,v)<G.dist(b,v)?a:b);add(local,line([v,nearest],stem));}
  }
  if(!frame&&!comps.length)add(local,line([pt(0,low),pt(0,center?high:rad*.48)]));
  const branch=[],bottom=cy+low,angle=-i*G.TAU/n,joint=fixRoot?jointAt(angle):rootJoint;
  add(branch,move(G.clip(local),0,cy));
  add(branch,line([pt(0,joint),pt(0,bottom)]));
  // Art direction below the letters: a pair of distinctive side buds.
  const available=bottom-rootJoint,brY=rootJoint+available*.66,brStart=rootJoint+available*.16,side=Math.min(.13*R,brY*Math.tan(Math.PI/n)*.58);
  if(available>stem*1.8&&side>stem*.68){
   for(let sign of [-1,1]){
    const x=sign*side,curved=family!=='crystal'&&family!=='fairytale',end=pt(x,brY);
    add(branch,line(curved?[pt(0,brStart),pt(x*.62,brStart+available*.22),end]:[pt(0,brStart),end],stem*.95,curved));
    if((family==='botanical'||family==='ornament')&&side>stem*1.12){
     const motif=family==='botanical'?'geo-drop':'star-4',rr=Math.min(side*.40,Math.max(stem*.58,R*.047));add(branch,shape(motif,rr,x,brY));
    }else if(family==='lace'&&side>stem*1.22){const rr=Math.min(side*.47,Math.max(stem*.68,R*.05));const loop=ring(rr,Math.min(rr*.76,stem));add(branch,move(loop,x,brY));}
   }
  }
  // For center rhythms add a visible stem and matching ending AFTER the letter.
  // Never run the stem across or behind the actual glyph counters.
  if(center){
   const top=cy+high,target=R*(n>8?.91:.87),room=target-top;
   let endR=Math.max(stem*.72,Math.min(R*.102,room*.60,target*Math.sin(Math.PI/n)*.62));
   endR=Math.min(endR,R*.97-target);
   const endpoint=target,tip=tipIds[family];let end=family==='lace'&&endR>stem*1.12?ring(endR,stem):shape(tip,endR);
   if(family==='fairytale'&&endR<m*2.7){end=G.offset(shape(tip,endR*.80),Math.min(endR*.22,m*.37));}
   add(branch,line([pt(0,top),pt(0,endpoint-endR*.53)]));add(branch,move(end,0,endpoint));
   if(room>stem*3.1){const side2=Math.min(R*.078,target*Math.tan(Math.PI/n)*.36),by=top+room*.76;if(side2>stem*.70)for(let sign of [-1,1])add(branch,line([pt(0,top+room*.26),pt(sign*side2,by)],stem*.90));}
  }else if(!frame&&family==='gothic'){
   // An upright small finial is connected to the lower stem, not crossing letters.
   // The main letter therefore remains the outermost motif in this rhythm.
  }
  add(parts,turn(G.clip(branch),-i*G.TAU/n));
 }
 const result=G.clip(parts),polish=Math.min(.08,rad*.012);
 const finished=G.clip(G.offset(G.offset(result,polish),-polish));
 const repaired=G.repairThin(finished,c);
 // Keep every previously valid design exactly as it was. Retry only the
 // inadmissible shape with a real-perimeter joint.
 return !fixRoot&&!G.analyze(repaired,c).valid?styledMonogram(op,c,plan,true):repaired;
}
Object.assign(G,{maxRays,frames,separators,textLayout:layout,monogram});
})(window.SnowGeo);
