// Coordinates follow the 2D view (+Y down). Travel is in pitches for a
// chain, millimetres for a belt. One turn advances exactly z rollers.
const {PI,acos,cos,sin,sqrt,ceil,min,max}=Math,tau=2*PI;
export function loopDrive(a,b,d,v){
 const chain=v.type===11,p=chain?v.chain:1,ra=a.pitch,rb=b.pitch;
 const angle=acos((ra-rb)/d),nx=cos(angle),ny=sin(angle);
 const da=chain?tau/a.z:1/ra,db=chain?tau/b.z:1/rb;
 const run=sqrt(d*d-(ra-rb)**2),straightWrap=(tau-2*angle)/da;
 const total=straightWrap+2*run/p+2*angle/db;
 // Find a circular return span tangent to BOTH sprockets. Its curvature
 // changes the two wrap angles as well as the free span length.
 const length=chain?2*ceil(total/2):total;
 let angleA=angle,angleB=angle,radius=0;
 if(chain&&length-total>1e-8){
  let lo=0,hi=2/(d+ra+rb);
  for(let i=0;i<44;i++){
   const curvature=(lo+hi)/2;
   radius=1/curvature;
   const diff=(ra-rb)*(2*radius-ra-rb);
   angleA=acos(max(-1,(diff-d*d)/(2*d*(radius-ra))));
   angleB=acos(min(1,(diff+d*d)/(2*d*(radius-rb))));
   const turns=(tau-angle-angleA)/da+(angle+angleB)/db;
   if(turns+(run+radius*(angleA-angleB))/p<length)lo=curvature;
   else hi=curvature
  }
 }
 const first=(tau-angle-angleA)/da,startB=first+run/p,back=startB+(angle+angleB)/db;
 function at(s,offset=0){
  s=((s%length)+length)%length;
  if(s<first||s>=startB&&s<back){
   const left=s<first,g=left?a:b,t=left?angleA+s*da:-angle+(s-startB)*db;
   return [g.x+(g.pitch+offset)*cos(t),(g.pitch+offset)*sin(t),t+PI/2]
  }
  if(s<startB)return [a.x+(ra+offset)*nx+(s-first)*p*ny,-(ra+offset)*ny+(s-first)*p*nx,angle-PI/2];
  const u=(s-back)/(length-back);
  if(radius){
   const t=angleB+(angleA-angleB)*u;
   return [b.x+(rb-radius)*cos(angleB)+radius*cos(t),
    (rb-radius)*sin(angleB)+radius*sin(t),t+PI/2]
  }
  return [b.x+(rb+offset)*nx-u*run*ny,(rb+offset)*ny+u*run*nx,angle+PI/2]

 }
 const travel=()=> (a.rot-angleA)/da;
 const pose=t=>{
  a.rot=t;
  b.rot=chain?-angle+(travel()-startB)*db:t*ra/rb
 };
 const width=chain?v.roll:min(2.5,ra*.14,rb*.14);
 return {angle,length,width,at,travel,pose}
}
