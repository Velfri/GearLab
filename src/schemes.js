// Small dimensioned projections use the same millimetre values as the model.
// The drawings are schematic: for small fits the two contours coincide.
import {bearingSeat} from './bearings.js';
const svg=(label,body,h=114)=>`<svg class="scheme" role="img" aria-label="${label}" viewBox="0 0 290 ${h}">${body}</svg>`;
const path=(d,style='')=>`<path d="${d}" ${style}/>`;
const axis=d=>path(d,'class="axis"');
const circle=(x,y,r,style='')=>`<circle cx="${x}" cy="${y}" r="${r}" ${style}/>`;
const text=(x,y,s)=>`<text x="${x}" y="${y}">${s}</text>`;
const link=(key,s)=>`<g data-for="${key}">${s}</g>`;
function size(x,X,y,from,label){
 const mid=(x+X)/2,l=Math.min(5,(X-x)/3);
 return path(`M${x} ${from}V${y+4}M${X} ${from}V${y+4}M${x} ${y}H${X}`)+
 path(`M${x} ${y}l${l} -2v4ZM${X} ${y}l-${l} -2v4Z`,'fill="currentColor"')+text(mid,y+4,label)
}
const body='class="metal"';
export function seatScheme(v,mm){
 const s=bearingSeat(v),{d,D,B}=s,k=Math.min(93/D,73/B),r=D*k/2,i=d*k/2,b=B*k/2;
 let view=axis('M17 53H133M75 1V105M147 53H275');
 view+=link('bearingOD',circle(75,53,r)+path(`M${75-r} 53h${2*r}`)+text(75,121,'D '+mm(D)));
 view+=link('bearingID',circle(75,53,i,body)+path(`M75 ${53-i}v${2*i}`)+text(75,36,'d '+mm(d)));
 for(const side of [-1,1]){
  const inner=53+side*i,outer=53+side*r;
  view+=link('bearingWidth',path(`M${211-b} ${inner}H${211+b}V${outer}H${211-b}Z`,body))
 }
 view+=link('bearingWidth',size(211-b,211+b,114,53+r,'B '+mm(B)));
 return svg('Габарити підшипника',view,132)
}
export function pinScheme(v,mm){
 const hole=v.od+2*(v.e+v.j),k=74/hole,c=60+v.e*k;
 return svg('Палець та отвір диска',
  link('od',circle(c,48,v.od*k/2,body)+path('M'+c+' 48L135 21H277')+text(207,16,'Ø '+mm(v.od)))+
  link('j',circle(60,48,37)+path('M34 75L133 91H277')+text(207,86,'Ø '+mm(hole)))+
  axis('M11 48H113M60 3V93')+link('e',path(`M60 48H${c}l4 -4m-4 4l4 4M${c} 48L139 56H277`)+text(207,51,'e '+mm(v.e))),103)
}
export function centerScheme(v,m,mm){
 const planetary=v.type===0,a=m.parts[planetary?1:0],b=m.parts[planetary?2:1],L=m.dist;
 const A=a.pitch||a.r,B=b.pitch||b.r,k=Math.min(260/(A+B+L),44/Math.max(A,B));
 const x=145+(A-B-L)*k/2,y=x+L*k;
 const wheel=(g,X,r,key)=>link(key,circle(X,49,r*k,body)+circle(X,49,2.2,'fill="currentColor"')+
  (g.holes[0]?.r?circle(X,49,g.holes[0].r*k):''));
 const keys=planetary?['s','p']:v.type===10?['d1','d2']:['dr','dr2'];
 const span=v.type===10?[-1,1].map(sign=>{
  const nx=Math.cos(m.loop.angle),ny=sign*Math.sin(m.loop.angle);
  return path('M'+(x+A*k*nx)+' '+(49+A*k*ny)+'L'+(y+B*k*nx)+' '+(49+B*k*ny))
 }).join(''):'';
 return svg('Міжосьова відстань',wheel(a,x,A,keys[0])+wheel(b,y,B,keys[1])+span+axis('M7 49H283')+
  link(v.type>=10?'dist':'m',size(x,y,107,49,'a '+mm(L))),120)
}
export function rimScheme(v,m,mm){
 const g=m.parts[0],k=46/g.r,r=46-v.w*k,holes=g.holes.slice(1);
 return svg('Обід вінця',link('w',circle(63,51,46,body)+circle(63,51,r,'fill="var(--panel)"')+
  path('M'+(63+(46+r)*.36)+' '+(51-(46+r)*.35)+'L143 28H277')+text(210,23,'w '+mm(v.w)))+
  axis('M8 51H119M63 0V102')+link('bolts',holes.map(h=>circle(63+h.x*k,51+h.y*k,h.r*k,'fill="var(--panel)"')).join(''))+
  (holes.length?link('boltD',path('M'+(63+holes[0].x*k)+' 51L146 80H277')+text(210,75,v.bolts+' × Ø '+mm(v.boltD))):text(207,74,'Ø '+mm(g.r*2))),105)
}
export function widthScheme(v,m,mm){
 const g=m.parts.find(p=>p.pitch&&p.kind!=='ring'&&p.id!=='worm')||m.parts[0];
 const k=Math.min(210/g.h,39/g.r),a=g.h*k/2,b=g.r*k,hole=(g.holes.find(o=>o.r&&!o.x&&!o.y)?.r||0)*k;
 const x=145-a,y=145+a;
 let s=axis('M10 45H280');
 for(const i of [-1,1])s+=path(`M${x} ${45+i*hole}H${y}V${45+i*b}H${x}Z`,body);
 if(g.twist&&v.form){
  const gap=v.form===2?k*v.gap/2:0;
  const slope=Math.tan(v.beta*Math.PI/180)*v.hand;
  s+=`<clipPath id="faceWindow"><rect x="${x}" y="${45-b}" width="${2*a}" height="${2*b}"/></clipPath><g clip-path="url(#faceWindow)">`;
  for(let p=-150;p<250;p+=10){
   const dy=slope*(a-gap);
   s+=link('beta',path(v.form>=2?`M${x} ${p+dy}L${145-gap} ${p}M${145+gap} ${p}L${y} ${p+dy}`:`M${x} ${p-dy}L${y} ${p+dy}`,'opacity=".64"'))
  }
  if(gap)s+=link('gap',path(`M${145-gap} 0h${gap*2}v90h-${gap*2}Z`,'fill="var(--panel)"'));
  s+='</g>'
 }
 return svg('Осьовий розмір',s+link('h',size(x,y,99,45+b,'h '+mm(g.h))),112)
}
