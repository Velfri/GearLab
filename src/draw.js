import {annotate} from './annotation.js';
import {sectionView} from './cut.js';
import {tau,pi,pt,warp,section,max,min,cos,sin} from './model.js';
import * as THREE from 'three';
import {triangles} from './solid.js';
import {explodedShaft} from './shaft.js';
import {motion3D,motionMarks} from './motion.js';
import {roleOf,roleColors,roleText,waveIds} from './roles.js';
import {tr} from './i18n.js';
const $=id=>document.getElementById(id),flat=$('flat'),solid=$('solid'),view=$('view');
const overlay=$('annotation'),dimension=$('dimension');
const ctx=flat.getContext('2d'),grid=$('grid').getContext('2d');
export const cam={x:0,y:0,zoom:1,tilt:-.66,turn:-.34,mode:2,cut:false,cutAxis:1,cutPos:0,cutFlip:false,marks:true,grid:true,guide:true,labels:true,theme:"blueprint",centers:true,fill:true,explode:false,inch:false};
let W,H,ox,oy,dpr,scale,scene,renderer,camera,assembly,group,GP,base;
export function resize(){
 W=view.clientWidth;H=view.clientHeight;dpr=min(devicePixelRatio,2.5);
 for(let t of [ctx,grid,overlay.getContext("2d")]){
  t.canvas.width=W*dpr;t.canvas.height=H*dpr;t.setTransform(dpr,0,0,dpr,0,0);
 }
 ox=W/2;oy=H/2-(H>500?6:2);GP=null;
 if(renderer){renderer.setSize(W,H,false);renderer.setPixelRatio(dpr)}
}
const palettes={
 blueprint:{edge:'#f5fbff',accent:'#fff1a6',body:'#4484c0',focus:'#558fc4',ring:'#407db5',guide:'#d9f1ffb3',fine:'#eaf6ff66',minor:'#c5eaff16',major:'#ceeaff28',text:'#f4fbff',muted:'#deefff',shadow:'#245687',mat:[0x87baf4,0x498bcf,0xffce62]},
 light:{edge:'#235285',accent:'#bd560e',body:'#c8def3',focus:'#ffe5b6',ring:'#c0d7ed',guide:'#396b98bd',fine:'#46699870',minor:'#123f6b0c',major:'#2252811f',text:'#214976',muted:'#355c7e',shadow:'#eff5fa',mat:[0x84a9cb,0x4577aa,0xf39a3a]},
 dark:{edge:'#cedef3',accent:'#65f7d6',body:'#324760',focus:'#1c5e58',ring:'#28405b',guide:'#bed3ed99',fine:'#92b4df61',minor:'#89add00b',major:'#789bc21f',text:'#d3e0ef',muted:'#92a7bf',shadow:'#0a111a',mat:[0x9ab4d3,0x6887ad,0x39dcb3]}
};
let pal=palettes.blueprint;
function drawGrid(){
 let key=[cam.zoom,cam.x,cam.y,cam.grid,cam.mode,cam.theme,cam.tilt,cam.turn].join('/');
 if(GP===key)return;
 GP=key;grid.clearRect(0,0,W,H);
 if(cam.grid){
  let step=10*cam.zoom;while(step<7.5)step*=2;while(step>15)step/=2;
  for(let i=0;i<2;i++){
   let pitch=step*(i?5:1);
   let x0=(ox+cam.x)%pitch,y0=(oy+cam.y)%pitch;
   grid.fillStyle=i?pal.major:pal.minor;
   for(let x=x0;x<W;x+=pitch)grid.fillRect(Math.round(x),0,1,H);
   for(let y=y0;y<H;y+=pitch)grid.fillRect(0,Math.round(y),W,1)
  }
 }
 if(W>560){
  grid.save();grid.translate(37,H-33);grid.font='500 10px Inter';grid.lineWidth=1.2;
  const ct=Math.cos(cam.tilt),st=Math.sin(cam.tilt),cz=Math.cos(cam.turn),sz=Math.sin(cam.turn);
  for(let [u,v,k] of cam.mode===3?[[cz,-ct*sz,'X'],[-sz,-ct*cz,'Y'],[0,st,'Z']]:[[1,0,'X'],[0,-1,'Y']]){
   grid.fillStyle=grid.strokeStyle=pal.text;grid.beginPath();grid.moveTo(0,0);grid.lineTo(27*u,27*v);grid.stroke();
   grid.beginPath();grid.moveTo(32*u,32*v);grid.lineTo(25*u-v*3,25*v+u*3);grid.lineTo(25*u+v*3,25*v-u*3);grid.fill();grid.fillText(k,u*40-3,v*40+3)
  }
  grid.beginPath();grid.arc(0,0,2.5,0,tau);grid.fill();grid.restore()
 }
}
function profile(g){
 let path=new Path2D();
 for(let shape of [g.outer,...g.holes]){
  const sh=section(g,shape);
  if(sh.r){path.moveTo(sh.x+sh.r,sh.y);path.arc(sh.x,sh.y,sh.r,0,tau)}
  else{path.moveTo(...sh[0]);for(let i=1;i<sh.length;i++)path.lineTo(...sh[i])}
  path.closePath();
 }
 return path
}
function line(points,col,width=1,dash=[]){
 ctx.beginPath();ctx.moveTo(...points[0]);
 for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);
 ctx.lineWidth=width;ctx.strokeStyle=col;ctx.setLineDash(dash);ctx.stroke();ctx.setLineDash([]);
}
function circ(r,col,w=1,dash=[],x=0,y=0,fill=false){
 if(r<=0)return;
 ctx.beginPath();ctx.arc(x,y,r,0,tau);
 if(fill){ctx.fillStyle=col;ctx.fill()}else{ctx.lineWidth=w;ctx.strokeStyle=col;ctx.setLineDash(dash);ctx.stroke();ctx.setLineDash([])}
}
function part(g,v){
 const tone=roleColors[roleOf(g,v)];
 let R=g.r*scale,mint=['driver','pin'].includes(g.kind),rim=g.kind==='ring',disc=g.kind==='disc',roller=g.kind==='roller',dot=tone||pal.edge,plate=g.kind==='plate';
 const edge=tone||pal.edge;
 if(!g.path||g.flex)g.path=profile(g);
 ctx.save();ctx.rotate(g.rot);ctx.scale(scale,scale);
 ctx.lineJoin='round';
 if(cam.fill){
  ctx.fillStyle=tone||(rim?pal.ring:pal.body);
  ctx.globalAlpha=(plate?.18:g.id==='disc-2'?.48:.92)*(tone?.45:1);
  ctx.fill(g.path,'evenodd');ctx.globalAlpha=1
 }
 ctx.strokeStyle=edge;ctx.lineWidth=(mint?1.55:1.25)/scale;ctx.stroke(g.path);
 ctx.restore();
 if(cam.guide){
  ctx.save();ctx.rotate(g.rot);
  if(rim){
   g.baseRadius??=g.holes[0].reduce((r,[x,y])=>max(r,Math.hypot(x,y)),0);
   let w=R-g.baseRadius*scale;
   circ(R-w*.22,pal.fine,.85);
   for(let i=0;i<120;i++)line([pt(R-w*.22,i*tau/120),pt(R-w*(i%5===0?.62:.36),i*tau/120)],i%5===0?pal.guide:pal.fine,i%5===0?1:.7)
  }else if(g.kind==='gear'||mint&&g.pitch){
   let hole=(g.holes[0]?.r||0)*scale,hub=max(hole+.07*R,.29*R);
   if(hub<R*.7)circ(hub,pal.fine,1);
   let rr=(g.pitch-(g.r-g.pitch)*1.65)*scale;
   if(rr>hub+R*.07)circ(rr,pal.fine,.8)
  }
  if(g.pitch&&!g.flex)circ(g.pitch*scale,pal.guide,1,[6,4]);
  ctx.restore()
 }
 if(cam.centers&&!rim&&!roller&&R>18&&g.kind!=='rack'&&!plate&&!g.flex){
  let l=min(10,R*.14);
  line([[-l,0],[l,0]],dot,1);line([[0,-l],[0,l]],dot,1);circ(2,dot,.8)
 }
}
const labelHits=[];
function call(x,y,u,v,title,sub,active=false,key=''){
 title=tr(title);sub=tr(sub);
 let sign=Math.sign(u),len=max(77,title.length*7.1),color=active?pal.accent:pal.text;
 let bx=u-sign*len;
 ctx.save();ctx.lineJoin='round';ctx.lineCap='round';
 let p=[[x,y],[bx,v],[u,v]];
 line(p,pal.shadow+'70',2.3);line(p,color,1);
 circ(3.4,pal.shadow,1,[],x,y,true);circ(2.6,color,1,[],x,y,true);
 ctx.textAlign=sign>0?'right':'left';ctx.fillStyle=color;
 ctx.font='600 12px Inter';ctx.fillText(title,u,v-8);
 const width=ctx.measureText(title).width;
 ctx.fillStyle=active?pal.accent:pal.muted;ctx.font='500 11px Inter';ctx.fillText(sub,u,v+16);
 labelHits.push({key,u,v,sign,width:max(width,ctx.measureText(sub).width)});
 ctx.restore()
}
function drawLabels(model,v){
 if(!cam.labels||cam.zoom>1.22||W<570||H<400)return;
 const {parts,diameter}=model,R=diameter*scale/2,E=min(W*.5-30,R+142);
 if(v.type===0){
  let g=parts.slice(2,2+v.n).sort((a,b)=>(b.x+b.y*.65)-(a.x+a.y*.65))[0];
  const rr=R-v.w*scale*.5;
  call(-.737*rr,-.676*rr,-E,-R*.82,'Вінець','Z = '+parts[0].z,false,'role2');
  const sr=(parts[1].pitch-1.25*v.m+v.b/2)*scale/2;
  call(sr*.855,-sr*.52,E,-R*.36,'Сонце','Z = '+v.s,true,'role0');
  call((g.x+g.r*.33)*scale,(g.y+g.r*.33)*scale,E,R*.71,'Сателіт','Z = '+v.p,false,'part:'+g.id);
 }else if(v.type===1){
  call(R-v.pd*scale/2,0,E,-R*.51,'Ролики','N = '+v.pins,false,'pins');
  call(-R*.43,-R*.28,-E,-R*.64,'Диск','Z = '+(v.pins-1),false,'part:disc');
  const pin=parts.slice(-v.outs).sort((a,b)=>b.x+b.y-a.x-a.y)[0];
  call(pin.x*scale,pin.y*scale,E,R*.68,'Пальці','N = '+v.outs,false,'outs');
  if(v.shaftD)call(0,0,-E,R*.52,'Ексцентрик','e = '+v.e+' '+tr('мм'),true,'part:input')
 }else if(v.type===4||v.type===5){
  const wave=v.type===4,role=g=>roleText(roleOf(g,v));
  call(-R*.68,-R*.66,-E,-R*.8,'Вінець','Z = '+parts[0].z+(wave?' · '+role(parts[0]):''),wave&&v.input===2,wave?'role2':'part:ring');
  if(wave){
   call(.45*R,-.13*R,E,-R*.47,'Генератор',role(parts[2])+' · 2 хвилі',v.input===0,'role0');
   call(.61*R,.51*R,E,R*.76,'Гнучке колесо','Z = '+v.wz+' · '+role(parts[1]),v.input===1,'role1')
  }else call(parts[1].x*scale,.2*R,E,.68*R,'Шестерня','Z = '+v.dr,true,'part:pinion')
 }else if(v.type===9)call(.5*R,-.4*R,E,-.7*R,'Шестерня','Z = '+v.dr,true,'part:gear');
 else if(v.type!==8){
  let g=parts[0],k=parts.at(-1),d=min(W*.5-26,model.span[0]*scale/2+34);
  let y=min(H*.5-103,max(89,R*.86));
  call((g.x-g.r*.4)*scale,-g.r*.34*scale,-d,-y,v.type===7?'Черв’як':'Вхід',v.type===10?'Ø '+v.d1:v.type===7?'Заходи '+g.z:'Z = '+g.z,true,'part:'+g.id);
  call((k.x+k.r*.44)*scale,k.r*.32*scale,d,y,'Вихід',v.type===10?'Ø '+v.d2:'Z = '+k.z,false,'part:'+k.id)
 }
}
// Pick from the same pose and camera that produced the last displayed frame.
export function pickPart(model,v,x,y){
 function key(g){
  if(v.type===4)return 'role'+waveIds.indexOf(g.id);
  if(v.type===0){
   const i=['sun','carrier','ring'].indexOf(g.id);
   if(i>=0)return 'role'+i
  }
  return 'part:'+g.id
 }
 if(cam.mode===3){
  const ray=new THREE.Raycaster();
  ray.setFromCamera({x:x/W*2-1,y:1-y/H*2},camera);
  const meshes=assembly.children.slice(0,model.parts.length);
  let nearest=Infinity,result='';
  for(const [i,mesh] of meshes.entries()){
   const side=mesh.material.side;
   if(cam.cut)mesh.material.side=THREE.DoubleSide;
   const hits=ray.intersectObject(mesh,false);
   mesh.material.side=side;
   for(const hit of hits){
    if(cam.cut&&cutView.removed(hit.point))continue;
    // The first retained back face means the ray entered through a cut cap.
    const back=cam.cut&&hit.face.normal.clone().transformDirection(mesh.matrixWorld).dot(ray.ray.direction)>0;
    const depth=back?cutView.distance(ray.ray)??hit.distance:hit.distance;
    if(depth<nearest){nearest=depth;result=key(model.parts[i])}
    break
   }
  }
  return result
 }
 x-=ox+cam.x;y-=oy+cam.y;
 for(const hit of labelHits){
  const dx=(hit.u-x)*hit.sign;
  if(dx>=-6&&dx<=hit.width+6&&Math.abs(y-hit.v)<22)return hit.key
 }
 // Inverse-transform the pointer to part space. Even-odd testing preserves
 // through holes, including the deformed flexspline and moving pin holes.
 ctx.save();ctx.resetTransform();
 try{
  for(let i=model.parts.length-1;i>=0;i--){
   const g=model.parts[i],dx=x/scale-g.x,dy=y/scale-g.y,c=cos(g.rot),s=sin(g.rot);
   const u=c*dx+s*dy,w=c*dy-s*dx;
   if(g.stations){
    if([g.outer,...g.journals].some(q=>Math.hypot(u-q.x,w-q.y)<=q.r))return key(g)
   }else if(g.path&&ctx.isPointInPath(g.path,u,w,'evenodd'))return key(g)
  }
  return ''
 }finally{ctx.restore()}
}
export function draw(model,v){
 labelHits.length=0;pal=palettes[cam.theme];drawGrid();
 const mark=project=>annotate(overlay,dimension,model,v,cam,project,pal,W,H);
 if(!model){mark();return}
 const padH=min(180,H*.25),padW=cam.labels&&W>=570&&[0,1,4,5,9].includes(v.type)?min(310,W*.3):max(W*.14,48);
 base=min((W-padW)/model.span[0],(H-padH)/model.span[1]);
 scale=base*cam.zoom;
 if(cam.mode===3){
  draw3(model,v);
  const vec=new THREE.Vector3(),meshes=new Map();
  if(cam.key)model.parts.forEach((g,i)=>meshes.set(g,assembly.children[i]));
  mark((g,[x,y,z],profile,inner)=>{
   const mesh=meshes.get(g);
   if(mesh){
    const top=mesh.matrixWorld.elements[10]>=0;
    if(z===undefined)z=(top?1:-1)*g.h/2;
    if(g.stations&&cam.explode&&g.journals.length===2){
     const shift=(g.stations[2].z+g.stations[3].z)*.7;
     z-=Math.sign(z)*shift
    }
    if(profile&&g.twist){
     const a=g.twist*(g.form>=2?Math.abs(z)-(g.form===2?g.gap/2:0):z);
     [x,y]=[x*cos(a)+y*sin(a),y*cos(a)-x*sin(a)]
    }
    if(profile&&g.bevel&&!inner){
     const {root,k,slope,back}=g.bevel;
     z=g.h/2-back-(Math.hypot(x,y)-root)*slope
    }
   }
   vec.set(x,-y,z||0).applyMatrix4((mesh||assembly).matrixWorld);
   const removed=cam.cut&&cutView.removed(vec);
   vec.project(camera);
   return [(vec.x+1)*W/2,(1-vec.y)*H/2,removed]
  });
  return
 }
 ctx.clearRect(0,0,W,H);ctx.save();ctx.translate(ox+cam.x,oy+cam.y);
 let R=model.diameter*scale/2;
 if(cam.guide){
  let d=model.span[0]*scale/2;
  line([[-d-18,0],[d+18,0]],pal.fine,.85,[10,5,2,5]);
  if([0,1,4,5,9].includes(v.type))line([[0,-R-17],[0,R+17]],pal.fine,.85,[10,5,2,5]);
  if(v.type===0)circ(model.dist*scale,pal.guide,1,[5,5]);
 }
 for(let g of model.parts){
  if(g.stations){drawShaft(g);continue}
  ctx.save();ctx.translate(g.x*scale,g.y*scale);part(g,v);
  ctx.restore()
 }
 if(model.loop)drawLoop(model);
 if(cam.marks){
  ctx.save();ctx.lineCap='round';
  for(const {x,y,angle,radius,half,g} of motionMarks(model,v)){
   const color=roleOf(g,v)==='in'?pal.accent:pal.edge;
   ctx.save();ctx.translate(x*scale,y*scale);ctx.rotate(angle);
   line([[-half*scale,0],[half*scale,0]],color,max(2,radius*scale*2));
   ctx.restore()
  }
  ctx.restore()
 }
 if(!cam.key||cam.key.startsWith('part:')||cam.key.startsWith('role'))drawLabels(model,v);ctx.restore();
 mark((g,[x,y])=>{
  if(g){
   const c=cos(g.rot),s=sin(g.rot);
   [x,y]=[g.x+c*x-s*y,g.y+s*x+c*y]
  }
  return [ox+cam.x+x*scale,oy+cam.y+y*scale]
 })
}

