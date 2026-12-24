import fs from 'node:fs';
import {preset} from '../src/config.js';
import {build,layout} from '../src/model.js';
import {stl,mf} from '../src/solid.js';
import {stepProfiles,stepFile} from '../src/step.js';
const dir=process.argv[2];
if(!dir)throw Error('Specify an output directory');
fs.mkdirSync(dir,{recursive:true});
export function generate(name,v,target){
 const m=build(v);m.pose(.37);
 const q=stepProfiles(v,m,.005),gs=layout(m,target);
 for(const [ext,data] of [['step',stepFile(layout(q.model,target),q)],['stl',new Uint8Array(stl(gs))],['3mf',mf(gs,true)]]){
  fs.writeFileSync(dir+'/'+name+'.'+ext,data)
 }
}
for(const [name,id] of [['sun','sun'],['planetary','all'],['ring','ring']])generate(name,{...preset(0),s:10},id);
generate('shaft',{...preset(1),discs:2},'input');
generate('cycloidal',{...preset(1),discs:2},'all');
generate('pinion',preset(6),'input');
generate('helical',{...preset(9),form:1},'gear');
const v={...preset(1),bearing:1,bearingID:13.5,bearingOD:27.3,bearingWidth:7.5,seatGap:.04,journalGap:-.02,discs:2};
generate('seat-disc',v,'disc');
generate('seat-shaft',v,'input');
generate('seat-carrier',{...preset(0),bearing:1,bearingID:10.6,bearingOD:24.3,bearingWidth:6.5,seatGap:-.04,journalGap:.02,plate:1,j:.1},'carrier');

// Recreate the two suspect contact phases independently of the animation.
const contactDir=dir+'/contact';
fs.mkdirSync(contactDir,{recursive:true});
for(const j of [0,.1]){
 const v={...preset(0),s:10,j};
 const q=stepProfiles(v,build(v),.001);
 const [ring,sun,planet]=q.model.parts;
 for(const [name,a,b,phase] of [['external',sun,planet,.0625],['internal',planet,ring,.34375]]){
  const t=2*Math.PI*phase,inside=name==='internal';
  const pair=[
   {...a,x:inside?28:-28,y:0,rot:t/a.z},
   {...b,x:0,y:0,rot:inside?t/b.z:Math.PI-(Math.PI+t)/b.z}
  ];
  pair.forEach((part,i)=>fs.writeFileSync(contactDir+'/'+name+'-'+(j?'gap':'zero')+'-'+i+'.step',stepFile([part],q)))
 }
}
