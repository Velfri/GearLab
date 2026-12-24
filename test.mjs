import {preset,types} from './src/config.js';import {build,layout} from './src/model.js';import {mesh,stl,mf} from './src/solid.js';import {stepFile} from './src/step.js';import fs from 'node:fs';
import assert from 'node:assert/strict';
import {unzipSync,strFromU8} from 'fflate';
import {cad,svg} from './src/export.js';
import {explodedShaft} from './src/shaft.js';
const tests=[...types.map((_,i)=>preset(i)),...[1,2,3].map(form=>({...preset(0),form,plate:1,bolts:6})),{...preset(1),discs:2,rb:2,pb:3}];
for(let [i,v] of tests.entries()){
 let m=build(v);m.pose(.36);
 let gs=layout(m,'all'),open=0,singular=0,vol=0;
 for(let g of gs){
  let {idx,pos}=mesh(g),map=new Map();
  for(let k=0;k<idx.length;k+=3){
   for(let j=0;j<3;j++){let a=idx[k+j],b=idx[k+(j+1)%3],key=Math.min(a,b)*1e7+Math.max(a,b);map.set(key,(map.get(key)||0)+(a<b?1:-1))}
   let [A,B,C]=idx.slice(k,k+3).map(x=>pos.slice(x*3,x*3+3));let [x,y,z]=A;let [u,w,p]=B.map((v,j)=>v-A[j]),[l,q,r]=C.map((v,j)=>v-A[j]);
   let n=[w*r-p*q,p*l-u*r,u*q-w*l];if(Math.hypot(...n)<1e-10)singular++;
   vol+=(x*n[0]+y*n[1]+z*n[2])/6
  }
  open+=[...map.values()].filter(x=>x!==0).length;
 }
 const out=stepFile(gs);
 if(open||singular||vol<=0||!out.includes('MANIFOLD_SOLID_BREP'))throw Error('Invalid geometry '+i);console.log(i,gs.length,'size',out.length,'open',open,'zero',singular,'volume',vol.toFixed(2))
}

for(const [params,expected] of [[{...preset(0),j:.12,align:1},.190986],[{...preset(0),s:8,p:12,n:4,w:2.5,b:2.5,b2:3,j:.3,align:1},.859437],[{...preset(0),s:20,p:30,n:4,m:.8,w:4,b:2.5,b2:3,j:.08,align:1},.229183]]){
 const m=build(params);
 if(!m.fit.active||Math.abs(m.fit.nominal-expected)>1e-5)throw Error('Backlash regression');
 for(let i=0;i<64;i++){
  m.pose(i*Math.PI/256);
  for(const g of m.parts.slice(2,2+params.n))if(Math.abs(Math.hypot(g.x,g.y)-m.dist)>1e-7)throw Error('Center distance error')
 }
}
if(!build({...preset(0),s:8,p:12,n:4,b:2.5,b2:3,j:.12}).fit.collision)throw Error('Missed interference')

for(const discs of [1,2]){
 const v={...preset(1),discs,shaftD:9,shaftEnd:7,shaftGap:.15,sep:2,h:8};
 const m=build(v),g=m.parts.find(part=>part.stations);
 assert.equal(g.journals.length,discs);
 assert.equal(g.h,discs*v.h+(discs-1)*v.sep+2*v.shaftEnd);
 for(const phase of [-2.14,0,1.3,6.28]){
  m.pose(phase);
  for(const [i,j] of g.journals.entries()){
   assert.equal(j.r,v.b/2-v.shaftGap);
   const d=m.parts[i];
   assert.ok(Math.hypot(j.x*Math.cos(g.rot)-d.x,j.x*Math.sin(g.rot)-d.y)<1e-8);
   assert.equal(g.stations[4*i+2].z,d.cz-d.h/2);
   assert.equal(g.stations[4*i+3].z,d.cz+d.h/2);
   assert.ok(Math.abs(explodedShaft(g,2.4).stations[4*i+2].z-(d.cz*2.4-d.h/2))<1e-8)
  }
 }
 const gs=layout(m,'input');
 assert.equal(gs.length,1);
 assert.equal(gs[0].rot,0);
 assert.equal(layout(m,'all').filter(part=>part.stations).length,1);
 const {idx,pos}=mesh(gs[0]);
 const edges=new Map();
 let volume=0;
 for(let i=0;i<idx.length;i+=3){
  for(let j=0;j<3;j++){
   const u=idx[i+j],w=idx[i+(j+1)%3],key=Math.min(u,w)+','+Math.max(u,w);
   edges.set(key,1+(edges.get(key)||0))
  }
  const [a,b,c]=idx.slice(i,i+3).map(k=>k*3);
  for(let j=0;j<3;j++){
   const u=(j+1)%3,w=(j+2)%3;
   volume+=pos[a+j]*(pos[b+u]*pos[c+w]-pos[b+w]*pos[c+u])/6
  }
 }
 assert.ok([...edges.values()].every(n=>n===2));
 assert.equal(pos.length/3-edges.size+idx.length/3,2);
 const exact=Math.PI*((v.shaftD/2)**2*(g.h-discs*v.h)+(v.b/2-v.shaftGap)**2*discs*v.h);
 assert.ok(Math.abs(volume/exact-1)<.001);
 assert.equal(new DataView(stl(gs)).getUint32(80,true),idx.length/3);
 const xml=strFromU8(unzipSync(mf(gs,false))['3D/3dmodel.model']);
 assert.equal(xml.match(/<object /g).length,1);
 assert.equal(xml.match(/<triangle /g).length,idx.length/3);
 const step=stepFile(gs);
 assert.equal(step.match(/MANIFOLD_SOLID_BREP/g).length,1);
 assert.equal(step.match(/CYLINDRICAL_SURFACE/g).length,2*(2*discs+1));
 assert.equal(svg(gs).match(/<circle /g).length,discs+1);
 assert.equal(cad(gs,false).match(/\bCIRCLE\b/g).length,discs+1);
 assert.ok(cad(gs,true).length>1000)
}
assert.throws(()=>build({...preset(1),shaftD:12.3}),/Діаметр вала/);
assert.throws(()=>build({...preset(1),b:2}),/отвір диска/);
assert.equal(layout(build({...preset(1),b:0,shaftD:0}),'input').length,0);
for(const file of fs.readdirSync('examples').filter(f=>f.endsWith('.gl'))){
 const {params}=JSON.parse(fs.readFileSync('examples/'+file));
 build({...preset(params.type),...params})
}

