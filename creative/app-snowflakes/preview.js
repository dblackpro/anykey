/* 3D preview, print mesh / binary STL and lazy festive scene. */
(function(P,G){
'use strict';
const T=window.THREE;
function shapeOf(p,path){const a=p.map(q=>new T.Vector2(q.X/G.S,q.Y/G.S));path.moveTo(a[0].x,a[0].y);for(let i=1;i<a.length;i++)path.lineTo(a[i].x,a[i].y);path.closePath();return path;}
function makeGeometry(paths,c){if(!paths.length)return null;const t=G.tree(paths),sh=t.flatMap((r,i)=>r.depth%2?[]:[Object.assign(shapeOf(r.p,new T.Shape()),{holes:t.filter(x=>x.parent===i&&x.depth%2).map(x=>shapeOf(x.p,new T.Path()))})]);const b=G.bevelSize(c),vertical=Math.min(G.bevelThickness(c),Math.max(0,c.H/2-.0005)),g=new T.ExtrudeGeometry(sh,{depth:c.H-2*vertical,bevelEnabled:b>0&&vertical>0,bevelThickness:vertical,bevelSize:b,bevelSegments:c.edge==='round'?8:1,curveSegments:12,steps:1});if(vertical)g.translate(0,0,vertical);g.computeBoundingBox();return g;}
function check(g){if(!g)return{count:0,bad:0,degenerate:0};let p=g.getAttribute('position'),edges=new Map(),count=0,degenerate=0;const k=i=>[p.getX(i),p.getY(i),p.getZ(i)].map(x=>Math.round(x*10000)).join(',');for(let i=0;i<p.count;i+=3){let v=[k(i),k(i+1),k(i+2)];if(new Set(v).size<3){degenerate++;continue;}count++;for(let j=0;j<3;j++){let a=v[j],b=v[(j+1)%3],id=a<b?a+'|'+b:b+'|'+a;edges.set(id,(edges.get(id)||0)+1);}}let bad=0;for(let v of edges.values())if(v!==2)bad++;return{count,bad,degenerate};}
function stl(g){let p=g.getAttribute('position'),tri=[];for(let i=0;i<p.count;i+=3){let a=new T.Vector3().fromBufferAttribute(p,i),b=new T.Vector3().fromBufferAttribute(p,i+1),d=new T.Vector3().fromBufferAttribute(p,i+2),n=new T.Vector3().subVectors(b,a).cross(new T.Vector3().subVectors(d,a));if(n.lengthSq()<1e-14)continue;tri.push([n.normalize(),a,b,d]);}let out=new ArrayBuffer(84+50*tri.length),v=new DataView(out);v.setUint32(80,tri.length,true);let offset=84;for(let t of tri){for(let q of t)for(let x of [q.x,q.y,q.z]){v.setFloat32(offset,x,true);offset+=4;}v.setUint16(offset,0,true);offset+=2;}return out;}
function lights(s,tree=false){s.add(new T.HemisphereLight(tree?0xf9eed2:0xe4f5ff,tree?0x173b22:0x35405d,.9));let key=new T.DirectionalLight(tree?0xffdda2:0xfff4e3,tree?1.15:.9);key.position.set(45,-70,140);s.add(key);let fill=new T.DirectionalLight(tree?0xffbc53:0x69d5ff,.4);fill.position.set(-80,50,45);s.add(fill);}
function cylinder(parent,a,b,r1,r2,material,segments=7){let dir=new T.Vector3().subVectors(b,a),mesh=new T.Mesh(new T.CylinderGeometry(r2,r1,dir.length(),segments),material);mesh.position.copy(a).add(b).multiplyScalar(.5);mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());parent.add(mesh);return mesh;}
function rng(seed){return()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};}
function spruce(scene,D){
 const rnd=rng(6184),group=new T.Group();scene.add(group);const B=D*.008,wood=new T.MeshStandardMaterial({color:0x544731,roughness:.99}),twigMat=new T.MeshStandardMaterial({color:0x58613a,roughness:.95});
 const branches=[],root=new T.Vector3(0,D*.09,D*.94);
 // The cropped tip of an evergreen has three densely needled forked shoots.
 // All origins are above the view; only tips enter the frame.
 const tips=[new T.Vector3(-D*.24,D*.03,D*.66),new T.Vector3(0,0,D*.54),new T.Vector3(D*.24,-D*.035,D*.66)];
 for(let q=0;q<tips.length;q++){let A=root.clone().add(new T.Vector3((q-1)*D*.018,0,0)),end=tips[q];cylinder(group,A,end,B*1.12,B*.12,wood,7);branches.push({a:A,b:end,main:true});
  for(let k=1;k<=5;k++){let t=k/6,from=A.clone().lerp(end,t),dir=end.clone().sub(A).normalize(),side=new T.Vector3().crossVectors(dir,new T.Vector3(0,1,0)).normalize().multiplyScalar(k%2===0?1:-1),l=D*(.10-.045*t);
   let to=from.clone().addScaledVector(dir,l*.55).addScaledVector(side,l*.85).add(new T.Vector3(0,(k%2?1:-1)*l*.32,0));cylinder(group,from,to,B*.38,B*.04,twigMat,6);branches.push({a:from,b:to,main:false});}
 }
 // Bare stems and growth points remain outside the framing. These are only
 // neighbouring peripheral tips; neither joins the central hanging shoot.
 for(let sign of [-1,1]){let A=new T.Vector3(sign*D*.68,D*.13,D*.94),end=new T.Vector3(sign*D*.45,D*.05,D*.61);cylinder(group,A,end,B*.75,B*.08,wood,7);branches.push({a:A,b:end,main:true});for(let k=1;k<=3;k++){let fr=A.clone().lerp(end,k/4),to=fr.clone().add(new T.Vector3(-sign*D*.08,(k%2?1:-1)*D*.025,-D*.07));cylinder(group,fr,to,B*.24,B*.03,twigMat,5);branches.push({a:fr,b:to,main:false});}}
 const needleGeo=new T.ConeGeometry(1,1,4),needleMat=new T.MeshStandardMaterial({color:0xffffff,roughness:.83});let needles=[];
 for(let b of branches){let len=b.a.distanceTo(b.b),num=Math.max(16,Math.round(len/D*(b.main?980:780))),dir=b.b.clone().sub(b.a).normalize(),perp=new T.Vector3().crossVectors(dir,new T.Vector3(0,1,0)).normalize(),up=new T.Vector3().crossVectors(dir,perp).normalize();
  for(let i=0;i<num;i++){let t=(i+.5)/num,phase=i*2.39996+rnd()*.5,center=b.a.clone().lerp(b.b,t),l=D*(.035+.035*rnd())*(b.main?1.12:1)*(1-.26*t),side=perp.clone().multiplyScalar(Math.cos(phase)).addScaledVector(up,Math.sin(phase));let needleDir=side.multiplyScalar(.94).addScaledVector(dir,.52).normalize(),start=center.clone().addScaledVector(needleDir,D*.0024),end=start.clone().addScaledVector(needleDir,l);needles.push({a:start,b:end,color:new T.Color().setHSL(.28+rnd()*.045,.46+rnd()*.22,.23+rnd()*.13),radius:D*(.00085+rnd()*.00075)});}}
 const inst=new T.InstancedMesh(needleGeo,needleMat,needles.length),obj=new T.Object3D();
 needles.forEach((v,i)=>{let d=v.b.clone().sub(v.a);obj.position.copy(v.a).add(v.b).multiplyScalar(.5);obj.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.clone().normalize());obj.scale.set(v.radius,d.length(),v.radius);obj.updateMatrix();inst.setMatrixAt(i,obj.matrix);inst.setColorAt(i,v.color);});group.add(inst);return group;
}
function festiveBackground(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=512;const ctx=canvas.getContext('2d'),rnd=rng(729),balls=Array.from({length:34},()=>({x:rnd()*512,y:rnd()*512,r:15+rnd()*72,phase:rnd()*6,alpha:.22+rnd()*.32}));
 const tex=new T.CanvasTexture(canvas);tex.encoding=T.sRGBEncoding;
 function paint(t=0){let grad=ctx.createLinearGradient(0,0,512,512);grad.addColorStop(0,'#d7c2a0');grad.addColorStop(.52,'#b49a70');grad.addColorStop(1,'#e7d6b7');ctx.fillStyle=grad;ctx.fillRect(0,0,512,512);for(let b of balls){let a=b.alpha*(.87+.13*Math.sin(t*.55+b.phase)),g=ctx.createRadialGradient(b.x,b.y,1,b.x,b.y,b.r);g.addColorStop(0,'rgba(255,244,184,'+a+')');g.addColorStop(.62,'rgba(255,216,126,'+(a*.65)+')');g.addColorStop(1,'rgba(255,222,140,0)');ctx.fillStyle=g;ctx.fillRect(b.x-b.r,b.y-b.r,2*b.r,2*b.r);}tex.needsUpdate=true;}paint();return{tex,paint};
}
function treeDecor(D){let scene=new T.Scene();const bg=festiveBackground();scene.background=bg.tex;lights(scene,true);
 const branch=spruce(scene,D),pendulum=new T.Group();pendulum.position.set(0,0,D*.558);scene.add(pendulum);
 const gold=new T.MeshStandardMaterial({color:0xe8b857,roughness:.3,metalness:.65}),ribbon=new T.Group();pendulum.add(ribbon);
 // Tied golden ribbon is a continuous doubled string with visible bow.
 let knots=[new T.Vector3(-D*.015,0,.015*D),new T.Vector3(-D*.032,-D*.01,-D*.017),new T.Vector3(-D*.05,-D*.02,.032*D),new T.Vector3(0,0,0),new T.Vector3(D*.04,-D*.02,.035*D),new T.Vector3(D*.05,-D*.01,-D*.01),new T.Vector3(D*.012,0,-D*.01)];
 ribbon.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(knots),36,D*.006,6,false),gold));
 let p=[new T.Vector3(-D*.008,0,-D*.008),new T.Vector3(-D*.01,-D*.01,-D*.038),new T.Vector3(-D*.003,0,-D*.078),new T.Vector3(D*.006,0,-D*.095),new T.Vector3(D*.012,D*.006,-D*.065),new T.Vector3(D*.01,0,-D*.023),new T.Vector3(D*.008,0,0)];
 ribbon.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(p),30,D*.0043,6,false),gold));
 const modelAnchor=new T.Group();modelAnchor.position.z=-D*.095;pendulum.add(modelAnchor);return{scene,branch,pendulum,anchor:modelAnchor,tex:bg.tex,paintBackground:bg.paint,D};
}
class Viewer{
 constructor(host){
  this.host=host;this.available=false;this.mode='normal';this.spinning=false;this.treeAnimating=true;this.treeYaw=0;this.treePitch=0;this.treeYawTarget=0;this.treePitchTarget=0;this.treeTime=0;this.treeBgAt=0;this.viewMode='iso';this.enabledMusic=true;this.active=false;this.lastFrame=0;this.model=null;this.geometry=null;this.mat=new T.MeshStandardMaterial({color:0xf4f7ff,roughness:.46,metalness:.04});this.normal=new T.Scene();this.normal.background=new T.Color(0xe4eff4);lights(this.normal);this.camera=new T.PerspectiveCamera(42,1,.1,1500);this.camera.up.set(0,0,1);this.flatCamera=new T.OrthographicCamera(-1,1,1,-1,.001,1500);this.flatCamera.up.set(0,1,0);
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
    if(this.treeAnimating){this.treeTime+=dt;let t=this.treeTime;this.festive.pendulum.rotation.y=Math.sin(t*.9)*.047;this.festive.pendulum.rotation.x=Math.sin(t*.71+.5)*.021;if(ms-this.treeBgAt>250){this.festive.paintBackground(t);this.treeBgAt=ms;}}
    if(moving||this.treeAnimating||this.changed){this.changed=false;this.render();}
   }else if(this.mode==='normal'){this.controls.autoRotate=this.spinning&&this.viewMode!=='top';this.controls.autoRotateSpeed=2;this.controls.update();if(this.changed||this.spinning){this.changed=false;this.render();}}
  };requestAnimationFrame(this.animate);
 }
 resize(){if(!this.available)return;let w=this.host.clientWidth||300,h=this.host.clientHeight||300;this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.changed=true;}
 treeCamera(){let d=this.c?.D||70,r=d*1.78,yaw=this.treeYaw,pitch=this.treePitch,targetZ=d*.06;this.camera.position.set(Math.sin(yaw)*Math.cos(pitch)*r,-Math.cos(yaw)*Math.cos(pitch)*r,targetZ+Math.sin(pitch)*r);this.camera.lookAt(0,0,targetZ);}
 reset(mode=this.viewMode){if(!this.available)return;let d=this.c?.D||70;this.viewMode=mode;this.camera.near=Math.max(.001,d*.001);this.camera.far=Math.max(1500,d*16);this.camera.updateProjectionMatrix();this.controls.enabled=this.mode==='normal';this.controls.autoRotate=false;if(this.mode==='tree'){this.treeYaw=this.treeYawTarget=0;this.treePitch=this.treePitchTarget=0;this.treeCamera();}
 else{this.controls.minAzimuthAngle=-Infinity;this.controls.maxAzimuthAngle=Infinity;this.controls.minPolarAngle=0;this.controls.maxPolarAngle=Math.PI;this.controls.minDistance=Math.max(.05,d*.15);this.controls.maxDistance=Math.max(25,d*7);this.controls.enableRotate=mode!=='top';this.controls.target.set(0,0,(this.c?.H||2.6)/2);if(mode==='top')this.camera.position.set(0,-d*.0001,d*1.6);else this.camera.position.set(d*.68,-d*.9,d*1.2);this.controls.update();}
 this.changed=true;}
 setGeometry(g,c,base,issues){this.c={...c};this.geometry=g;this.base=base;this.mat.color.set(c.color);if(!this.available)return;if(this.model)this.normal.remove(this.model);this.model=g?new T.Mesh(g,this.mat):null;if(this.model)this.normal.add(this.model);if(this.mode==='tree'){this.ensureTree();this.attachModel();}this.changed=true;}
 ensureTree(){if(!this.available)return;if(this.festive&&this.festive.D===this.c.D)return;if(this.festive){const disposed=new Set();this.festive.scene.traverse(o=>{if(o.geometry&&o.geometry!==this.geometry&&!disposed.has(o.geometry)){disposed.add(o.geometry);o.geometry.dispose();}if(o.material&&o.material!==this.mat&&!disposed.has(o.material)){disposed.add(o.material);o.material.dispose();}});this.festive.tex.dispose();}this.festive=treeDecor(this.c.D);}
 attachModel(){if(!this.festive)return;this.festive.anchor.clear();if(!this.geometry||!this.base?.length||!this.c.loop)return;let m=new T.Mesh(this.geometry,this.mat);let pos=G.loopInfo(this.base,this.c);if(!pos)return;let a=pos.angle;
 let rotate=new T.Group();rotate.rotation.x=Math.PI/2;let align=new T.Group();align.rotation.z=a;m.position.set(-pos.x,-pos.y,-this.c.H/2);align.add(m);rotate.add(align);this.festive.anchor.add(rotate);}
 setMode(mode){if(!this.available)return false;this.mode=mode;if(mode==='tree'){this.spinning=false;this.ensureTree();this.attachModel();}else this.spinning=false;this.reset(this.viewMode);this.syncAudio();return true;}
 render(){if(!this.available)return;let scene=this.mode==='tree'&&this.festive?this.festive.scene:this.normal;if(this.mode==='normal'&&this.viewMode==='top'){let d=this.c?.D||70,half=this.camera.position.distanceTo(this.controls.target)*Math.tan(this.camera.fov*Math.PI/360),f=this.flatCamera;f.left=-half*this.camera.aspect;f.right=half*this.camera.aspect;f.top=half;f.bottom=-half;f.near=.001;f.far=Math.max(1500,d*16);f.position.set(0,0,d*4);f.lookAt(0,0,0);f.updateProjectionMatrix();this.renderer.render(scene,f);}else this.renderer.render(scene,this.camera);}
 png(){if(!this.available||this.mode!=='tree'||!this.geometry)return Promise.reject(Error('preview'));this.renderer.setPixelRatio(Math.min(2.5,Math.max(1.75,window.devicePixelRatio||1)));this.renderer.setSize(900,900,false);let aspect=this.camera.aspect;this.camera.aspect=1;this.camera.updateProjectionMatrix();this.render();return new Promise((resolve,reject)=>{this.renderer.domElement.toBlob(b=>{this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.75));this.resize();this.camera.aspect=aspect;this.camera.updateProjectionMatrix();this.changed=true;b?resolve(b):reject(Error('PNG'));},'image/png');});}
 setMusic(on){this.enabledMusic=on;this.syncAudio();}
 syncAudio(){
  let should=this.enabledMusic&&this.mode==='tree'&&this.active&&!document.hidden;
  if(should&&!this.audio){
   this.audio=new Audio('assets/snowflake-tree-loop.mp3');this.audio.loop=true;this.audio.preload='none';
   this.audio.addEventListener('error',()=>{this.audioFailed=true;});
   // The gain node also permits a true gradual fade on iOS, where element
   // volume may not be programmable. Create/resume on the user's tree tap.
   try{const A=window.AudioContext||window.webkitAudioContext;if(A){this.audioCtx=new A();this.gain=this.audioCtx.createGain();this.gain.gain.value=0;this.audioCtx.createMediaElementSource(this.audio).connect(this.gain);this.gain.connect(this.audioCtx.destination);}}catch{}
   if(!this.gain)this.audio.volume=0;
  }
  if(!this.audio||this.audioFailed)return;if(this.fadeTimer){clearInterval(this.fadeTimer);clearTimeout(this.fadeTimer);this.fadeTimer=null;}
  const audio=this.audio,target=should?.18:0;
  if(should){if(this.audioCtx?.state==='suspended')this.audioCtx.resume().catch(()=>{});if(audio.paused)audio.play().catch(()=>{});}
  if(this.gain&&this.audioCtx){let t=this.audioCtx.currentTime;if(this.gain.gain.cancelAndHoldAtTime)this.gain.gain.cancelAndHoldAtTime(t);else{let v=this.gain.gain.value;this.gain.gain.cancelScheduledValues(t);this.gain.gain.setValueAtTime(v,t);}this.gain.gain.linearRampToValueAtTime(target,t+(should?2.5:1.5));if(!should)this.fadeTimer=setTimeout(()=>{if(this.mode!=='tree'||!this.active||!this.enabledMusic||document.hidden)audio.pause();},1550);return;}
  let tick=()=>{let step=.18*55/(should?2500:1500),delta=target-audio.volume;if(Math.abs(delta)<step){audio.volume=target;clearInterval(this.fadeTimer);this.fadeTimer=null;if(!should)audio.pause();}else audio.volume=Math.max(0,Math.min(1,audio.volume+Math.sign(delta)*step));};this.fadeTimer=setInterval(tick,55);
 }
}
Object.assign(P,{makeGeometry,check,stl,Viewer});
})(window.SnowPreview={},window.SnowGeo);
