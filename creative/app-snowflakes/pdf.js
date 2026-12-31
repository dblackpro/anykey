/* Vector paper export. All calculations are in physical mm; PDF points are
   applied only at page placement. No rasterisation, fonts or external code. */
(function(P){
'use strict';
const W=210,H=297,M=8,GAP=5,OVERLAP=10,PT=72/25.4,S=1000;
const AW=W-2*M,AH=H-2*M,EPS=1e-8,MAX_TILES=5000;
const n=x=>Number(x.toFixed(7)).toString();
function bounds(paths){
 let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity,points=0;
 for(const ring of paths||[])if(Array.isArray(ring)&&ring.length>=3)for(const p of ring){
  if(!Number.isFinite(p.X)||!Number.isFinite(p.Y))throw new Error('Некорректный контур.');
  const x=p.X/S,y=p.Y/S;x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);points++;
 }
 if(!points||x1-x0<EPS||y1-y0<EPS)throw new Error('Сначала нарисуйте снежинку.');
 return {x0,y0,x1,y1,w:x1-x0,h:y1-y0};
}
const count=(length,size)=>Math.max(0,Math.floor((length+GAP+EPS)/(size+GAP)));
function rowPack(w,h,aw,ah,isColumn){
 let best={count:0,placements:[]};
 // Maximise two orientation row counts; solve both row and column
 // arrangements, including homogeneous grids and mixed-orientation strips.
 const rows0=count(ah,h),per0=count(aw,w),per1=count(aw,h);
 for(let a=0;a<=rows0;a++){
  let b=count(ah-a*(h+GAP),w),cnt=a*per0+b*per1;
  if(cnt<=best.count)continue;
  const placements=[],bandHeight=a*h+b*w+(a+b-1)*GAP;
  let y=(ah-bandHeight)/2;
  for(let i=0;i<a+b;i++){
   const rotate=i>=a,ow=rotate?h:w,oh=rotate?w:h,c=rotate?per1:per0;
   let x=(aw-c*ow-(c-1)*GAP)/2;
   for(let j=0;j<c;j++){
    // The column pass receives dimensions in transposed order, so its
    // orientation flag remains relative to the original silhouette.
    placements.push(isColumn?{x:y+M,y:x+M,rotate}:{x:x+M,y:y+M,rotate});
    x+=ow+GAP;
   }
   y+=oh+GAP;
  }
  best={count:cnt,placements};
 }
 return best;
}
const tileCount=(size,span)=>Math.max(1,Math.ceil((size-OVERLAP-EPS)/(span-OVERLAP)));
function layout(paths,mode='single'){
 const box=bounds(paths),w=box.w,h=box.h,normal=w<=AW+EPS&&h<=AH+EPS,rotated=h<=AW+EPS&&w<=AH+EPS;
 const fill=mode==='fill'||mode==='sheet';
 if(!normal&&!rotated){
  const candidates=[false,true].map(rotate=>{
   let tw=rotate?h:w,th=rotate?w:h,cols=tileCount(tw,AW),rows=tileCount(th,AH);
   return {rotate,tw,th,cols,rows,n:cols*rows};
  }).sort((a,b)=>a.n-b.n||Number(a.rotate)-Number(b.rotate));
  const t=candidates[0];
  if(!Number.isSafeInteger(t.n)||t.n>MAX_TILES)throw new Error('Размер слишком велик для PDF: потребуется больше '+MAX_TILES+' листов A4. Уменьшите размер рисунка вручную.');
  const gridW=AW+(t.cols-1)*(AW-OVERLAP),gridH=AH+(t.rows-1)*(AH-OVERLAP),ox=(gridW-t.tw)/2,oy=(gridH-t.th)/2,pages=[];
  // Number top-to-bottom, left-to-right, matching a physical assembly.
  for(let row=0;row<t.rows;row++)for(let col=0;col<t.cols;col++)
   pages.push({placements:[{x:M+ox-col*(AW-OVERLAP),y:M+oy-(t.rows-1-row)*(AH-OVERLAP),rotate:t.rotate}],tile:{row,col,rows:t.rows,cols:t.cols}});
  return {box,pages,copies:1,tiled:true,cols:t.cols,rows:t.rows,overlap:OVERLAP,margin:M};
 }
 let placements;
 if(fill){
  const a=rowPack(w,h,AW,AH,false),b=rowPack(h,w,AH,AW,true);
  placements=(a.count>=b.count?a:b).placements;
 }else{
  const rotate=!normal;
  placements=[{x:(W-(rotate?h:w))/2,y:(H-(rotate?w:h))/2,rotate}];
 }
 return {box,pages:[{placements}],copies:placements.length,tiled:false,margin:M};
}
function outline(paths){
 let rows=['0.11 0.13 0.16 rg'];
 for(const ring of paths)if(Array.isArray(ring)&&ring.length>=3){
  rows.push(n(ring[0].X/S)+' '+n(ring[0].Y/S)+' m');
  for(let i=1;i<ring.length;i++)rows.push(n(ring[i].X/S)+' '+n(ring[i].Y/S)+' l');
  rows.push('h');
 }
 rows.push('f*');
 return rows.join('\n')+'\n';
}
function mark(x,y){
 return [n(x-2)+' '+n(y)+' m '+n(x+2)+' '+n(y)+' l',n(x)+' '+n(y-2)+' m '+n(x)+' '+n(y+2)+' l'].join('\n');
}
function placement(p,b){
 // 90-degree rotation is preserved in physical dimensions.
 return p.rotate?'0 1 -1 0 '+n(p.x+b.y1)+' '+n(p.y-b.x0)+' cm':'1 0 0 1 '+n(p.x-b.x0)+' '+n(p.y-b.y0)+' cm';
}
function pageStream(page,box){
 // Millimetre user space on an ISO A4 page. Copies are transform-only.
 let out=['q',n(PT)+' 0 0 '+n(PT)+' 0 0 cm'];
 if(page.tile)out.push('q',M+' '+M+' '+AW+' '+AH+' re W n');
 for(const p of page.placements)out.push('q',placement(p,box),'/Snow Do','Q');
 if(page.tile){
  const t=page.tile;
  out.push('Q','0.25 G','0.18 w');
  // Crosses sit in margins, not on the silhouette. Adjacent pages use the
  // same global coordinates at the centre of their overlap.
  if(t.col>0)out.push(mark(M+OVERLAP/2,M/2),mark(M+OVERLAP/2,H-M/2));
  if(t.col<t.cols-1)out.push(mark(W-M-OVERLAP/2,M/2),mark(W-M-OVERLAP/2,H-M/2));
  if(t.row>0)out.push(mark(M/2,H-M-OVERLAP/2),mark(W-M/2,H-M-OVERLAP/2));
  if(t.row<t.rows-1)out.push(mark(M/2,M+OVERLAP/2),mark(W-M/2,M+OVERLAP/2));
  out.push('S','0.25 g','BT /F1 2.4 Tf '+M+' 2.5 Td (Tile '+(t.row+1)+'/'+t.rows+' row, '+(t.col+1)+'/'+t.cols+' col - 100% - overlap '+OVERLAP+' mm) Tj ET');
 }
 out.push('Q');return out.join('\n')+'\n';
}
function make(paths,mode='single'){
 const plan=layout(paths,mode),b=plan.box,objects=['<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None >> >>',''];
 const stream=(dict,body)=>'<< '+dict+' /Length '+body.length+' >>\nstream\n'+body+'endstream';
 const form=objects.push(stream('/Type /XObject /Subtype /Form /FormType 1 /BBox ['+[b.x0,b.y0,b.x1,b.y1].map(n).join(' ')+'] /Resources << >>',outline(paths)));
 const font=plan.tiled?objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'):null;
 const ids=[];
 for(const page of plan.pages){
  const content=objects.push(stream('',pageStream(page,b)));
  const id=objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+n(W*PT)+' '+n(H*PT)+'] /Resources << /XObject << /Snow '+form+' 0 R >>'+(font?' /Font << /F1 '+font+' 0 R >>':'')+' >> /Contents '+content+' 0 R >>');
  ids.push(id);
 }
 objects[1]='<< /Type /Pages /Count '+ids.length+' /Kids ['+ids.map(i=>i+' 0 R').join(' ')+'] >>';
 let chunks=['%PDF-1.6\n%Snowflake vector 1:1\n'],offset=chunks[0].length,xref=['0000000000 65535 f \n'];
 for(let i=0;i<objects.length;i++){
  xref.push(String(offset).padStart(10,'0')+' 00000 n \n');
  const obj=(i+1)+' 0 obj\n'+objects[i]+'\nendobj\n';chunks.push(obj);offset+=obj.length;
 }
 chunks.push('xref\n0 '+(objects.length+1)+'\n'+xref.join('')+'trailer\n<< /Size '+(objects.length+1)+' /Root 1 0 R >>\nstartxref\n'+offset+'\n%%EOF\n');
 return {bytes:new TextEncoder().encode(chunks.join('')),pages:ids.length,copies:plan.copies,tiled:plan.tiled,cols:plan.cols||1,rows:plan.rows||1,overlap:plan.overlap||0};
}
Object.assign(P,{make,layout,bounds});
})(window.SnowPDF={});
