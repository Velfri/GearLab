import assert from 'node:assert/strict';
import {preset} from '../src/config.js';
import {build,layout,tau} from '../src/model.js';
import {draftStore,dependencyChange,beforeExit} from '../src/recovery.js';
import {stepProfiles,stepFile} from '../src/step.js';
import {bearingSeat,migrateSeat} from '../src/bearings.js';
import {mesh,triangleCount} from '../src/solid.js';
{
 const v={...preset(0),m:1,s:14,p:14,n:4,a:18,b:8.6,b2:6.1,j:0,root:.2,align:0,h:9,w:3,plate:1,th:4.5,sep:.1};
 const m=build(v),q=stepProfiles(v,m,.01);
 assert(m.fit.collision);
 assert.equal(triangleCount(m.parts),28044);
 assert.equal(triangleCount(q.model.parts),12868);
 const step=stepFile(layout(q.model,'all'),q);
 assert(!step.includes('B_SPLINE_SURFACE_WITH_KNOTS'));
 assert.equal(step.match(/MANIFOLD_SOLID_BREP/g).length,7);
 assert(step.includes('CYLINDRICAL_SURFACE'));
 for(const cfg of [v,{...v,j:.16},...Array.from({length:12},(_,i)=>preset(i)),...[1,2,3].map(form=>({...preset(0),form}))]){
  const scene=build(cfg);
  if(cfg.s===14&&cfg.j===.16)assert(!scene.fit.collision);
  for(const model of [scene,stepProfiles(cfg,scene,.01).model]){
   for(const part of model.parts)assert.equal(triangleCount([part]),mesh(part).idx.length/3,part.id)
  }
 }
 console.log('STEP straight walls and mesh counts passed')
}
const memory=()=>{
 const entries=new Map();
 return {getItem:k=>entries.get(k)??null,setItem:(k,v)=>entries.set(k,v)}
};
const local=memory(),tab=memory(),store=draftStore('test',local,tab);
const initial=preset(0),changed={...initial,s:10},data={doc:{params:changed},dirty:true};
assert.ok(store.write(data));
assert.deepEqual(draftStore('test',local,tab).entry.doc.params,changed);
assert.equal(draftStore('test',local,memory()).entry.dirty,true);
assert.equal(draftStore('test',null,null).write(data),false);
assert.equal(draftStore('another',local,tab).entry,null);
const exit={preventDefault(){this.stopped=true}};
beforeExit(exit);assert.ok(exit.stopped&&exit.returnValue);
assert.match(dependencyChange(initial,changed,'s'),/18 → 10.*54 → 46.*46 = 10 \+ 2 × 18/);
assert.match(dependencyChange(initial,{...initial,p:16},'ring'),/54 → 50.*18 → 16/);
const m=build(changed);
assert.equal(m.parts[0].z,46);
assert.deepEqual(m.fit.critical.map(p=>[p.a.z,p.b.z]),[[10,18],[18,46]]);
for(const p of m.fit.critical){
 assert.ok(p.crossings>=2&&p.refinedMargin<-.005);
}
assert.equal(build({...changed,j:.1}).fit.critical.length,0);
m.pose(.357);
let size=0;
for(const goal of [.05,.01,.005,.001]){
 const q=stepProfiles(changed,m,goal);
 assert.ok(q.measured>0&&q.measured<=goal);
 const sun=layout(q.model,'all')[1];
 assert.equal(sun.rot,m.parts[1].rot);
 assert.ok(sun.outer.length>size);size=sun.outer.length;
 const step=stepFile([sun],q);
 assert.ok(step.includes('profile target '+goal+' mm')&&step.includes('SI_UNIT(.MILLI.,.METRE.)'))
}
for(const spec of [{d:13.5,D:27.3,B:7.5},{d:14,D:30,B:12},{d:10.6,D:24.3,B:6.5}]){
 for(const discs of [1,2]){
  const v={...preset(1),discs,bearing:1,bearingID:spec.d,bearingOD:spec.D,bearingWidth:spec.B,seatGap:.04,journalGap:.02};
  const model=build(v),seat=bearingSeat(v);
  const shaft=model.parts.find(g=>g.stations);
  assert.equal(shaft.journals.length,discs);
  for(const phase of [0,tau/7,-tau/3]){
   model.pose(phase);
   for(let i=0;i<discs;i++){
    const disc=model.parts[i],j=shaft.journals[i];
    assert.equal(disc.holes.at(-1).r*2,spec.D+.04);
    assert.equal(j.r*2,spec.d-.02);
    assert.ok(Math.hypot(j.x*Math.cos(phase)-disc.x,j.x*Math.sin(phase)-disc.y)<1e-8);
    assert.ok(spec.B<=disc.h&&shaft.outer.r+v.e<j.r)
   }
  }
  const q=stepProfiles(v,model,.005);
  assert.equal(q.model.parts[0].holes.at(-1).r*2,seat.bore);
  assert.ok(mesh(q.model.parts[0]).idx.length>0);
  assert.throws(()=>build({...v,h:spec.B-.1}),/ширину/);
  assert.throws(()=>build({...v,shaftD:spec.d}),/Діаметр вала/)
 }
}
const planet=build({...preset(0),plate:1,bearing:1,bearingOD:24,seatGap:.02,journalGap:.01});
assert.equal(planet.parts[2].holes[0].r*2,24.02);
assert.equal(planet.parts.at(-1).holes.at(-1).r*2,11.99);
assert.throws(()=>build({...preset(0),bearing:1,bearingOD:32}),/отвір/);
assert.throws(()=>build({...preset(1),bearing:1,bearingOD:32,op:32}),/пальців/);
assert.throws(()=>build({...preset(1),bearing:1,shaftD:0}),/вхідного вала/);
console.log('Recovery, dependency, collision, STEP and fit checks passed');