function drawShaft(g){
 const color=pal.accent,r=g.outer.r*scale;
 ctx.save();ctx.rotate(g.rot);
 for(const [i,j] of g.journals.entries()){
  const back=i<g.journals.length-1;
  if(cam.fill){
   ctx.globalAlpha=back?.18:.55;
   circ(j.r*scale,color,1,[],j.x*scale,0,true);ctx.globalAlpha=1
  }
  circ(j.r*scale,color,1.2,back?[4,3]:[],j.x*scale,0)
 }
 if(cam.fill)circ(r,pal.body,1,[],0,0,true);
 circ(r,color,1.6);
 ctx.restore()
}

function drawLoop(model){
 const {angle,length,width,at,travel}=model.loop,[a,b]=model.parts;
 const pos=(s,d)=>at(s,d).slice(0,2).map(x=>x*scale);
 const phase=travel();
 if(model.type===11){
  const r=width*scale/2,points=Array.from({length},(_,i)=>pos(phase+i));
  ctx.save();ctx.lineCap='round';
  for(let i=0;i<length;i++){
   const pair=[points[i],points[(i+1)%length]];
   line(pair,pal.shadow,1.64*r);line(pair,i%2?pal.body:pal.muted,1.36*r)
  }
  for(const [x,y] of points){
   circ(r,pal.guide,1,[],x,y);circ(r*.41,pal.shadow,1,[],x,y,true)
  }
  ctx.restore();return
 }
 ctx.beginPath();ctx.arc(a.x*scale,0,(a.r+width/2)*scale,angle,tau-angle);
 ctx.arc(b.x*scale,0,(b.r+width/2)*scale,-angle,angle);ctx.closePath();
 ctx.lineWidth=max(2,width*scale);ctx.strokeStyle=pal.ring;ctx.stroke();
 if(!cam.marks)return;
 for(let i=0;i<10;i++){
  const s=phase+length*i/10;
  line([pos(s,0),pos(s,width)],i?pal.guide:pal.accent,max(1.5,width*scale*.48))
 }

}

