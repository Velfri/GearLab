import earcut from 'earcut';
import {zipSync,strToU8} from 'fflate';
import {pi,tau,abs,max,min,cos,sin,polygon,warp} from './model.js';
// Keep nominal seat diameters on X and Y; chord sag is at most 0.0005 mm.
const seatCount=r=>4*Math.ceil(pi/(4*Math.acos(1-.0005/r)));
export function loops(g){
 if(g.stations){
  const n=max(128,seatCount(g.r));
  const ps=Array.from({length:n},(_,i)=>[cos(tau*i/n),-sin(tau*i/n)]);
  const bands=g.stations.slice(1).map((upper,i)=>{
   const lower=g.stations[i];
   return [lower.z,upper.z,false,lower,upper]
  });
  return [{ps,sh:g.outer,bands,inner:false}]
 }
 return [g.outer,...g.holes].map((sh,i)=>{
  let ps=polygon(sh),area=0;
  if(sh.r&&g.seatDiameter&&Math.abs(2*sh.r-g.seatDiameter)<1e-8){
   const n=seatCount(sh.r);
   ps=Array.from({length:n},(_,j)=>[sh.x+sh.r*cos(tau*j/n),sh.y+sh.r*sin(tau*j/n)])
  }
  for(let j=0;j<ps.length;j++){
   let [a,b]=ps[j],[c,d]=ps[(j+1)%ps.length];area+=a*d-b*c
  }
  if((area>0)===(i===0))ps=[ps[0],...ps.slice(1).reverse()];
  let bands=[[-g.h/2,g.h/2,false]];
  // Both caps remain planar for STEP. Connect the small shoulder, toe,
  // heel, large shoulder and cylindrical backing in that order.
  if(g.bevel&&!i)bands=[[0,1],[1,2],[2,3],[3,4]];
  if(!sh.r&&g.form===3)bands=[[-g.h/2,0,false],[0,g.h/2,false]];
  if(!sh.r&&g.form===2){
   const r=g.gap/2;
   bands=[[-g.h/2,-r,false],[-r,-r,1],[-r,r,2],[r,r,3],[r,g.h/2,false]]
  }
  return {ps,sh,bands,inner:i>0}
 })
}
export function vertex(g,L,j,band,t,natural=false){
 const {ps,sh}=L,[z0,z1,gap]=band,z=z0+(z1-z0)*t;
 let [x,y]=ps[j%ps.length];
 if(!natural&&g.flex)[x,y]=warp(g,x,y);
 y=-y;
 if(g.stations){
  const a=band[3],b=band[4],r=a.r+(b.r-a.r)*t;
  return [a.x+(b.x-a.x)*t+x*r,y*r,z]
 }
 if(g.bevel&&!L.inner){
  const {root,k,slope,back}=g.bevel,r=Math.hypot(x,y);
  const section=i=>{
   const f=i<2?k:1,rad=i===1||i===2?r:root;
   const z=i===4?g.h/2:(i<2?-g.h/2:g.h/2-back)-f*(rad-root)*slope;
   return [x*f*rad/r,y*f*rad/r,z]
  };
  if(t===0||t===1)return section(t?z1:z0);
  const end=section(z1);
  return section(z0).map((u,i)=>u+(end[i]-u)*t)
 }
 if(!sh.r){
  if(gap){
   let q=gap===2?1:gap===1?t:1-t;
   const a=Math.atan2(y,x),u=Math.atan2(-ps[0][1],ps[0][0])+(L.inner?-1:1)*tau*(j%ps.length)/ps.length;
   const angle=a+.015*Math.atan2(sin(u-a),cos(u-a));
   x=x*(1-q)+q*g.groove*cos(angle);y=y*(1-q)+q*g.groove*sin(angle)
  }else if(g.twist){
   let phase=g.twist*(g.form>=2?abs(z)-(g.form===2?g.gap/2:0):z),c=cos(phase),s=sin(phase);
   [x,y]=[x*c-y*s,x*s+y*c]
  }
 }
 return [x,y,z]
}
export function world(g,[x,y,z]){
 let c=cos(g.rot),s=sin(g.rot),u=x*c+y*s,v=y*c-x*s;
 let [X,Y,Z]=g.mount||[g.x,-g.y,g.cz];
 return g.cross?[X+z,Y+v,Z-u]:[X+u,Y+v,Z+z]
}
function bandSteps(g,L,band,preview){
 if(L.sh.r||band[2])return 1;
 const turn=abs((band[1]-band[0])*(g.twist||0));
 return max(1,Math.ceil(turn/(preview?.06:min(.045,Math.sqrt(.012/g.r)))))
}
// Two triangles per side quad. A planar cap with V boundary samples
// and H holes contributes V + 2H - 2 triangles, without allocating a mesh.
export function triangleCount(parts){
 let count=0;
 for(const g of parts){
  const contours=loops(g);
  count+=4*(contours.length-2);
  for(const L of contours){
   const rows=1+L.bands.reduce((n,b)=>n+bandSteps(g,L,b,false),0);
   count+=2*L.ps.length*rows
  }
 }
 return count
}
export function mesh(g,preview=false){
 let pos=[],idx=[],ends=[[],[]],xy=[[],[]],holes=[];
 for(let L of loops(g)){
  let n=L.ps.length,prev;
  if(L.inner)holes.push(ends[0].length);
  for(let band of L.bands){
   const steps=bandSteps(g,L,band,preview);
   for(let k=prev?1:0;k<=steps;k++){
    const row=pos.length/3;
    for(let j=0;j<n;j++){
      let pt=vertex(g,L,j,band,k/steps,preview);
      pos.push(...pt);
      if(!prev){xy[0].push(pt[0],pt[1]);ends[0].push(row+j)}
      if(prev){
       let a=prev.start+j,b=prev.start+(j+1)%n,c=row+(j+1)%n,d=row+j;
       idx.push(a,b,c,a,c,d)
      }
    }
    prev={start:row}
   }
  }
  for(let j=0;j<n;j++){
   let i=prev.start+j;ends[1].push(i);xy[1].push(pos[3*i],pos[3*i+1])
  }
 }
 for(let i=0;i<2;i++){
  let cap=earcut(xy[i],holes),map=ends[i];
  for(let k=0;k<cap.length;k+=3){
   idx.push(map[cap[k]],map[cap[k+(i?1:2)]],map[cap[k+(i?2:1)]])
  }
 }
 return {pos,idx}
}
export function triangles(g){
 const {pos,idx}=mesh(g,true),out=new Float32Array(idx.length*3);
 for(let i=0;i<idx.length;i++){
  let k=idx[i]*3;out[i*3]=pos[k];out[i*3+1]=pos[k+1];out[i*3+2]=pos[k+2]
 }
 return out
}
function solids(gs){
 let bottom=Infinity;
 const items=gs.map(g=>{
  const {pos,idx}=mesh(g);
  for(let i=0;i<pos.length;i+=3){
    let [a,b,c]=world(g,[pos[i],pos[i+1],pos[i+2]]);
    pos[i]=a;pos[i+1]=b;pos[i+2]=c;bottom=min(bottom,c)
  }
  return {pos,idx,g}
 });
 for(let {pos} of items)for(let i=2;i<pos.length;i+=3)pos[i]-=bottom;
 return items
}
export function stl(gs){
 let list=solids(gs),num=list.reduce((a,f)=>a+f.idx.length/3,0);
 const bin=new ArrayBuffer(84+50*num),dv=new DataView(bin);dv.setUint32(80,num,true);
 let off=84;
 const push=x=>{dv.setFloat32(off,x,true);off+=4};
 for(let {pos:p,idx} of list)for(let k=0;k<idx.length;k+=3){
   let s=idx[k]*3,t=idx[k+1]*3,r=idx[k+2]*3;
   let u=p[t]-p[s],v=p[t+1]-p[s+1],w=p[t+2]-p[s+2],a=p[r]-p[s],b=p[r+1]-p[s+1],d=p[r+2]-p[s+2];
   let nx=v*d-w*b,ny=w*a-u*d,nz=u*b-v*a,l=Math.hypot(nx,ny,nz)||1;
   push(nx/l);push(ny/l);push(nz/l);
   for(let j of [s,t,r]){push(p[j]);push(p[j+1]);push(p[j+2])}off+=2
 }
 return bin
}
export function mf(gs,grouped=true){
 let xml='<?xml version="1.0" encoding="UTF-8"?>';
 let rel=xml+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rel0" Target="/3D/3dmodel.model" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>';
 let types=xml+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>';
 let out=[xml,'<model unit="millimeter" xml:lang="uk-UA" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources>'],build=[];
 const f=x=>+x.toFixed(7);
 solids(gs).forEach(({pos:p,idx,g},n)=>{
  let id=n+1;out.push('<object id="'+id+'" type="model" name="'+g.name+'"><mesh><vertices>');
  for(let i=0;i<p.length;i+=3)out.push('<vertex x="'+f(p[i])+'" y="'+f(p[i+1])+'" z="'+f(p[i+2])+'"/>');
  out.push('</vertices><triangles>');
  for(let i=0;i<idx.length;i+=3)out.push('<triangle v1="'+idx[i]+'" v2="'+idx[i+1]+'" v3="'+idx[i+2]+'"/>');
  out.push('</triangles></mesh></object>');build.push('<item objectid="'+id+'"/>')
 });
 if(grouped&&gs.length>1){
  const id=gs.length+1;
  out.push('<object id="'+id+'" type="model" name="GearLab"><components>');
  gs.forEach((g,i)=>out.push('<component objectid="'+(i+1)+'"/>'));
  out.push('</components></object>');
  build=['<item objectid="'+id+'"/>']
 }
 out.push('</resources><build>',...build,'</build></model>');
 return zipSync({'[Content_Types].xml':strToU8(types),'_rels/.rels':strToU8(rel),'3D/3dmodel.model':strToU8(out.join(''))},{level:5})
}
