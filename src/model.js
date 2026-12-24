import {bearingSeat,checkSeat} from './bearings.js';
import {curve} from './accuracy.js';
import {prepareDrive,canCheck} from './fit.js';
import {loopDrive} from './drive.js';
import {configureShaft} from './shaft.js';
export const pi=Math.PI,tau=2*pi,{sin,cos,sqrt,atan,acos,hypot,abs,max,min}=Math;
export const pt=(r,t)=>[r*cos(t),r*sin(t)],circle=(r,x=0,y=0)=>({r,x,y});
import {toothed} from './config.js';
const inv=q=>{let t=sqrt(max(0,q*q-1));return t-atan(t)};
function teeth(z,m,angle,play,inner=false,module=m,root=.25,count=z,quality=null,project=null){
 const r=m*z/2,base=r*cos(angle*pi/180),foot=r-module*(inner?1:1+root),tip=r+module*(inner?1+root:1),lo=max(base,foot),pitch=tau/z;
 const flank=rad=>pi/(2*z)+inv(r/base)-inv(rad/base)+(inner?1:-1)*play/(4*r);
 if(flank(tip)<0.00001||flank(lo)>=pitch/2)throw Error('Зубці загострюються. Зменште кут тиску чи зазор або збільште кількість зубців.');
 const list=[],sides=[],gap=pitch/2-flank(lo),f=min(module*.22,foot*gap*.72,(lo-foot)*.72);
 if(quality){
  const metric=project||(([rad,t])=>pt(rad,t));
  const segment=(fn,n=1)=>curve(fn,n,quality,metric);
  if(f>1e-8)sides.push(...segment(u=>{
   const t=u*pi/2;
   return [foot+f*(1-cos(t)),flank(lo)+f/foot*(1-sin(t))]
  },2));
  else if(lo>foot)sides.push([foot,flank(lo)]);
  const t0=sqrt(max(0,lo*lo/base/base-1)),t1=sqrt(tip*tip/base/base-1);
  const involute=u=>{
   const t=t0+(t1-t0)*u,rad=base*sqrt(1+t*t);
   return [rad,flank(rad)]
  };
  sides.push(...segment(involute,3),involute(1));
  const cap=segment(u=>[tip,(2*u-1)*flank(tip)]).slice(1);
  const bottom=segment(u=>[foot,sides[0][1]+(pitch-2*sides[0][1])*u]).slice(1);
  const tooth=[...sides.map(([r,t])=>[r,-t]),...cap,...sides.reverse(),...bottom];
  for(let i=0;i<count;i++)for(const [rad,t] of tooth)list.push(pt(rad,i*pitch+t));
  return list
 }
 if(f>1e-8){
   for(let i=0;i<6;i++){
    let t=i*pi/12;
    sides.push([foot+f*(1-cos(t)),flank(lo)+f/foot*(1-sin(t))])
   }
 }else if(lo>foot) sides.push([foot,flank(lo)]);
 let t0=sqrt(max(0,lo*lo/base/base-1)),t1=sqrt(tip*tip/base/base-1);
 for(let i=0;i<=16;i++){
   let t=t0+(t1-t0)*i/16,rad=base*sqrt(1+t*t);
   sides.push([rad,flank(rad)]);
 }
 for(let k=0;k<count;k++){
   let c=k*pitch;
   for(let [rad,a] of sides)list.push(pt(rad,c-a));
   for(let i=1;i<6;i++)list.push(pt(tip,c+flank(tip)*(i/3-1)));
   for(let i=sides.length-1;i>=0;i--)list.push(pt(sides[i][0],c+sides[i][1]));
   for(let i=1;i<6;i++)list.push(pt(foot,c+sides[0][1]+(pitch-2*sides[0][1])*i/6));
 }
 return list;
}
export function build(v,quality=null){
 const seat=bearingSeat(v);
 if(seat){
  checkSeat(v,seat);
  v={...v,[seat.key]:seat.bore}
 }
 const {m,s,p,n,b,b2,b3,b4,a,j,w,dr,dr2,dr3,dr4,h,pins,pcd,pd,e,outs,od,op,type,hand}=v;
 const root=canCheck(type)||type===9?v.root:.25;
 const form=toothed.includes(type)?v.form:0;
 const beta=form?v.beta*pi/180:0,mt=m/cos(beta),pa=atan(Math.tan(a*pi/180)/cos(beta))*180/pi;
 const parts=[],notes=[];
 let ratio=1,diameter=0,drive=1,span,dist=0,pose=()=>{},speeds,linear=0,spatial=false,loop,inputAngle=0;
 const check=(bad,msg)=>{if(bad)throw Error(msg)};
 check(form===2&&v.gap>=h-.4,'Паз повинен бути вужчим за зубчастий вінець.');
 function add(id,name,outer,holes,r,kind,z=0,pitch=0){
  let item={id,name,outer,holes,r,kind,z,pitch,x:0,y:0,rot:0,level:0,h,cz:0};
  parts.push(item);return item
 }
 function holes(d,maxD,name){
  check(d>=maxD,'Завеликий отвір. '+name+' допускає діаметр менше '+(+maxD.toFixed(3))+' мм.');
  return d?[circle(d/2)]:[]
 }
 function shape(g,sign){
  if(form){
   g.form=form;g.twist=sign*hand*Math.tan(beta)/g.pitch;g.gap=v.gap;
   g.groove=g.pitch+(g.kind==='ring'?1:-1)*m*(1.10+root);
   if(form===2&&g.kind!=='ring')check(g.groove<=(g.holes[0]?.r||0),'Паз перетинає отвір. Зменште діаметр отвору.');
   check(h*Math.abs(g.twist)>tau*2,'Зменште ширину або нахил зубців. Закручування перевищило два оберти.');
  }
  return g
 }
 function gear(id,name,z,d,active=false,sign=active?1:-1){
  let r=mt*z/2;
  if(z/cos(beta)**3<2/sin(a*pi/180)**2&&!notes.includes('Можливе підрізання зубців.'))notes.push('Можливе підрізання зубців.');
  return shape(add(id,name,teeth(z,mt,pa,j,false,m,root,z,quality),holes(d,2*r-2*(1+root)*m,name),r+m,active?'driver':'gear',z,r),sign)
 }
 function ring(z,sign=-1,profile=null){
  const r=mt*z/2,R=r+(1+root)*m+w;
  const cut=[profile||teeth(z,mt,pa,j,true,m,root,z,quality)];
  if(v.bolts){
   let q=R-w/2;
   check(v.boltD>=w-(form===2?m*.2:0)||(v.bolts>1&&q*sin(pi/v.bolts)<=v.boltD/2),'Зменште діаметр або кількість кріплень на ободі.');
   for(let i=0;i<v.bolts;i++)cut.push(circle(v.boltD/2,...pt(q,i*tau/v.bolts)))
  }
  return shape(add('ring','Вінець',circle(R),cut,R,'ring',z,r),sign)
 }
 function round(R){diameter=2*R;span=[diameter,diameter]}
 function side(g1,g2,L){
  dist=L;g2.x=L;
  diameter=max(...parts.map(g=>2*g.r));
  const left=min(...parts.map(g=>g.x-g.r)),right=max(...parts.map(g=>g.x+g.r));
  for(let g of parts)g.x-=(left+right)/2;
  span=[right-left,diameter]
 }
 if(type===0){
  const Z=s+2*p,steps=s+Z,L=mt*(s+p)/2;
  check(L*sin(pi*Math.floor(steps/n)/steps)<=mt*p/2+m,'Сателіти перекриваються. Зменште їх кількість або збільште сонце.');
  if(steps%n)notes.push('Для правильного зачеплення сателіти розміщено нерівномірно.');
  let rim=ring(Z),sun=gear('sun','Сонце',s,b,true);
  let angles=Array.from({length:n},(_,i)=>-pi/2+tau*Math.round(i*steps/n)/steps);
  const planets=angles.map((t,i)=>gear('planet-'+(i+1),'Сателіт '+(i+1),p,b2));
  let plate;
  if(v.plate){
   const axle=seat?.journal??b2;
   const R=L+max(axle/2+m,mt*p*.28);
   check((v.bore+axle)/2>=L||R>=rim.pitch-m,'Перевірте отвори водила і сателітів.');
   plate=add('carrier','Водило',circle(R),[...(v.bore?[circle(v.bore/2)]:[]),...(axle?angles.map(t=>circle(axle/2,...pt(L,t))):[])],R,'plate');
   plate.h=v.th;plate.cz=h/2+v.sep+v.th/2;
  }
  const out=3-v.input-v.fixed,weights=[s,-steps,Z];
  speeds=[0,0,0];speeds[v.input]=1;speeds[out]=-weights[v.input]/weights[out];
  ratio=1/abs(speeds[out]);drive=Math.sign(speeds[out]);round(rim.r);dist=L;
  const phi=angles[0]-(pi-s*angles[0]-p*pi)/Z;
  pose=t=>{
   sun.rot=t*speeds[0];rim.rot=phi+t*speeds[2];if(plate)plate.rot=t*speeds[1];
   planets.forEach((g,i)=>{
    let theta=angles[i]+t*speeds[1];
    [g.x,g.y]=pt(L,theta);g.rot=theta+pi-(pi-s*(theta-sun.rot))/p
   })
  }
 }else if(type===1){
  let N=pins,R=pcd/2,r=pd/2,rad=r+j,D=op/2,B=od/2+e+j;
  check(R<=N*e,'Зменште ексцентриситет до значення нижче '+(R/N).toFixed(3)+' мм.');
  check(R*sin(pi/N)<=rad,'Ролики перекриваються. Зменште діаметр ролика або зазор.');
  check(D+B>=R-e-rad||D-B<=b/2||B>=D*sin(pi/outs),'Перевірте коло та діаметр вихідних пальців. Отвори перетинаються або виходять за профіль.');
  const points=curve(t=>{
    let u=tau*t,x=R*cos(u),y=R*sin(u),ex=e*cos(N*u),ey=e*sin(N*u),nx=x-N*ex,ny=y-N*ey,l=hypot(nx,ny);
    check(rad*(nx*(x-N*N*ex)+ny*(y-N*N*ey))>=l**3,'Профіль має петлі. Зменште ексцентриситет або діаметр роликів.');
    return [x-ex-rad*nx/l,y-ey-rad*ny/l]
  },(quality?12:80)*(N-1),quality);
  const cut=Array.from({length:outs},(_,i)=>circle(B,...pt(D,i*tau/outs)));
  if(b)cut.push(circle(b/2));
  const discs=Array.from({length:v.discs},(_,k)=>{
    let a=-pi/(N-1),shape=k?points.map(([x,y])=>[x*cos(a)-y*sin(a),x*sin(a)+y*cos(a)]):points;
    let disc=add(k?'disc-2':'disc','Диск '+(k+1),shape,cut,R+e-rad,'disc',N-1);
    disc.cz=(k-(v.discs-1)/2)*(h+v.sep);return disc
  });
  const shaft=configureShaft(v,add,discs);
  let len=h*v.discs+v.sep*(v.discs-1);
  for(let i=0;i<N;i++){
    let g=add('roller-'+(i+1),'Ролик '+(i+1),circle(r),holes(v.rb,pd,'Ролик'),r,'roller');
    [g.x,g.y]=pt(R,tau*i/N);g.h=len
  }
  let shafts=Array.from({length:outs},(_,i)=>add('pin-'+(i+1),'Палець '+(i+1),circle(od/2),holes(v.pb,od,'Палець'),od/2,'pin'));
  shafts.forEach(g=>g.h=len);
  ratio=N-1;drive=-1;round(R+r);dist=R;
  pose=t=>{
   inputAngle=t;
   if(shaft)shaft.rot=t;
   discs.forEach((g,i)=>{[g.x,g.y]=pt(e,t+i*pi);g.rot=-t/ratio});
   shafts.forEach((g,i)=>{[g.x,g.y]=pt(D,tau*i/outs-t/ratio);g.rot=-t/ratio})
  }
 }else if(type===2||type===3){
  const g1=gear('input','Ведуча шестерня',dr,b,true),g2=gear('wheel','Колесо I',dr2,b2),
   g3=type===3?gear('pinion','Шестерня II',dr3,b3,true):null,g4=type===3?gear('output','Колесо II',dr4,b4):null;
  let L=mt*(dr+dr2)/2,K=mt*(dr3+dr4)/2;
  ratio=dr2/dr;drive=-1;
  if(g3){
   ratio*=dr4/dr3;drive=1;g3.x=L;g4.x=L+K;
   g1.cz=g2.cz=-(h+v.sep)/2;g3.cz=g4.cz=(h+v.sep)/2;g3.level=g4.level=1
  }
  side(g1,g2,L);
  pose=t=>{g1.rot=t;g2.rot=pi-(pi+t*dr)/dr2;if(g3){g3.rot=g2.rot;g4.rot=pi-(pi+g3.rot*dr3)/dr4}}
 }else if(type===4){
  let z=v.wz,r=m*z/2,delta=v.defl,inner=r-1.25*m-v.wall;
  check(delta<m*.65||delta>m*1.12,'Для цієї моделі деформація має бути від 0,65 до 1,12 модуля.');
  check(inner<=delta+v.clear+b/2,'Зменште стінку, діаметр отвору чи зазор генератора.');
  check(j>=m*.6,'Зменште зазор зубців.');
  function spline(N,inward){
   const R=m*N/2;
   return curve(u=>pt(R+(inward?1:-1)*(m*.18+j*.5)+m*.47*cos(tau*u*N),tau*u),N*(quality?8:32),quality)
  }
  const rim=ring(z+2,-1,spline(z+2,true));
  const f=add('flex','Гнучке колесо',spline(z,false),[circle(inner)],r+m*.47,'flex',z,r);
  f.flex={delta,phase:0,r};
  const wave=add('wave','Генератор хвилі',curve(u=>pt(inner-v.clear+delta*cos(2*u*tau),u*tau),quality?24:320,quality),holes(b,2*(inner-delta-v.clear),'Генератор'),inner+delta,'driver');
  // In the generator frame both sets of teeth pass the mesh at the same rate.
  // Zr * (ring - input) = Zf * (flex - input).
  const weights=[f.z-rim.z,-f.z,rim.z],out=3-v.input-v.fixed;
  if(v.input===v.fixed||!weights[out])throw Error('Перевірте схему передачі.');
  speeds=[0,0,0];speeds[v.input]=1;
  speeds[out]=-weights[v.input]/weights[out];
  ratio=1/abs(speeds[out]);drive=Math.sign(speeds[out]);round(rim.r);
  pose=t=>{
   wave.rot=t*speeds[0];
   f.rot=t*speeds[1];
   rim.rot=t*speeds[2];
   f.flex.phase=wave.rot-f.rot
  };
  notes.push('Кінематичний ескіз із двома хвилями. Гнучке колесо окремо експортується круглим. Профіль спрощено без розрахунку пружності.')
 }else if(type===5){
  check(dr2-dr<10,'Для внутрішньої пари задайте різницю принаймні 10 зубців.');
  let rim=ring(dr2,1),pin=gear('pinion','Шестерня',dr,b,true);
  round(rim.r);dist=pin.x=mt*(dr2-dr)/2;ratio=dr2/dr;
  pose=t=>{pin.rot=t;rim.rot=t/ratio}
 }else if(type===6){
  let p1=m*dr/2,p2=m*dr2/2,L=hypot(p1,p2);
  check(h>L*.36,'Зменште ширину по конусу до '+(L*.36).toFixed(1)+' мм або менше.');
  function bevel(z,d,x,driver){
   // Develop one tooth on the back cone, then roll it onto the pitch
   // cone. Tooth height is normal to the cone, not radial to the shaft.
   const pitch=m*z/2,c=x/L,s=pitch/L,k=1-h/L;
   const metric=([r,t])=>[...pt(pitch+(r-pitch/c)*c,t/c),s*(r-pitch/c)];
   const tooth=teeth(z/c,m,a,j,false,m,.25,1,quality,metric).map(([u,w])=>
    [pitch+(hypot(u,w)-pitch/c)*c,Math.atan2(w,u)/c]);
   const outline=[];
   for(let i=0;i<z;i++)for(const [r,t] of tooth)outline.push(pt(r,t+i*tau/z));
   const root=pitch-1.38*m*c,heel=x+1.38*m*s,back=1.8*m;
   check(d/2>=root*k,'Отвір виходить за менший торець конуса.');
   const g=add(driver?'input':'output',driver?'Конічна шестерня':'Конічне колесо',
    outline,d?[circle(d/2)]:[],pitch+m*c,driver?'driver':'gear',z,pitch);
   g.h=heel*(1-k)+back;
   const center=heel+back-g.h/2;
   g.bevel={root,k,slope:s/c,back,overhang:k*2.38*m*s};
   g.mount=driver?[center-p2/2,0,-p1/2]:[-p2/2,0,center-p1/2];
   return g
  }
  const A=bevel(dr,b,p2,true),B=bevel(dr2,b2,p1,false);
  A.cross=true;side(A,B,A.r+B.r+5);spatial=true;ratio=dr2/dr;drive=-1;
  pose=t=>{A.rot=pi+t;B.rot=pi/dr2-t/ratio};
  notes.push('Конічна пара 90°. Наближений профіль зубців. У 2D показано проєкції великих торців.')
 }else if(type===7){
  const r=m*v.q/2,k=v.starts,wheel=m*dr2/2;
  check(v.len>pi*m*k*14,'Зменште довжину або збільште число заходів черв’яка.');
  const threads=[];
  if(quality){
   const slope=Math.tan(a*pi/180);
   const tip=.25-(j/4+m*slope)/(pi*m),root=.25+(1.25*m*slope-j/4)/(pi*m);
   const pieces=[0,tip,root,.5,1-root,1-tip,1].filter(x=>x>=0&&x<=1).sort((x,y)=>x-y);
   for(let n=0;n<k;n++)for(let i=1;i<pieces.length;i++){
    const a=pieces[i-1],b=pieces[i];if(b-a<1e-9)continue;
    threads.push(...curve(t=>{
     const u=a+(b-a)*t,f=min(u,1-u);
     return pt(r+max(-1.25*m,min(m,(pi*m*(.25-f)-j/4)/slope)),tau*(n+u)/k-pi/2)
    },3,quality))
   }
  }else for(let i=0;i<k*96;i++){
    let t=tau*i/(k*96)-pi/2,frac=abs(((i+48)%96)/96-.5);
    let u=(pi*m*(.25-frac)-j/4)/Math.tan(a*pi/180);
    threads.push(pt(r+max(-1.25*m,min(m,u)),t))
  }
  let A=add('worm','Черв’як',threads,holes(b,2*r-2.5*m,'Черв’як'),r+m,'driver',k,r);
  let B=gear('wheel','Черв’ячне колесо',dr2,b2);
  A.h=v.len;A.twist=hand*2/(k*m);A.cross=true;A.form=1;
  B.twist=hand/(r*abs(A.twist)*wheel);B.form=1;
  A.mount=[0,wheel+r,0];B.mount=[0,0,0];side(A,B,A.r+B.r+5);dist=wheel+r;ratio=dr2/k;drive=hand;spatial=true;
  pose=t=>{A.rot=t;B.rot=-pi/2+(k%2?0:pi/dr2)+t*hand/ratio};
  notes.push('Спрощена черв’ячна пара: колесо не охоплює черв’як. Перевірте контакт у CAD. У 2D показано лише торці.')
 }else if(type===8){
  let g=gear('pinion','Шестерня',dr,b,true),P=pi*m,T=v.teeth,W=P*T/2,hh=1.25*m+v.depth,F=P/4-j/4,A=Math.tan(a*pi/180);
  check(F<=m*A||F+1.25*m*A>=P/2,'Зменште кут або зазор рейки.');
  const rack=[];
  for(let i=0;i<T;i++){
    let x=P*(i-(T-1)/2);
    for(let [sign,y] of [[-1,1.25*m],[-1,-m],[1,-m],[1,1.25*m]])rack.push([x+sign*(F+A*y),y])
  }
  rack.push([W,1.25*m],[W,hh],[-W,hh],[-W,1.25*m]);
  let bar=add('rack','Рейка',rack,[],hypot(W,hh),'rack',T);
  let off=(hh-m)/2;g.y=-off;bar.y=g.y+g.pitch;
  linear=pi*m*dr;diameter=g.r*2;span=[max(W*2,diameter)+P*2,diameter+hh];dist=g.pitch;
  pose=t=>{g.rot=t;bar.x=P*(((dr/4+T/2-dr*t/tau)%1+1.5)%1-.5)};
  notes.push('Рух рейки показано циклічно на одному кроці.')
 }else if(type===9){
  let g=gear('gear','Шестерня',dr,b,true);round(g.r);pose=t=>g.rot=t
 }else{
  const chain=type===11,D=v.dist;
  const rad=chain?v.roll/2+max(.05,v.chain*.006):0;
  function pulley(id,name,z,d,bore,active){
   const r=chain?v.chain/(2*sin(pi/z)):d/2;
   const tipHeight=min(.255*v.chain,(v.chain-v.roll)*min(.69,z/18));
   const R=chain?r+tipHeight:r;
   let outer=circle(R);
   if(chain){
    // Flare the pocket mouth and taper the tip to clear an exiting roller.
    check(rad>=v.chain*.48,'Діаметр ролика надто великий для кроку.');
    const half=min(.055*tau/z,(pi/z-Math.asin(rad/r))*.3);
    outer=[];
    const arc=u=>pt(rad,pi+(1-2*u)*(pi/2-.3));
    const pocket=[...curve(arc,quality?3:24,quality),arc(1)];
    for(let k=0;k<z;k++){
     for(let [x,y] of pocket){
      let u=k*tau/z;outer.push([(r+x)*cos(u)-y*sin(u),(r+x)*sin(u)+y*cos(u)])
     }
     const c=(k+.5)*tau/z;
     outer.push(pt(R,c-half),pt(R,c+half))
    }
   }
   return add(id,name,outer,holes(bore,2*(r-rad),name),R,active?'driver':'gear',chain?z:0,r)
  }
  const A=pulley('input',chain?'Зірочка I':'Шків I',dr,v.d1,b,true),B=pulley('output',chain?'Зірочка II':'Шків II',dr2,v.d2,b2,false);
  check(D<=A.r+B.r,'Збільште міжосьову відстань.');
  side(A,B,D);ratio=chain?dr2/dr:v.d2/v.d1;
  loop=loopDrive(A,B,D,v);pose=loop.pose;
  notes.push(chain?'Ескіз кишень під ролики. До експорту входять лише дві зірочки.':'Гладкі шківи без ковзання. До експорту входять лише два шківи.')
 }
 if(ratio<1)notes.push('Швидкість на виході перевищує вхідну.');
 if(seat){
  for(const g of parts)if(seat.match(g))g.seatDiameter=seat.bore;
  if(v.plate&&type===0)parts.at(-1).seatDiameter=seat.journal;
  if(v.seatGap<0||v.journalGap<0)notes.push('Задано натяг. Перевірте допуски й можливість монтажу.');
 }
 function refine(g){
  const inside=g.kind==='ring';
  const points=teeth(g.z,mt,pa,j,inside,m,root,g.z,{target:.0001,measured:0});
  return inside?{...g,holes:[points]}:{...g,outer:points}
 }
 const checked=quality?{pose}:prepareDrive(v,parts,notes,pose,refine);
 checked.pose(0);return {parts,ratio,drive,diameter,span,dist,pose:checked.pose,fit:checked.fit,notes,speeds,linear,spatial,loop,get inputAngle(){return inputAngle},dx:v.x,dy:v.y,type};
}
export function transform(g,x,y){
 const c=cos(g.rot),s=sin(g.rot);
 return [g.x+c*x-s*y,g.y+s*x+c*y]
}
export function warp(g,x,y){
 if(!g.flex)return [x,y];
 const {delta,phase,r}=g.flex,t=Math.atan2(y,x),u=2*(t-phase);
 return pt(hypot(x,y)+delta*cos(u),t-delta*sin(u)/(2*r))
}
export function polygon(sh){
 if(!sh.r)return sh;
 const N=max(96,Math.ceil(sqrt(sh.r)*30));
 return Array.from({length:N},(_,i)=>{let [x,y]=pt(sh.r,tau*i/N);return [x+sh.x,y+sh.y]})
}
export function section(g,shape){
 return g.flex?polygon(shape).map(q=>warp(g,...q)):shape
}
export function layout(model,target){
 if(target==='all')return model.parts.map(g=>({...g,x:g.x+model.dx,y:g.y-model.dy,mount:g.mount?[g.mount[0]+model.dx,g.mount[1]+model.dy,g.mount[2]]:null}));
 const picked=target==='flat'?model.parts:model.parts.filter(g=>g.id===target);
 let x=0;
 return picked.map(g=>{
  const u={...g,x:target==='flat'?x+g.r:0,y:0,rot:0,cz:target==='flat'?g.h/2+(g.bevel?.overhang||0):0,level:0,mount:null,cross:false,flex:null};x+=g.r*2+5;return u
 })
}


