const {PI,sin,cos,abs,hypot,min,max,atan2}=Math,tau=2*PI;
// The two limits describe free motion with a stationary input, at the
// reference position. Stop if no first contact is found within half a pitch.
function freedom(gap,limit){
 let initial=gap(0);
 if(initial< -1e-6)return {initial};
 let range=0;
 for(const sign of [-1,1]){
  let lo=0,hi=limit;
  if(gap(hi*sign)>=0)return {initial};
  for(let i=0;i<21;i++){
   let mid=(lo+hi)/2;
   if(gap(mid*sign)>0)lo=mid;else hi=mid
  }
  range+=lo
 }
 return {initial,range:range*180/PI}
}
function discPlay(v,model){
 let R=v.pcd/2,r=v.pd/2,D=v.op/2;
 let rows=[];
 for(let d=0;d<v.discs;d++){
  const points=model.parts[d].outer;
  for(let k=0;k<v.pins;k++){
   const a=tau*k/v.pins;
   let x=R*cos(a)-(d?-1:1)*v.e,y=R*sin(a);
   const len=hypot(x,y);
   // Skip remote segments which cannot enter the roller's swept region.
   const near=r+len*PI/(v.pins-1)+1;
   const edges=[];
   for(let j=0;j<points.length;j++){
    const [u,w]=points[j],[p,q]=points[(j+1)%points.length];
    if(abs(u-x)>near+abs(p-u)||abs(w-y)>near+abs(q-w))continue;
    edges.push([u,w,p-u,q-w,1/((p-u)**2+(q-w)**2)])
   }
   rows.push({x,y,edges})
  }
 }
 let disc=freedom(t=>{
  let best=Infinity,c=cos(t),s=sin(t);
  for(let {x,y,edges} of rows){
    const a=x*c+y*s,b=y*c-x*s;
    for(let edge of edges){
     let u=a-edge[0],w=b-edge[1],dx=edge[2],dy=edge[3],f=min(1,max(0,(dx*u+dy*w)*edge[4]));
     best=min(best,(u-f*dx)**2+(w-f*dy)**2)
    }
    if(best<r*r)return Math.sqrt(best)-r
  }
  return Math.sqrt(best)-r
 },PI/(v.pins-1));
 let pins=freedom(t=>{
   let worst=0;
   for(let k=0;k<v.outs;k++){
     let a=tau*k/v.outs;
     for(let i=0;i<v.discs;i++)worst=max(worst,hypot(D*(cos(a+t)-cos(a))-(i?-1:1)*v.e,D*(sin(a+t)-sin(a))))
   }
   return v.e+v.j-worst
 },PI/v.outs);
 return {disc,pins}
}
function wavePlay(v,model){
 const z=v.wz,r=v.m*z/2,D=v.defl,ring=model.parts[0].holes[0],teeth=model.parts[1].outer;
 // Probe only the output. With the flexspline locked, transform the
 // stationary deformed profile to the rotated ring's frame.
 const out=3-v.input-v.fixed;
 const ext=teeth.map(([x,y])=>hypot(x,y));
 function radial(poly,a,i){
  const [x,y]=poly[i%poly.length],[u,w]=poly[(i+1)%poly.length];
  return (x*w-u*y)/(cos(a)*(w-y)-sin(a)*(u-x))
 }
 return freedom(t=>{
  const ps=[],angles=[];
  let gap=Infinity;
  for(let i=0;i<ext.length;i++){
   const a=i*tau/ext.length+(out===1?t:0),u=2*(a-(out===0?t:0));
   const b=a-D*sin(u)/(2*r)-(out===2?t:0),R=ext[i]+D*cos(u);
   ps.push([R*cos(b),R*sin(b)]);angles.push(b);
   let j=Math.floor(((b+tau)%tau)*ring.length/tau);
   gap=min(gap,radial(ring,b,j)-R)
  }
  angles.push(angles[0]+tau);
  for(let i=0;i<ring.length;i++){
   let a=i*tau/ring.length;
   if(a<angles[0])a+=tau;
   if(a>=angles[ext.length])a-=tau;
   let lo=0,hi=ext.length;
   while(hi-lo>1){let q=(lo+hi)>>1;if(angles[q]>a)hi=q;else lo=q}
   gap=min(gap,hypot(...ring[i])-radial(ps,a,lo))
  }
  return gap
 },PI/[2,z,z+2][out])
}
export function special(v,m){
 if(v.type===1)return discPlay(v,m);
 if(v.type===4)return {wave:wavePlay(v,m)}
}
