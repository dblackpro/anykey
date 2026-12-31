/* UI and local project model. Geometry and 3D are deliberately separate. */
(function(){
'use strict';
const $=id=>document.getElementById(id),G=window.SnowGeo,P=window.SnowPreview;
if(!window.ClipperLib||!window.THREE||!window.THREE.OrbitControls||!G||!P){$('fatal').textContent='Не удалось открыть приложение. Проверь интернет и обнови страницу.';return;}
const {TAU,clamp,dist,copy}=G,canvas=$('draw'),ctx=canvas.getContext('2d'),viewer=new P.Viewer($('viewer')),storage='anykey.snowflakes.v3';
const icons={
 save:'<path d="M4 3h13l4 4v14H3V3zM7 3v7h10V3M7 21v-7h10v7m-3-15v2"/>',
 folder:'<path d="M3 7V4h6l3 3h9v4M3 7v14h16l3-10H7L3 21"/>',help:'<circle cx="12" cy="12" r="9"/><path d="M9 8a3.3 3.3 0 0 1 6 1.5c0 2.5-3 2.8-3 5M12 17.5v.1"/>',
 mirror:'<path d="M12 2v20" stroke-dasharray="2 2"/><path d="m9 6-7 12h7zM15 6l7 12h-7z"/>',
 sector:'<path d="M12 21 3 6a18 18 0 0 1 18 0zM12 21V7M12 13 8 10m4 3 4-3"/>',
 circle:'<circle cx="12" cy="12" r="9"/><path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/>',
 expand:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5"/>',collapse:'<path d="M3 8h5V3m8 0v5h5M8 21v-5H3m13 5v-5h5"/>',
 undo:'<path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-2"/>',redo:'<path d="m15 14 5-5-5-5m5 5H10a6 6 0 0 0 0 12h2"/>',
 random:'<path d="M4 7h3c6 0 5 10 11 10h2m-3-3 3 3-3 3M4 17h3c6 0 5-10 11-10h2m-3-3 3 3-3 3"/>',
 trash:'<path d="M4 7h16M9 7V4h6v3m3 0-1 14H7L6 7m4 4v6m4-6v6"/>',
 check:'<path d="m4 12 5 5L20 6"/>',x:'<path d="m6 6 12 12M18 6 6 18"/>',
 pen:'<path d="m16 3 5 5M4 20l5-1L21 7l-4-4L5 15zM5 15l4 4"/>',
 brush:'<path d="m13 13 7-10 2 2-7 10M13 13c-5-2-3 7-10 7 6 3 13-1 12-5"/>',
 segment:'<path d="M5 19 19 5"/><circle cx="5" cy="19" r="2"/><circle cx="19" cy="5" r="2"/>',
 curve:'<path d="M3 19C3 4 20 24 20 5"/><circle cx="3" cy="19" r="2"/><circle cx="20" cy="5" r="2"/><circle cx="11" cy="12" r="1"/>',
 fill:'<path d="m8 3 10 10-7 7-8-8 7-7m8 8 3 5c1 3-3 4-4 1"/><path d="M5 12h11"/>',
 figures:'<circle cx="7" cy="7" r="4"/><path d="m16 3 5 8H11zM3 15h8v6H3zM17 14l2 3 3 .3-2.5 2 .7 3-3.2-1.6-3 1.6.7-3-2.5-2 3-.3z"/>',
 plastic:'<path d="M3 9c5-7 11 7 18 0M3 15c5-7 11 7 18 0M10 3v3m-2-1 2 2 2-2M14 21v-3m-2 1 2-2 2 2"/>',
 erase:'<path d="m7 20-4-4a2 2 0 0 1 0-3l9-10a2 2 0 0 1 3 0l6 6a2 2 0 0 1 0 3l-7 8H7ZM8 8l9 9M14 20h8"/>',
 top:'<circle cx="12" cy="12" r="8"/><rect x="8" y="8" width="8" height="8" rx="1"/><path d="M12 2v3m0 14v3M2 12h3m12 0h3"/>',
 cube:'<path d="m12 3 9 5v8l-9 5-9-5V8zM3 8l9 5 9-5M12 13v8"/>',spin:'<path d="M20 7a9 9 0 1 0 1 8M20 3v5h-5"/><path d="m10 8 5 4-5 4z" fill="currentColor" stroke="none"/>',
 tree:'<path d="M12 2 5 10h4l-6 7h7v5h4v-5h7l-6-7h4z"/>',reset:'<path d="M3 8h6M3 8l4-4M3 8a9 9 0 1 1 1 10"/>',
 sound:'<path d="M3 9h4l6-5v16l-6-5H3zM16 8c3 2 3 6 0 8m3-11c5 4 5 10 0 14"/>',
 mute:'<path d="M3 9h4l6-5v16l-6-5H3zM16 9l6 6m0-6-6 6"/>',
 loop:'<circle cx="12" cy="7" r="4"/><path d="M12 11v10m-5-5 5 5 5-5"/>',
 stl:'<path d="m9 2 5 3v5l-5 3-5-3V5zM4 5l5 3 5-3M9 8v5M18 10v9m-4-4 4 4 4-4M3 18v4h19"/>',
 svg:'<path d="M3 12c0-7 9-7 9 0M3 5h9"/><rect x="1" y="10" width="4" height="4" rx=".7"/><rect x="10" y="10" width="4" height="4" rx=".7"/><path d="M18 10v9m-4-4 4 4 4-4M3 18v4h19"/>',
 image:'<rect x="2" y="3" width="20" height="17" rx="2"/><circle cx="8" cy="8" r="2"/><path d="m3 17 6-5 4 4 4-6 5 7"/>',
 points:'<path d="M5 18 19 6"/><circle cx="5" cy="18" r="2"/><circle cx="19" cy="6" r="2"/>',poly:'<path d="m3 18 5-12 8 10 5-11"/><circle cx="3" cy="18" r="1.5"/><circle cx="8" cy="6" r="1.5"/><circle cx="16" cy="16" r="1.5"/><circle cx="21" cy="5" r="1.5"/>',
 triple:'<path d="M3 18Q12-8 21 18"/><circle cx="3" cy="18" r="2"/><circle cx="12" cy="5" r="2"/><circle cx="21" cy="18" r="2"/>',
 spline:'<path d="M2 18C7 0 12 24 22 5"/><circle cx="2" cy="18" r="1.5"/><circle cx="9" cy="10" r="1.5"/><circle cx="16" cy="12" r="1.5"/><circle cx="22" cy="5" r="1.5"/>'
};
function svg(content){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+content+'</svg>';}
function setIcon(el,id){el.dataset.icon=id;el.innerHTML=svg(icons[id]||'');}
function iconButton(el,id,title){setIcon(el,id);el.title=title;el.setAttribute('aria-label',title);}
document.querySelectorAll('button[data-icon]').forEach(b=>iconButton(b,b.dataset.icon,b.title));
function pressed(el,on){el.setAttribute('aria-pressed',String(on));el.classList.toggle('active',on);}
function button(title,content,click,on=false,cls='choice'){let b=document.createElement('button');b.type='button';b.className=cls;b.title=title;b.setAttribute('aria-label',title);b.innerHTML=svg(content);pressed(b,on);b.onclick=click;return b;}
function goal(name){if(typeof window.anykeySnowflakesGoal==='function')window.anykeySnowflakesGoal(name);}
function options(el,values,selected){el.replaceChildren();for(let value of values){let o=document.createElement('option');o.value=value[0];o.textContent=value[1];el.append(o);}el.value=String(selected);}
const defaults={n:6,D:90,mirror:false,H:2.6,balance:0,edge:'round',bevel:.25,min:1.2,loop:false,loopRay:0,color:'#f4f7ff'};
function newID(){let n;try{n=String(crypto.getRandomValues(new Uint32Array(1))[0]%1000000).padStart(6,'0');let old=JSON.parse(localStorage.getItem('anykey.snowflakes.ids')||'[]');while(old.includes(n))n=String(crypto.getRandomValues(new Uint32Array(1))[0]%1000000).padStart(6,'0');old.push(n);localStorage.setItem('anykey.snowflakes.ids',JSON.stringify(old.slice(-2000)));}catch{n=String(Math.floor(Math.random()*1000000)).padStart(6,'0');}return n;}
let settings={...defaults},id=null,ops=[],undo=[],redo=[],saved=false,tool='pen',sector=false,showIssues=false,base=[],paths=[],info={components:0,thin:[],separate:[]},mesh=null,meshInfo=null,valid=false,rebuildPending=0,paintPending=0,active=null,pendingFigure=null,currentGesture=null,pointPath=null,hoverPoint=null,plasticCursor=null,widths={pen:2.8,brush:3.2,segment:2.8,curve:2.8,plastic:12,erase:4,figures:1.2},profile=2,continuous={segment:false,curve:false},strength=.65,figureFill=0,figureType='center-rosette',fullscreenPanel=null,fullscreenButton=null,pngBlob=null;
const toolDefs=[['pen','Карандаш'],['brush','Кисть'],['segment','Отрезок'],['curve','Кривая'],['fill','Заливка'],['figures','Фигуры'],['plastic','Пластика'],['erase','Ластик']];
const widthPresets=[1.2,2.1,3.2,5.2],erasePresets=[1.5,3,5,8],plasticPresets=[6,10,16,24],outlinePresets=[1.2,1.9,3.0];
const snapshot=()=>({version:3,id,settings:copy(settings),operations:copy(ops)});
function checkpoint(){undo.push(snapshot());if(undo.length>45)undo.shift();redo=[];saved=false;syncButtons();}
function restore(s){id=s.id;settings=copy(s.settings);ops=copy(s.operations);saved=false;cancelDrafts();syncSettings();rebuild();}
function persist(){try{localStorage.setItem(storage,JSON.stringify(snapshot()));}catch{}}
function syncButtons(){$('undo').disabled=!undo.length;$('redo').disabled=!redo.length;pressed($('mirror'),settings.mirror);pressed($('sectorView'),sector);iconButton($('sectorView'),sector?'circle':'sector',sector?'Показать всю снежинку':'Показать сектор');for(let [k] of toolDefs){const b=$('tool-'+k);if(b)pressed(b,tool===k);} $('figureActions').hidden=!pendingFigure;}
function syncSettings(){options($('rays'),Array.from({length:10},(_,i)=>[i+3,i+3]),settings.n);options($('diam'),Array.from({length:25},(_,i)=>[40+5*i,(40+5*i)+' мм']),settings.D);$('height').value=settings.H;$('balance').value=settings.balance;$('minWidth').value=settings.min;options($('loopRay'),Array.from({length:settings.n},(_,i)=>[i,'Луч '+(i+1)]),settings.loopRay);$('loopRay').hidden=!settings.loop;pressed($('loop'),settings.loop);$('heightVal').textContent=settings.H.toFixed(1)+' мм';$('minVal').textContent=settings.min.toFixed(1)+' мм';$('balanceVal').textContent=settings.balance===0?'0':(settings.balance>0?'+':'')+settings.balance;document.querySelectorAll('.swatch').forEach(b=>b.classList.toggle('active',b.dataset.color===settings.color));$('materialColor').value=settings.color;updateEdgeButtons();syncButtons();}
function updateEdgeButtons(){for(let kind of ['chamfer','round']){let row=$(kind+'Choices');row.replaceChildren();for(let i=0;i<4;i++){let size=[0,.12,.25,.5][i],d=kind==='chamfer'?'M4 20V4H20L'+(20-i*2)+' '+(4+i*2)+'V20H4':i?'M4 20V4H'+(20-i*2)+'Q20 4 20 '+(4+i*2)+'V20H4':'M4 20V4H20V20H4';
 let on=i===0?settings.edge!==kind:settings.edge===kind&&settings.bevel===size;
 row.append(button(i===0?'Без '+(kind==='chamfer'?'фаски':'скругления'):(kind==='chamfer'?'Фаска':'Скругление')+' '+['','лёгкая','средняя','сильная'][i],'<path d="'+d+'"/>',()=>{checkpoint();settings.edge=i?kind:(settings.edge===kind?'none':settings.edge);if(i)settings.bevel=size;syncSettings();rebuild();},on));}}}
function syncWidth(){let v=widths[tool]||2.8;const w=$('width');w.min=tool==='plastic'?4:.5;w.max=tool==='plastic'?32:tool==='figures'?8:12;w.step=tool==='plastic'?1:.1;w.value=v;$('widthVal').textContent=(+v.toFixed(1))+' мм';w.disabled=tool==='fill';}
function row(){let el=document.createElement('div');el.className='context-row';return el;}
function lineIcon(w){return '<path d="M4 12h16" stroke-width="'+w+'" />';}
function drawContext(){const host=$('toolContext');host.replaceChildren();
 function thickness(preset,brush=false){let r=row();for(let i=0;i<preset.length;i++)r.append(button('Толщина '+preset[i]+' мм',brush?'<path d="M3 12Q12 '+(12-i*2-1)+' 21 12Q12 '+(13+i*2)+' 3 12Z" fill="currentColor" stroke="none"/>':lineIcon([1,2.2,4,6.2][i]),()=>{widths[tool]=preset[i];if(pendingFigure){pendingFigure.w=preset[i];}syncWidth();drawContext();paint();},Math.abs(widths[tool]-preset[i])<.05));host.append(r);}
 if(tool==='pen'||tool==='brush'||tool==='segment'||tool==='curve')thickness(widthPresets,tool==='brush');
 if(tool==='brush'){let r=row();for(let i=1;i<=4;i++)r.append(button('Профиль нажима '+i,'<path d="M2 12C'+[3,5,7,9][i-1]+' '+(13-i*2)+' 18 '+(13-i*2)+' 22 12C18 '+(11+i*2)+' '+[3,5,7,9][i-1]+' '+(11+i*2)+' 2 12Z" fill="currentColor"/>',()=>{profile=i;drawContext();},profile===i));host.append(r);}
 if(tool==='segment'||tool==='curve'){let r=row();r.append(button(tool==='segment'?'Две точки':'Три точки',icons[tool==='segment'?'points':'triple'],()=>{continuous[tool]=false;pointPath=null;drawContext();paint();},!continuous[tool]));r.append(button('Непрерывная линия — удерживай для завершения',icons[tool==='segment'?'poly':'spline'],()=>{continuous[tool]=true;pointPath=null;drawContext();paint();},continuous[tool]));host.append(r);}
 if(tool==='plastic'){let r=row();plasticPresets.forEach((v,i)=>r.append(button('Диаметр области '+v+' мм','<circle cx="12" cy="12" r="'+(3+i*2)+'" stroke-dasharray="2 2"/>',()=>{widths.plastic=v;syncWidth();drawContext();},widths.plastic===v)));host.append(r);let s=row();[.25,.45,.65,.9].forEach((v,i)=>s.append(button('Сила деформации '+Math.round(v*100)+'%','<path d="M3 12c5-'+(i*2+2)+' 13 '+(i*2+2)+' 18 0" stroke-width="'+(i+1)+'"/>',()=>{strength=v;drawContext();},strength===v)));host.append(s);}
 if(tool==='erase')thickness(erasePresets);
 if(tool==='figures'){
  let r=row();for(let i=0;i<4;i++)r.append(button(['Тонкий контур','Средний контур','Толстый контур','Сплошная заливка'][i],'<circle cx="12" cy="12" r="8" stroke-width="'+[1,2.8,5,1][i]+'" '+(i===3?'fill="currentColor"':'')+'/>',()=>{figureFill=i;if(i<3)widths.figures=outlinePresets[i];if(pendingFigure){pendingFigure.fill=i;pendingFigure.w=widths.figures;}syncWidth();drawContext();paint();},figureFill===i));host.append(r);
  for(let group of G.presets){let r=document.createElement('div');r.className='group';for(let name of group){let q=G.sampleShape(name),path='M'+q.map(v=>(12+v.X/G.S*8.6).toFixed(2)+','+(12-v.Y/G.S*8.6).toFixed(2)).join('L')+'Z';r.append(button(G.names[name],'<path d="'+path+'" fill="currentColor" stroke="none"/>',()=>{figureType=name;pendingFigure={type:'figure',id:name,x:0,y:name.startsWith('center-')?0:.58,size:name.startsWith('center-')?.19:.14,angle:0,w:widths.figures,fill:figureFill};syncButtons();drawContext();paint();},figureType===name,'preset'));}host.append(r);}
 }
 syncWidth();syncButtons();
}
for(let [k,name] of toolDefs){let b=button(name,icons[k],()=>{tool=k;cancelDrafts();showIssues=false;drawContext();paint();},tool===k,'icon');b.id='tool-'+k;$('toolbar').append(b);}
function cancelDrafts(){active=null;pendingFigure=null;pointPath=null;hoverPoint=null;plasticCursor=null;currentGesture=null;syncButtons();}
function frame(){return sector?{x:500,y:875,r:730}:{x:500,y:500,r:385};}
function toScreen(v){let f=frame();return{x:f.x+v.x*f.r,y:f.y-v.y*f.r};}
function fromScreen(e){let r=canvas.getBoundingClientRect(),f=frame();return{x:((e.clientX-r.left)/r.width*1000-f.x)/f.r,y:(f.y-(e.clientY-r.top)/r.height*1000)/f.r};}
function phase(p){return sector?0:Math.round(Math.atan2(p.x,p.y)*settings.n/TAU)*TAU/settings.n;}
function norm(p,a){let v=G.rotate(p,a),r=Math.hypot(v.x,v.y);if(r>1.01){v.x*=1.01/r;v.y*=1.01/r;}return v;}
function screenPath(p){ctx.beginPath();for(let ring of p){if(!ring.length)continue;ring.forEach((v,i)=>{let q=toScreen({x:v.X/G.S/(settings.D/2),y:v.Y/G.S/(settings.D/2)});i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y);});ctx.closePath();}}
function wedge(){let f=frame(),a=Math.PI/settings.n;ctx.beginPath();ctx.moveTo(f.x,f.y);ctx.arc(f.x,f.y,f.r,-Math.PI/2-a,-Math.PI/2+a);ctx.closePath();}
function currentPreview(){
 let op=pendingFigure||active;
 if(pointPath){let points=pointPath.points.slice();if(hoverPoint&&dist(points.at(-1),hoverPoint)>.005)points.push(hoverPoint);op={type:'stroke',points,w:widths[tool],curve:tool==='curve'};}
 if(!op)return null;
 if(op.type==='warp')return G.warp(base,op,settings);
 let q=G.operation(op,settings);return G.clip(base,q,op.type==='erase'?'diff':'union');
}
function paint(){if(!paintPending)paintPending=requestAnimationFrame(()=>{paintPending=0;draw2D();});}
function draw2D(){
 const f=frame();ctx.clearRect(0,0,1000,1000);ctx.fillStyle='#edf8ff';ctx.fillRect(0,0,1000,1000);ctx.save();if(sector){wedge();ctx.fillStyle='#d5eff8';ctx.fill();wedge();ctx.clip();}
 ctx.strokeStyle='#c1deed';ctx.lineWidth=1.5;for(let i=1;i<=5;i++){ctx.beginPath();ctx.arc(f.x,f.y,f.r*i/5,0,TAU);ctx.stroke();}
 for(let i=0;i<settings.n;i++){let a=(i+.5)*TAU/settings.n-Math.PI/2;ctx.beginPath();ctx.moveTo(f.x,f.y);ctx.lineTo(f.x+f.r*Math.cos(a),f.y+f.r*Math.sin(a));ctx.stroke();}
 if(settings.mirror){ctx.strokeStyle='#4184a4';ctx.setLineDash([6,7]);ctx.lineWidth=2;for(let i=0;i<settings.n;i++){let a=i*TAU/settings.n-Math.PI/2;ctx.beginPath();ctx.moveTo(f.x,f.y);ctx.lineTo(f.x+f.r*Math.cos(a),f.y+f.r*Math.sin(a));ctx.stroke();}ctx.setLineDash([]);}
 if(!sector){wedge();ctx.fillStyle='#bfddea44';ctx.fill();wedge();ctx.strokeStyle='#82b6cd';ctx.stroke();}
 let pp=currentPreview();let display=pp?G.final(pp,settings):paths;
 screenPath(display);ctx.fillStyle='#185b7d';ctx.fill('evenodd');ctx.restore();
 if(showIssues){ctx.save();if(sector){wedge();ctx.clip();}screenPath(info.separate||[]);ctx.fillStyle='#d3473888';ctx.fill('evenodd');screenPath(info.thin||[]);ctx.fillStyle='#e49a1caf';ctx.fill('evenodd');ctx.restore();}
 if(pendingFigure)figureHandles();
 if(plasticCursor){let p=toScreen(plasticCursor),rad=widths.plastic/settings.D*f.r;ctx.beginPath();ctx.arc(p.x,p.y,rad,0,TAU);ctx.strokeStyle='#e58b1f';ctx.lineWidth=3;ctx.setLineDash([7,5]);ctx.stroke();ctx.setLineDash([]);}
 if(pointPath){ctx.fillStyle='#f59e0b';for(let p of pointPath.points){let q=toScreen(p);ctx.beginPath();ctx.arc(q.x,q.y,5,0,TAU);ctx.fill();}}
 ctx.beginPath();ctx.arc(f.x,f.y,2.5,0,TAU);ctx.fillStyle='#3f84a4';ctx.fill();
}
function handlePoints(fig){let r=fig.size*1.14;const corners=[[-r,-r],[r,-r],[r,r],[-r,r]].map(([x,y])=>{let q=G.rotate({x,y},fig.angle);return{x:fig.x+q.x,y:fig.y+q.y};});let q=G.rotate({x:0,y:r+.065},fig.angle);return{corners,rot:{x:fig.x+q.x,y:fig.y+q.y},center:{x:fig.x,y:fig.y}};}
function figureHandles(){let h=handlePoints(pendingFigure),c=h.corners.map(toScreen),r=toScreen(h.rot);ctx.save();ctx.strokeStyle='#ec8d18';ctx.fillStyle='#fff';ctx.lineWidth=3;ctx.setLineDash([7,5]);ctx.beginPath();c.forEach((v,i)=>i?ctx.lineTo(v.x,v.y):ctx.moveTo(v.x,v.y));ctx.closePath();ctx.stroke();ctx.setLineDash([]);let m={x:(c[2].x+c[3].x)/2,y:(c[2].y+c[3].y)/2};ctx.beginPath();ctx.moveTo(m.x,m.y);ctx.lineTo(r.x,r.y);ctx.stroke();for(let q of c){ctx.fillRect(q.x-9,q.y-9,18,18);ctx.strokeRect(q.x-9,q.y-9,18,18);}ctx.beginPath();ctx.arc(r.x,r.y,13,0,TAU);ctx.fill();ctx.stroke();ctx.restore();}
function rebuild(){
 if(rebuildPending){cancelAnimationFrame(rebuildPending);rebuildPending=0;}
 base=G.build(ops,settings);paths=G.final(base,settings);info=G.analyze(paths,settings);let old=mesh;mesh=null;meshInfo=null;valid=false;
 try{mesh=P.makeGeometry(paths,settings);meshInfo=P.check(mesh);if(mesh){let s=mesh.boundingBox.getSize(new THREE.Vector3());valid=info.valid&&meshInfo.bad===0&&meshInfo.count>0&&s.x<=180&&s.y<=180&&s.z<=6.01;$('dims').textContent=s.x.toFixed(1)+' × '+s.y.toFixed(1)+' × '+s.z.toFixed(1)+' мм';}else $('dims').textContent='';}catch(e){console.error('Geometry',e);$('dims').textContent='';}
 viewer.setGeometry(mesh,settings,G.final(base,{...settings,loop:false}),info);if(old&&old!==mesh)old.dispose();
 let msg=[],kind='good';if(!paths.length){msg.push('Нарисуй снежинку');kind='';}else{if(info.components>1){msg.push('Отдельные элементы');kind='bad';}if(info.thin.length){msg.push('Тонкие перемычки');if(kind!=='bad')kind='warn';}if(info.tooBig){msg.push('Слишком большой размер');kind='bad';}if(meshInfo?.bad||!mesh){msg.push('Исправь сложные пересечения');kind='bad';}if(!msg.length){msg.push('Всё в порядке');kind='good';}}
 for(let k of ['drawStatus','printStatus']){let el=$(k);el.className='informer ym-hide-content ym-disable-clickmap '+kind+(showIssues?' active':'');el.textContent=(kind==='good'?'✓ ':kind==='bad'?'● ':kind==='warn'?'⚠ ':'')+msg.join(' · ');}
 $('download').disabled=!valid;$('svg').disabled=!paths.length;$('png').disabled=!paths.length||!viewer.available;syncButtons();persist();draw2D();
}
function queueRebuild(){if(!rebuildPending)rebuildPending=requestAnimationFrame(rebuild);}
function commit(op){if(!op)return;checkpoint();ops.push(op);if(ops.length>200){ops.pop();undo.pop();$('status').textContent='Слишком много действий. Сохрани рисунок или начни заново.';}active=null;pendingFigure=null;pointPath=null;hoverPoint=null;rebuild();}
function randomPrintable(){
 // Check only the generated candidate, not all the app again. Reject narrow or
 // non-manifold examples and keep random parameters independent of the project.
 let last=null;
 for(let i=0;i<5;i++){let candidate=G.random(settings);last=candidate;
  try{const p=G.final(G.build(candidate,settings),settings),info=G.analyze(p,settings),g=P.makeGeometry(p,settings),m=P.check(g);g?.dispose();if(info.valid&&!m.bad)return candidate;}catch{}
 }
 return last||G.random(settings);
} function confirmMass(text){return !ops.length||window.confirm(text);}
function finishPoints(){if(pointPath&&pointPath.points.length>=2){commit({type:'stroke',points:pointPath.points,w:widths[tool],curve:tool==='curve'&&pointPath.points.length>=3});}else{pointPath=null;paint();}}
const touches=new Map();
function pointerDown(e){
 if(e.button>0)return;e.preventDefault();let raw=fromScreen(e);
 if(tool==='figures'&&pendingFigure){touches.set(e.pointerId,raw);canvas.setPointerCapture(e.pointerId);
  if(touches.size===2){let [a,b]=[...touches.values()];currentGesture={type:'pinch',fig:copy(pendingFigure),d:dist(a,b),angle:Math.atan2(b.y-a.y,b.x-a.x)};return;}
  if(touches.size>2)return;let fig=pendingFigure,h=handlePoints(fig),p=raw,a=0;
  if(!fig.id.startsWith('center-')||Math.hypot(fig.x,fig.y)>.1){if(dist(p,h.center)>fig.size+.1){a=phase(p);p=norm(p,a);}}
  const hit=.058,corner=h.corners.find(v=>dist(v,p)<hit),type=dist(h.rot,p)<hit?'rotate':corner?'scale':'move';
  currentGesture={type,fig:copy(fig),phase:a,start:p,pointer:e.pointerId};return;
 }
 if(currentGesture||Math.hypot(raw.x,raw.y)>1.05)return;
 let a=phase(raw),p=norm(raw,a);canvas.setPointerCapture(e.pointerId);
 if(tool==='fill'){let op=G.fillHole(base,raw,settings);if(op)commit(op);else $('status').textContent='Коснись замкнутой области.';return;}
 if(tool==='segment'||tool==='curve'){
  let gesture={type:'points',phase:pointPath?.phase??a,pointer:e.pointerId,long:false};currentGesture=gesture;if(continuous[tool]&&pointPath?.points.length>=2)gesture.timer=setTimeout(()=>{if(currentGesture===gesture){gesture.long=true;finishPoints();}},600);return;
 }
 currentGesture={type:'draw',phase:a,pointer:e.pointerId};
 if(tool==='plastic'){active={type:'warp',points:[p],radius:widths.plastic/2,strength};plasticCursor=p;}
 else active={type:tool==='erase'?'erase':'stroke',points:[p],w:widths[tool],profile:tool==='brush'?profile:0,smooth:tool!=='erase'};
 paint();
}
function pointerMove(e){
 let raw=fromScreen(e),g=currentGesture;
 if(tool==='figures'&&pendingFigure&&touches.has(e.pointerId)){
  touches.set(e.pointerId,raw);if(!g)return;
  if(g.type==='pinch'&&touches.size>=2){let [a,b]=[...touches.values()];pendingFigure.size=clamp(g.fig.size*dist(a,b)/(g.d||.01),.035,.52);pendingFigure.angle=g.fig.angle+Math.atan2(b.y-a.y,b.x-a.x)-g.angle;paint();return;}
  if(g.pointer!==e.pointerId)return;let p=norm(raw,g.phase||0),center={x:g.fig.x,y:g.fig.y};
  if(g.type==='move'){pendingFigure.x=clamp(g.fig.x+p.x-g.start.x,-.92,.92);pendingFigure.y=clamp(g.fig.y+p.y-g.start.y,-.92,.92);let r=Math.hypot(pendingFigure.x,pendingFigure.y);if(r>.93){pendingFigure.x*=.93/r;pendingFigure.y*=.93/r;}}
  else if(g.type==='scale')pendingFigure.size=clamp(g.fig.size*dist(center,p)/(dist(center,g.start)||.01),.035,.52);
  else if(g.type==='rotate')pendingFigure.angle=g.fig.angle+Math.atan2(p.y-center.y,p.x-center.x)-Math.atan2(g.start.y-center.y,g.start.x-center.x);
  paint();return;
 }
 if(!g){if(pointPath){hoverPoint=norm(raw,pointPath.phase);paint();}return;}
 if(g.pointer!==e.pointerId)return;e.preventDefault();let p=norm(raw,g.phase);
 if(g.type==='points'){hoverPoint=p;paint();return;}
 if(active){let d=dist(active.points.at(-1),p);if(d>.006&&active.points.length<220){
  if(active.type==='warp'&&d>.035){let a=active.points.at(-1),m=Math.ceil(d/.035);for(let i=1;i<=m;i++)active.points.push({x:a.x+(p.x-a.x)*i/m,y:a.y+(p.y-a.y)*i/m});}else active.points.push(p);
  if(tool==='plastic')plasticCursor=p;paint();}
 }
}
function pointerEnd(e){let g=currentGesture,raw=fromScreen(e);if(touches.has(e.pointerId)){touches.delete(e.pointerId);if(!touches.size)currentGesture=null;return;}if(!g||g.pointer!==e.pointerId)return;currentGesture=null;if(g.timer)clearTimeout(g.timer);if(e.type==='pointercancel'){active=null;plasticCursor=null;paint();return;}
 if(g.type==='points'){if(g.long)return;let p=norm(raw,g.phase);if(!pointPath)pointPath={points:[],phase:g.phase};pointPath.points.push(p);hoverPoint=null;if(!continuous[tool]&&pointPath.points.length>=(tool==='segment'?2:3))finishPoints();else if(pointPath.points.length>=60)finishPoints();else paint();return;}
 if(active){let op=active;active=null;plasticCursor=null;if(op.type!=='warp'||op.points.length>1)commit(op);else paint();}
}
canvas.addEventListener('pointerdown',pointerDown);canvas.addEventListener('pointermove',pointerMove);canvas.addEventListener('pointerup',pointerEnd);canvas.addEventListener('pointercancel',pointerEnd);
$('applyFigure').onclick=()=>{if(pendingFigure){let p=copy(pendingFigure);pendingFigure=null;commit(p);}};$('cancelFigure').onclick=()=>{pendingFigure=null;syncButtons();paint();};
$('undo').onclick=()=>{if(undo.length){redo.push(snapshot());restore(undo.pop());}};$('redo').onclick=()=>{if(redo.length){undo.push(snapshot());restore(redo.pop());}};
$('sectorView').onclick=()=>{sector=!sector;syncButtons();paint();};$('mirror').onclick=()=>{if(!confirmMass('Изменить отражение всей снежинки?'))return;checkpoint();settings.mirror=!settings.mirror;cancelDrafts();syncSettings();rebuild();};
$('rays').onchange=()=>{let n=+$('rays').value;if(!confirmMass('Изменить количество лучей всей снежинки?')){$('rays').value=settings.n;return;}checkpoint();settings.n=n;settings.loopRay%=n;cancelDrafts();syncSettings();rebuild();};
$('diam').onchange=()=>{let n=+$('diam').value;checkpoint();settings.D=n;syncSettings();rebuild();viewer.reset();};
$('width').oninput=()=>{widths[tool]=+$('width').value;if(tool==='figures'&&pendingFigure&&pendingFigure.fill!==3)pendingFigure.w=widths.figures;$('widthVal').textContent=(+widths[tool].toFixed(1))+' мм';paint();};
$('width').onchange=drawContext;
$('example').onclick=()=>{if(!confirmMass('Заменить текущий рисунок новым случайным примером?'))return;checkpoint();id=newID();ops=randomPrintable();cancelDrafts();rebuild();};
$('clear').onclick=()=>{if(!confirmMass('Точно удалить весь текущий рисунок и начать заново?'))return;checkpoint();id=newID();ops=[];settings.loop=false;cancelDrafts();syncSettings();normalMode();rebuild();};
function toggleIssues(){showIssues=!showIssues;for(let k of ['drawStatus','printStatus'])$(k).classList.toggle('active',showIssues);syncButtons();paint();if($('printStatus').matches(':focus'))$('drawPanel').scrollIntoView({block:'start',behavior:'smooth'});}
$('drawStatus').onclick=toggleIssues;$('printStatus').onclick=toggleIssues;
const colors=[['Белый','#f4f7ff'],['Красный','#cf2941'],['Зелёный','#159b65'],['Голубой','#349ce1'],['Золотой','#c79b42'],['Серебро','#a7bac9'],['Розовый','#f19bba']];
for(let [name,color] of colors){let b=document.createElement('button');b.type='button';b.className='swatch';b.title=name;b.setAttribute('aria-label',name);b.dataset.color=color;b.style.setProperty('--c',color);b.onclick=()=>{checkpoint();settings.color=color;syncSettings();viewer.setGeometry(mesh,settings,G.final(base,{...settings,loop:false}),info);persist();};$('palette').append(b);}
let color=document.createElement('input');color.type='color';color.id='materialColor';color.className='color-input';color.setAttribute('aria-label','Произвольный цвет материала');$('palette').append(color);
function rangeSetting(el,key,update){let started=false;el.addEventListener('pointerdown',()=>{checkpoint();started=true;});el.addEventListener('input',()=>{if(!started){checkpoint();started=true;}settings[key]=el.type==='color'?el.value:+el.value;update();});el.addEventListener('change',()=>{started=false;persist();});}
rangeSetting($('height'),'H',()=>{$('heightVal').textContent=settings.H.toFixed(1)+' мм';queueRebuild();});
rangeSetting($('balance'),'balance',()=>{$('balanceVal').textContent=settings.balance===0?'0':(settings.balance>0?'+':'')+settings.balance;queueRebuild();});
rangeSetting($('minWidth'),'min',()=>{$('minVal').textContent=settings.min.toFixed(1)+' мм';queueRebuild();});
rangeSetting(color,'color',()=>{document.querySelectorAll('.swatch').forEach(b=>b.classList.toggle('active',b.dataset.color===settings.color));viewer.setGeometry(mesh,settings,G.final(base,{...settings,loop:false}),info);});
$('loop').onclick=()=>{checkpoint();settings.loop=!settings.loop;if(!settings.loop)normalMode();syncSettings();rebuild();};$('loopRay').onchange=()=>{checkpoint();settings.loopRay=+$('loopRay').value;rebuild();};
function viewControls(){let tree=viewer.mode==='tree';pressed($('treeView'),tree);$('spin').disabled=tree;$('topView').disabled=tree;$('isoView').disabled=tree;$('soundControl').hidden=!tree;pressed($('spin'),viewer.spinning);pressed($('topView'),!tree&&viewer.viewMode==='top');pressed($('isoView'),!tree&&viewer.viewMode!=='top');}
function normalMode(){if(viewer.available)viewer.setMode('normal');viewControls();}
function treeMode(){if(!viewer.available||!paths.length)return false;if(!settings.loop){if(!window.confirm('Добавить ушко, чтобы повесить снежинку на ёлку?'))return false;checkpoint();settings.loop=true;syncSettings();rebuild();}const ok=viewer.setMode('tree');viewControls();return ok;}
$('treeView').onclick=()=>{if(viewer.mode==='tree')normalMode();else treeMode();};$('topView').onclick=()=>{viewer.reset('top');viewControls();};$('isoView').onclick=()=>{viewer.reset('iso');viewControls();};$('spin').onclick=()=>{viewer.spinning=!viewer.spinning;viewControls();};$('resetView').onclick=()=>viewer.reset('iso');$('sound').onclick=()=>{viewer.setMusic(!viewer.enabledMusic);iconButton($('sound'),viewer.enabledMusic?'sound':'mute',viewer.enabledMusic?'Выключить музыку':'Включить музыку');pressed($('sound'),viewer.enabledMusic);};
function blob(data,name,type){const b=data instanceof Blob?data:new Blob([data],{type}),u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=name;a.className='ym-hide-content ym-disable-tracklink ym-disable-clickmap';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);}
const name=()=> 'Snowflake-'+id;
function saveProject(){blob(JSON.stringify(snapshot(),null,2),name()+'.json','application/json');saved=true;goal('save_project');$('status').textContent='Проект сохранён.';}
$('save').onclick=saveProject;$('load').onclick=()=>{$('file').click();};
function validate(s){
 if(!s||s.version!==3||!Array.isArray(s.operations)||s.operations.length>200||!/^[0-9]{6}$/.test(s.id))throw Error('format');
 let x=s.settings;if(!x||!Number.isInteger(x.n)||x.n<3||x.n>12||!Number.isFinite(x.D)||x.D<40||x.D>160||!Number.isFinite(x.H)||x.H<1.2||x.H>6||!Number.isFinite(x.min)||x.min<.8||x.min>2.4||!Number.isFinite(x.balance)||Math.abs(x.balance)>60||!['none','chamfer','round'].includes(x.edge)||!Number.isFinite(x.bevel)||x.bevel<0||x.bevel>.8||!Number.isInteger(x.loopRay)||x.loopRay<0||x.loopRay>=x.n||typeof x.mirror!=='boolean'||typeof x.loop!=='boolean'||!/^#[0-9a-f]{6}$/i.test(x.color))throw Error('settings');
 let isPoint=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Math.abs(p.x)<3&&Math.abs(p.y)<3;
 for(let o of s.operations){if(!o||!['stroke','erase','figure','warp','poly'].includes(o.type))throw Error('operation');
 if(o.type==='figure'){if(!G.names[o.id]||!isPoint(o)||!Number.isFinite(o.size)||o.size<.02||o.size>1||!Number.isFinite(o.angle)||!Number.isFinite(o.w)||o.w<.4||o.w>12||!Number.isInteger(o.fill)||o.fill<0||o.fill>3)throw Error('figure');}
 else if(o.type==='poly'){if(!Array.isArray(o.rings)||o.rings.length>10||!o.rings.every(r=>Array.isArray(r)&&r.length<15000&&r.every(isPoint)))throw Error('polygon');}
 else {if(!Array.isArray(o.points)||o.points.length>600||!o.points.every(isPoint))throw Error('points');if(o.type==='warp'){if(!Number.isFinite(o.radius)||o.radius<1||o.radius>20||!Number.isFinite(o.strength)||o.strength<0||o.strength>1)throw Error('warp');}else if(!Number.isFinite(o.w)||o.w<.4||o.w>12)throw Error('width');}}
 return s;
}
$('file').onchange=async e=>{try{let f=e.target.files[0];if(!f)return;if(f.size>8000000)throw Error('size');let s=validate(JSON.parse(await f.text()));if(ops.length&&!saved&&!window.confirm('Открыть другой проект вместо текущего рисунка?'))return;checkpoint();restore(s);saved=true;normalMode();goal('open_project');$('status').textContent='Проект открыт.';}catch{$('status').textContent='Не удалось открыть проект.';}finally{e.target.value='';}};
$('download').onclick=()=>{rebuild();if(valid&&mesh){blob(P.stl(mesh),name()+'.stl','model/stl');goal('download_stl');$('status').textContent='STL скачан.';}};
$('svg').onclick=()=>{if(!paths.length)return;let d=Math.max(settings.D,Math.ceil(2*paths.reduce((m,r)=>r.reduce((n,q)=>Math.max(n,Math.abs(q.X)/G.S,Math.abs(q.Y)/G.S),m),0)+1)),p=paths.map(r=>'M'+r.map(q=>(q.X/G.S+d/2).toFixed(3)+','+(d/2-q.Y/G.S).toFixed(3)).join('L')+'Z').join(' ');blob('<svg xmlns="http://www.w3.org/2000/svg" width="'+d+'mm" height="'+d+'mm" viewBox="0 0 '+d+' '+d+'"><path fill="#111" fill-rule="evenodd" d="'+p+'"/></svg>',name()+'.svg','image/svg+xml');goal('download_svg');};
$('png').onclick=async()=>{if(viewer.mode!=='tree'&&!treeMode())return;try{pngBlob=await viewer.png();$('pngDialog').showModal();}catch{$('status').textContent='Не удалось создать картинку.';}};
$('downloadPng').onclick=()=>{if(pngBlob)blob(pngBlob,name()+'.png','image/png');$('pngDialog').close();};
$('sharePng').onclick=async()=>{if(!pngBlob)return;let f=new File([pngBlob],name()+'.png',{type:'image/png'});try{if(navigator.share&&(!navigator.canShare||navigator.canShare({files:[f]})))await navigator.share({files:[f],title:'Моя снежинка'});else blob(pngBlob,name()+'.png','image/png');$('pngDialog').close();}catch(e){if(e.name!=='AbortError'){blob(pngBlob,name()+'.png','image/png');$('pngDialog').close();}}};$('closePng').onclick=()=>{$('pngDialog').close();};
$('help').onclick=()=>$('helpDialog').showModal();$('closeHelp').onclick=()=>$('helpDialog').close();
document.querySelectorAll('[data-fullscreen]').forEach(b=>b.onclick=async()=>{if(fullscreenPanel){if(document.fullscreenElement)try{await document.exitFullscreen();}catch{}resetFullscreen();return;}fullscreenPanel=$(b.dataset.fullscreen);fullscreenButton=b;fullscreenPanel.classList.add('fullscreen-panel');document.body.classList.add('fullscreen-open');iconButton(b,'collapse','Выйти из полноэкранного режима');pressed(b,true);goal('enter_fullscreen');try{if(fullscreenPanel.requestFullscreen)await fullscreenPanel.requestFullscreen();}catch{}requestAnimationFrame(()=>viewer.resize());});
function resetFullscreen(){if(!fullscreenPanel)return;fullscreenPanel.classList.remove('fullscreen-panel');document.body.classList.remove('fullscreen-open');iconButton(fullscreenButton,'expand','Развернуть');pressed(fullscreenButton,false);fullscreenPanel=null;fullscreenButton=null;requestAnimationFrame(()=>viewer.resize());}
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&fullscreenPanel)resetFullscreen();});document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(fullscreenPanel)resetFullscreen();else if(pendingFigure||pointPath){cancelDrafts();paint();}}if(e.key==='Enter'&&pointPath){finishPoints();}if((e.ctrlKey||e.metaKey)&&['+','-','=','0','Add','Subtract'].includes(e.key))e.preventDefault();else if((e.ctrlKey||e.metaKey)&&['c','x','a'].includes(e.key.toLowerCase())&&!(e.target instanceof Element&&e.target.closest('input,select')))e.preventDefault();});
for(let type of ['selectstart','copy','cut','contextmenu','dragstart'])document.addEventListener(type,e=>{if(!(e.target instanceof Element&&e.target.closest('input,select')))e.preventDefault();});
for(let type of ['gesturestart','gesturechange','gestureend'])document.addEventListener(type,e=>e.preventDefault(),{passive:false});
document.addEventListener('touchmove',e=>{if(e.touches.length>1&&!e.target.closest('#viewer')&&!e.target.closest('#draw'))e.preventDefault();},{passive:false});
document.addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey)e.preventDefault();},{passive:false});
document.querySelectorAll('input,select').forEach(el=>el.classList.add('ym-disable-keys'));
try{let s=localStorage.getItem(storage);if(s){s=validate(JSON.parse(s));id=s.id;settings=s.settings;ops=s.operations;}else{id=newID();ops=randomPrintable();}}catch{id=newID();ops=randomPrintable();}
syncSettings();drawContext();rebuild();viewControls();viewer.reset('iso');
})();
