/* Shared vector geometry for drawing, preview and STL. All coordinates in mm, Clipper integers. */
(function(G){
'use strict';
const TAU=Math.PI*2,S=1000,clamp=(v,a,b)=>Math.max(a,Math.min(v,b)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const point=(x,y)=>({X:Math.round(x*S),Y:Math.round(y*S)}),xy=p=>({x:p.X/S,y:p.Y/S}),copy=o=>JSON.parse(JSON.stringify(o));
const circle=(x,y,r,n=48)=>Array.from({length:n},(_,i)=>point(x+r*Math.cos(i*TAU/n),y+r*Math.sin(i*TAU/n)));
const area=p=>ClipperLib.Clipper.Area(p),positive=p=>{if(area(p)<0)p.reverse();return p;};
function clip(a,b=[],kind='union'){
 if(!a.length)return kind==='union'?copy(b):[];
 let c=new ClipperLib.Clipper();c.StrictlySimple=true;
 c.AddPaths(a,ClipperLib.PolyType.ptSubject,true);if(b.length)c.AddPaths(b,ClipperLib.PolyType.ptClip,true);
 let r=new ClipperLib.Paths(),op={union:ClipperLib.ClipType.ctUnion,diff:ClipperLib.ClipType.ctDifference,intersection:ClipperLib.ClipType.ctIntersection}[kind];
 c.Execute(op,r,ClipperLib.PolyFillType.pftNonZero,ClipperLib.PolyFillType.pftNonZero);
 return ClipperLib.Clipper.CleanPolygons(r,12).filter(p=>p.length>2&&Math.abs(area(p))>30);
}
function offset(p,d){if(!p.length)return[];let c=new ClipperLib.ClipperOffset(2,12);c.AddPaths(p,ClipperLib.JoinType.jtRound,ClipperLib.EndType.etClosedPolygon);let r=new ClipperLib.Paths();c.Execute(r,d*S);return r.filter(p=>p.length>2);}
function tree(p){const rings=p.map(p=>({p,area:Math.abs(area(p)),parent:-1,depth:0})).sort((a,b)=>b.area-a.area);for(let i=0;i<rings.length;i++)for(let j=i-1;j>=0;j--)if(ClipperLib.Clipper.PointInPolygon(rings[i].p[0],rings[j].p)!==0){rings[i].parent=j;rings[i].depth=rings[j].depth+1;break;}return rings;}
function rotate(q,a){return{x:q.x*Math.cos(a)-q.y*Math.sin(a),y:q.x*Math.sin(a)+q.y*Math.cos(a)};}
function canonical(p,n){return rotate(p,Math.round(Math.atan2(p.x,p.y)*n/TAU)*TAU/n);}
function transform(polys,a,mirror){return polys.map(p=>{let q=p.map(v=>{let u=xy(v);if(mirror)u.x=-u.x;u=rotate(u,a);return point(u.x,u.y);});if(mirror)q.reverse();return q;});}
function copies(polys,c){let out=[];for(let i=0;i<c.n;i++){const a=i*TAU/c.n;out.push(...transform(polys,a,false));if(c.mirror)out.push(...transform(polys,a,true));}return clip(out);}
function smooth(p,passes=2){if(p.length<3)return p;let a=p;for(let k=0;k<passes;k++)a=a.map((v,i)=>i===0||i===a.length-1?v:{x:(a[i-1].x+4*v.x+a[i+1].x)/6,y:(a[i-1].y+4*v.y+a[i+1].y)/6});return a;}
function bezier(p){if(p.length<=2)return p;if(p.length===3)return Array.from({length:31},(_,i)=>{let t=i/30,u=1-t;/* middle point lies on curve */let k={x:2*p[1].x-(p[0].x+p[2].x)/2,y:2*p[1].y-(p[0].y+p[2].y)/2};return{x:u*u*p[0].x+2*u*t*k.x+t*t*p[2].x,y:u*u*p[0].y+2*u*t*k.y+t*t*p[2].y};});
 let a=[];for(let i=0;i<p.length-1;i++){let p0=p[Math.max(0,i-1)],p1=p[i],p2=p[i+1],p3=p[Math.min(p.length-1,i+2)];for(let j=0;j<12;j++){let t=j/12,t2=t*t,t3=t2*t,f=k=>.5*((2*p1[k])+(-p0[k]+p2[k])*t+(2*p0[k]-5*p1[k]+4*p2[k]-p3[k])*t2+(-p0[k]+3*p1[k]-3*p2[k]+p3[k])*t3);a.push({x:f('x'),y:f('y')});}}a.push(p.at(-1));return a;
}
function stroke(points,w,profile=0){
 if(!points.length)return[];
 const lens=[0];for(let i=1;i<points.length;i++)lens.push(lens[i-1]+dist(points[i-1],points[i]));
 let total=lens.at(-1)||1;
 const r=(i)=>{if(!profile)return w/2;let t=lens[i]/total,cap=[0,.07,.17,.27,.39][profile]??.15;let q=Math.min(1,t/(cap||1),(1-t)/(cap||1));return w/2*Math.max(.055,Math.pow(q,[1,1.8,1.1,.64,.34][profile]??1));};
 let p=points.map((q,i)=>({...q,r:r(i)})),out=p.map(q=>circle(q.x,q.y,q.r,16));
 for(let i=1;i<p.length;i++){let a=p[i-1],b=p[i],d=dist(a,b);if(d<.00001)continue;let nx=-(b.y-a.y)/d,ny=(b.x-a.x)/d;out.push(positive([point(a.x+nx*a.r,a.y+ny*a.r),point(a.x-nx*a.r,a.y-ny*a.r),point(b.x-nx*b.r,b.y-ny*b.r),point(b.x+nx*b.r,b.y+ny*b.r)]));}
 return clip(out);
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
 case'snowman':return clip([circle(0,-.48,.51,48),circle(0,.29,.39,48),circle(0,.74,.27,48),polygon([[-.42,.84],[.42,.84],[.42,.94],[-.42,.94]])])[0];
 case'gingerbread':return clip([circle(0,.65,.34,40),polygon([[-.27,.33],[.27,.33],[.86,.08],[.8,-.16],[.27,-.04],[.43,-.91],[.07,-1],[0,-.36],[-.07,-1],[-.43,-.91],[-.27,-.04],[-.8,-.16],[-.86,.08]])])[0];
 case'deer':return polygon([[-.16,-1],[.16,-1],[.39,-.55],[.42,-.01],[.74,.17],[.91,.54],[.74,.55],[.57,.26],[.54,.66],[.69,.99],[.53,1],[.37,.74],[.36,.38],[.13,.53],[-.13,.53],[-.36,.38],[-.37,.74],[-.53,1],[-.69,.99],[-.54,.66],[-.57,.26],[-.74,.55],[-.91,.54],[-.74,.17],[-.42,-.01],[-.39,-.55]]);
 case'geo-square':return polygon([[-.85,-.85],[.85,-.85],[.85,.85],[-.85,.85]]);
 case'geo-heart':return polygon(Array.from({length:80},(_,i)=>{let t=i*TAU/80;return[Math.pow(Math.sin(t),3),(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))/17];}));
 case'geo-drop':return polygon(Array.from({length:64},(_,i)=>{let t=i*TAU/64;return[.72*Math.sin(t)*(1-.3*Math.cos(t)),.98*Math.cos(t)];}));
 default:return circle(0,0,1);
 }
}
const presets=[
 ['center-circle','center-star','center-rosette','center-concave'],
 ['star-3','star-4','star-5','star-6'],
 ['dome','onion','spire','gothic'],
 ['fir','snowman','gingerbread','deer'],
 ['geo-square','geo-circle','geo-heart','geo-drop']
];
const names={'center-circle':'Круглый центр','center-star':'Звёздный центр','center-rosette':'Розетка','center-concave':'Вогнутая розетка','star-3':'Трёхлучевая звезда','star-4':'Четырёхлучевая звезда','star-5':'Пятилучевая звезда','star-6':'Шестилучевая звезда',dome:'Купол',onion:'Маковка',spire:'Шпиль',gothic:'Готика',fir:'Ёлка',snowman:'Снеговик',gingerbread:'Пряничный человечек',deer:'Голова оленя','geo-square':'Квадрат','geo-circle':'Круг','geo-heart':'Сердце','geo-drop':'Капля'};
function figure(op,c){
 let p=sampleShape(op.id),R=c.D/2;
 let out=p.map(v=>{let q=rotate({x:v.X/S*op.size*R,y:v.Y/S*op.size*R},op.angle);return point(q.x+op.x*R,q.y+op.y*R);});
 if(op.fill===3)return[positive(out)];
 /* Hollow contour has a genuine hole. Clipper inward offset can disappear on a narrow shape:
    do not simulate with paint; return the geometric contour that fits. */
 let hole=offset([positive(out)],-op.w*(op.scale??1));return clip([positive(out)],hole,'diff');
}
function variantShape(p,c){return copies(p,c);}
function operation(op,c){
 let R=c.D/2;
 if(op.type==='text')return G.monogram(op,c);
 if(op.type==='figure')return variantShape(figure(op,c),c);
 if(op.type==='poly'){let p=op.rings.map(r=>r.map(v=>point(v.x*R,v.y*R)));return op.absolute?clip(p):variantShape(p,c);}
 if(op.type==='stroke'||op.type==='erase'){
 let q=op.points.map(v=>({x:v.x*R,y:v.y*R}));if(op.curve)q=bezier(q);else if(op.smooth)q=smooth(q,2);
 return variantShape(stroke(q,op.w,op.profile||0),c);
 }return [];
}
function densify(p,step){let a=[];for(let i=0;i<p.length;i++){let u=xy(p[i]),v=xy(p[(i+1)%p.length]),m=Math.max(1,Math.ceil(dist(u,v)/step));for(let j=0;j<m;j++)a.push({x:u.x+(v.x-u.x)*j/m,y:u.y+(v.y-u.y)*j/m});}return a;}
function warp(paths,op,c){
 const R=c.D/2,r=op.radius,segments=[];
 for(let i=1;i<op.points.length;i++){let a=op.points[i-1],b=op.points[i];for(let j=0;j<c.n;j++)for(let f=0;f<=(c.mirror?1:0);f++){let ang=j*TAU/c.n,q=rotate({x:a.x*(f?-1:1)*R,y:a.y*R},ang),p=rotate({x:b.x*(f?-1:1)*R,y:b.y*R},ang);segments.push({a:q,b:p});}}
 const converted=paths.map(p=>densify(p,Math.max(.7,r/6)).map(v=>{
  let q={...v};for(let k=0;k<segments.length;k+=c.n*(c.mirror?2:1)){let dx=0,dy=0,ws=0;for(let i=k;i<Math.min(segments.length,k+c.n*(c.mirror?2:1));i++){let seg=segments[i],d=dist(q,seg.a);if(d>=r)continue;let w=(1-(d/r)**2)**2;dx+=(seg.b.x-seg.a.x)*w;dy+=(seg.b.y-seg.a.y)*w;ws+=w;}
   if(ws&&Math.hypot(q.x,q.y)>.25){q.x+=dx*op.strength/Math.max(1,ws);q.y+=dy*op.strength/Math.max(1,ws);}
  }return point(q.x,q.y);
 }));
 return clip(converted);
}
function build(ops,c,preview=null){
 let p=[];
 for(let op of preview?[...ops,preview]:ops){
  if(op.type==='warp'){p=warp(p,op,c);continue;}
  let q=operation(op,c);
  if(op.type==='erase')p=clip(p,q,'diff');else p=clip(p,q,'union');
 }
 return p;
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
 const v=xy(best),r=Math.hypot(v.x,v.y)||1,dir={x:v.x/r,y:v.y/r},hole=1.2+bevelSize(c),outer=Math.max(2.5,hole+c.min+.15);
 return {x:v.x+dir.x*outer*.3,y:v.y+dir.y*outer*.3,hole,outer,angle:Math.atan2(dir.x,dir.y)};
}
function final(p,c){let out=p;if(c.loop&&out.length){const l=loopInfo(out,c);
 out=clip(out,[circle(l.x,l.y,l.outer,72)]);out=clip(out,[circle(l.x,l.y,l.hole,72)],'diff');
 }return out;}
function analyze(p,c){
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
const families=['crystal','botanical','lace','gothic','ornament','fairytale'];
function seeded(seed){let x=seed>>>0;return()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296;};}
function random(c,opts={}){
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
 return ops;
}
function designQuality(paths,c){
 const rings=tree(paths),coverage=Math.abs(paths.reduce((a,p)=>a+area(p),0))/(S*S*Math.PI*(c.D/2)**2);
 const holes=rings.filter(r=>r.depth%2),tiny=holes.filter(r=>r.area/(S*S)<c.min*c.min*.45).length;
 return {coverage,holes:holes.length,tiny,clean:coverage>=.045&&coverage<=.57&&holes.length<=c.n*5+4&&tiny<=Math.max(1,c.n/3)};
}
Object.assign(G,{TAU,S,clamp,dist,copy,point,xy,circle,positive,area,clip,offset,tree,rotate,canonical,copies,smooth,bezier,stroke,presets,names,sampleShape,figure,operation,warp,build,fillHole,final,analyze,bevelSize,bevelThickness,loopInfo,families,random,designQuality});
})(window.SnowGeo={});