let cutView;
export function mode3(){
 if(!renderer){
  renderer=new THREE.WebGLRenderer({canvas:solid,stencil:true,antialias:true,alpha:true});
  renderer.setSize(W,H,false);renderer.setPixelRatio(dpr);
  scene=new THREE.Scene();camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,20000);camera.position.z=8000;
  const sun=new THREE.DirectionalLight(0xffffff,2.65);sun.position.set(-3,5,7);
  const side=new THREE.DirectionalLight(0x9dccff,2.2);side.position.set(4,-3,1);
  scene.add(sun,side,new THREE.AmbientLight(0xdbeaff,1.35));assembly=new THREE.Group();scene.add(assembly);cutView=sectionView(scene,renderer);
 }
}
let stretch=1;
function draw3(model,v){
 const factor=cam.explode?2.4:1;
 if(group!==model||stretch!==factor){
  stretch=factor;cutView.reset();
  for(let mesh of [...assembly.children]){mesh.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});assembly.remove(mesh)}

  for(let g of model.parts){
   let geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(triangles(explodedShaft(g,factor)),3));geometry.computeVertexNormals();
   let material=new THREE.MeshStandardMaterial({roughness:.38,metalness:.3,transparent:g.kind==='plate',opacity:g.kind==='plate'?.6:1});
   let mesh=new THREE.Mesh(geometry,material);
   if(g.flex)mesh.userData.natural=geometry.attributes.position.array.slice();
   assembly.add(mesh)
  }
  updateMotion=motion3D(assembly,model,v);
  group=model
 }
 let size=scale;
 assembly.position.set(0,0,0);
 if(model.spatial){
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
  const rotation=new THREE.Euler(cam.tilt,0,cam.turn,'XYZ');
  for(let g of model.parts){
   const c=new THREE.Vector3(...g.mount).applyEuler(rotation);
   const axis=new THREE.Vector3(g.cross?1:0,0,g.cross?0:1).applyEuler(rotation);
   const half=u=>Math.abs(u)*(g.h*.5+(g.bevel?.overhang||0))+g.r*Math.sqrt(max(0,1-u*u));
   x0=min(x0,c.x-half(axis.x));x1=max(x1,c.x+half(axis.x));
   y0=min(y0,c.y-half(axis.y));y1=max(y1,c.y+half(axis.y))
  }
  size=min(W*.79/(x1-x0),H*.73/(y1-y0))*cam.zoom;
  assembly.position.set(-(x0+x1)/2,-(y0+y1)/2,0)
 }
 camera.left=(-W/2-cam.x)/size;camera.right=(W/2-cam.x)/size;camera.top=(oy+cam.y)/size;camera.bottom=(oy+cam.y-H)/size;camera.updateProjectionMatrix();
 assembly.rotation.set(cam.tilt,0,cam.turn,'XYZ');
 model.parts.forEach((g,i)=>{
  let mesh=assembly.children[i],pos=g.mount||[g.x,-g.y,g.cz];
  mesh.material.color.set(roleColors[roleOf(g,v)]??pal.mat[g.kind==='ring'?1:0]);
  mesh.position.set(pos[0],pos[1],pos[2]*(cam.explode&&!g.mount?2.4:1));
  mesh.rotation.set(0,g.cross?pi/2:0,-g.rot,'XYZ');
  if(g.flex){
   const attr=mesh.geometry.attributes.position,orig=mesh.userData.natural;
   for(let j=0;j<orig.length;j+=3){
    let [x,y]=warp(g,orig[j],-orig[j+1]);attr.array[j]=x;attr.array[j+1]=-y
   }
   attr.needsUpdate=true;mesh.geometry.computeVertexNormals()
  }
 });
 updateMotion(cam.marks,factor);
 decorate();
 const offset=cutView.update(cam,assembly,model);
 if(cam.cut&&$('cutValue')){
  const label=Number(offset.toFixed(2))+' '+tr('мм');
  if($('cutValue').textContent!==label)$('cutValue').textContent=label
 }
 renderer.render(scene,camera);
}

let updateMotion;
function decorate(){
 assembly.children.forEach(top=>top.traverse(mesh=>{
  if(!mesh.isMesh)return;
  let line=mesh.children[0];
  if(cam.edges&&!line){line=new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry,25),new THREE.LineBasicMaterial());mesh.add(line)}
  if(line){line.visible=cam.edges;line.material.color.copy(mesh.material.color)}
  mesh.material.visible=!cam.edges
 }))
}
