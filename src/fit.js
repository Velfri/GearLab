const {sin,cos,PI,atan2,hypot,abs,sqrt,min,max}=Math;
const TAU=2*PI;
// Each contour repeats once per tooth. Only construct the sectors which can
// intersect the partner's tip circle. All coordinates use B's axis as origin.
function sector(g,angle,x,focus,half){
 const src=g.kind==='ring'?g.holes[0]:g.outer;
 const pitch=TAU/g.z,n=src.length/g.z;
 const i0=Math.floor((focus-half-angle)/pitch-.5);
 const count=min(g.z,Math.ceil(2*half/pitch)+3);
 const result=[],c=cos(angle),s=sin(angle),len=src.length;
 let start=((i0%g.z+g.z)%g.z)*n;
 for(let j=0;j<=count*n;j++){
  const [a,b]=src[(start+j)%len],u=x+c*a-s*b,v=s*a+c*b;
  result.push([u,v,u*u+v*v])
 }
 return result
}
// The first contact as B rotates is a vertex against an edge in either
// frame. Intersect the vertex's path with the finite line segment. The
// relative velocity distinguishes entry into material from exit.
function limits(vertices,segments,frame,inside,side,clip,lo,hi){
 const sign=inside?-frame:frame;
 const hits=new Float64Array(vertices.length*2).fill(Infinity);
 for(let k=1;k<segments.length;k++){
  const s=segments[k-1],e=segments[k],dx=e[0]-s[0],dy=e[1]-s[1],l2=dx*dx+dy*dy;
  if(l2<1e-23)continue;
  const dot=s[0]*dx+s[1]*dy;
  const r0=dot>=0?s[2]:dot<=-l2?e[2]:s[2]-dot*dot/l2;
  const r1=max(s[2],e[2]);
  if(r0>hi+1e-8||r1<lo-1e-8)continue;
  for(let j=0;j<vertices.length-1;j++){
   const p=vertices[j],rr=p[2];
   if(rr<r0-1e-8||rr>r1+1e-8)continue;
   const d=dot*dot-l2*(s[2]-rr);
   if(d<=1e-19)continue;
   const u=sqrt(d);
   for(let k=-1;k<=1;k+=2){
    const t=(k*u-dot)/l2;
    if(t< -1e-8||t>1+1e-8)continue;
    const x=s[0]+t*dx,y=s[1]+t*dy;
    if(x*p[0]+y*p[1]<rr*clip)continue;
    const da=frame*atan2(p[0]*y-p[1]*x,p[0]*x+p[1]*y);
    const index=k*sign>0?1:0,travel=index?da:-da;
    const place=2*j+(da>=0?1:0);
    if(abs(travel)<abs(hits[place]))hits[place]=travel
   }
  }
 }
 for(let i=0;i<hits.length;i+=2){
  const u=hits[i],v=hits[i+1];
  if(u>=0&&v>=0){side[0]=min(side[0],u);side[1]=min(side[1],v)}
  else if(u<0&&v<0){
   if(u>=v)side[1]=min(side[1],u);else side[0]=min(side[0],v)
  }else if(u>=0&&u<Infinity)side[0]=min(side[0],u);
  else if(v>=0&&v<Infinity)side[1]=min(side[1],v);
  else if(u<0)side[1]=min(side[1],u);
  else if(v<0)side[0]=min(side[0],v)
 }
}
export function atPhase(A,B,m,q){
 const internal=B.kind==='ring',x=internal?B.pitch-A.pitch:-A.pitch-B.pitch;
 const r=B.pitch+(internal?-m:m),D=abs(x);
 const acos=v=>Math.acos(max(-1,min(1,v)));
 const sectorA=acos((D*D+A.r*A.r-r*r)/(2*D*A.r))+.035;
 const sectorB=acos((D*D+r*r-A.r*A.r)/(2*D*r))+.035;
 const a=sector(A,q/A.z,x,0,sectorA);
 const b=sector(B,internal?q/B.z:PI-(PI+q)/B.z,0,internal?0:PI,sectorB);
 const side=[Infinity,Infinity],clip=cos(PI*.95/B.z);
 const lo=(internal?r:max(0,D-A.r))**2,hi=(internal?D+A.r:r)**2;
 limits(a,b,-1,internal,side,clip,lo,hi);
 limits(b,a,1,false,side,clip,lo,hi);
 return side.map(x=>x*B.pitch)
}
const memo=new Map();
export function scanPair(A,B,v){
 const key=[A.z,B.z,B.kind,v.m,v.a,v.j,v.root,v.form?v.beta:0].join('/');
 if(memo.has(key))return memo.get(key);
 const count=96;
 let low=Infinity,high=-Infinity,margin=Infinity,phase=0;
 for(let i=0;i<=count/2;i++){
  // Mirror symmetry of both tooth profiles covers the other half pitch.
  let [left,right]=atPhase(A,B,v.m,TAU*i/count);
  if(min(left,right)<margin){margin=min(left,right);phase=i/count}
  low=min(low,left+right);high=max(high,left+right)
 }
 const result={margin,phase,low,high,spacing:abs(A.pitch+(B.kind==='ring'?-1:1)*B.pitch),count};
 if(memo.size>=80)memo.clear();
 memo.set(key,result);return result
}

