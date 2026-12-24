import * as THREE from 'three';
import {warp} from './model.js';
import {roleColors,roleOf} from './roles.js';
const {PI,min,hypot}=Math,tau=2*PI;
const mat=color=>new THREE.MeshStandardMaterial({color,roughness:.48,metalness:.32});
const box=(x,y,z)=>new THREE.BoxGeometry(x,y,z);
function cylinder(r,h,n=48){
 return new THREE.CylinderGeometry(r,r,h,n).rotateX(PI/2)
}
function add(group,shape,material,x=0,y=0,z=0){
 const m=new THREE.Mesh(shape,material);
 group.add(m);m.position.set(x,y,z);return m
}
function capsule(len,r,depth){
 const s=new THREE.Shape();
 s.absarc(len/2,0,r,-PI/2,PI/2,false);s.absarc(-len/2,0,r,PI/2,3*PI/2,false);
 return new THREE.ExtrudeGeometry(s,{depth,bevelEnabled:false,curveSegments:8}).translate(0,0,-depth/2)
}

// Visual aids live outside model.parts, so they never enter CAD exports.
// Radial ticks follow material points. The fixed flexspline still deforms.
export function waveMarks(model,v){
 const [ring,flex,wave]=model.parts;
 const phase=v.bolts?PI/v.bolts:0;
 const track=(g,r,t,half,radius)=>{
  const [x,y]=warp(g,r*Math.cos(t),r*Math.sin(t));
  const angle=Math.atan2(y,x)+g.rot,R=hypot(x,y);
  return {g,x:R*Math.cos(angle),y:R*Math.sin(angle),angle,half,radius}
 };
 const span=wave.r-v.clear-v.b/2;
 return [track(ring,ring.r-v.w/2,phase,v.w*.24,v.w*.065),
  track(flex,flex.holes[0].r+v.wall*.5,0,v.wall*.19,v.wall*.16),
  track(wave,v.b/2+span*.8,0,span*.073,span*.014)]
}
// One reference stroke per rotating body. Dimensions are measured on the
// solid face, inside the tooth roots and clear of bores and bolt circles.
const tracks=new WeakMap();
function localTicks(model,v){
 if(tracks.has(model))return tracks.get(model);
 const ticks=[];
 model.parts.forEach((g,index)=>{
  if(g.kind==='roller'||g.kind==='pin'&&g.id!=='pin-1')return;
  if(g.kind==='rack'){
   ticks.push({g,index,x:0,y:1.25*v.m+v.depth/2,angle:PI/2,half:v.depth*.25,radius:v.depth*.075});
   return
  }
  let lo=g.holes.find(s=>s.r&&!s.x&&!s.y)?.r||0,hi=g.outer.r||g.r,angle=-PI/2;
  if(g.kind==='ring'){
   lo=g.r-v.w;angle=v.bolts?PI/v.bolts:0
  }else if(g.kind==='disc'){
   lo=v.op/2+v.od/2+v.e+v.j;
   hi=v.pcd/2-v.e-v.pd/2-v.j;
   angle=g.id==='disc'?-PI/2:PI/2
  }else if(g.kind==='plate'){
   hi=model.dist-(g.holes.at(-1)?.x||g.holes.at(-1)?.y?g.holes.at(-1).r:0);
   angle=PI/2
  }else if(g.bevel)hi=g.bevel.root*g.bevel.k;
  else if(!g.outer.r)hi=g.outer.reduce((r,[x,y])=>min(r,hypot(x,y)),Infinity);
  const width=hi-lo;
  if(width<=0)return;
  const rim=g.kind==='ring',small=rim||g.kind==='disc';
  const r=lo+width*(rim?.5:small?.55:.71),half=width*(small?.22:.113);
  const radius=min(width*(small?.067:.035),g.r*.034);
  ticks.push({g,index,x:r*Math.cos(angle),y:r*Math.sin(angle),angle,half,radius})
 });
 tracks.set(model,ticks);return ticks
}
export function motionMarks(model,v){
 if(model.type===4)return waveMarks(model,v);
 return localTicks(model,v).map(t=>{
  const {g,x,y}=t,c=Math.cos(g.rot),s=Math.sin(g.rot);
  return {...t,x:g.x+x*c-y*s,y:g.y+x*s+y*c,angle:t.angle+g.rot}
 })
}
export function motion3D(assembly,model,v){
 const extra=model.type===10?belt(assembly,model):model.type===11?chain(assembly,model,v):null;
 const wave=model.type===4,marks=new THREE.Group();
 const ticks=wave?waveMarks(model,v):localTicks(model,v);
 assembly.add(marks);
 const carriers=ticks.map(({g,x,y,angle,half,radius})=>{
  const frame=new THREE.Group();marks.add(frame);
  const ink=mat(roleOf(g,v)==='in'?0xfff6c9:0xeaf6ff);
  const geo=capsule(2*half,radius,min(.024,g.h*.005));
  for(const side of [-1,1]){
   const tick=add(frame,geo,ink,x,-y,side*g.h/2);
   tick.rotation.z=-angle
  }
  return frame
 });
 return (visible,stretch)=>{
  extra?.(visible);
  marks.visible=visible;
  if(!visible)return;
  if(wave){
   waveMarks(model,v).forEach(({x,y,angle},i)=>{
    for(const tick of carriers[i].children){
     tick.position.x=x;tick.position.y=-y;tick.rotation.z=-angle
    }
   });
   return
  }
  ticks.forEach(({index,g},i)=>{
   const source=assembly.children[index],frame=carriers[i];
   frame.position.copy(source.position);
   frame.quaternion.copy(source.quaternion);
   if(g.journals?.length===2)frame.scale.z=1+(stretch-1)*(v.h+v.sep)/g.h
  })
 }
}

