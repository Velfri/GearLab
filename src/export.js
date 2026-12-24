import {CadDocument,ACadVersion,Circle,XYZ,XY,LwPolyline,LwPolylineVertex,Layer,DwgWriter,DxfWriter} from '@node-projects/acad-ts';

import {transform,section} from './model.js';
const f=x=>+x.toFixed(6);
// In an end view the shaft and journals are solid, concentric or
// offset lands. None of the inner outlines represents a through hole.
const contoursOf=g=>g.journals?[...g.journals,g.outer]:[g.outer,...g.holes];
function bounds(gs){
 let x=Math.min(...gs.map(g=>g.x-g.r)),y=Math.min(...gs.map(g=>g.y-g.r));
 return [x,y,Math.max(...gs.map(g=>g.x+g.r))-x,Math.max(...gs.map(g=>g.y+g.r))-y];
}
export function cad(gs,dwg){
 let doc=new CadDocument();
 doc.header.version=ACadVersion.AC1015;
 doc.header.insUnits=4;doc.header.measurementUnits=1;
 let [x,y,w,h]=bounds(gs);
 doc.header.modelSpaceExtMin=new XYZ(x,-y-h,0);
 doc.header.modelSpaceExtMax=new XYZ(x+w,-y,0);
 let vp=doc.vPorts?.get?.('*Active')||doc.vPorts?.get?.('*ACTIVE');
 if(vp){vp.center=new XY(x+w/2,-y-h/2);vp.viewHeight=Math.max(w,h)*1.1}
 for(let g of gs){
  let layer=new Layer(g.id.toUpperCase());
  doc.layers.add(layer);
  for(let base of contoursOf(g)){let sh=section(g,base);
   let ent;
   if(sh.r){
     let [cx,cy]=transform(g,sh.x,sh.y);
     ent=new Circle(new XYZ(cx,-cy,0),sh.r);
   }else{
     ent=new LwPolyline(sh.map(([u,v])=>{let [cx,cy]=transform(g,u,v);return new LwPolylineVertex(new XY(cx,-cy))}));
     ent.isClosed=true;
   }
   ent.layer=layer;
   doc.modelSpace.entities.add(ent);
  }
 }
 if(dwg)return DwgWriter.writeToBuffer(doc);
 let chunks=[];DxfWriter.writeToStream({write:c=>chunks.push(c)},doc);
 return chunks.join('');
}
export function svg(gs,filled=false){
 const [x,y,w,h]=bounds(gs);
 if(filled){
  let out='<svg xmlns="http://www.w3.org/2000/svg" width="'+f(w)+'mm" height="'+f(h)+'mm" viewBox="0 0 '+f(w)+' '+f(h)+'">\n';
  for(let g of gs){
   const contours=contoursOf(g).map((base,i)=>{
    const sh=section(g,base);
    if(sh.r){
     const [cx,cy]=transform(g,sh.x,sh.y),r=f(sh.r),Y=f(cy-y);
     const arc='A'+r+' '+r+' 0 0 '+(i&&!g.journals?0:1)+' ';
     return 'M'+f(cx-x+r)+' '+Y+arc+f(cx-x-r)+' '+Y+arc+f(cx-x+r)+' '+Y+'Z'
    }
    const pts=sh.map(q=>transform(g,...q));
    let area=0;
    pts.forEach(([u,v],j)=>{const [a,b]=pts[(j+1)%pts.length];area+=u*b-a*v});
    if((area<0)===(i===0))pts.reverse();
    return 'M'+pts.map(([u,v])=>f(u-x)+' '+f(v-y)).join('L')+'Z'
   });
   const rule=g.journals?'nonzero':'evenodd';
   out+='<path id="'+g.id+'" fill="#111111" stroke="none" fill-rule="'+rule+'" d="'+contours.join(' ')+'"/>\n'
  }
  return out+'</svg>'
 }
 let out='<svg xmlns="http://www.w3.org/2000/svg" width="'+f(w+2)+'mm" height="'+f(h+2)+'mm" viewBox="'+[x-1,y-1,w+2,h+2].map(f).join(' ')+'" stroke="#121820" stroke-width="0.1" fill="none">\n';
 for(let g of gs){
  out+='<g id="'+g.id+'">\n';
  for(let base of contoursOf(g)){let sh=section(g,base);
   if(sh.r){
    let [cx,cy]=transform(g,sh.x,sh.y);
    out+='<circle cx="'+f(cx)+'" cy="'+f(cy)+'" r="'+f(sh.r)+'"/>\n';
   }else out+='<path d="M'+sh.map(q=>transform(g,...q).map(f).join(' ')).join('L')+'Z"/>\n';
  }
  out+='</g>\n';
 }
 return out+'</svg>';
}