import {feature} from '../src/features.js';
import {fields,bores} from '../src/config.js';
const custom={...preset(1),bearing:1,bearingWidth:7.5,bearingID:13.5,bearingOD:27.3,journalGap:-.02,seatGap:-.03};
const tol=(a,b)=>assert.ok(Math.abs(a-b)<1e-7);
const fit=build(custom);
tol(fit.parts[0].holes.at(-1).r*2,27.27);
tol(fit.parts[1].journals[0].r*2,13.52);
assert.equal(fit.parts.length,build(preset(1)).parts.length);
assert.equal(build({...custom,bearing:0}).parts[0].holes.at(-1).r*2,15);
assert.equal(migrateSeat({bearing:2}).bearingOD,28);
assert.equal(migrateSeat(custom).bearingID,13.5);
for(const invalid of [{bearingID:27.3},{bearingWidth:13},{bearingID:9},{shaftD:11},{bearingID:26,seatGap:-2}]){
 assert.throws(()=>build({...custom,...invalid}))
}
for(const t of [0,1,2,9]){
 const params={...custom,type:t},g=build(params);
 for(const key of ['bearingID','bearingOD','bearingWidth','seatGap','journalGap','fitJournal','fitBore']){
  assert.ok(feature(g,params,key).items.length,key)
 }
}
for(let i=0;i<fields.length;i++){
 const v=preset(i),model=build(v);
 model.pose(.287);
 for(const key of [...fields[i],...bores[i],'h','x','y','rpm']){
  if(key==='wRing')continue;
  for(const three of [true,false]){
   const result=feature(model,v,key,false,three);
   assert.ok(result.items.length&&result.title&&result.value,i+' '+key);
   for(const item of result.items)for(const p of item.points)assert.ok(p.slice(0,2).every(Number.isFinite))
  }
 }
}
console.log('Custom fits and drawing annotations passed');

