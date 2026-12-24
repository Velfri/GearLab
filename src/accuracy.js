// Approximate a parameterised span. Sample seven interior points per chord,
// bisect when the measured deviation approaches the requested tolerance.
// This is a numerical check of the defined profile, not a manufacturing tolerance.
export function curve(fn,n,q,map=p=>p){
 if(!q)return Array.from({length:n},(_,i)=>fn(i/n));
 const out=[];
 function visit(a,b,p,r,depth){
  const u=map(p),w=map(r),v=w.map((x,i)=>x-u[i]);
  const len=v.reduce((s,x)=>s+x*x,0);
  let error=0,mid;
  for(let i=1;i<8;i++){
   let sample=fn(a+(b-a)*i/8);
   if(i===4)mid=sample;
   const d=map(sample).map((x,j)=>x-u[j]);
   const t=len?Math.min(1,Math.max(0,d.reduce((s,x,j)=>s+x*v[j],0)/len)):0;
   error=Math.max(error,Math.hypot(...d.map((x,j)=>x-t*v[j])))
  }
  if(error>q.target*.9){
   if(depth>=18)throw Error('Не вдалося досягти заданої похибки STEP.');
   const m=(a+b)/2;
   visit(a,m,p,mid,depth+1);visit(m,b,mid,r,depth+1)
  }else{
   q.measured=Math.max(q.measured,error);out.push(p)
  }
 }
 for(let i=0;i<n;i++)visit(i/n,(i+1)/n,fn(i/n),fn((i+1)/n),0);
 return out
}
export function quality(target){
 if(!Number.isFinite(target)||target<.0001||target>.1)throw Error('Неприпустима похибка STEP.');
 return {target,measured:0}
}