export const canCheck=t=>[0,2,3,5].includes(t);
function measuredPair(a,b,v,name,refine){
 const report=scanPair(a,b,v);
 const candidate=report.margin<-.0005;
 const check={...report,a,b,name,candidate,crossings:0,critical:false};
 if(!candidate)return check;
 if(!report.validation){
  const A=refine(a),B=refine(b),q=TAU*report.phase;
  const margin=min(...atPhase(A,B,v.m,q));
  const crossings=margin<-.0005?profileCrossings(A,B,q):0;
  report.validation={refinedMargin:margin,crossings,critical:crossings>0}
 }
 return Object.assign(check,report.validation)
}
export function prepareDrive(v,parts,notes,nominal,refine){
 const pair=(a,b,v,name)=>measuredPair(a,b,v,name,refine);
 const t=v.type;
 if(!canCheck(t))return {pose:nominal};
 const planetary=t===0,internal=t===5;
 const pairs=planetary?[pair(parts[1],parts[2],v,'Сонце · сателіт'),pair(parts[2],parts[0],v,'Сателіт · вінець')]:
 internal?[pair(parts[1],parts[0],v,'Шестерня · вінець')]:
 [pair(parts[0],parts[1],v,t===3?'Перша пара':'Зубчаста пара')];
 if(t===3)pairs.push(pair(parts[2],parts[3],v,'Друга пара'));
 const bad=pairs.some(p=>!Number.isFinite(p.low+p.high+p.margin));
 const collision=pairs.some(p=>p.critical);
 const critical=pairs.filter(p=>p.critical);
 const guard=v.form?.006:.0003;
 const direction=(v.align===2?-1:1)*v.dir;
 const active=!!v.align&&!bad&&!collision;
 const output=planetary?3-v.input-v.fixed:0;
 const L=planetary?parts[1].pitch+parts[2].pitch:0;
 const weights=planetary?[parts[1].pitch,-2*L,parts[0].pitch]:[];
 const radians=play=>planetary?(play[0]+play[1])/abs(weights[output]):t===3?(play[0]*parts[2].pitch/parts[1].pitch+play[1])/parts[3].pitch:play[0]/pairs[0].b.pitch;
 const angle=play=>180/PI*radians(play);
 const fit={pairs,critical,active,collision,bad,root:v.root*v.m,nominal:angle(pairs.map(()=>v.j)),min:angle(pairs.map(p=>max(0,p.low))),max:angle(pairs.map(p=>max(0,p.high)))};
 if(critical.length)notes.push('Перетин профілів за цикл. '+critical.map(p=>p.name+' ('+p.a.z+' / '+p.b.z+')').join(', ')+'.');
 if(bad)notes.push('Не вдалося визначити обидві межі контакту. Перевірте профіль.');
 else if(collision)notes.push('Перевірте бічний зазор і кількість зубців.');
 else if(pairs.some(p=>p.margin<guard))notes.push('Малий запас до контакту. Перевірте зазори з урахуванням допусків.');
 else if(pairs.some(p=>p.high-p.low>max(.01,v.j*.1)))notes.push('Люфт змінюється під час обертання. Перевірте профіль зубців.');
 function travel(pair,q,d){
  if(v.form)return max(0,pair.margin-guard);
  let s=atPhase(pair.a,pair.b,v.m,q%TAU)[d>0?1:0];
  return Number.isFinite(s)?max(0,s-guard):0
 }
 let last=-Infinity,delta;
 function pose(tauIn){
  nominal(tauIn);
  if(!active)return;
  if(planetary){
   const [ring,sun]=parts,P=parts[2].pitch,S=sun.pitch;
   const dir=direction*Math.sign(weights[v.input]);
   const carrier=parts[2+v.n];
   if(tauIn!==last){
    // RS*dS + RR*dR - (RS+RR)*dC = e_external + e_internal.
    // Respect the tightest satellite in each of the two meshes.
    let a=0,b=0;
    for(let pass=0;pass<(v.form?1:5);pass++){
     let d=(a+b)/weights[output],dc=output===1?d:0,ds=output===0?d:0;
     let nextA=Infinity,nextB=Infinity;
     for(let k=0;k<v.n;k++){
      const g=parts[2+k],theta=Math.atan2(g.y,g.x);
      const q=sun.z*(sun.rot+ds-theta-dc);
      const x=travel(pairs[0],q,dir);
      nextA=min(nextA,x);
      if(v.form||(v.s+v.p)%v.n===0)break
     }
     const e1=dir*nextA,dp=(e1+L*dc-S*ds)/P;
     for(let k=0;k<v.n;k++){
      const g=parts[2+k],theta=Math.atan2(g.y,g.x);
      const q=g.z*(g.rot+dp-theta-dc);
      nextB=min(nextB,travel(pairs[1],q,dir));
      if(v.form||(v.s+v.p)%v.n===0)break
     }
     const diff=abs(a-e1)+abs(b-dir*nextB);
     a=e1;b=dir*nextB;
     if(diff<1e-8)break
    }
    const d=(a+b)/weights[output],dc=output===1?d:0,ds=output===0?d:0;
    delta=[ds,dc,output===2?d:0,(a+L*dc-S*ds)/P]
   }
   const [ds,dc,dr,dp]=delta;
   sun.rot+=ds;ring.rot+=dr;if(carrier)carrier.rot+=dc;
   for(let k=0;k<v.n;k++){
    let g=parts[2+k],x=g.x;g.x=x*cos(dc)-g.y*sin(dc);g.y=x*sin(dc)+g.y*cos(dc);g.rot+=dp
   }
  }else{
   const p=pairs[0],dir=internal?-direction:direction;
   const db=dir*travel(p,p.a.z*p.a.rot,dir)/p.b.pitch;
   p.b.rot+=db;
   if(t===3){
    let q=pairs[1];q.a.rot+=db;
    q.b.rot+=(-q.a.pitch*db-dir*travel(q,q.a.z*q.a.rot,-dir))/q.b.pitch
   }
  }
  last=tauIn
 }
 return {pose,fit}
}