import {roleOf} from '../src/roles.js';
import {waveMarks} from '../src/motion.js';
import {special} from '../src/special.js';
for(const wz of [32,80,100,200])for(const waveFixed of [0,1]){
 const v={...preset(4),wz,fixed:waveFixed?1:2,rpm:15};
 const m=build(v),[ring,flex,input]=m.parts,ratio=(wz+2*waveFixed)/2;
 assert.equal(m.ratio,ratio);
 assert.equal(m.drive,waveFixed?1:-1);
 assert.equal(roleOf(input,v),'in');
 assert.equal(roleOf(waveFixed?flex:ring,v),'fix');
 assert.equal(roleOf(waveFixed?ring:flex,v),'out');
 for(const t of [0,.49,-.9,tau,-tau*ratio]){
  m.pose(t);
  tol(input.rot,t);
  tol(ring.rot,waveFixed?t/ratio:0);
  tol(flex.rot,waveFixed?0:-t/ratio);
  tol(flex.flex.phase+flex.rot,t);
  tol((ring.rot-t)*ring.z,(flex.rot-t)*flex.z);
  const marks=waveMarks(m,v);
  tol(marks[0].angle,ring.rot);
  assert.ok(marks.every(p=>Number.isFinite(p.x+p.y)));
 }
 if(wz===80){
  const measured=special(v,m).wave;
  assert.ok(measured.range>0);
  m.pose(1.2);
  const q=stepProfiles(v,m,.01);
  const [r,f]=layout(q.model,'all');
  tol(r.rot,ring.rot);tol(f.rot,flex.rot);tol(f.flex.phase,flex.flex.phase);
  assert.equal(layout(q.model,'flex')[0].flex,null);
  assert.equal(q.model.parts.length,3);
 }
}
console.log('Wave drive kinematics and export pose passed.');

import {motionMarks} from '../src/motion.js';
import {migrateWave} from '../src/roles.js';
assert.deepEqual(migrateWave({type:4,input:0,fixed:2,waveFixed:1}),{type:4,input:0,fixed:1});
for(const [input,fixed,speed] of [[0,2,-1/40],[0,1,1/41],[1,0,40/41],[2,0,41/40],[1,2,-40],[2,1,41]]){
 const v={...preset(4),input,fixed},m=build(v),out=3-input-fixed;
 const [ring,flex,wave]=m.parts,parts=[wave,flex,ring];
 tol(m.drive/m.ratio,speed);
 assert.deepEqual([input,fixed,out].map(i=>roleOf(parts[i],v)),['in','fix','out']);
 for(const t of [0,.34,-tau,1.4]){
  m.pose(t);tol(parts[input].rot,t);tol(parts[fixed].rot,0);tol(parts[out].rot,t*speed);
  tol(wave.rot,flex.flex.phase+flex.rot);tol((ring.rot-wave.rot)*82,(flex.rot-wave.rot)*80)
 }
 assert.ok(Number.isFinite(special(v,m).wave.initial));
 for(let i=0;i<3;i++)assert.ok(feature(m,v,'role'+i).items.every(it=>it.g===parts[i]))
}
for(let type=0;type<12;type++){
 const v=preset(type),m=build(v);
 const init=motionMarks(m,v);
 assert.ok(init.length>0);
 m.pose(.933);
 const ticks=motionMarks(m,v);
 assert.ok(ticks.some((q,i)=>Math.hypot(q.x-init[i].x,q.y-init[i].y)>1e-4));
 for(const q of ticks)assert.ok(q.half>0&&q.radius>0&&Number.isFinite(q.x+q.y+q.angle));
 for(const part of m.parts)assert.ok(feature(m,v,'part:'+part.id).items.length)
}
console.log('Six wave configurations and markers for all 12 types passed');

// Open belt: two external tangents and two arcs, using the pulley diameters.
for(const [d1,d2,dist] of [[40,96,120],[96,40,120],[60,60,200],[30,120,75.1]]){
 const belt=build({...preset(10),d1,d2,dist});
 const delta=(d2-d1)/2;
 const length=2*Math.sqrt(dist**2-delta**2)+Math.PI*(d1+d2)/2+2*delta*Math.asin(delta/dist);
 tol(belt.loop.length,length);
 belt.pose(3);tol(belt.loop.length,length)
}
assert.throws(()=>build({...preset(10),dist:60}));
console.log('Open belt lengths passed');
