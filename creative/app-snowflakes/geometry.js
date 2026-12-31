/* Shared vector geometry for drawing, preview and STL. All coordinates in mm, Clipper integers. */
(function(G){
'use strict';
const TAU=Math.PI*2,S=1000,clamp=(v,a,b)=>Math.max(a,Math.min(v,b)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const point=(x,y)=>({X:Math.round(x*S),Y:Math.round(y*S)}),xy=p=>({x:p.X/S,y:p.Y/S}),copy=o=>JSON.parse(JSON.stringify(o));
const circle=(x,y,r,n=48)=>Array.from({length:n},(_,i)=>point(x+r*Math.cos(i*TAU/n),y+r*Math.sin(i*TAU/n)));
const area=p=>ClipperLib.Clipper.Area(p),positive=p=>{if(area(p)<0)p.reverse();return p;};
function clip(a,b=[],kind='union',clean=12){
 if(!a.length)return kind==='union'?copy(b):[];
 let c=new ClipperLib.Clipper();c.StrictlySimple=true;
 c.AddPaths(a,ClipperLib.PolyType.ptSubject,true);if(b.length)c.AddPaths(b,ClipperLib.PolyType.ptClip,true);
 let r=new ClipperLib.Paths(),op={union:ClipperLib.ClipType.ctUnion,diff:ClipperLib.ClipType.ctDifference,intersection:ClipperLib.ClipType.ctIntersection}[kind];
 c.Execute(op,r,ClipperLib.PolyFillType.pftNonZero,ClipperLib.PolyFillType.pftNonZero);
 return ClipperLib.Clipper.CleanPolygons(r,clean).filter(p=>p.length>2&&Math.abs(area(p))>30);
}
function offset(p,d){if(!p.length)return[];let c=new ClipperLib.ClipperOffset(2,12);c.AddPaths(p,ClipperLib.JoinType.jtRound,ClipperLib.EndType.etClosedPolygon);let r=new ClipperLib.Paths();c.Execute(r,d*S);return r.filter(p=>p.length>2);}
function tree(p){const rings=p.map(p=>({p,area:Math.abs(area(p)),parent:-1,depth:0})).sort((a,b)=>b.area-a.area);for(let i=0;i<rings.length;i++)for(let j=i-1;j>=0;j--)if(ClipperLib.Clipper.PointInPolygon(rings[i].p[0],rings[j].p)!==0){rings[i].parent=j;rings[i].depth=rings[j].depth+1;break;}return rings;}
function rotate(q,a){return{x:q.x*Math.cos(a)-q.y*Math.sin(a),y:q.x*Math.sin(a)+q.y*Math.cos(a)};}
function canonical(p,n){return rotate(p,Math.round(Math.atan2(p.x,p.y)*n/TAU)*TAU/n);}
function transform(polys,a,mirror){return polys.map(p=>{let q=p.map(v=>{let u=xy(v);if(mirror)u.x=-u.x;u=rotate(u,a);return point(u.x,u.y);});if(mirror)q.reverse();return q;});}
function copies(polys,c){let out=[];for(let i=0;i<c.n;i++){const a=i*TAU/c.n;out.push(...transform(polys,a,false));if(c.mirror)out.push(...transform(polys,a,true));}return clip(out);}
// Uniform samples along physical distance, not time / pointer event frequency.
function legacySmooth(p,passes=2){if(p.length<3)return p;let a=p;for(let k=0;k<passes;k++)a=a.map((v,i)=>i===0||i===a.length-1?v:{x:(a[i-1].x+4*v.x+a[i+1].x)/6,y:(a[i-1].y+4*v.y+a[i+1].y)/6});return a;}
function resamplePath(points,spacing=.4,maxPoints=260){
 if(!points.length)return[];
 const q=[points[0]];for(let i=1;i<points.length;i++) if(dist(points[i],q.at(-1))>1e-5)q.push(points[i]);
 if(q.length<2)return q.map(v=>({...v}));
 const lens=[0];for(let i=1;i<q.length;i++)lens.push(lens[i-1]+dist(q[i-1],q[i]));
 const total=lens.at(-1),count=clamp(Math.ceil(total/spacing),1,maxPoints-1),out=[];let j=1;
 for(let i=0;i<=count;i++){const t=total*i/count;while(j<q.length-1&&lens[j]<t)j++;const a=q[j-1],b=q[j],f=(t-lens[j-1])/(lens[j]-lens[j-1]);out.push({x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f});}
 return out;
}
function smooth(p,passes=3){
 if(p.length<3)return p;let a=p;
 for(let k=0;k<passes;k++)a=a.map((v,i)=>{if(i===0||i===a.length-1)return v;
  const left=a[Math.max(0,i-2)],right=a[Math.min(a.length-1,i+2)];
  return{x:(left.x+4*a[i-1].x+6*v.x+4*a[i+1].x+right.x)/16,y:(left.y+4*a[i-1].y+6*v.y+4*a[i+1].y+right.y)/16};});
 return a;
}
function freehand(points,w){
 if(points.length<2)return points;
 const step=clamp(w*.17,.26,.7),q=resamplePath(points,step);
 // Suppress submillimetre tremor while retaining the two intended endpoints.
 return resamplePath(smooth(q,3),step);
}
function bezier(p){if(p.length<=2)return p;if(p.length===3)return Array.from({length:31},(_,i)=>{let t=i/30,u=1-t;/* middle point lies on curve */let k={x:2*p[1].x-(p[0].x+p[2].x)/2,y:2*p[1].y-(p[0].y+p[2].y)/2};return{x:u*u*p[0].x+2*u*t*k.x+t*t*p[2].x,y:u*u*p[0].y+2*u*t*k.y+t*t*p[2].y};});
 let a=[];for(let i=0;i<p.length-1;i++){let p0=p[Math.max(0,i-1)],p1=p[i],p2=p[i+1],p3=p[Math.min(p.length-1,i+2)];for(let j=0;j<12;j++){let t=j/12,t2=t*t,t3=t2*t,f=k=>.5*((2*p1[k])+(-p0[k]+p2[k])*t+(2*p0[k]-5*p1[k]+4*p2[k]-p3[k])*t2+(-p0[k]+3*p1[k]-3*p2[k]+p3[k])*t3);a.push({x:f('x'),y:f('y')});}}a.push(p.at(-1));return a;
}
function legacyStroke(points,w,profile=0){
 if(!points.length)return[];
 const lens=[0];for(let i=1;i<points.length;i++)lens.push(lens[i-1]+dist(points[i-1],points[i]));
 let total=lens.at(-1)||1;
 const r=(i)=>{if(!profile)return w/2;let t=lens[i]/total,cap=[0,.07,.17,.27,.39][profile]??.15;let q=Math.min(1,t/(cap||1),(1-t)/(cap||1));return w/2*Math.max(.055,Math.pow(q,[1,1.8,1.1,.64,.34][profile]??1));};
 let p=points.map((q,i)=>({...q,r:r(i)})),out=p.map(q=>circle(q.x,q.y,q.r,16));
 for(let i=1;i<p.length;i++){let a=p[i-1],b=p[i],d=dist(a,b);if(d<.00001)continue;let nx=-(b.y-a.y)/d,ny=(b.x-a.x)/d;out.push(positive([point(a.x+nx*a.r,a.y+ny*a.r),point(a.x-nx*a.r,a.y-ny*a.r),point(b.x-nx*b.r,b.y-ny*b.r),point(b.x+nx*b.r,b.y+ny*b.r)]));}
 return clip(out);
}
function taperedStroke(points,w,profile){
 const q=resamplePath(points,clamp(w*.10,.12,.42),260);
 if(q.length<2)return q.length?[circle(q[0].x,q[0].y,w*.12,24)]:[];
 const lens=[0];for(let i=1;i<q.length;i++)lens.push(lens[i-1]+dist(q[i-1],q[i]));
 const total=lens.at(-1);if(total<.001)return[circle(q[0].x,q[0].y,w*.12,24)];
 const cap=[0,.50,.40,.31,.22][profile]??.36,power=[1,1.3,.96,.78,.62][profile]??1;
 // Even a very short stroke is double-pointed rather than becoming a blunt disc.
 const maxR=Math.min(w/2,total*.28),left=[],right=[];
 for(let i=0;i<q.length;i++){
  const t=lens[i]/total,phase=clamp(Math.min(t,1-t)/cap,0,1),rad=maxR*Math.pow(Math.sin(phase*Math.PI/2),power);
  let u=q[Math.max(0,i-1)],v=q[Math.min(q.length-1,i+1)],d=dist(u,v);
  if(d<1e-6){u=q[Math.max(0,i-2)];v=q[Math.min(q.length-1,i+2)];d=dist(u,v)||1;}
  const dx=-(v.y-u.y)/d,dy=(v.x-u.x)/d;
  left.push(point(q[i].x+dx*rad,q[i].y+dy*rad));right.push(point(q[i].x-dx*rad,q[i].y-dy*rad));
 }
 const outline=positive([...left,...right.reverse().slice(1,-1)]);
 return clip([outline]);
}
function stroke(points,w,profile=0,clean=12,segments=16){
 if(!points.length)return[];
 if(profile)return taperedStroke(points,w,profile);
 let p=points.map(q=>({...q,r:w/2})),out=p.map(q=>circle(q.x,q.y,q.r,segments));
 for(let i=1;i<p.length;i++){let a=p[i-1],b=p[i],d=dist(a,b);if(d<.00001)continue;let nx=-(b.y-a.y)/d,ny=(b.x-a.x)/d;out.push(positive([point(a.x+nx*a.r,a.y+ny*a.r),point(a.x-nx*a.r,a.y-ny*a.r),point(b.x-nx*b.r,b.y-ny*b.r),point(b.x+nx*b.r,b.y+ny*b.r)]));}
 return clip(out,[],'union',clean);
}
const polygon=(p,n=1)=>positive(p.map(v=>point(v[0]*n,v[1]*n)));
function radial(n,fn,rot=Math.PI/2){return positive(Array.from({length:n},(_,i)=>{let a=i*TAU/n,r=fn(i,a);return point(r*Math.cos(a+rot),r*Math.sin(a+rot));}));}
function star(n,inner=.42){return radial(n*2,(i)=>i%2?inner:1);}
function sampleShape(id){
 let p;
 switch(id){
 case'center-circle':case'geo-circle':return circle(0,0,1,80);
 case'center-star':return star(8,.63);
 case'center-rosette':return radial(120,(i,a)=>.79+.21*Math.cos(8*a));
 case'center-concave':return radial(120,(i,a)=>.68+.32*Math.pow((1+Math.cos(8*a))/2,2));
 case'star-3':case'star-4':case'star-5':case'star-6':return star(+id.slice(-1),.43);
 case'dome':p=[[-.95,-.85],[.95,-.85],[.92,-.15]];for(let i=0;i<=30;i++){let a=i*Math.PI/30;p.push([.92*Math.cos(a),-.15+.95*Math.sin(a)]);}p.push([-.92,-.15]);return polygon(p);
 case'onion':return polygon([[-.65,-.85],[.65,-.85],[.86,-.38],[.9,-.08],[.76,.23],[.5,.48],[.2,.72],[0,1],[-.2,.72],[-.5,.48],[-.76,.23],[-.9,-.08],[-.86,-.38]]);
 case'spire':return polygon([[-.75,-.9],[.75,-.9],[.48,-.35],[.25,.25],[0,1],[-.25,.25],[-.48,-.35]]);
 case'gothic':p=[[-.75,-.9],[.75,-.9],[.75,-.13]];for(let i=1;i<=16;i++){let t=i/16;p.push([.75*(1-t*t),-.13+1.13*t]);}for(let i=15;i>=0;i--){let t=i/16;p.push([-.75*(1-t*t),-.13+1.13*t]);}return polygon(p);
 case'fir':return polygon([[-.14,-1],[.14,-1],[.14,-.69],[.85,-.69],[.46,-.2],[.67,-.2],[.27,.36],[.48,.36],[0,1],[-.48,.36],[-.27,.36],[-.67,-.2],[-.46,-.2],[-.85,-.69],[-.14,-.69]]);
 case'snowman':return clip([circle(0,-.52,.47,64),circle(0,.12,.38,64),circle(0,.71,.29,64)],[],'union',1)[0];
 case'gingerbread':{
  const tube=(a,b,w)=>stroke(a.map((v,i)=>({x:v,y:b[i]})),w,0,1,48);
  return clip([circle(0,.68,.32,64),...tube([0,0],[.28,-.35],.60),
   ...tube([0,-.34,-.73],[.30,.16,.29],.36),...tube([0,.34,.73],[.30,.16,.29],.36),
   ...tube([-.12,-.36],[-.25,-.78],.39),...tube([.12,.36],[-.25,-.78],.39)],[],'union',1)[0];
 }
 case'deer':{
  // Original stylized Nordic reindeer: rounded muzzle, pointed ears and forked antlers.
  const body=polygon([[-.16,-1],[.16,-1],[.35,-.65],[.40,-.22],[.31,.10],[.13,.27],[-.13,.27],[-.31,.10],[-.40,-.22],[-.35,-.65]]);
  const pieces=[body];
  for(let sign of [-1,1]){
   const b=(p,w)=>pieces.push(...stroke(p.map(([x,y])=>({x:x*sign,y})),w,0,1,40));
   pieces.push(polygon([[.22*sign,-.05],[.79*sign,.14],[.68*sign,-.19],[.32*sign,-.31]]));
   b([[.24,.12],[.43,.44],[.49,.72],[.58,.87]],.18);
   b([[.43,.44],[.69,.55],[.78,.74]],.17);
   b([[.47,.67],[.29,.83]],.16);
  }
  return clip(pieces,[],'union',1)[0];
 }
 case'geo-square':return polygon([[-.85,-.85],[.85,-.85],[.85,.85],[-.85,.85]]);
 case'geo-heart':return polygon(Array.from({length:80},(_,i)=>{let t=i*TAU/80;return[Math.pow(Math.sin(t),3),(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))/17];}));
 case'geo-drop':{
  // Distinct upper cusp. The lower lobe is round and tangent-continuous.
  function cubic(a,b,c,d){return Array.from({length:36},(_,i)=>{let t=i/35,u=1-t;return [0,1].map(k=>u*u*u*a[k]+3*u*u*t*b[k]+3*u*t*t*c[k]+t*t*t*d[k]);});}
  const half=[...cubic([0,1],[.12,.54],[.73,-.03],[.70,-.38]),...cubic([.70,-.38],[.67,-.77],[.35,-1],[0,-1]).slice(1)];
  return polygon([...half,...half.slice(1,-1).reverse().map(([x,y])=>[-x,y])]);
 }
 default:return circle(0,0,1);
 }
}
function legacySampleShape(id){switch(id){
 case'snowman':return clip([circle(0,-.48,.51,48),circle(0,.29,.39,48),circle(0,.74,.27,48),polygon([[-.42,.84],[.42,.84],[.42,.94],[-.42,.94]])])[0];
 case'gingerbread':return clip([circle(0,.65,.34,40),polygon([[-.27,.33],[.27,.33],[.86,.08],[.8,-.16],[.27,-.04],[.43,-.91],[.07,-1],[0,-.36],[-.07,-1],[-.43,-.91],[-.27,-.04],[-.8,-.16],[-.86,.08]])])[0];
 case'deer':return polygon([[-.16,-1],[.16,-1],[.39,-.55],[.42,-.01],[.74,.17],[.91,.54],[.74,.55],[.57,.26],[.54,.66],[.69,.99],[.53,1],[.37,.74],[.36,.38],[.13,.53],[-.13,.53],[-.36,.38],[-.37,.74],[-.53,1],[-.69,.99],[-.54,.66],[-.57,.26],[-.74,.55],[-.91,.54],[-.74,.17],[-.42,-.01],[-.39,-.55]]);
 case'geo-drop':return polygon(Array.from({length:64},(_,i)=>{let t=i*TAU/64;return[.72*Math.sin(t)*(1-.3*Math.cos(t)),.98*Math.cos(t)];}));
 default:return sampleShape(id);
}}
const presets=[
 ['center-circle','center-star','center-rosette','center-concave'],
 ['star-3','star-4','star-5','star-6'],
 ['dome','onion','spire','gothic'],
 ['fir','snowman','gingerbread','deer'],
 ['geo-square','geo-circle','geo-heart','geo-drop']
];
const names={'center-circle':'Круглый центр','center-star':'Звёздный центр','center-rosette':'Розетка','center-concave':'Вогнутая розетка','star-3':'Трёхлучевая звезда','star-4':'Четырёхлучевая звезда','star-5':'Пятилучевая звезда','star-6':'Шестилучевая звезда',dome:'Купол',onion:'Маковка',spire:'Шпиль',gothic:'Готика',fir:'Ёлка',snowman:'Снеговик',gingerbread:'Пряничный человечек',deer:'Голова оленя','geo-square':'Квадрат','geo-circle':'Круг','geo-heart':'Сердце','geo-drop':'Капля'};
// Physical cut-outs are genuine negative contours; suppress tiny ornaments.
function motifShape(id,size,c,details=true){
 if(!Number.isFinite(size)||size<=0)return[];
 let p=[positive(sampleShape(id).map(v=>point(v.X/S*size,v.Y/S*size)))];
 if(!details||!['snowman','gingerbread'].includes(id))return p;
 const m=c.min??1.2;
 if(size<Math.max(14,m*13))return p;
 let holes=[],dot=(x,y,r)=>holes.push(circle(x*size,y*size,r*size,36));
 if(id==='snowman'){
  dot(-.11,.75,.054);dot(.11,.75,.054);
  holes.push(...stroke([{x:-.105*size,y:.575*size},{x:0,y:.535*size},{x:.105*size,y:.575*size}],Math.max(m*.86,size*.063)));
  dot(0,.23,.055);dot(0,.025,.055);dot(0,-.48,.065);
 }else{
  dot(-.116,.735,.056);dot(.116,.735,.056);
  if(size>=m*19){dot(-.205,.59,.041);dot(.205,.59,.041);}
  holes.push(polygon([[-.23,.29],[-.055,.23],[.055,.23],[.23,.29],[.23,.10],[.055,.155],[-.055,.155],[-.23,.10]],size));
  dot(0,-.045,.055);dot(0,-.24,.055);
 }
 // Test the local item before attaching it to a snowflake. A detail is only
 // retained if it leaves a continuous, printable body and genuine holes.
 for(let h of holes){const next=clip(p,[positive(h)],'diff');const q=tree(next);if(q.filter(r=>!r.depth).length===1&&q.filter(r=>r.depth%2).length>tree(p).filter(r=>r.depth%2).length&&analyze(next,{...c,min:m}).valid)p=next;}
 return p;
}
function legacyFigure(op,c){
 let p=legacySampleShape(op.id),R=c.D/2;
 let out=p.map(v=>{let q=rotate({x:v.X/S*op.size*R,y:v.Y/S*op.size*R},op.angle);return point(q.x+op.x*R,q.y+op.y*R);});
 if(op.fill===3)return[positive(out)];
 /* Hollow contour has a genuine hole. Clipper inward offset can disappear on a narrow shape:
    do not simulate with paint; return the geometric contour that fits. */
 let hole=offset([positive(out)],-op.w*(op.scale??1));return clip([positive(out)],hole,'diff');
}
function figureReference(op,c){
 if(!(op.design>=2))return legacyFigure(op,c);
 let R=c.D/2,sz=op.size*R;
 const tr=p=>p.map(v=>{let q=rotate(xy(v),op.angle);return point(q.x+op.x*R,q.y+op.y*R);});
 if(op.fill===3)return motifShape(op.id,sz,c).map(tr);
 let out=tr(motifShape(op.id,sz,c,false)[0]);
 /* Hollow contour has a genuine hole. Clipper inward offset can disappear on a narrow shape:
    do not simulate with paint; return the geometric contour that fits. */
 let hole=offset([positive(out)],-op.w*(op.scale??1));return clip([positive(out)],hole,'diff');
}
// A project has one immutable drawing/reference diameter. All radial
// construction, outlines, smoothing, holes and edits occur in that space.
// Physical dimensions are applied once at the output, independently of Z.
function referenceDiameter(c){return Number.isFinite(c.refD)&&c.refD>0?c.refD:c.D;}
function referenceConfig(c){const D=referenceDiameter(c);return D===c.D?c:{...c,D,refD:D};}
function toReferenceMm(v,c){return v*referenceDiameter(c)/c.D;}
function fromReferenceMm(v,c){return v*c.D/referenceDiameter(c);}
function scalePaths(paths,factor){
 if(factor===1)return paths;
 if(!Number.isFinite(factor)||factor<=0)return[];
 return paths.map(r=>r.map(v=>({X:Math.round(v.X*factor),Y:Math.round(v.Y*factor)})));
}
function figure(op,c){const ref=referenceConfig(c);return scalePaths(figureReference(op,ref),c.D/ref.D);}
function variantShape(p,c){return copies(p,c);}
function operationReference(op,c){
 let R=c.D/2;
 if(op.type==='text')return G.monogram(op,c);
 if(op.type==='figure')return variantShape(figureReference(op,c),c);
 if(op.type==='poly'){let p=op.rings.map(r=>r.map(v=>point(v.x*R,v.y*R)));return op.absolute?clip(p):variantShape(p,c);}
 if(op.type==='stroke'||op.type==='erase'){
 let q=op.points.map(v=>({x:v.x*R,y:v.y*R}));if(op.curve)q=bezier(q);else if(op.smooth)q=op.design>=2?freehand(q,op.w):legacySmooth(q,2);
 return variantShape((op.design>=2?stroke:legacyStroke)(q,op.w,op.profile||0),c);
 }return [];
}
function operation(op,c){
 const ref=referenceConfig(c);return scalePaths(operationReference(op,ref),c.D/ref.D);
}
function densify(p,step){let a=[];for(let i=0;i<p.length;i++){let u=xy(p[i]),v=xy(p[(i+1)%p.length]),m=Math.max(1,Math.ceil(dist(u,v)/step));for(let j=0;j<m;j++)a.push({x:u.x+(v.x-u.x)*j/m,y:u.y+(v.y-u.y)*j/m});}return a;}
function warpReference(paths,op,c){
 const R=c.D/2,r=op.radius,segments=[];
 for(let i=1;i<op.points.length;i++){let a=op.points[i-1],b=op.points[i];for(let j=0;j<c.n;j++)for(let f=0;f<=(c.mirror?1:0);f++){let ang=j*TAU/c.n,q=rotate({x:a.x*(f?-1:1)*R,y:a.y*R},ang),p=rotate({x:b.x*(f?-1:1)*R,y:b.y*R},ang);segments.push({a:q,b:p});}}
 const converted=paths.map(p=>densify(p,Math.max(.7,r/6)).map(v=>{
  let q={...v};for(let k=0;k<segments.length;k+=c.n*(c.mirror?2:1)){let dx=0,dy=0,ws=0;for(let i=k;i<Math.min(segments.length,k+c.n*(c.mirror?2:1));i++){let seg=segments[i],d=dist(q,seg.a);if(d>=r)continue;let w=(1-(d/r)**2)**2;dx+=(seg.b.x-seg.a.x)*w;dy+=(seg.b.y-seg.a.y)*w;ws+=w;}
   if(ws&&Math.hypot(q.x,q.y)>.25){q.x+=dx*op.strength/Math.max(1,ws);q.y+=dy*op.strength/Math.max(1,ws);}
  }return point(q.x,q.y);
 }));
 return clip(converted);
}
function warp(paths,op,c){
 const ref=referenceConfig(c),factor=c.D/ref.D;
 // This is the interactive preview entry point on the already scaled base.
 // The committed document is rebuilt at reference scale without this rounding.
 const source=scalePaths(paths,1/factor);
 return scalePaths(warpReference(source,op,ref),factor);
}
function build(ops,c,preview=null){
 const ref=referenceConfig(c),factor=c.D/ref.D;let p=[];
 for(let op of preview?[...ops,preview]:ops){
  if(op.type==='warp'){p=warpReference(p,op,ref);continue;}
  let q=operationReference(op,ref);
  if(op.type==='erase')p=clip(p,q,'diff');else p=clip(p,q,'union');
 }
 return scalePaths(p,factor);
}
function fillHole(paths,pos,c,absolute=false){const rings=tree(paths),p=point(pos.x*c.D/2,pos.y*c.D/2);for(let i=rings.length-1;i>=0;i--){let ring=rings[i];if(ClipperLib.Clipper.PointInPolygon(p,ring.p)===1){if(ring.depth%2!==1)return null;let phase=Math.round(Math.atan2(pos.x,pos.y)*c.n/TAU)*TAU/c.n;let q=absolute?positive(copy(ring.p)):transform([positive(copy(ring.p))],phase,false)[0];return{type:'poly',absolute,rings:[q.map(v=>({x:v.X/S/(c.D/2),y:v.Y/S/(c.D/2)}))]};}}return null;
}
// The top and bottom treatment has its own vertical depth. The lateral
// profile is conservatively limited to protect small printed bridges.
function bevelThickness(c){return c.edge==='none'?0:c.edge==='chamfer'?c.H*.2:c.H*.5;}
function bevelSize(c){return Math.min(bevelThickness(c),c.min*.48,c.edgeLimit??Infinity);}
function loopInfo(p,c){
 if(!p.length)return null;
 const best=p.flat().reduce((a,v)=>{
  const ar=Math.hypot(a.X,a.Y),vr=Math.hypot(v.X,v.Y);
  if(vr>ar+2)return v;
  if(Math.abs(vr-ar)<=2&&(v.Y>a.Y+1||Math.abs(v.Y-a.Y)<=1&&v.X<a.X))return v;
  return a;
 });
 const v=xy(best),r=Math.hypot(v.x,v.y)||1,dir={x:v.x/r,y:v.y/r},hole=1.2,outer=Math.max(2.5,hole+c.min+.15);
 return {x:v.x+dir.x*outer*.3,y:v.y+dir.y*outer*.3,hole,outer,angle:Math.atan2(dir.x,dir.y)};
}
function final(p,c){let out=p;if(c.loop&&out.length){const l=loopInfo(out,c);
 out=clip(out,[circle(l.x,l.y,l.outer,72)]);out=clip(out,[circle(l.x,l.y,l.hole,72)],'diff');
 }return out;}
function analyzeLegacy(p,c){
 const t=tree(p),components=t.filter(r=>r.depth%2===0).length,bounds=p.flat().reduce((b,v)=>({minX:Math.min(b.minX,v.X/S),maxX:Math.max(b.maxX,v.X/S),minY:Math.min(b.minY,v.Y/S),maxY:Math.max(b.maxY,v.Y/S)}),{minX:Infinity,maxX:-Infinity,minY:Infinity,maxY:-Infinity});
 let thin=[],separate=[];
 if(p.length){
  // Opening by half the specified width reveals narrow connections or substantial thin islands.
  const erode=offset(p,-c.min/2),eroded=tree(erode).filter(r=>r.depth%2===0).length;
  const residual=clip(p,offset(erode,c.min/2+.18),'diff'); if(eroded>components||(!eroded&&components))thin=residual.filter(x=>Math.abs(area(x))>S*S*.02); else thin=residual.filter(x=>{let xs=x.map(v=>v.X/S),ys=x.map(v=>v.Y/S);return Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys))>c.min*3.2&&Math.abs(area(x))/(S*S)>c.min*c.min*1.1;});
  if(components>1)separate=t.filter(r=>r.depth%2===0).slice(1).map(r=>r.p);
 }
 let valid=components===1&&!thin.length;
 return{components,thin,separate,bounds,valid};
}
// Printing tolerance is independent of the historical 1.2 mm design scale.
// The outer drawing is not changed by inspection. Only structural bridges,
// long undersized lines and fully undersized islands are printing defects.
function groupedComponents(paths){
 const t=tree(paths);
 return t.flatMap((r,i)=>r.depth%2?[]:[{outer:r.p,rings:[r.p,...t.filter(h=>h.parent===i&&h.depth%2).map(h=>h.p)]}]);
}
function terminalTaper(r,min){
 if(r.length<3)return true;
 const points=r.map(xy),mean=points.reduce((a,v)=>({x:a.x+v.x/points.length,y:a.y+v.y/points.length}),{x:0,y:0});
 let xx=0,yy=0,xy2=0;for(let p of points){const x=p.x-mean.x,y=p.y-mean.y;xx+=x*x;yy+=y*y;xy2+=x*y;}
 const a=Math.atan2(2*xy2,xx-yy)/2,ux=Math.cos(a),uy=Math.sin(a),q=points.map(v=>({x:(v.x-mean.x)*ux+(v.y-mean.y)*uy,y:-(v.x-mean.x)*uy+(v.y-mean.y)*ux}));
 let lo=Math.min(...q.map(v=>v.x)),hi=Math.max(...q.map(v=>v.x)),span=hi-lo;
 if(span<min*1.6)return true;
 function width(t){let x=lo+t*span,ys=[];for(let i=0;i<q.length;i++){let p=q[i],v=q[(i+1)%q.length];if((p.x<=x&&v.x>x)||(v.x<=x&&p.x>x))ys.push(p.y+(v.y-p.y)*(x-p.x)/(v.x-p.x));}ys.sort((a,b)=>a-b);let w=0;for(let i=1;i<ys.length;i+=2)w+=ys[i]-ys[i-1];return w;}
 let widths=[.14,.28,.44,.60,.78,.88].map(width);
 if(widths[0]>widths.at(-1))widths.reverse();
 const high=Math.max(...widths),low=widths[0],mid=widths[2];
 if(!high)return true;
 // A long thin uniform line (even if it has a rounded end) fails this.
 // A true taper has a narrow terminal end and progressive broadening.
 let grows=0;for(let i=1;i<widths.length;i++)if(widths[i]+high*.12>=widths[i-1])grows++;
 return low<high*.58&&mid<high*.87&&grows>=4;
}
function analyzePrint(paths,c){
 const m=c.printMin??c.min??.4,e=Math.max(.001,m/2-.005),groups=groupedComponents(paths),components=groups.length;
 const bounds=paths.flat().reduce((b,v)=>({minX:Math.min(b.minX,v.X/S),maxX:Math.max(b.maxX,v.X/S),minY:Math.min(b.minY,v.Y/S),maxY:Math.max(b.maxY,v.Y/S)}),{minX:Infinity,maxX:-Infinity,minY:Infinity,maxY:-Infinity});
 let thin=[];
 for(let g of groups){
  const erode=offset(g.rings,-e),cores=groupedComponents(erode);
  if(!cores.length){thin.push(g.outer);continue;}
  const reconstructed=offset(erode,e+.008),residual=clip(g.rings,reconstructed,'diff');
  const expanded=cores.length>1?cores.map(core=>offset(core.rings,e+.055)):null;
  let bearing=0;
  for(let r of residual){
   const areaMM=Math.abs(area(r))/S/S;if(areaMM<m*m*.045)continue;
   let joins=0;
   if(expanded){for(let q of expanded){const inter=clip([positive(copy(r))],q,'intersection');if(inter.reduce((n,x)=>n+Math.abs(area(x)),0)>S*S*.0003)joins++;if(joins>=2)break;}}
   if(joins>=2){thin.push(r);bearing++;continue;}
   const b=r.reduce((x,v)=>({minX:Math.min(x.minX,v.X),minY:Math.min(x.minY,v.Y),maxX:Math.max(x.maxX,v.X),maxY:Math.max(x.maxY,v.Y)}),{minX:Infinity,minY:Infinity,maxX:-Infinity,maxY:-Infinity}),len=Math.hypot(b.maxX-b.minX,b.maxY-b.minY)/S;
   if(len>=m*2.3&&areaMM>=m*m*.13&&!terminalTaper(r,m)){thin.push(r);bearing++;}
  }
  // An eroded disconnected core is an actual structural bottleneck even when
  // sampling/rounding leaves tiny residuals without detected dual contact.
  if(cores.length>1&&!bearing){
   const candidates=residual.filter(r=>Math.abs(area(r))/S/S>=m*m*.02);
   if(candidates.length)thin.push(...candidates);else thin.push(g.outer);
  }
 }
 return{components,thin,separate:groups.slice(1).map(g=>g.outer),bounds,valid:components===1&&!thin.length};
}
function analyze(p,c){return c.printMin!==undefined||c.min<=.4?analyzePrint(p,c):analyzeLegacy(p,c);}
// Minimal, local reinforcement of thin material. Never bridge separated components,
// never alter outer dimensions, and reject repairs that would erase a real opening.
function repairThinLegacy(paths,c){
 const m=c.min??1.2,initial=analyze(paths,c);
 if(initial.components!==1||!initial.thin.length)return paths;
 const origHoles=tree(paths).filter(r=>r.depth%2&&r.area/S/S>=Math.max(.35,m*m*.28)).map(r=>positive(copy(r.p)));
 const box=initial.bounds,limit=[polygon([[box.minX,box.minY],[box.maxX,box.minY],[box.maxX,box.maxY],[box.minX,box.maxY]])];
 const initialArea=Math.abs(paths.reduce((sum,p)=>sum+area(p),0)),residual=clip(initial.thin.map(q=>positive(copy(q))));
 if(!residual.length)return paths;
 for(let amount of [m*.12,m*.22,m*.35,m*.48,m*.65,m*.8]){
  const add=clip(offset(residual,amount),limit,'intersection');
  const candidate=clip(paths,add,'union'),check=analyze(candidate,c);
  if(!check.valid)continue;
  const total=Math.abs(candidate.reduce((sum,p)=>sum+area(p),0));if(total>initialArea*1.22)continue;
  // Match each original significant cavity to its remaining area and reject
  // splitting it into unrelated cavities, or losing it completely.
  const remaining=tree(candidate).filter(r=>r.depth%2).map(r=>positive(copy(r.p)));
  if(origHoles.some(h=>{let best=0;for(let q of remaining)best=Math.max(best,clip([h],[q],'intersection').reduce((n,r)=>n+Math.abs(area(r)),0));return best<Math.abs(area(h))*.62;}))continue;
  return candidate;
 }
 return paths;
}
function preservedHoles(paths,candidate,m){
 const holes=tree(paths).filter(r=>r.depth%2&&r.area/S/S>=Math.max(.06,m*m*.22)).map(r=>positive(copy(r.p)));
 const remain=tree(candidate).filter(r=>r.depth%2).map(r=>positive(copy(r.p)));
 return holes.every(h=>remain.some(q=>clip([h],[q],'intersection').reduce((n,r)=>n+Math.abs(area(r)),0)>=Math.abs(area(h))*.63));
}
function repairThinPrint(paths,c){
 const m=c.printMin??c.min??.4,initial=analyzePrint(paths,c);
 if(initial.components!==1||!initial.thin.length)return paths;
 const source=clip(initial.thin.map(r=>positive(copy(r))));
 if(!source.length)return paths;
 const box=initial.bounds,limit=[polygon([[box.minX,box.minY],[box.maxX,box.minY],[box.maxX,box.maxY],[box.minX,box.maxY]])],
 originalArea=Math.abs(paths.reduce((n,r)=>n+area(r),0)),localArea=Math.abs(source.reduce((n,r)=>n+area(r),0));
 // Prefer unchanged dimensions. In the case of a whole undersized line,
 // outward growth by a fraction of a millimeter is unavoidable.
 for(const bounded of [true,false])for(let amount of [m*.08,m*.14,m*.22,m*.30,m*.40,m*.52,m*.65]){
  let extra=offset(source,amount);if(bounded)extra=clip(extra,limit,'intersection');
  const candidate=clip(paths,extra,'union'),check=analyzePrint(candidate,c);
  if(!check.valid)continue;
  const total=Math.abs(candidate.reduce((n,r)=>n+area(r),0));
  if(total-originalArea>Math.max(originalArea*.25,localArea*2.5+m*m*S*S))continue;
  if(!preservedHoles(paths,candidate,m))continue;
  return candidate;
 }
 return paths;
}
function repairThin(paths,c){return c.printMin!==undefined||c.min<=.4?repairThinPrint(paths,c):repairThinLegacy(paths,c);}
// Distance of two filled components is attained at a boundary vertex and
// the opposite segment. Include interior hole boundaries for nested islands.
function nearestBoundary(a,b){
 let best={d:Infinity,a:null,b:null};
 function scan(L,M,reverse){
  for(let poly of L)for(let p of poly)for(let q of M)for(let i=0;i<q.length;i++){
   let x=q[i],y=q[(i+1)%q.length],dx=y.X-x.X,dy=y.Y-x.Y,d2=dx*dx+dy*dy;
   let t=d2?clamp(((p.X-x.X)*dx+(p.Y-x.Y)*dy)/d2,0,1):0,v={X:x.X+t*dx,Y:x.Y+t*dy},d=(p.X-v.X)**2+(p.Y-v.Y)**2;
   if(d<best.d){best=reverse?{d,a:v,b:p}:{d,a:p,b:v};}
  }
 }
 scan(a,b,false);scan(b,a,true);return best;
}
function bridgeComponents(paths,c){
 const groups=groupedComponents(paths),count=groups.length,m=c.printMin??.4,width=Math.max(.4,m)*1.13;
 if(count<2)return{paths,bridges:[],segments:[]};
 // Bounded work for pathological imported documents; the user sees the
 // unresolved condition rather than a hung tab or invented silhouette.
 if(count>240||paths.reduce((n,p)=>n+p.length,0)>30000)return{paths,bridges:[],segments:[]};
 const n=Math.max(1,Math.min(32,Math.round(c.n||1))),theta=TAU/n;
 let symmetric=false,hub=-1;
 if(n>=3){
  const rotated=transform(paths,theta,false),delta=clip(paths,rotated,'diff').concat(clip(rotated,paths,'diff')).reduce((a,r)=>a+Math.abs(area(r)),0),total=Math.abs(paths.reduce((a,r)=>a+area(r),0));
  symmetric=delta<=Math.max(.035*S*S,total*.0018);
  if(symmetric)hub=groups.findIndex(g=>ClipperLib.Clipper.PointInPolygon(point(0,0),g.outer)!==0);
 }
 const visited=new Set([hub>=0?hub:0]),best=Array(count).fill(null),bridges=[],segments=[];
 function update(i){for(let j=0;j<count;j++)if(!visited.has(j)){
  const q=nearestBoundary(groups[i].rings,groups[j].rings),last=best[j],tie=last&&symmetric&&Math.abs(Math.sqrt(q.d)-Math.sqrt(last.d))<=S*.012;
  if(!last||tie&&i===hub||!tie&&q.d<last.d-1||tie&&last.i!==hub&&q.d<last.d-1)best[j]={...q,i,j};
 }}
 update([...visited][0]);
 // Prim's minimum spanning tree over true contour-to-contour distances.
 while(visited.size<count){
  let edge=null;for(let j=0;j<count;j++)if(!visited.has(j)&&best[j]&&(!edge||best[j].d<edge.d))edge=best[j];if(!edge||!edge.a||!edge.b)break;
  const a=xy(edge.a),b=xy(edge.b);segments.push({a,b,width});visited.add(edge.j);update(edge.j);
 }
 if(visited.size!==count)return{paths,bridges:[],segments:[]};
 // When the minimum tree itself is rotationally invariant, make the
 // equivalent spokes exact copies of one representative. Never invent
 // extra edges (a ring of satellites with an MST cannot be invariant).
 function orbitPattern(){
  if(!symmetric||segments.length>160)return null;
  let remaining=new Set(segments.map((_,i)=>i)),chosen=[];
  while(remaining.size){
   const first=[...remaining][0],seed=segments[first],orbit=new Map();
   for(let k=0;k<n;k++){
    const a=rotate(seed.a,k*theta),b=rotate(seed.b,k*theta);
    let match=-1,score=Infinity;for(let j of remaining){let v=segments[j],d=Math.min(dist(a,v.a)+dist(b,v.b),dist(a,v.b)+dist(b,v.a));if(d<score){score=d;match=j;}}
    if(match<0||score>Math.max(.075,width*.17))return null;
    if(!orbit.has(match))orbit.set(match,{a,b,width});
   }
   for(let [index,s] of orbit){chosen.push(s);remaining.delete(index);}
  }
  return chosen.length===segments.length?chosen:null;
 }
 const equivalent=orbitPattern(),actual=equivalent||segments;
 for(let {a,b} of actual){
  const d=dist(a,b);let ux=0,uy=0;if(d>1e-8){ux=(b.x-a.x)/d;uy=(b.y-a.y)/d;}
  const depth=width*.65,p0={x:a.x-ux*depth,y:a.y-uy*depth},p1={x:b.x+ux*depth,y:b.y+uy*depth};
  bridges.push(...stroke([p0,p1],width));
 }
 const bridgePaths=clip(bridges),joined=clip(paths,bridgePaths,'union');
 // Rounding at an acute endpoint must not turn a verified tree into a
 // falsely connected preview. Fall back to the exact nearest endpoints.
 if(equivalent&&groupedComponents(joined).length!==1){
  const exact=segments.flatMap(({a,b})=>{let d=dist(a,b)||1,ux=(b.x-a.x)/d,uy=(b.y-a.y)/d,h=width*.65;return stroke([{x:a.x-ux*h,y:a.y-uy*h},{x:b.x+ux*h,y:b.y+uy*h}],width);}),polys=clip(exact);
  return{paths:clip(paths,polys,'union'),bridges:polys,segments};
 }
 return{paths:joined,bridges:bridgePaths,segments:actual};
}
function connectComponents(paths,c){return bridgeComponents(paths,c).paths;}
function repairModel(paths,c){
 const conf={...c,printMin:c.printMin??.4},result=connectComponents(paths,conf);
 return repairThinPrint(result,conf);
}
const families=['crystal','botanical','lace','gothic','ornament','fairytale'];
function seeded(seed){let x=seed>>>0;return()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296;};}
function random(c,opts={}){
 c=referenceConfig(c);
 const seed=Number.isFinite(opts.seed)?opts.seed:Math.floor(Math.random()*4294967296),rng=seeded(seed),rand=(a,b)=>a+rng()*(b-a),pick=a=>a[Math.floor(rng()*a.length)],family=families.includes(opts.family)?opts.family:pick(families),angle=Math.PI/c.n,R=c.D/2;
 const ro=rand(.14,.19),center=family==='crystal'?pick(['center-circle','center-star']):family==='ornament'?pick(['center-circle','center-rosette']):pick(['center-rosette','center-concave','center-circle']);
 const hollow=ro*R>c.min*2.35&&rng()<.62,centerWidth=Math.max(c.min*1.55,ro*R*rand(.26,.46));
 const ops=[{type:'figure',id:center,x:0,y:0,size:ro,angle:0,w:centerWidth,fill:hollow?1:3}];
 const w=Math.max(c.min*1.65,c.D*rand(.025,.034)),secondary=Math.max(c.min*1.55,w*rand(.75,.91)),start=ro*(hollow?.84:.53),xat=(y,ratio)=>Math.min(.29,y*Math.tan(angle)*ratio);
 function line(points,curve=false,width=w){ops.push({type:'stroke',points,w:width,curve});}
 function preset(id,x,y,sz,rotation=0,fill=3){let radius=Math.min(sz,Math.max(.038,Math.hypot(x,y)*Math.sin(angle)*.84)),thick=Math.max(c.min*1.48,radius*R*rand(.25,.39));if(radius*R<thick*1.6)fill=3;ops.push({type:'figure',id,x,y,size:radius,angle:rotation,w:thick,fill});}
 function pair(fromY,toY,ratio,curved,motif=null,motifScale=.071){const dx=xat(toY,ratio);for(let sign of [-1,1]){let end={x:sign*dx,y:toY};let points=curved?[{x:0,y:fromY},{x:sign*dx*.76,y:fromY+(toY-fromY)*.38},end]:[{x:0,y:fromY},end];line(points,curved,secondary);if(motif)preset(motif,end.x,end.y,motifScale,-sign*.68,3);}}
 if(family==='crystal'){
  const tip=rand(.84,.9);line([{x:0,y:start},{x:0,y:tip}]);pair(rand(.28,.34),rand(.52,.61),rand(.52,.66),false);pair(rand(.52,.59),rand(.72,.79),rand(.31,.43),false);
  preset('star-4',0,tip,rand(.075,.105),0);
 }else if(family==='botanical'){
  const tip=rand(.79,.85);line([{x:0,y:start},{x:0,y:tip}]);
  pair(rand(.29,.34),rand(.51,.56),rand(.52,.64),true,'geo-drop',rand(.06,.077));pair(rand(.50,.55),rand(.69,.75),rand(.33,.47),true,'geo-drop',rand(.052,.068));
  preset('geo-drop',0,tip,rand(.092,.12));
 }else if(family==='lace'){
  const cy=rand(.56,.60),rr=Math.min(rand(.11,.14),Math.sin(angle)*.38),end=rand(.82,.86);
  line([{x:0,y:start},{x:0,y:cy-rr*.82}]);preset('geo-circle',0,cy,rr,0,1);line([{x:0,y:cy+rr*.82},{x:0,y:end}]);
  pair(rand(.29,.35),rand(.48,.53),rand(.50,.62),true,'geo-circle',rand(.048,.067));preset('geo-circle',0,end,Math.min(rr*.67,.10),0,1);
 }else if(family==='gothic'){
  const cy=rand(.56,.59),rr=Math.min(rand(.12,.15),Math.sin(angle)*.38),end=rand(.83,.88),arch=pick(['gothic','onion']);
  line([{x:0,y:start},{x:0,y:cy-rr*.76}]);preset(arch,0,cy,rr,0,1);line([{x:0,y:cy+rr*.76},{x:0,y:end}]);pair(rand(.30,.37),rand(.53,.60),rand(.47,.60),true);
  preset('spire',0,end,rand(.072,.10));
 }else if(family==='ornament'){
  const cy=rand(.53,.57),rr=Math.min(rand(.13,.16),Math.sin(angle)*.34),tip=rand(.81,.85),motif=pick(['star-4','star-5','center-rosette']);
  line([{x:0,y:start},{x:0,y:cy-rr*.62}]);preset('center-rosette',0,cy,rr,0,1);line([{x:0,y:cy+rr*.66},{x:0,y:tip}]);preset(motif,0,tip,rand(.095,.12));pair(rand(.28,.33),rand(.48,.53),rand(.52,.63),true,'geo-drop',rand(.06,.074));
 }else{
  const motif=pick(['fir','snowman','gingerbread','deer']),cy=rand(.73,.79),rr=Math.min(rand(.13,.16),Math.sin(angle)*.51);
  line([{x:0,y:start},{x:0,y:cy-rr*.68}]);pair(rand(.31,.37),rand(.52,.61),rand(.47,.60),false);
  preset(motif,0,cy,rr,0,3);
  if(c.n<=8)pair(rand(.49,.54),rand(.64,.69),rand(.32,.43),false,'star-4',rand(.04,.053));
 }
 return ops.map(op=>({...op,design:3}));
}
function designQuality(paths,c){
 const rings=tree(paths),coverage=Math.abs(paths.reduce((a,p)=>a+area(p),0))/(S*S*Math.PI*(c.D/2)**2);
 const holes=rings.filter(r=>r.depth%2),tiny=holes.filter(r=>r.area/(S*S)<c.min*c.min*.45).length;
 return {coverage,holes:holes.length,tiny,clean:coverage>=.045&&coverage<=.57&&holes.length<=c.n*5+4&&tiny<=Math.max(1,c.n/3)};
}
Object.assign(G,{TAU,S,clamp,dist,copy,point,xy,circle,positive,area,clip,offset,tree,rotate,canonical,copies,smooth,resamplePath,freehand,bezier,stroke,presets,names,sampleShape,legacySampleShape,motifShape,figure,operation,warp,build,referenceDiameter,referenceConfig,toReferenceMm,fromReferenceMm,scalePaths,fillHole,final,analyze,bevelSize,bevelThickness,loopInfo,repairThin,bridgeComponents,connectComponents,repairModel,families,random,designQuality});
})(window.SnowGeo={});
