import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {openings,parts,events,stock,bead,totals} from './wpc-data.mjs';
const $=id=>document.getElementById(id);
export function mountWpc({scene,camera,orbit,renderer,construction,stop}){
 const root=new T.Group();scene.add(root);root.name='WPC installation';
 const canvas=document.createElement('canvas');canvas.width=128;canvas.height=512;
 const ctx=canvas.getContext('2d');
 const pixels=ctx.createImageData(128,512);
 for(let y=0;y<512;y++)for(let x=0;x<128;x++){
  const f=Math.sin(x*.67+Math.sin(y*.014+x*.08)*.86)*7+Math.sin(x*.153+y*.007)*8+Math.sin(y*.067+x*2.4)*2;
  const i=4*(y*128+x);pixels.data.set([190+f,163+f,126+f,255],i);
 }
 ctx.putImageData(pixels,0,0);
 const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.anisotropy=4;
 const wood=new T.MeshStandardMaterial({map:texture,roughness:.72,vertexColors:true});
 const trimMaterial=wood.clone();trimMaterial.polygonOffset=true;trimMaterial.polygonOffsetFactor=-1;trimMaterial.polygonOffsetUnits=-2;
 const back=-1.303,cache=new Map(),objects=[],mark=new T.Group();root.add(mark);
 const bounds=(o)=>({width:o.width/1000,length:o.length/1000});
 function section(part){
  const {length:h}=bounds(part);
  const key=[part.width,part.rip,part.length].join('/');
  if(cache.has(key))return cache.get(key);
  const geos=[];
  function bar(a,b,z,d){
   a=Math.max(0,a-part.rip);b=Math.min(part.width,b-part.rip);
   if(b<=a)return;
   const g=new T.BoxGeometry((b-a)/1000,h,d/1000);
   g.translate((a+b)/2000,h/2,(z+d/2)/1000);
   const pos=g.attributes.position,uv=g.attributes.uv;
   const shade=new Float32Array(pos.count*3);
   for(let i=0;i<pos.count;i++){
    const tint=z===0?.70:d===13?.84:1;
    shade.set([tint,tint,tint],3*i);
   }
   g.setAttribute('color',new T.BufferAttribute(shade,3));
   for(let i=0;i<pos.count;i++)uv.setXY(i,(pos.getX(i)+pos.getZ(i)*.2)/.08,pos.getY(i)/1.6);
   geos.push(g);
  }
  bar(0,150,0,2);
  for(const x of [10,47,84,121]){
   bar(x,x+2,2,13);bar(x+17,x+19,2,13);bar(x,x+19,15,2);
  }
  const g=mergeGeometries(geos);geos.forEach(g=>g.dispose());cache.set(key,g);return g;
 }
 function trim(p){
  const l=p.x,r=l+p.wallWidth;
  const edges={BOTTOM:[[l,0],[1,0],[0,1]],TOP:[[l,2440],[1,0],[0,-1]],LEFT:[[l,0],[0,1],[1,0]],RIGHT:[[r,0],[0,1],[-1,0]]};
  const [base,axis,across]=edges[p.edge],v=[];
  // The 1.5 mm return surrounds the edge. Fit is provisional pending the manufacturer's actual wall gauge.
  const cross=[[0,0],[1.5,0],[1.5,18.5],[20,18.5],[20,20],[0,20]];
  for(const end of [0,1])for(const [w,d] of cross){
   const cut=end?(p.b?-w:0):(p.a?w:0);
   const t=p.offset+(end?p.length:0)+cut;
   v.push((base[0]+axis[0]*t+across[0]*w)/1000,(base[1]+axis[1]*t+across[1]*w)/1000,d/1000);
  }
  const ix=[];
  for(let i=0;i<6;i++){const j=(i+1)%6;ix.push(i,j,j+6,i,j+6,i+6)}
  for(const [a,b,c] of [[0,1,2],[0,2,5],[2,3,4],[2,4,5]])ix.push(a,c,b,a+6,b+6,c+6);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(ix);g.computeVertexNormals();g.setAttribute('color',new T.Float32BufferAttribute(Array(v.length).fill(.87),3));
  g.setAttribute('uv',new T.Float32BufferAttribute(v.flatMap((_,i)=>i%3?[]:[v[i]*8,(v[i+1]+v[i])*1.7]),2));
  return g;
 }
 for(const p of parts){
  const o = new T.Mesh(p.kind==='panel'?section(p):trim(p),p.kind==='panel'?wood:trimMaterial);
  o.name=p.id;o.userData.part=p;o.receiveShadow=true;o.position.set(p.kind==='panel'?p.x/1000:0,p.kind==='panel'?p.y/1000:0,back);
  root.add(o);objects.push(o);
 }
 wood.side=T.DoubleSide;
 const lineMat=new T.LineBasicMaterial({color:0x755237});
 for(const p of parts.filter(p=>p.role==='main')){
  const x=p.x/1000,z=back+.0008;
  mark.add(new T.LineSegments(new T.BufferGeometry().setFromPoints([new T.Vector3(x,0,z),new T.Vector3(x,2.44,z),new T.Vector3(x,.44,z),new T.Vector3(x+p.width/1000,.44,z)]),lineMat));
 }
 const steps=events.slice(0,171);
 const panels=parts.filter(p=>p.kind==='panel').sort((a,b)=>a.x-b.x||(a.role==='main'?-1:1));
 for(const p of [...panels,...parts.filter(p=>p.kind==='trim')])steps.push({label:p.kind==='panel'?'WPC Installation':'Edge Trim Installation',part:p});
 steps.push({label:'Completed Design'});
 const last=steps.length-1,order=new Map(steps.flatMap((e,i)=>e.part?[[e.part.id,i]]:[]));
 let design='A',position=0,playing=false,applying=false;
 const f=n=>Math.max(0,n).toFixed(3);
 function metrics(active){
  const rows=totals(active),keys=['O1','O2','Total'];
  const row=(label,format)=>'<tr><th>'+label+'</th>'+keys.map(k=>'<td>'+format(rows[k])+'</td>').join('')+'</tr>';
  $('wpcTrack').innerHTML='<table><thead><tr><th>สถานะติดตั้ง</th><th>O1</th><th>O2</th><th>รวม</th></tr></thead><tbody>'+
  row('พื้นที่ติด / เหลือ m²',r=>f(r.area)+' / '+f(r.remaining))+row('แนวครบ',r=>r.runs)+
  row('แผ่นบน / ต่อ',r=>r.main+' / '+r.ext)+row('ตัวจบ ชิ้น / m',r=>r.trim+' / '+f(r.trimMetres))+
  row('Stock ใช้ / เหลือ',r=>r.stock+' / '+r.remainingStock)+row('เศษ stock ≥100 mm',r=>r.offcuts)+
  row('Kerf ตามยาว mm',r=>r.wasteCuts)+row('แถบตัดริม m²',r=>f(r.ripOffcutArea))+
  row('แนวกาว m',r=>f((r.main*2+r.ext*.44)*+$('panelBeads').value+r.trimMetres*+$('trimBeads').value))+row('กาวติดตั้งโดยประมาณ ml',r=>Math.round(((r.main*2+r.ext*.44)*+$('panelBeads').value+r.trimMetres*+$('trimBeads').value)*Math.PI*(+$('beadDiameter').value/2)**2))+'</tbody></table>';
 }
 let metricFrame=-1, active=new Set();
 function draw(){
  root.visible=design==='B';
  const i=Math.floor(position);
  mark.visible=i===170;
  const next=new Set();
  for(const o of objects){
   const at=order.get(o.name);
   o.visible=position>=at-.75;
   if(o.visible){o.position.z=back+.14*(1-T.MathUtils.clamp((position-(at-.75))/.75,0,1));if(position>=at)next.add(o.name)}
  }
  active=next;
  if(i!==metricFrame) {metrics(active);metricFrame=i}
  $('wpcProgress').value=position/last*100;
  $('wpcStage').value=steps[i].label+' · '+Math.floor(position/last*100)+'%';
  renderer.shadowMap.needsUpdate=true;
 }
 function set(pos){
  position=T.MathUtils.clamp(pos,0,last);
  const i=Math.floor(position);
  applying=true;construction(i===0?0:i<169?(i===168?2:1):3,Math.min(i,168));applying=false;draw();
 }
 function designChange(v){
  design=v;playing=false; stop();
  $('wpcStudio').hidden=v==='A';$('puCard').hidden=v==='B';
  document.querySelectorAll('#stages [data-stage="4"],#stages [data-stage="5"]').forEach(e=>e.hidden=v==='B');
  document.body.dataset.design=v;
  window.dispatchEvent(new CustomEvent('design-change',{detail:v}));
  if(v==='B')set(position);
  else{root.visible=false;construction(3,168)}
 }
 $('designChoice').onchange=e=>designChange(e.target.value);
 $('wpcProgress').oninput=e=>{playing=false;stop();set(e.target.value/100*last)};
 $('wpcPlay').onclick=()=>{stop();if(position>=last)set(0);playing=true};
 $('wpcPause').onclick=()=>playing=false;
 $('wpcReset').onclick=()=>{playing=false;stop();set(0)};
 for(const [n,d] of [['wpcPrev',-1],['wpcNext',1]])$(n).onclick=()=>{playing=false;stop();set(Math.round(position)+d)};
 function inspection(label,pos,aim){
  orbit.target.fromArray(aim);camera.position.fromArray(pos);orbit.update();$('viewName').textContent=label;
 }
 $('wpcDetail').onclick=()=>{playing=false;stop();set(last);inspection('Bottom Joint Close-up',[2.37,.72,-.58],[2.05,.44,-1.29])};
 $('wpcProfile').onclick=()=>{
  playing=false;stop();
  const part=parts.find(p=>p.id==='WPC-O1-R02-EXT');
  set(order.get(part.id)-.62);
  inspection('WPC Profile Close-up',[1.90,.72,-.94],[1.72,.442,-1.17]);
 };
 $('wpcCorner').onclick=()=>{playing=false;stop();set(last);inspection('L Trim Corner Close-up',[2.43,2.18,-.64],[2.80,2.37,-1.28])};
 $('wpcOverview').onclick=()=>{inspection('WPC Isometric',[4.7,4.75,8.8],[0,1.53,0])};
 $('wpcComplete').onclick=()=>{playing=false;stop();set(last)};
 const ray=new T.Raycaster();let down;
 const pixel=new T.Vector2();
 renderer.domElement.addEventListener('pointerdown',e=>down=[e.clientX,e.clientY]);
 renderer.domElement.addEventListener('pointerup',e=>{
  if(design!=='B'||!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;
  const r=renderer.domElement.getBoundingClientRect();pixel.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);
  ray.setFromCamera(pixel,camera);
  const hit=ray.intersectObjects(objects.filter(o=>o.visible))[0];
  if(!hit)return;
  const p=hit.object.userData.part;
  $('partInfo').textContent=p.id+' · '+(p.kind==='panel'?'GSZS-5-1':'GSJX-5-1')+' · '+p.bay+' · '+p.width+' × '+p.length+' × '+(p.kind==='panel'?17:20)+' mm · '+(p.kind==='panel'?(p.width*p.length/1e6).toFixed(4)+' m² · ':'')+p.stock+' · '+(active.has(p.id)?'ติดตั้งแล้ว':'กำลังติดตั้ง');
 });
 function plan(){
  return Object.entries(stock).map(([kind,rows])=>'<h4>'+kind.toUpperCase()+'</h4>'+rows.map(s=>
  '<div class="stockRow"><strong>'+s.id+'</strong> '+s.cuts.map(p=>p.id+' '+p.width+'×'+p.length).join(' + ')+' · เศษ '+(s.length-s.used)+' mm'+
  '<div class="stockBar">'+s.cuts.map(p=>'<i style="width:'+100*p.length/s.length+'%"></i>').join('')+'</div></div>').join('')).join('');
 }
 $('wpcCuts').innerHTML=plan();
 function prices(){
  const d=bead(+$('beadDiameter').value,+$('panelBeads').value,+$('trimBeads').value,+$('glueLoss').value);
  const cash=[['pricePanel',52],['priceTrim',10],['priceGlue',18]].map(([id,n])=>Math.round(+$ (id).value*100)*n);
  const baht=n=>(n/100).toLocaleString('en-US',{minimumFractionDigits:2});
  $('wpcMoney').textContent='แผ่น '+baht(cash[0])+' · ตัวจบ '+baht(cash[1])+' · กาว '+baht(cash[2])+' · รวม ฿'+baht(cash.reduce((a,b)=>a+b,0));
  $('wpcAdhesive').textContent=d.length.toFixed(2)+' m · '+Math.round(d.ml)+' ml · ขั้นต่ำ '+d.min+' หลอด · รวมเผื่อ '+$('glueLoss').value+'% แนะนำ '+d.allowed+' หลอด (ESTIMATED)';
  metricFrame=-1;draw();
 }
 for(const id of ['pricePanel','priceTrim','priceGlue','beadDiameter','panelBeads','trimBeads','glueLoss'])$(id).oninput=prices;
 prices();
 return {isB:()=>design==='B',sync(stage,count){
  if(design!=='B'||applying)return;
  playing=false;position=stage<3?count:169;draw();
 }, tick(dt){if(playing&&design==='B'){set(position+dt*12*+$('wpcSpeed').value);if(position>=last)playing=false}},
 state:()=>({design,position,installed:active.size,parts:parts.length,stats:totals(active)})
 };
}
