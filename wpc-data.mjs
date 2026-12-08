export const openings=[{id:'O1',x:1535,width:1290},{id:'O2',x:-2825,width:3760}];
export const stock={panel:[],trim:[]},parts=[];
const kerf=5;
const push=(kind,id,length)=>{
 const s={id,kind,length,cuts:[],used:0};stock[kind].push(s);return s;
};
function assign(s,p){
 s.cuts.push(p);s.used+=p.length+(p.length===s.length?0:kerf);
 if(s.used>s.length)throw Error(s.id+' overcut');
 p.stock=s.id;
}
const starts={};
for(const bay of openings){
 const n=Math.ceil(bay.width/150),edge=(bay.width-(n-2)*150)/2;
 let x=bay.x;
 for(let i=0;i<n;i++){
  const width=(i===0||i===n-1)?edge:150;
  const id='WPC-'+bay.id+'-R'+String(i+1).padStart(2,'0');
  const common={kind:'panel',bay:bay.id,x,width,rip:i===0?150-width:0,run:id};
  const main={...common,id:id+'-MAIN',y:440,length:2000,role:'main'};
  assign(push('panel','P'+(stock.panel.length+1),2000),main);
  parts.push(main,{...common,id:id+'-EXT',y:0,length:440,role:'ext'});
  x+=width;
 }
 if(x!==bay.x+bay.width)throw Error('Coverage drift');
 starts[bay.id]={width:bay.width,runs:n};
}
let ext;
for(const p of parts.filter(p=>p.role==='ext')){
 if(!ext||ext.used+445>2000)ext=push('panel','P'+(stock.panel.length+1),2000);
 assign(ext,p);
}
for(const b of openings){
 for(const edge of ['LEFT','RIGHT','BOTTOM','TOP']){
  const horizontal=edge==='BOTTOM'||edge==='TOP';
  const lengths=horizontal?(b.width===3760?[2470,1290]:[1290]):[2440];
  let offset=0;
  lengths.forEach((length,i)=>{
   parts.push({id:'TRIM-'+b.id+'-'+edge+'-'+(i+1),kind:'trim',bay:b.id,edge,length,width:20,offset,x:b.x,wallWidth:b.width,
    a:i===0,b:i===lengths.length-1});offset+=length;
  });
 }
}
for(const p of parts.filter(p=>p.kind==='trim').sort((a,b)=>b.length-a.length)){
 const s=stock.trim.find(s=>s.used+p.length+kerf<=s.length)||push('trim','T'+(stock.trim.length+1),2900);
 assign(s,p);
}
export const events=[
 {label:'Existing Condition'},...Array.from({length:168},(_,i)=>({label:'Block Masonry',count:i+1})),
 {label:'Wall Plastering'},{label:'Surface Preparation'},
 ...parts.map(part=>({label:part.kind==='panel'?'WPC Installation':'Edge Trim Installation',part})),{label:'Completed Design'}
];
export const totalArea=12.322;
export const bead=(diameter=5,lines=2,trimLines=1,allowance=25)=>{
 const length=parts.reduce((v,p)=>v+p.length*(p.kind==='trim'?trimLines:lines),0)/1000;
 const ml=length*Math.PI*(diameter/2)**2;
 return {length,ml,min:Math.ceil(ml/320),allowed:Math.ceil(ml*(1+allowance/100)/320)};
};
export function totals(active){
 const summaries={O1:{},O2:{},Total:{}};
 for(const [key,r] of Object.entries(summaries)){
  const all=parts.filter(p=>key==='Total'||p.bay===key);
  const installed=all.filter(p=>active.has(p.id));
  const ids=new Set(installed.map(p=>p.stock));
  r.area=installed.filter(p=>p.kind==='panel').reduce((v,p)=>v+p.width*p.length/1e6,0);
  r.remaining=all.filter(p=>p.kind==='panel').reduce((v,p)=>v+p.width*p.length/1e6,0)-r.area;
  r.runs=installed.filter(p=>p.role==='ext'&&active.has(p.id.replace('-EXT','-MAIN'))).length;
  r.main=installed.filter(p=>p.role==='main').length;r.ext=installed.filter(p=>p.role==='ext').length;
  r.trim=installed.filter(p=>p.kind==='trim').length;r.trimMetres=installed.filter(p=>p.kind==='trim').reduce((v,p)=>v+p.length/1000,0);
  const potential=new Set(all.map(p=>p.stock));
  r.stock=ids.size;r.remainingStock=potential.size-ids.size;
  const usedStocks=[...stock.panel,...stock.trim].filter(s=>ids.has(s.id));
  // Offcuts belong to physical stock. Per-opening values can share stock and must not be added.
  r.offcuts=usedStocks.filter(s=>s.length-s.used>=100).length;
  r.wasteCuts=installed.filter(p=>p.length!==(p.kind==='panel'?2000:2900)).length*kerf;
  r.ripOffcutArea=installed.filter(p=>p.kind==='panel').reduce((v,p)=>v+(150-p.width)*p.length/1e6,0);
  r.bead=installed.reduce((v,p)=>v+p.length*(p.kind==='trim'?1:2),0)/1000;
 }
 return summaries;
}
if(parts.length!==80||stock.panel.length!==44||stock.trim.length!==8||new Set(parts.map(p=>p.id)).size!==80)throw Error('Cut plan invariant');
