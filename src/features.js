import {section,tau} from './model.js';
import {bearingSeat} from './bearings.js';
import {roleOf,roleText,roleCode,members,waveIds} from './roles.js';
import {defs,caption,forms} from './config.js';
import {tr,locale} from './i18n.js';

// Features are expressed in each part's local drawing coordinates. Keep
// measurements separate from rendering so the exporter never sees guides.
export function feature(model,v,key,inch=false,three=false){
 const all=model.parts,type=v.type,seat=bearingSeat(v);
 const find=id=>all.find(g=>g.id===id),kind=k=>all.filter(g=>g.kind===k);
 const discs=kind('disc'),ring=find('ring'),shaft=find('input'),planets=all.filter(g=>g.id.startsWith('planet-'));
 const primary=[find('sun'),discs[0],shaft,shaft,find('wave'),find('pinion'),shaft,find('worm'),find('pinion'),find('gear'),shaft,shaft][type];
 const secondary=[planets[0],null,find('wheel'),find('wheel'),null,ring,find('output'),find('wheel'),null,null,find('output'),find('output')][type];
 const items=[];
 const number=n=>n.toLocaleString(locale(),{maximumFractionDigits:inch?5:4,useGrouping:false});
 const mm=n=>number(n/(inch?25.4:1))+(inch?' in':' '+tr('мм'));
 let title=defs[key]?caption(key,v):'',u=defs[key]?.[4],value=u==='мм'?mm(v[key]):defs[key]?number(v[key])+(u?' '+tr(u):''):'';
 const point=(x=0,y=0,z)=>[x,y,z];
 function line(g,points,dash=false,dim=false){
  if(g&&points.length)items.push({g,points,dash,dim})
 }
 function circle(g,r,x=0,y=0,z,dash=false,measure=false){
  if(!g)return;
  if(!r){line(g,[point(x,y,z)]);return}
  const pts=Array.from({length:97},(_,i)=>point(x+r*Math.cos(tau*i/96),y+r*Math.sin(tau*i/96),z));
  line(g,pts,dash);
  if(measure)line(g,[pts[48],pts[0]],false,true)
 }
 function trace(g,sh,fill=false){
  if(!g||!sh)return;
  const profile=section(g,sh);
  if(profile.r)circle(g,profile.r,profile.x,profile.y);
  else items.push({g,points:profile,profile:true,fill,inner:sh!==g.outer})
 }
 function body(g){
  if(g)trace(g,g.kind==='ring'?g.holes[0]:g.outer,true)
 }
 function bore(g,d,show=true){
  if(g)circle(g,d/2,0,0,undefined,false,show)
 }
 function axial(g,n,offset=g.r*.72,center=0,x=0){
  if(!three){circle(g,offset,x,0,undefined,true);return}
  const low=center-n/2,high=center+n/2;
  circle(g,offset,x,0,low,true);circle(g,offset,x,0,high);
  line(g,[point(x+offset,0,low),point(x+offset,0,high)],false,true)
 }
 const bores={b:[primary],b2:type===0?planets:[secondary],b3:[find('pinion')],b4:[find('output')],bore:[find('carrier')],rb:kind('roller'),pb:kind('pin')};
 const teeth={s:[primary],p:planets,n:planets,dr:[primary],dr2:[secondary],dr3:[find('pinion')],dr4:[find('output')],wz:[find('flex')],ring:[ring],teeth:[find('rack')],starts:[primary]};
 function outline(g){
  if(!g)return;
  trace(g,g.outer);
  for(const hole of g.holes)trace(g,hole);
  if(g.stations)g.journals.forEach((j,i)=>circle(g,j.r,j.x,0,discs[i].cz+discs[i].h/2))
 }
 if(key.startsWith('part:')){
  const g=find(key.slice(5));
  if(g){
   title=g.name;
   const code=roleOf(g,v);
   const label=type===0&&g.id.startsWith('planet-')?'Сателіт':roleText(code)||'Проміжна ланка';
   value=tr(label)+(g.z?' · Z = '+g.z:g.outer.r?' · Ø '+mm(g.outer.r*2):'');
   outline(g)
  }
 }else if(bores[key]){
  bores[key].forEach((g,i)=>bore(g,v[key],!i));
 }else if(teeth[key]){
  teeth[key].forEach(body);
  if(key==='ring'){title='Зубці вінця';value='Z = '+ring.z}
  if(key==='wz')value+=' · '+tr('Вінець')+' '+ring.z;
 }else if(['bearingID','journalGap','fitJournal','bearingOD','seatGap','fitBore','bearingWidth'].includes(key)&&seat){
  const targets=all.filter(seat.match),inside=['bearingID','journalGap','fitJournal'].includes(key);
  if(key==='bearingWidth'){
   targets.forEach(g=>axial(g,seat.B,seat.bore/2));
   value+=' · h '+mm(v.h)
  }else if(inside){
   title=type===1?'Ø шийки':'Ø вала';
   if(key==='bearingID')title+=' · d '+mm(seat.d);
   value=mm(seat.journal)+' · Δd '+mm(v.journalGap);
   const plate=find('carrier');
   if(plate){
    for(const sh of plate.holes.slice(-v.n))circle(plate,sh.r,sh.x,sh.y)
   }
   for(const [i,g] of targets.entries()){
    if(type===1){
     const j=shaft.journals[i];
     circle(shaft,j.r,j.x,0,g.cz+g.h/2,false,i===0)
    }else circle(g,seat.journal/2,0,0,undefined,true,i===0)
   }
  }else{
   targets.forEach((g,i)=>bore(g,seat.bore,!i));
   title='Посадковий отвір';
   if(key==='bearingOD')title+=' · D '+mm(seat.D);
   value=mm(seat.bore)+' · ΔD '+mm(v.seatGap)
  }
 }else switch(key){
  case 'wRing':title='Зубці вінця';value='Z = '+ring.z;body(ring);break;
  case 'role0':case 'role1':case 'role2':{
   const index=Number(key.slice(-1));
   title=members(v)[index];value=tr(roleText(roleCode(v,index)));
   if(type===4)outline(find(waveIds[index]));
   else if(index===1){
    if(find('carrier'))outline(find('carrier'));
    else{
     circle(primary,model.dist,0,0,undefined,true);
     planets.forEach(g=>circle(g,g.holes[0]?.r||g.r*.13))
    }
   }else outline(index?ring:primary);
   break
  }
  case 'discs':title='Циклоїдальні диски';value=v.discs===2?'2 · 180°':'1';discs.forEach(body);break;
  case 'plate':title='Водило';value=tr(v.plate?'З пластиною':'Без пластини');
   if(v.plate)body(find('carrier'));else planets.forEach(g=>bore(g,g.holes[0]?.r*2||0));break;
  case 'align':title='Положення збірки';value=tr(['По центру','Робочий бік','Зворотний'][v.align]);all.filter(g=>g.z).forEach(body);break;
  case 'form':title='Форма зубців';value=tr(forms[v.form]);all.filter(g=>g.z).forEach(body);break;
  case 'hand':title=type===7?'Напрям черв’яка':type===0?'Напрям сонця':'Напрям шестерні';value=tr(v.hand===1?'Правий':'Лівий');body(primary);break;
  case 'shaftD':case 'shaftEnd':
   if(shaft){
    if(key==='shaftD')bore(shaft,v.shaftD);
    else for(const sign of [-1,1])axial(shaft,v.shaftEnd,v.shaftD/2,sign*(shaft.h-v.shaftEnd)/2)
   }else line(primary,[point()]);
   break;
  case 'shaftGap':case 'e':
   discs.forEach((g,i)=>{
    if(key==='e')line(g,[point(),point(-g.x*Math.cos(g.rot)-g.y*Math.sin(g.rot),g.x*Math.sin(g.rot)-g.y*Math.cos(g.rot))],false,true);
    circle(g,(seat?.bore??v.b)/2,0,0,undefined,true);
    if(shaft)circle(shaft,shaft.journals[i].r,shaft.journals[i].x,0,g.cz+g.h/2)
   });
   if(key==='shaftGap'&&shaft)value+=' · Ø '+mm(shaft.journals[0].r*2);
   break;
  case 'pins':case 'pd':case 'pcd':case 'outs':case 'od':case 'op':{
   const pins=['outs','od','op'].includes(key),group=kind(pins?'pin':'roller');
   if(key==='pcd'||key==='op'){
     items.push({points:Array.from({length:121},(_,i)=>[v[key]/2*Math.cos(tau*i/120),v[key]/2*Math.sin(tau*i/120),group[0].h/2]),dash:true});
    group.forEach(g=>line(g,[point()]))
   }else group.forEach((g,i)=>bore(g,g.r*2,!i));
   if(pins&&key!=='op')for(const g of discs)g.holes.slice(0,v.outs).forEach(h=>circle(g,h.r,h.x,h.y,undefined,true));
   break
  }
  case 'w':
   circle(ring,ring.r);circle(ring,ring.r-v.w,0,0,undefined,true);
   line(ring,[point(ring.r-v.w),point(ring.r)],false,true);break;
  case 'bolts':case 'boltD':
   circle(ring,ring.r-v.w/2,0,0,undefined,true);
   ring.holes.slice(1).forEach((h,i)=>circle(ring,h.r,h.x,h.y,undefined,false,!i));break;
  case 'd1':case 'd2':bore(key==='d1'?primary:secondary,v[key]);break;
  case 'dist':
   items.push({points:[[primary.x,primary.y,primary.h/2],[secondary.x,secondary.y,secondary.h/2]],dim:true});break;
  case 'chain':case 'roll':{
   const loop=model.loop;
   const pts=[0,1].map(i=>[...loop.at(loop.travel()+i,0).slice(0,2),primary.h/2]);
   items.push({points:pts,dim:true});
   for(const [x,y,z] of pts)items.push({points:Array.from({length:65},(_,i)=>[x+v.roll/2*Math.cos(tau*i/64),y+v.roll/2*Math.sin(tau*i/64),z])});
   break
  }
  case 'wall':case 'defl':case 'clear':
   if(key!=='wall')body(find('wave'));
   trace(find('flex'),find('flex').holes[0]);if(key!=='clear')body(find('flex'));break;
  case 'q':circle(primary,primary.pitch);value+=' · Ø '+mm(primary.pitch*2);break;
  case 'depth':{
   const rack=find('rack'),[x,y]=rack.outer.at(-1);
   line(rack,[point(x,y),point(x,y-v.depth)],false,true);line(rack,rack.outer.slice(-2));break
  }
  case 'th':case 'h':case 'gap':case 'len':{
   const g=key==='th'?find('carrier'):type===7&&key!=='len'?secondary:primary;
   if(key==='h'&&type===6){
    const b=g.bevel;
    line(g,[point(b.root*b.k,0,-g.h/2),point(b.root,0,g.h/2-b.back)],false,true);body(g)
   }else{
    if(!three)body(g);
    axial(g,v[key],key==='gap'?g.groove:g.pitch||g.r)
   }
   break
  }
  case 'sep':{
   const a=type===0?find('carrier'):type===1?discs[1]:find('pinion');
   if(a){
    if(!three)body(a);
    axial(a,v.sep,a.r*.78,-(a.h+v.sep)/2)
   }break
  }
  case 'x':case 'y':
   items.push({points:[[0,0,0],[key==='x'?v.x:0,key==='y'?-v.y:0,0]],dim:true});break;
  case 'rpm':all.filter(g=>roleOf(g,v)==='in').forEach(body);break;
  case 'j':
   if(type===1){
    for(const g of discs){body(g);g.holes.slice(0,v.outs).forEach(h=>circle(g,h.r,h.x,h.y))}
    value+=' · Ø '+mm(v.od+2*(v.e+v.j));break
   }
   for(const g of all.filter(g=>g.z))body(g);
   break;
  case 'root':
   for(const g of all.filter(g=>g.pitch))circle(g,g.pitch+(g.kind==='ring'?1:-1)*v.m*(1+v.root),0,0,undefined,true);
   value+=' · '+mm(v.root*v.m);break;
  case 'm':
   for(const g of all.filter(g=>g.pitch))circle(g,g.pitch,0,0,undefined,true);
   if(primary.pitch)value+=' · Ø '+mm(primary.pitch*2);
   break;
  case 'beta':
   for(const g of all.filter(g=>g.twist)){
    body(g);
    if(three)for(const angle of [0,Math.PI/2,Math.PI]){
     const points=Array.from({length:49},(_,i)=>{
      const z=(i/48-.5)*g.h,t=angle-g.twist*(g.form>=2?Math.abs(z)-(g.form===2?g.gap/2:0):z);
      return [g.pitch*Math.cos(t),g.pitch*Math.sin(t),z]
     });
     line(g,points,true)
    }
   }
   break;
  case 'a':
   for(const g of all.filter(g=>g.z&&g.kind!=='rack')){
    body(g);
    if(g.pitch&&!g.bevel&&g.id!=='worm'){
     const angle=Math.atan(Math.tan(v.a*Math.PI/180)/(v.form?Math.cos(v.beta*Math.PI/180):1));
     circle(g,g.pitch*Math.cos(angle),0,0,undefined,true)
    }
   }
   break;
 }
 return {title:tr(title),value,items}
}
