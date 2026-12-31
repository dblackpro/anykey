/* 3D preview, print mesh / binary STL and lazy festive scene. */
(function(P,G){
'use strict';
const T=window.THREE;
function shapeOf(p,path){const a=p.map(q=>new T.Vector2(q.X/G.S,q.Y/G.S));path.moveTo(a[0].x,a[0].y);for(let i=1;i<a.length;i++)path.lineTo(a[i].x,a[i].y);path.closePath();return path;}
function shapesOf(paths){const t=G.tree(paths);return t.flatMap((r,i)=>r.depth%2?[]:[Object.assign(shapeOf(r.p,new T.Shape()),{holes:t.filter(x=>x.parent===i&&x.depth%2).map(x=>shapeOf(x.p,new T.Path()))})]);}
function makeGeometry(paths,c){if(!paths.length)return null;const sh=shapesOf(paths),b=G.bevelSize(c),vertical=Math.min(G.bevelThickness(c),Math.max(0,c.H/2-.0005)),g=new T.ExtrudeGeometry(sh,{depth:c.H-2*vertical,bevelEnabled:b>0&&vertical>0,bevelThickness:vertical,bevelSize:b,bevelOffset:-b,bevelSegments:c.edge==='round'?8:1,curveSegments:12,steps:1});if(vertical)g.translate(0,0,vertical);g.computeBoundingBox();g.userData.silhouette=paths;return g;}
function flatGeometry(paths){return paths?.length?new T.ShapeGeometry(shapesOf(paths)):null;}
function check(g){if(!g)return{count:0,bad:0,degenerate:0};let p=g.getAttribute('position'),edges=new Map(),count=0,degenerate=0;const k=i=>[p.getX(i),p.getY(i),p.getZ(i)].map(x=>Math.round(x*10000)).join(',');for(let i=0;i<p.count;i+=3){let v=[k(i),k(i+1),k(i+2)];if(new Set(v).size<3){degenerate++;continue;}count++;for(let j=0;j<3;j++){let a=v[j],b=v[(j+1)%3],id=a<b?a+'|'+b:b+'|'+a;edges.set(id,(edges.get(id)||0)+1);}}let bad=0;for(let v of edges.values())if(v!==2)bad++;return{count,bad,degenerate};}
function stl(g){let p=g.getAttribute('position'),tri=[];for(let i=0;i<p.count;i+=3){let a=new T.Vector3().fromBufferAttribute(p,i),b=new T.Vector3().fromBufferAttribute(p,i+1),d=new T.Vector3().fromBufferAttribute(p,i+2),n=new T.Vector3().subVectors(b,a).cross(new T.Vector3().subVectors(d,a));if(n.lengthSq()<1e-14)continue;tri.push([n.normalize(),a,b,d]);}let out=new ArrayBuffer(84+50*tri.length),v=new DataView(out);v.setUint32(80,tri.length,true);let offset=84;for(let t of tri){for(let q of t)for(let x of [q.x,q.y,q.z]){v.setFloat32(offset,x,true);offset+=4;}v.setUint16(offset,0,true);offset+=2;}return out;}
// The catalogue stores original RGBA stops. Rendering is intentionally an
// illustration of the material, not a calibrated filament photograph.
const HEX=/^#[0-9a-f]{6}$/i,DEFAULT_BACKGROUND='#D5E0E7';
function materialAppearance(c){
 const id=typeof c.material==='object'?c.material?.id:c.material,entry=window.SnowMaterials?.find(v=>v.id===String(id)),colors=entry?.colors||[(HEX.test(c.color||'')?c.color:'#FFFFFF')+'FF'],type=entry?.type||'',is=(pattern)=>pattern.test(type);
 let roughness=.46,metalness=.04,emissiveIntensity=0;
 if(is(/PETG/)){roughness=.34;metalness=.03;}
 if(is(/Matte|Aero|Wood/)){roughness=.85;metalness=.01;}
 if(is(/Silk/)){roughness=.23;metalness=.34;}
 if(is(/Metal/)){roughness=.27;metalness=.62;}
 if(is(/Sparkle|Galaxy/)){roughness=.32;metalness=.34;}
 if(is(/-CF/)){roughness=.7;metalness=.08;}
 if(is(/Glow/)){roughness=.58;emissiveIntensity=.18;}
 const alpha=Math.min(...colors.map(v=>parseInt(v.slice(7,9),16)/255)),opacity=is(/Translucent/)?G.clamp(alpha,.23,.95):G.clamp(alpha,.23,1);
 const display=colors.map(v=>v.toUpperCase()==='#00000000'?'#DAEDF2':v.slice(0,7));
 return{entry,display,alpha,opacity,roughness,metalness,emissiveIntensity,pattern:entry?.effect||'solid'};
}
function srgb(hex){return new T.Color(hex).convertSRGBToLinear();}
function applyMaterial(mat,g,c){
 const a=materialAppearance(c),multi=!!(g&&a.display.length>1),transparent=a.opacity<1;
 const recompile=mat.transparent!==transparent||mat.vertexColors!==multi;
 mat.color.copy(multi?new T.Color(0xffffff):srgb(a.display[0]));
 mat.roughness=a.roughness;mat.metalness=a.metalness;
 mat.emissive.copy(a.emissiveIntensity?srgb(a.display[0]):new T.Color(0));mat.emissiveIntensity=a.emissiveIntensity;
 mat.transparent=transparent;mat.opacity=a.opacity;mat.depthWrite=!transparent;mat.vertexColors=multi;
 if(g){
  if(multi){
   const key=a.display.join(',')+':'+a.pattern;
   if(g.userData.previewPalette!==key||!g.getAttribute('color')){
    if(!g.boundingBox)g.computeBoundingBox();const p=g.getAttribute('position'),box=g.boundingBox,width=Math.max(.001,box.max.x-box.min.x),height=Math.max(.001,box.max.y-box.min.y),data=new Float32Array(p.count*3),palette=a.display.map(srgb),sample=new T.Color();
    for(let i=0;i<p.count;i++){
     // Gradient filament uses a continuous color transition; co-extruded
     // multi-color filament is represented by narrow blends between bands.
     const x=(p.getX(i)-box.min.x)/width,y=(p.getY(i)-box.min.y)/height,t=G.clamp(.77*x+.23*y,0,1);
     if(a.pattern==='multicolor'){
      const u=t*palette.length,j=Math.min(palette.length-1,Math.floor(u)),f=u-j;
      sample.copy(palette[j]);if(j+1<palette.length&&f>.86)sample.lerp(palette[j+1],G.clamp((f-.86)/.14,0,1));
     }else{
      const u=t*(palette.length-1),j=Math.min(palette.length-2,Math.floor(u));sample.copy(palette[j]).lerp(palette[j+1],u-j);
     }
     data[i*3]=sample.r;data[i*3+1]=sample.g;data[i*3+2]=sample.b;
    }
    g.setAttribute('color',new T.BufferAttribute(data,3));g.userData.previewPalette=key;
   }
  }else if(g.getAttribute('color')){g.deleteAttribute('color');delete g.userData.previewPalette;}
 }
 if(recompile)mat.needsUpdate=true;
 return a;
}
function lights(s,tree=false){
 // The foreground ornament is lit independently of the colored backdrop.
 // Keep white/metallic PLA neutral rather than bathing it in yellow light.
 s.add(new T.HemisphereLight(tree?0xeaf4ff:0xe4f5ff,tree?0x646e69:0x35405d,tree?.61:.9));
 let key=new T.DirectionalLight(tree?0xfffcf8:0xfff4e3,tree?1.55:.9);key.position.set(45,tree?-85:-70,tree?115:140);s.add(key);
 let fill=new T.DirectionalLight(tree?0xd9e8ff:0x69d5ff,tree?.34:.4);fill.position.set(-80,50,45);s.add(fill);
}
function cylinder(parent,a,b,r1,r2,material,segments=7){let dir=new T.Vector3().subVectors(b,a),mesh=new T.Mesh(new T.CylinderGeometry(r2,r1,dir.length(),segments),material);mesh.position.copy(a).add(b).multiplyScalar(.5);mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());parent.add(mesh);return mesh;}
function rng(seed){return()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};}
function spruce(scene,D){
 const rnd=rng(6184),group=new T.Group();scene.add(group);const B=D*.009,wood=new T.MeshStandardMaterial({color:0x665036,roughness:.99}),twigMat=new T.MeshStandardMaterial({color:0x717047,roughness:.95});
 // A single diagonal spruce lap, as on a real ornament: continuous woody
 // stem with attached shoots. The cord is tied on its actual centerline.
 const root=new T.Vector3(D*.43,D*.105,D*.82),tip=new T.Vector3(-D*.34,D*.01,D*.61),dir=tip.clone().sub(root).normalize(),side=new T.Vector3().crossVectors(dir,new T.Vector3(0,1,0)).normalize(),branches=[{a:root,b:tip,main:true}];
 cylinder(group,root,tip,B*1.1,B*.23,wood,8);
 for(let k=1;k<=8;k++){let t=k/9,from=root.clone().lerp(tip,t),sign=k%2===0?1:-1,l=D*(.10+.08*rnd())*(1-.18*t),lateral=side.clone().multiplyScalar(sign),aim=from.clone().addScaledVector(dir,l*.57).addScaledVector(lateral,l*.72).add(new T.Vector3(0,(k%3-1)*l*.52,0));cylinder(group,from,aim,B*.43,B*.08,twigMat,6);branches.push({a:from,b:aim,main:false});}
 // Continue the parent twig upward out of the picture. The visible lap,
 // attachment and original lower framing remain unchanged; there is no
 // exposed, floating stem end even with the permitted camera pitch.
 const upperRoot=new T.Vector3(D*.54,D*.17,D*1.78),shoulder=new T.Vector3(D*.55,D*.135,D*1.13);
 cylinder(group,upperRoot,shoulder,B*1.75,B*1.42,wood,8);
 cylinder(group,shoulder,root,B*1.42,B*1.1,wood,8);
 branches.push({a:upperRoot,b:shoulder,main:true},{a:shoulder,b:root,main:true});
 const tiePoint=root.clone().lerp(tip,.43/.77);
 // A slightly curved, flattened conifer needle, not a hair. Shared instances
 // limit geometry cost while preserving individual length, width and tone.
 const needleGeo=new T.CylinderGeometry(.035,1,1,5,4,false),np=needleGeo.getAttribute('position');
 for(let i=0;i<np.count;i++){const y=np.getY(i)+.5;np.setX(i,np.getX(i)+Math.pow(y,2)*1.45);np.setZ(i,np.getZ(i)+Math.sin(y*Math.PI*.7)*.38);}needleGeo.computeVertexNormals();
 const needleMat=new T.MeshStandardMaterial({color:0xffffff,roughness:.76}),needles=[];
 for(let b of branches){let len=b.a.distanceTo(b.b),num=Math.max(16,Math.round(len/D*(b.main?520:360))),axis=b.b.clone().sub(b.a).normalize(),perp=new T.Vector3().crossVectors(axis,new T.Vector3(0,1,0)).normalize(),up=new T.Vector3().crossVectors(axis,perp).normalize();
  for(let i=0;i<num;i++){let t=(i+.5)/num,phase=i*2.39996+rnd()*.55,center=b.a.clone().lerp(b.b,t),l=D*(.12+.08*rnd()*(1-.15*t)),out=perp.clone().multiplyScalar(Math.cos(phase)).addScaledVector(up,Math.sin(phase));let needleDir=out.multiplyScalar(.85).addScaledVector(axis,.37+.31*rnd()).normalize(),start=center.clone().addScaledVector(needleDir,b.main?D*.004:D*.002),end=start.clone().addScaledVector(needleDir,l);needles.push({a:start,b:end,color:new T.Color().setHSL(.273+rnd()*.054,.49+rnd()*.24,.18+rnd()*.17),radius:D*(.005+.0057*rnd())});}}
 const inst=new T.InstancedMesh(needleGeo,needleMat,needles.length),obj=new T.Object3D();
 needles.forEach((v,i)=>{let d=v.b.clone().sub(v.a);obj.position.copy(v.a).add(v.b).multiplyScalar(.5);obj.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.clone().normalize());obj.scale.set(v.radius,d.length(),v.radius*.58);obj.updateMatrix();inst.setMatrixAt(i,obj.matrix);inst.setColorAt(i,v.color);});group.add(inst);return{group,tiePoint,tieDirection:dir};
}
function festiveBackground(){
 const size=512,canvas=document.createElement('canvas'),background=document.createElement('canvas');canvas.width=canvas.height=background.width=background.height=size;
 const ctx=canvas.getContext('2d'),bg=background.getContext('2d'),rnd=rng(729),tex=new T.CanvasTexture(canvas);tex.encoding=T.sRGBEncoding;
 // One static multilayer illustration behind the real foreground lap.
 // Shadowed branch silhouettes are generated from scratch and gently blurred.
 let base=bg.createRadialGradient(size*.52,size*.46,15,size*.48,size*.48,size*.76);
 base.addColorStop(0,'#174136');base.addColorStop(.51,'#0B2C27');base.addColorStop(1,'#031615');bg.fillStyle=base;bg.fillRect(0,0,size,size);
 function distantBranch(x,y,angle,length,color,spread,width,blur){
   bg.save();bg.translate(x,y);bg.rotate(angle);if('filter'in bg)bg.filter='blur('+blur+'px)';
   bg.lineCap='round';bg.lineWidth=width;bg.strokeStyle=color;bg.beginPath();bg.moveTo(0,0);bg.quadraticCurveTo(length*.5,-length*.018,length,0);bg.stroke();
   for(let j=1;j<=15;j++){let t=j/16,px=length*t,py=-Math.sin(Math.PI*t)*length*.014,ln=length*spread*(.91-.63*t)*(.82+rnd()*.30);for(let sign of [-1,1]){bg.lineWidth=Math.max(2,width*.44*(1-.38*t));bg.beginPath();bg.moveTo(px,py);bg.quadraticCurveTo(px+ln*.25,py+sign*ln*.56,px+ln*.74,py+sign*ln);bg.stroke();}}
   bg.restore();
 }
 for(let layer=0;layer<3;layer++){let color=['rgba(5,22,25,.5)','rgba(5,46,38,.51)','rgba(14,65,48,.46)'][layer],blur=[10,6,3][layer];for(let i=0;i<8;i++){const left=i%2===0,x=left?-36:548,y=(i/8)*580-38+(rnd()-.5)*68,a=(left?0:Math.PI)+(rnd()-.5)*.8,length=180+rnd()*175;distantBranch(x,y,a,length,color,.22+rnd()*.12,5+layer*2,blur);}}
 let vignette=bg.createRadialGradient(size*.50,size*.48,size*.18,size*.50,size*.48,size*.75);vignette.addColorStop(0,'rgba(0,9,10,0)');vignette.addColorStop(1,'rgba(0,7,10,.48)');bg.fillStyle=vignette;bg.fillRect(0,0,size,size);
 // Separate three depths: distant blurred glow, middle bulbs and sharp
 // small lights. Warm gold and ice-turquoise together, never a yellow wash.
 const balls=Array.from({length:64},(_,i)=>{let far=i<13,mid=i<37;return{x:rnd()*size,y:rnd()*size,r:far?10+rnd()*18:mid?4+rnd()*7:1.9+rnd()*3.6,phase:rnd()*6,alpha:far?.09+rnd()*.14:mid?.25+rnd()*.29:.42+rnd()*.37,gold:rnd()<.48,far,mid};});
 function paint(t=0){ctx.drawImage(background,0,0);for(let b of balls){let a=b.alpha*(.89+.11*Math.sin(t*.62+b.phase)),g=ctx.createRadialGradient(b.x,b.y,0,b.x,b.y,b.r*1.35),core=b.gold?'255,237,159':'169,255,248',halo=b.gold?'255,192,79':'65,214,209';
  g.addColorStop(0,'rgba('+core+','+a+')');g.addColorStop(b.far?.16:.23,'rgba('+core+','+(a*.76)+')');g.addColorStop(.50,'rgba('+halo+','+(a*.27)+')');g.addColorStop(1,'rgba('+halo+',0)');ctx.fillStyle=g;ctx.fillRect(b.x-b.r*1.35,b.y-b.r*1.35,b.r*2.7,b.r*2.7);
 }tex.needsUpdate=true;}paint();return{tex,paint};
}
function treeDecor(D,H=2.6){let scene=new T.Scene();const bg=festiveBackground();scene.background=bg.tex;lights(scene,true);
 const spruceLap=spruce(scene,D),branch=spruceLap.group,pendulum=new T.Group();pendulum.position.copy(spruceLap.tiePoint);scene.add(pendulum);
 const gold=new T.MeshStandardMaterial({color:0xe9b657,roughness:.39,metalness:.56}),thread=new T.MeshStandardMaterial({color:0xf5d58b,roughness:.34,metalness:.52}),ribbon=new T.Group();pendulum.add(ribbon);
 const hanger=D*.43,cordR=G.clamp(D*.0078,.36,.62),sep=G.clamp(D*.0063,.41,.72),clearance=H*.5+cordR*1.2+.22,lift=Math.min(hanger*.28,Math.max(1.3,Math.min(3.4,D*.045)));
 // A small tie encircles the actual oblique branch, rather than floating
 // nearby. The two strands hang almost straight, with a woven gold highlight.
 const axis=spruceLap.tieDirection,perp=new T.Vector3().crossVectors(axis,new T.Vector3(0,1,0)).normalize(),up=new T.Vector3().crossVectors(axis,perp).normalize(),wrap=[];
 for(let i=0;i<=24;i++){let a=i/24*Math.PI*2;wrap.push(perp.clone().multiplyScalar(Math.cos(a)*(D*.006+cordR)).addScaledVector(up,Math.sin(a)*(D*.006+cordR)).addScaledVector(axis,(i/24-.5)*cordR));}
 const tube=(points,steps,r,material)=>ribbon.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),steps,r,7,false),material));
 tube(wrap,32,cordR,gold);
 const knot=new T.Mesh(new T.SphereGeometry(cordR*1.35,8,7),gold);knot.position.set(0,0,-cordR);ribbon.add(knot);
 const top=D*.015,straight=(sign,t)=>new T.Vector3(sign*sep*(1-.16*t)+D*.0018*Math.sin(t*Math.PI),sign*clearance*Math.pow(t,6),-top-(hanger-lift-top)*t),strand=(sign)=>Array.from({length:25},(_,i)=>straight(sign,i/24));
 const front=strand(-1),back=strand(1),p=[...front,new T.Vector3(-sep*.25,-clearance,-hanger+lift*.28),new T.Vector3(0,-clearance,-hanger),new T.Vector3(0,-clearance*.5,-hanger),new T.Vector3(0,0,-hanger),new T.Vector3(0,clearance*.5,-hanger),new T.Vector3(0,clearance,-hanger),new T.Vector3(sep*.25,clearance,-hanger+lift*.28),...back.reverse()];
 tube(p,100,cordR,gold);
 for(let sign of [-1,1]){const weave=[];for(let i=0;i<=144;i++){const t=i/144,v=straight(sign,t),a=t*Math.PI*2*12;v.x+=Math.cos(a)*cordR*.83;v.y+=Math.sin(a)*cordR*.83;weave.push(v);}tube(weave,144,cordR*.16,thread);}
 const modelAnchor=new T.Group();modelAnchor.position.z=-hanger;pendulum.add(modelAnchor);return{scene,branch,pendulum,anchor:modelAnchor,tex:bg.tex,paintBackground:bg.paint,D,H};
}
class Viewer{
 constructor(host){
  this.host=host;this.available=false;this.mode='normal';this.spinning=false;this.treeAnimating=true;this.treeYaw=0;this.treePitch=0;this.treeYawTarget=0;this.treePitchTarget=0;this.treeTime=0;this.treeBgAt=0;this.viewMode='iso';this.enabledMusic=true;this.active=false;this.lastFrame=0;this.model=null;this.geometry=null;this.mat=new T.MeshStandardMaterial({color:0xf4f7ff,roughness:.46,metalness:.04});this.normal=new T.Scene();this.normal.background=srgb(DEFAULT_BACKGROUND);lights(this.normal);this.flatScene=new T.Scene();this.flatScene.background=this.normal.background;lights(this.flatScene);this.camera=new T.PerspectiveCamera(42,1,.1,1500);this.camera.up.set(0,0,1);this.flatCamera=new T.OrthographicCamera(-1,1,1,-1,.001,1500);this.flatCamera.up.set(0,1,0);
  try{this.renderer=new T.WebGLRenderer({antialias:true,alpha:false});this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.75));this.renderer.outputEncoding=T.sRGBEncoding;host.prepend(this.renderer.domElement);this.controls=new T.OrbitControls(this.camera,this.renderer.domElement);this.controls.enableDamping=true;this.controls.dampingFactor=.12;this.controls.enablePan=false;this.controls.minDistance=15;this.controls.maxDistance=650;this.controls.rotateSpeed=.75;this.controls.addEventListener('change',()=>this.changed=true);this.available=true;}catch(e){document.getElementById('viewerError').hidden=false;return;}
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(host);this.visibility=new IntersectionObserver(v=>{this.active=v[0].isIntersecting;this.changed=true;this.syncAudio();});this.visibility.observe(host);document.addEventListener('visibilitychange',()=>{this.changed=true;this.syncAudio();});
  const surface=this.renderer.domElement;let drag=null;
  surface.addEventListener('pointerdown',e=>{if(this.mode!=='tree'||e.button>0||drag)return;e.preventDefault();drag={id:e.pointerId,x:e.clientX,y:e.clientY};surface.setPointerCapture(e.pointerId);});
  surface.addEventListener('pointermove',e=>{if(this.mode!=='tree'||!drag||e.pointerId!==drag.id)return;e.preventDefault();const w=surface.clientWidth||300,dx=(e.clientX-drag.x)/w*4.4,dy=(e.clientY-drag.y)/w*2.3;drag.x=e.clientX;drag.y=e.clientY;this.treeYawTarget-=dx;
   const limit=.24,q=this.treePitchTarget,away=Math.sign(dy)===Math.sign(q),resistance=away?Math.max(.045,1-Math.pow(Math.abs(q)/limit,2)) : 1;
   this.treePitchTarget=G.clamp(q+dy*resistance,-limit,limit);this.changed=true;});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(event,e=>{if(drag?.id===e.pointerId)drag=null;});
  this.resize();this.reset('iso');this.changed=true;
  this.animate=ms=>{requestAnimationFrame(this.animate);if(document.hidden||!this.active)return;if(ms-this.lastFrame<33)return;const dt=Math.min(.10,(ms-this.lastFrame)/1000);this.lastFrame=ms;
   if(this.mode==='tree'&&this.festive){
    const moving=Math.abs(this.treeYawTarget-this.treeYaw)>.0005||Math.abs(this.treePitchTarget-this.treePitch)>.0005;
    this.treeYaw+=(this.treeYawTarget-this.treeYaw)*.22;this.treePitch+=(this.treePitchTarget-this.treePitch)*.22;
    if(moving)this.treeCamera();
    if(this.treeAnimating){this.treeTime+=dt;let t=this.treeTime;this.festive.pendulum.rotation.y=Math.sin(t*.9)*.047;this.festive.pendulum.rotation.x=Math.sin(t*.71+.5)*.021;this.festive.anchor.rotation.z=(t*.27)%(Math.PI*2);if(ms-this.treeBgAt>250){this.festive.paintBackground(t);this.treeBgAt=ms;}}
    if(moving||this.treeAnimating||this.changed){this.changed=false;this.render();}
   }else if(this.mode==='normal'){this.controls.autoRotate=this.spinning&&this.viewMode!=='top';this.controls.autoRotateSpeed=2;this.controls.update();if(this.changed||this.spinning){this.changed=false;this.render();}}
  };requestAnimationFrame(this.animate);
 }
 resize(){if(!this.available)return;let w=this.host.clientWidth||300,h=this.host.clientHeight||300;this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();if(this.mode==='tree')this.treeCamera();this.changed=true;}
 treeCamera(){let d=this.c?.D||70,r=d*2.68/Math.min(1,this.camera.aspect||1),yaw=this.treeYaw,pitch=this.treePitch,targetZ=-d*.02;this.camera.position.set(Math.sin(yaw)*Math.cos(pitch)*r,-Math.cos(yaw)*Math.cos(pitch)*r,targetZ+Math.sin(pitch)*r);this.camera.lookAt(0,0,targetZ);}
 reset(mode=this.viewMode){if(!this.available)return;let d=this.c?.D||70;this.viewMode=mode;this.camera.near=Math.max(.001,d*.001);this.camera.far=Math.max(1500,d*16);this.camera.updateProjectionMatrix();this.controls.enabled=this.mode==='normal';this.controls.autoRotate=false;if(this.mode==='tree'){this.treeYaw=this.treeYawTarget=0;this.treePitch=this.treePitchTarget=0;this.treeCamera();}
 else{this.controls.minAzimuthAngle=-Infinity;this.controls.maxAzimuthAngle=Infinity;this.controls.minPolarAngle=0;this.controls.maxPolarAngle=Math.PI;this.controls.minDistance=Math.max(.05,d*.15);this.controls.maxDistance=Math.max(25,d*7);this.controls.enableRotate=mode!=='top';this.controls.target.set(0,0,(this.c?.H||2.6)/2);if(mode==='top')this.camera.position.set(0,-d*.0001,d*1.6);else this.camera.position.set(d*.68,-d*.9,d*1.2);this.controls.update();}
 this.changed=true;}
 setGeometry(g,c,base,issues){this.c={...c};const changedGeometry=this.geometry!==g;this.geometry=g;this.base=base;const bg=HEX.test(c.background||'')?c.background:DEFAULT_BACKGROUND;this.normal.background.copy(srgb(bg));if(this.host?.style)this.host.style.backgroundColor=bg;applyMaterial(this.mat,g,c);if(!this.available)return;if(this.flatScene&&(changedGeometry||!this.flatModel)){if(this.flatModel){this.flatScene.remove(this.flatModel);this.flatModel.geometry.dispose();this.flatModel=null;}let flat=flatGeometry(g?.userData.silhouette);if(flat){this.flatModel=new T.Mesh(flat,this.mat);this.flatScene.add(this.flatModel);}}if(this.flatModel)applyMaterial(this.mat,this.flatModel.geometry,c);if(this.model)this.normal.remove(this.model);this.model=g?new T.Mesh(g,this.mat):null;if(this.model)this.normal.add(this.model);if(this.mode==='tree'){this.ensureTree();this.attachModel();}this.changed=true;}
 ensureTree(){if(!this.available)return;if(this.festive&&this.festive.D===this.c.D&&this.festive.H===this.c.H)return;if(this.festive){const disposed=new Set();this.festive.scene.traverse(o=>{if(o.geometry&&o.geometry!==this.geometry&&!disposed.has(o.geometry)){disposed.add(o.geometry);o.geometry.dispose();}if(o.material&&o.material!==this.mat&&!disposed.has(o.material)){disposed.add(o.material);o.material.dispose();}});this.festive.tex.dispose();}this.festive=treeDecor(this.c.D,this.c.H);}
 attachModel(){if(!this.festive)return;this.festive.anchor.clear();if(!this.geometry||!this.base?.length||!this.c.loop)return;let m=new T.Mesh(this.geometry,this.mat);let pos=G.loopInfo(this.base,this.c);if(!pos)return;let a=pos.angle;
 let rotate=new T.Group();rotate.rotation.x=Math.PI/2;let align=new T.Group();align.rotation.z=a;m.position.set(-pos.x,-pos.y,-this.c.H/2);align.add(m);rotate.add(align);this.festive.anchor.add(rotate);}
 setMode(mode){if(!this.available)return false;this.mode=mode;if(mode==='tree'){this.spinning=false;this.treeAnimating=true;this.ensureTree();this.treeTime=0;this.festive.pendulum.rotation.set(0,0,0);this.festive.anchor.rotation.set(0,0,0);this.attachModel();}else this.spinning=false;this.reset(this.viewMode);this.syncAudio();return true;}
 render(){if(!this.available)return;let scene=this.mode==='tree'&&this.festive?this.festive.scene:this.normal;if(this.mode==='normal'&&this.viewMode==='top'){let d=this.c?.D||70,half=this.camera.position.distanceTo(this.controls.target)*Math.tan(this.camera.fov*Math.PI/360),f=this.flatCamera;f.left=-half*this.camera.aspect;f.right=half*this.camera.aspect;f.top=half;f.bottom=-half;f.near=.001;f.far=Math.max(1500,d*16);f.position.set(0,0,d*4);f.lookAt(0,0,0);f.updateProjectionMatrix();this.renderer.render(this.flatScene||scene,f);}else this.renderer.render(scene,this.camera);}
 png(){if(!this.available||this.mode!=='tree'||!this.geometry)return Promise.reject(Error('preview'));this.renderer.setPixelRatio(Math.min(2.5,Math.max(1.75,window.devicePixelRatio||1)));this.renderer.setSize(900,900,false);let aspect=this.camera.aspect;this.camera.aspect=1;this.camera.updateProjectionMatrix();this.render();return new Promise((resolve,reject)=>{this.renderer.domElement.toBlob(b=>{this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.75));this.resize();this.camera.aspect=aspect;this.camera.updateProjectionMatrix();this.changed=true;b?resolve(b):reject(Error('PNG'));},'image/png');});}
 setMusic(on){this.enabledMusic=on;this.syncAudio(true);}
 setTreeAnimating(on){this.treeAnimating=Boolean(on);this.changed=true;this.syncAudio(true);}
 wantsTreeAudio(){return this.enabledMusic&&this.mode==='tree'&&this.treeAnimating&&this.active&&!document.hidden;}
 syncAudio(gesture=false){
  const should=this.wantsTreeAudio(),unlock=gesture&&this.enabledMusic&&this.mode==='tree'&&this.treeAnimating&&!document.hidden;
  if((should||unlock)&&!this.audio){
   this.audio=new Audio('assets/snowflake-tree-loop.mp3');this.audio.loop=true;this.audio.preload='none';
   this.audio.addEventListener('error',()=>{this.audioFailed=true;});
   // The gain node also permits a true gradual fade on iOS, where element
   // volume may not be programmable. Create/resume on the user's tree tap.
   try{const A=window.AudioContext||window.webkitAudioContext;if(A){this.audioCtx=new A();this.gain=this.audioCtx.createGain();this.gain.gain.value=0;this.audioCtx.createMediaElementSource(this.audio).connect(this.gain);this.gain.connect(this.audioCtx.destination);}}catch{}
   if(!this.gain)this.audio.volume=0;
  }
  if(!this.audio||this.audioFailed)return;if(this.fadeTimer){clearInterval(this.fadeTimer);clearTimeout(this.fadeTimer);this.fadeTimer=null;}
  const audio=this.audio,target=should?.18:0;
  if(should||unlock){if(this.audioCtx?.state==='suspended')this.audioCtx.resume().catch(()=>{});if(audio.paused&&(should||this.gain))audio.play().catch(()=>{});}
  if(this.gain&&this.audioCtx){let t=this.audioCtx.currentTime;if(this.gain.gain.cancelAndHoldAtTime)this.gain.gain.cancelAndHoldAtTime(t);else{let v=this.gain.gain.value;this.gain.gain.cancelScheduledValues(t);this.gain.gain.setValueAtTime(v,t);}this.gain.gain.linearRampToValueAtTime(target,t+(should?2.5:1.5));if(!should)this.fadeTimer=setTimeout(()=>{if(!this.wantsTreeAudio())audio.pause();},1550);return;}
  let tick=()=>{let step=.18*55/(should?2500:1500),delta=target-audio.volume;if(Math.abs(delta)<step){audio.volume=target;clearInterval(this.fadeTimer);this.fadeTimer=null;if(!should)audio.pause();}else audio.volume=Math.max(0,Math.min(1,audio.volume+Math.sign(delta)*step));};this.fadeTimer=setInterval(tick,55);
 }
}
Object.assign(P,{makeGeometry,flatGeometry,check,stl,Viewer,materialAppearance,applyMaterial});
})(window.SnowPreview={},window.SnowGeo);
