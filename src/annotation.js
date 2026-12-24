import {feature} from './features.js';

// This canvas sits above the drawing and the WebGL view, outside the CAD scene.
export function annotate(canvas,label,model,v,cam,project,palette,W,H){
 const key=cam.key;
 if(!model||!key){
  label.hidden=canvas.hidden=true;
  label.removeAttribute('data-key');return
 }
 const {title,value,items}=feature(model,v,key,cam.inch,cam.mode===3);
 label.hidden=canvas.hidden=!items.length;
 if(!items.length)return;
 label.dataset.key=key;
 if(label.firstChild?.textContent!==title||label.lastChild?.textContent!==value){
  const heading=document.createElement('span'),reading=document.createElement('span');
  heading.textContent=title;reading.textContent=value;
  label.replaceChildren(heading,reading)
 }
 const c=canvas.getContext('2d'),ink=palette.accent;
 c.clearRect(0,0,W,H);
 c.lineJoin='round';c.lineCap='round';
 let anchor,best=-Infinity;
 function stroke(w,dash=false){
  c.setLineDash(dash?[6,4]:[]);
  c.strokeStyle=palette.shadow;c.lineWidth=w+2;c.stroke();
  c.strokeStyle=ink;c.lineWidth=w;c.stroke();c.setLineDash([])
 }
 function dot(x,y,r=3){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=ink;c.fill();
  c.strokeStyle=palette.shadow;c.lineWidth=1;c.stroke()
 }
 for(const item of items){
  const {points,g,dim,profile,inner}=item;
  const pts=points.map(p=>project(g,p,profile,inner));
  c.beginPath();
  let gap=false,partial=false;
  for(const [x,y,removed] of pts){
   if(removed&&!dim){gap=partial=true;continue}
   if(gap)c.moveTo(x,y);else c.lineTo(x,y);
   gap=false;
   const visible=x>=4&&x<W-4&&y>65&&y<H-75;
   const score=(visible?1e5:0)+(dim?1e4:0)+x*.33-y*.47-Math.abs(x-W*.5)*.15;
   if(score>best){anchor=[x,y];best=score}
  }
  if(profile&&!partial)c.closePath();
  if(item.fill&&!partial&&g.kind!=='ring'){
   c.save();c.globalAlpha=.15;c.fillStyle=ink;c.fill();c.restore()
  }
  stroke(dim?1.4:2,item.dash);
  if(dim||pts.length===1)for(const [x,y,removed] of pts)if(!removed||dim)dot(x,y)
 }
 if(!anchor){
  label.style.transform='translate(18px,85px)';
  return
 }
 const [x,y]=anchor,w=label.offsetWidth,h=label.offsetHeight;
 // Prefer the free margin on the side nearest the selected contour.
 const right=x+w+120<W&&(x>=W*.42||x-w-120<0);
 const clamp=(a,b,x)=>Math.max(a,Math.min(b,x));
 const left=clamp(8,W-w-8,right?x+110:x-w-110);
 const top=clamp(cam.cut&&cam.mode===3?124:76,H-h-74,y>H*.38?y-h-65:y+46);
 label.style.transform='translate('+Math.round(left)+'px,'+Math.round(top)+'px)';
 const edge=right?left:left+w;
 c.beginPath();c.moveTo(x,y);c.lineTo(edge+(right?-18:18),top+h/2);c.lineTo(edge,top+h/2);
 stroke(1.3);dot(x,y,3.6)
}