// Sweep one pitch in both directions. Check the full roller radius against
// each local tooth edge, including the transitions onto the two spans.
for(const cfg of [{},{dr:8,dr2:10,dist:60},{dr:32,dr2:14},{roll:11.8}]){
 const v={...preset(11),...cfg},m=build(v),{length,at,travel}=m.loop;
 if(length%2||m.parts.length!==2)throw Error('Chain closure or export');
 let clearance=Infinity;
 for(let step=-48;step<=48;step++){
  m.pose(2*Math.PI*step/(96*v.dr));
  for(let i=0;i<length;i++){
   const [x,y]=at(travel()+i),[u,w]=at(travel()+i+1);
   if(Math.abs(Math.hypot(x-u,y-w)/v.chain-1)>.01)throw Error('Chain pitch drift');
   for(const g of m.parts){
    if(Math.hypot(x-g.x,y)>g.r+v.roll/2+.1)continue;
    const c=Math.cos(g.rot),s=Math.sin(g.rot),a=(x-g.x)*c+y*s,b=y*c-(x-g.x)*s;
    let [p,q]=g.outer.at(-1);
    for(const [l,r] of g.outer){
     const dx=l-p,dy=r-q;
     const t=Math.min(1,Math.max(0,((a-p)*dx+(b-q)*dy)/(dx*dx+dy*dy)));
     clearance=Math.min(clearance,(a-p-t*dx)**2+(b-q-t*dy)**2);
     p=l;q=r
    }
   }
  }
 }
 if(!(clearance>(v.roll/2)**2))throw Error('Roller hits sprocket');
 console.log('Chain',v.dr,v.dr2,'minimum sampled clearance',Math.sqrt(clearance)-v.roll/2)
}
{
 const v=preset(10),m=build(v),s=m.loop.travel();
 m.pose(-1.3);
 if(Math.abs(m.loop.travel()-s+1.3*v.d1/2)>1e-8||
    Math.abs(m.parts[1].rot*v.d2+1.3*v.d1)>1e-8)throw Error('Belt slip')
}
{
 const v={...preset(1),discs:2},m=build(v);
 m.pose(.817);
 for(let i=0;i<2;i++){
  const a=m.inputAngle+i*Math.PI,g=m.parts[i];
  if(Math.hypot(g.x-v.e*Math.cos(a),g.y-v.e*Math.sin(a))>1e-8)throw Error('Eccentric phase')
 }
}
{
 const v=preset(6),m=build(v),L=Math.hypot(...m.parts.map(g=>g.pitch));
 for(const g of layout(m,'flat')){
  const {pos}=mesh(g);
  let bottom=Infinity;
  for(let i=2;i<pos.length;i+=3)bottom=Math.min(bottom,pos[i]+g.cz);
  if(Math.abs(bottom)>1e-7||Math.abs(g.r-g.pitch-v.m*Math.sqrt(1-(g.pitch/L)**2))>1e-7)
   throw Error('Bevel projection or seating')
 }
}

