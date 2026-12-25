import {loops,vertex,world} from './solid.js';
import {build} from './model.js';
import {quality} from './accuracy.js';
// Regenerate the mathematical profiles without changing the displayed pose.
export function stepProfiles(v,source,target){
 const q=quality(target),refined=build(v,q);
 const parts=source.parts.map((g,i)=>{
  const p=refined.parts[i];
  if(p.id!==g.id)throw Error('STEP profile mismatch');
  return {...g,outer:p.outer,holes:p.holes}
 });
 return {...q,model:{...source,parts}}
}
const val=x=>{let n=+x.toFixed(9);return Number.isInteger(n)?n+'.':String(n).replace('e','E')};
const list=a=>'('+a.join(',')+')';
const vec=p=>list(p.map(val));
function knots(n,degree=1){
 const count=(n-1)/degree;
 return [list(Array.from({length:count+1},(_,i)=>i===0||i===count?degree+1:degree)),list(Array.from({length:count+1},(_,i)=>i+'.'))]
}
export function stepFile(gs,detail){
 let data=[];
 const add=s=>{data.push('#'+(data.length+1)+'='+s+';');return '#'+data.length};
 const point=p=>add("CARTESIAN_POINT('',"+vec(p)+")");
 const dir=p=>add("DIRECTION('',"+vec(p)+")");
 const axis=(o,z,x)=>add("AXIS2_PLACEMENT_3D('',"+point(o)+','+dir(z)+','+dir(x)+')');
 const ref=axis([0,0,0],[0,0,1],[1,0,0]);
 const ctx=add("APPLICATION_CONTEXT('automotive design')");
 add("APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,"+ctx+")");
 const pc=add("PRODUCT_CONTEXT('',"+ctx+",'mechanical')");
 const product=add("PRODUCT('GearLab','GearLab','',("+pc+"))");
 const formation=add("PRODUCT_DEFINITION_FORMATION('','',"+product+")");
 const pdc=add("PRODUCT_DEFINITION_CONTEXT('part definition',"+ctx+",'design')");
 const def=add("PRODUCT_DEFINITION('design','',"+formation+","+pdc+")");
 const shape=add("PRODUCT_DEFINITION_SHAPE('','',"+def+")");
 const mm=add('(LENGTH_UNIT() NAMED_UNIT(*) SI_UNIT(.MILLI.,.METRE.))');
 const rad=add('(NAMED_UNIT(*) PLANE_ANGLE_UNIT() SI_UNIT($,.RADIAN.))');
 const sr=add('(NAMED_UNIT(*) SI_UNIT($,.STERADIAN.) SOLID_ANGLE_UNIT())');
 const tol=add("UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-6),"+mm+",'distance_accuracy_value','')");
 const units=add("(GEOMETRIC_REPRESENTATION_CONTEXT(3) GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT(("+tol+")) GLOBAL_UNIT_ASSIGNED_CONTEXT(("+[mm,rad,sr].join(',')+")) REPRESENTATION_CONTEXT('','3D'))");
 function spline(ids,degree){
  let [mult,k]=knots(ids.length,degree);
  return add("B_SPLINE_CURVE_WITH_KNOTS('',"+degree+","+list(ids)+",.UNSPECIFIED.,.F.,.F.,"+mult+","+k+",.UNSPECIFIED.)")
 }
 function face(bounds,surface,forward=true){
  const ids=bounds.map((es,i)=>{
   const loop=es.map(([e,fwd])=>add("ORIENTED_EDGE('',*,*,"+e+","+(fwd?".T.":".F.")+")"));
   const lid=add("EDGE_LOOP('',"+list(loop)+")");
   return add((i?'FACE_BOUND':'FACE_OUTER_BOUND')+"('',"+lid+",.T.)")
  });
  return add("ADVANCED_FACE('',"+list(ids)+","+surface+","+(forward?".T.":".F.")+")")
 }
 const bodies=[];
 for(let g of gs){
  let faces=[],caps=[[],[]];
  const origin=world(g,[0,0,0]),normal=p=>world(g,p).map((x,i)=>x-origin[i]),nz=normal([0,0,1]),nx=normal([1,0,0]);
  const vertices=new Map(),points=new Map();
  function pid(p){
    let k=vec(p);if(!points.has(k))points.set(k,point(p));return points.get(k)
  }
  const vtx=p=>{if(!vertices.has(p))vertices.set(p,add("VERTEX_POINT('',"+p+")"));return vertices.get(p)};
  function edge(ps,d=1,curve=null){
   const q=ps.map(pid);
   if(!curve&&d===1&&q.length===2){
    const delta=ps[1].map((x,i)=>x-ps[0][i]),length=Math.hypot(...delta);
    if(length<1e-9)throw Error('STEP: zero length edge');
    const vector=add("VECTOR('',"+dir(delta.map(x=>x/length))+",1.)");
    curve=add("LINE('',"+q[0]+","+vector+")")
   }
   return add("EDGE_CURVE('',"+vtx(q[0])+","+vtx(q.at(-1))+","+(curve||spline(q,d))+",.T.)")
  }
  for(const L of loops(g)){
   const circle=L.sh.r&&!g.flex;
   // A whole tooth as one C0 spline surface can make a CAD mesher refine
   // the entire face at every kink. A straight extrusion is already planar
   // between successive profile points. Keep those very same points.
   const planar=!circle&&!g.twist&&!g.bevel&&!g.stations;
   const N=L.ps.length,split=circle?2:planar?N:Math.min(N,Math.max(4,g.z||Math.ceil(N/40)));
   const cuts=Array.from({length:split+1},(_,i)=>Math.round(i*N/split));
   function P(i,band,t){return world(g,vertex(g,L,i,band,t))}
   function contour(band,t){
    return cuts.slice(0,-1).map((j,k)=>{
     if(circle){
      const sh=g.stations?band[3+t]:L.sh;
      let q=world(g,[sh.x,-sh.y,band[t]]),u=P(j,band,t),v=P(cuts[k+1],band,t);
      let ax=axis(q,L.inner?nz.map(x=>-x):nz,u.map((x,i)=>(x-q[i])/sh.r));
      return edge([u,v],1,add("CIRCLE('',"+ax+","+val(sh.r)+")"))
     }
     return edge(Array.from({length:cuts[k+1]-j+1},(_,l)=>P(j+l,band,t)))
    })
   }
   let lower=contour(L.bands[0],0);
   caps[0].push(lower.map(e=>[e,false]).reverse());
   for(let band of L.bands){
    const upper=contour(band,1);
    if(g.stations&&band[0]===band[1]){
     const up=band[3].r>band[4].r;
     const bounds=[lower.map(e=>[e,true]),upper.map(e=>[e,false]).reverse()];
     const ax=axis(world(g,[0,0,band[0]]),nz,nx);
     faces.push(face(up?bounds:bounds.reverse(),add("PLANE('',"+ax+")"),up));
     lower=upper;
     continue
    }
    let turn=!L.sh.r&&!band[2]?(band[1]-band[0])*(g.twist||0):0;
    if(g.form>=2&&band[0]<0)turn=-turn;
    const count=Math.max(1,Math.ceil(Math.abs(turn)/(g.id==="worm"?.25:.14))),degree=turn?3:1;
    function column(i){
     if(!turn)return [P(i,band,0),P(i,band,1)];
     const cps=[P(i,band,0)],dz=(band[1]-band[0])/count,alpha=turn/count/3;
     for(let k=0;k<count;k++){
      let [x,y,z]=vertex(g,L,i,band,k/count),[X,Y,Z]=vertex(g,L,i,band,(k+1)/count);
      cps.push(world(g,[x-alpha*y,y+alpha*x,z+dz/3]),world(g,[X+alpha*Y,Y-alpha*X,Z-dz/3]),world(g,[X,Y,Z]))
     }
     return cps
    }
    const uprights=cuts.slice(0,-1).map(j=>edge(column(j),degree));
    for(let k=0;k<split;k++){
     let surface;
     if(circle){
      const sh=g.stations?band[3]:L.sh;
      let q=world(g,[sh.x,-sh.y,0]),axisId=axis(q,nz,nx);
      surface=add("CYLINDRICAL_SURFACE('',"+axisId+","+val(sh.r)+")")
     }else if(planar){
      const p=P(k,band,0),d=P(k+1,band,0).map((v,i)=>v-p[i]);
      const length=Math.hypot(...d),x=d.map(v=>v/length);
      const z=x.map((_,i)=>x[(i+1)%3]*nz[(i+2)%3]-x[(i+2)%3]*nz[(i+1)%3]);
      surface=add("PLANE('',"+axis(p,z,x)+")")
     }else{
      let grid=Array.from({length:cuts[k+1]-cuts[k]+1},(_,j)=>column(cuts[k]+j).map(pid));
      const [u,uk]=knots(grid.length),[v,vk]=knots(grid[0].length,degree);
      surface=add("B_SPLINE_SURFACE_WITH_KNOTS('',1,"+degree+","+list(grid.map(list))+",.UNSPECIFIED.,.F.,.F.,.F.,"+[u,v,uk,vk].join(',')+",.UNSPECIFIED.)")
     }
     faces.push(face([[[lower[k],true],[uprights[(k+1)%split],true],[upper[k],false],[uprights[k],false]]],surface,!(circle&&L.inner)))
    }
    lower=upper
   }
   caps[1].push(lower.map(e=>[e,true]))
  }
  for(let i=0;i<2;i++){
   const ax=axis(world(g,[0,0,(i-.5)*g.h]),nz,nx);
   faces.push(face(caps[i],add("PLANE('',"+ax+")"),!!i))
  }
  const shell=add("CLOSED_SHELL('',"+list(faces)+")");
  bodies.push(add("MANIFOLD_SOLID_BREP('"+g.id+"',"+shell+")"))
 }
 const rep=add("ADVANCED_BREP_SHAPE_REPRESENTATION('GearLab',"+list([ref,...bodies])+","+units+")");
 add("SHAPE_DEFINITION_REPRESENTATION("+shape+","+rep+")");
 const description=detail?'GearLab profile target '+detail.target+' mm, sampled error '+detail.measured.toFixed(7)+' mm':'GearLab gear bodies';
 return "ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('"+description+"'),'2;1');\nFILE_NAME('GearLab.step','"+new Date().toISOString().slice(0,19)+"',('GearLab'),('GearLab'),'GearLab 2','GearLab','');\nFILE_SCHEMA(('AUTOMOTIVE_DESIGN'));\nENDSEC;\nDATA;\n"+data.join('\n')+"\nENDSEC;\nEND-ISO-10303-21;\n"
}