function belt(assembly,model){
 const {angle,length,width,travel,at}=model.loop,[a,b]=model.parts,h=a.h*.8;
 function contour(d,path){
  path.absarc(a.x,0,a.r+d,angle,tau-angle,false);
  path.absarc(b.x,0,b.r+d,-angle,angle,false);
  path.closePath();return path
 }
 const shape=contour(width,new THREE.Shape());
 shape.holes.push(contour(0,new THREE.Path()));
 const geo=new THREE.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false,curveSegments:96});
 const silver=mat(0x8eb7dc),gold=mat(roleColors.in);
 add(assembly,geo.translate(0,0,-h/2),mat(0x537eb1));
 const count=10,strip=box(width*1.025,width*.47,h+.06);
 const stripes=Array.from({length:count},(_,i)=>add(assembly,strip,i?silver:gold));
 return visible=>{
  stripes.forEach((stripe,i)=>{
   stripe.visible=visible;
   const [x,y,t]=at(travel()+i*length/count,width/2);
   stripe.position.set(x,-y,0);stripe.rotation.z=PI/2-t
  })
 }
}

function chain(assembly,model,v){
 const {length,travel,at,width}=model.loop,r=width/2,h=v.h,p=v.chain;
 const thick=.078*p,gap=.026*p,half=h/2+gap;
 const roller=cylinder(r,2*half,28),rivet=cylinder(r*.49,2*(half+2.5*thick),20);
 const plates=[capsule(p,min(.43*p,r*1.19),thick),capsule(p,min(.42*p,r*1.07),thick)];
 const metal=mat(0xd0dceb),pin=mat(0x7596be),finishes=[mat(0x98b6d4),mat(0xc1d6ed)];
 const links=Array.from({length},(_,i)=>{
  const group=new THREE.Group();assembly.add(group);
  add(group,roller,metal);add(group,rivet,pin);
  const pair=[-1,1].map(side=>add(assembly,plates[i%2],finishes[i%2],0,0,side*(half+(i%2?1.64:.5)*thick)));
  return {group,pair}
 });
 return ()=>{
  const phase=travel(),points=links.map((_,i)=>at(phase+i));
  links.forEach(({group,pair},i)=>{
   const [x,y]=points[i],[u,w]=points[(i+1)%length];
   group.position.set(x,-y,0);
   for(const plate of pair){
    plate.position.x=(x+u)/2;plate.position.y=-(y+w)/2;
    plate.rotation.z=Math.atan2(y-w,u-x);plate.scale.x=hypot(u-x,w-y)/p
   }
  })
 }
}