// Independent check at the worst candidate phase. Intersections strictly
// inside both segments exclude shared endpoints and tangent contacts.
export function profileCrossings(a,b,q){
 const internal=b.kind==='ring';
 const offset=internal?b.pitch-a.pitch:-a.pitch-b.pitch;
 const place=(points,t,x)=>points.map(([u,w])=>[x+u*cos(t)-w*sin(t),u*sin(t)+w*cos(t)]);
 const A=place(a.outer,q/a.z,offset);
 const B=place(internal?b.holes[0]:b.outer,internal?q/b.z:PI-(PI+q)/b.z,0);
 const edges=(poly,x,r)=>poly.flatMap(([u,v],i)=>{
  const [s,t]=poly[(i+1)%poly.length],dx=s-u,dy=t-v;
  if(hypot(u-x,v)>r+hypot(dx,dy))return [];
  return [[u,v,dx,dy]]
 });
 const nearB=edges(B,offset,a.r);
 const nearA=internal?edges(A,offset,a.r):edges(A,0,b.r);
 let crossings=0;
 for(const [x,y,u,w] of nearA){
  for(const [p,r,h,k] of nearB){
   const d=u*k-w*h;
   if(abs(d)<1e-14)continue;
   const s=((p-x)*k-(r-y)*h)/d,t=((p-x)*w-(r-y)*u)/d;
   if(s>1e-8&&s<1-1e-8&&t>1e-8&&t<1-1e-8)crossings++
  }
 }
 return crossings
}
