import {seatScheme,pinScheme,centerScheme,widthScheme,rimScheme} from './schemes.js';
import {seats,migrateSeat,bearingSeat} from './bearings.js';
import {beforeExit,dependencyChange,draftStore} from './recovery.js';
import {initI18n,locale,tr} from './i18n.js';
import {roleOf,roleColors,members,output,migrateWave} from './roles.js';
import {canCheck} from './fit.js';
import {shaftDimensions} from './shaft.js';
import {special} from './special.js';
import {types,order,preset,defs,forms,fields,bores,caption,toothed} from './config.js';
import {tau,build,layout} from './model.js';
import {svg,cad} from './export.js';
import {stl,mf,triangleCount} from './solid.js';
import {stepProfiles,stepFile} from './step.js';
import {icon,tile} from './icons.js';
import {cam,resize,draw,mode3,pickPart} from './draw.js';
const $=id=>document.getElementById(id),all=(q,el=document)=>[...el.querySelectorAll(q)],click=(k,fn)=>$(k).onclick=fn;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),fmt=x=>Number(x.toFixed(3)).toLocaleString(locale(),{maximumFractionDigits:3,useGrouping:false});
const popup=$('popup'),modal=$('modal'),content=$('content'),aside=document.querySelector('aside');
let v=preset(0),model,undo=[],redo=[],time=0,running=false,then=0,toastTimer,activePop='',format='svg';
const project=()=>v.name||(v.type===9?'Окрема шестерня':types[v.type]+' редуктор');
for(let e of all('[data-i]')){e.insertAdjacentHTML('afterbegin',icon(e.dataset.i));if(e.title)e.setAttribute('aria-label',e.title)}
function toast(str){$('toast').textContent=str;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3200)}
function download(data,name,mime='application/octet-stream'){
 let a=document.createElement('a');a.download=project().replace(/[<>:"/\\|?*]/g,'_')+name;a.href=URL.createObjectURL(new Blob([data],{type:mime}));document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function record(){undo.push({...v});if(undo.length>80)undo.shift();redo=[]}
function history(stack,other){if(!stack.length)return;other.push({...v});v=stack.pop();time=0;refresh()}
function redraw(){if(model)model.pose(time);draw(model,v)}
function markScheme(){
 for(const g of all('.scheme [data-for]')){
  g.classList.toggle('active',cam.key===g.dataset.for);
  g.classList.toggle('editable',!!$('val_'+g.dataset.for))
 }
}
let tab=0,ready=false,dirty=false,baseline=JSON.stringify(v),lastModel,sourceKey;
const storage=name=>{try{return window[name]}catch{return null}};
const drafts=draftStore(location.pathname+location.hash,storage('localStorage'),storage('sessionStorage'));
function snapshot(params=v){
 const view=Object.fromEntries([...preferences,'theme','mode','cutAxis','cutPos'].map(k=>[k,cam[k]]));
 return {GearLab:2,params,view}
}
function persist(params=v){
 if(!ready)return;
 const changed=JSON.stringify(params)!==baseline;
 if(changed!==dirty){
  dirty=changed;
  if(dirty)addEventListener('beforeunload',beforeExit);
  else removeEventListener('beforeunload',beforeExit)
 }
 const ok=drafts.write({doc:snapshot(params),baseline,tab,dirty});
 const label=$('draftState');
 label.hidden=!dirty&&ok;
 label.textContent=!ok?'Немає автовідновлення':'Не збережено';
 label.title=ok?'Локальна копія в браузері. Щоб записати файл, натисніть «Зберегти .gl».':'Сховище браузера недоступне. Збережіть .gl.';
 document.title=(dirty?'● ':'')+project()+' · GearLab'
}
function explain(){
 const prev=sourceKey?undo.at(-1):lastModel;
 const change=dependencyChange(prev,v,sourceKey);
 const same=prev&&prev.type===v.type;
 let msg=change;
 if(same&&seats[v.type]&&(v.bearing||prev.bearing)){
  const a=bearingSeat(prev),b=bearingSeat(v),key=seats[v.type].key;
  const parts=[];
  const diff=(title,x,y,why)=>{
   if(x!==y)parts.push(title+' '+lengthText(x)+' → '+lengthText(y)+'. '+why)
  };
  diff('Посадковий отвір',a?.bore??prev[key],b?.bore??v[key],b?'Ø = D + ΔD.':'Відновлено ручний діаметр.');
  const original=p=>v.type===1?p.b-2*p.shaftGap:p.b2;
  if(a&&b||v.type<2)diff(v.type===1?'Ø шийки':'Ø вала',a?.journal??original(prev),b?.journal??original(v),b?'Ø = d − Δd.':'');
  if(a&&b)diff('Запас по ширині',a.reserve,b.reserve,'h − B.');
  if(parts.length)msg=parts.join(' ').trim()
 }
 if(msg||!same||lastModel?.bearing!==v.bearing||sourceKey&&!['j','root'].includes(sourceKey)){
  $('derived').hidden=!msg;$('derived').textContent=msg
 }
 lastModel={...v};sourceKey=null
}
const direct={fitBore:'seatGap',fitJournal:'journalGap'};
function fieldValue(k){
 if(k==='ring')return v.s+2*v.p;
 if(k==='fitBore')return bearingSeat(v).bore;
 if(k==='fitJournal')return bearingSeat(v).journal;
 return v[k]
}
function fieldDef(k){
 if(k==='fitBore'||k==='fitJournal'){
  const hole=k==='fitBore',nominal=hole?v.bearingOD:v.bearingID;
  return [hole?'Ø отвору':v.type===1?'Ø шийки':'Ø вала',Math.max(.001,nominal-5),nominal+5,.005,'мм']
 }
 return defs[k]
}
const isInch=k=>cam.inch&&fieldDef(k)[4]==='мм';
const lengthText=x=>(cam.inch?Number((x/25.4).toFixed(5)).toLocaleString(locale(),{maximumFractionDigits:5}):fmt(x))+(cam.inch?' in':' мм');
function step(k){
 if(k==='ring'||k==='wRing'){
  let n=k==='ring'?v.s+2*v.p:v.wz+2;
  if(k==='wRing')return '<div class="line">Зубці вінця<div tabindex="0" class="step read" id="wRing">'+n+'</div></div>';
  return '<div class="line"><label for="val_ring">Зубці вінця</label><div class="step" data-key="ring" title="Z вінця = Z сонця + 2 × Z сателіта. Змінює сателіт."><button data-d="-1" aria-label="Менший вінець">'+icon('minus')+'</button><input id="val_ring" type="number" step="2" value="'+n+'"><button data-d="1" aria-label="Більший вінець">'+icon('plus')+'</button></div></div>'
 }
 const [str,lo,hi,inc,u]=fieldDef(k),name=direct[k]?str:caption(k,v),unit=isInch(k)?'in':u,scale=isInch(k)?25.4:1;
 return '<div class="line"><label for="val_'+k+'">'+name+'</label><div class="step" data-key="'+k+'"><button data-d="-1" aria-label="Зменшити — '+name+'">'+icon('minus')+'</button><input id="val_'+k+'" type="number" inputmode="decimal" step="'+(scale===1?inc:.001)+'" min="'+lo/scale+'" max="'+hi/scale+'" value="'+(+(fieldValue(k)/scale).toFixed(5))+'">'+(unit?'<small>'+unit+'</small>':'')+'<button data-d="1" aria-label="Збільшити — '+name+'">'+icon('plus')+'</button></div></div>'
}
function selectFeature(key=''){
 if(cam.key===key)return;
 if(key&&!key.startsWith('part:')&&!$('val_'+key)&&!['discs','plate','form','hand','align','wRing','role0','role1','role2','pins','outs'].includes(key))key='';
 cam.key=key;
 for(const b of all('[data-member]'))b.classList.toggle('picked',key==='role'+b.dataset.member);
 for(const el of all('.line.selected'))el.classList.remove('selected');
 if(key)$('val_'+key)?.closest('.line')?.classList.add('selected');
 markScheme();
 redraw()
}
document.addEventListener('pointerdown',e=>{
 if(e.target.matches('#flat,#solid,[data-member]'))return;
 const field=e.target.closest('.line')?.querySelector('[data-key]');
 selectFeature(field?.dataset.key||e.target.closest('[data-for].editable')?.dataset.for||'')
},true);
document.addEventListener('focusin',e=>{
 const key=e.target.closest('[data-key]')?.dataset.key;
 if(key)selectFeature(key);
 if(e.target.id==='wRing')selectFeature('wRing')
});
document.addEventListener('focusout',e=>{
 if(e.target.closest('[data-key],[data-param],[data-role],[data-member],#wRing'))queueMicrotask(()=>{
  if(!document.activeElement.closest('[data-key],[data-param],[data-role],[data-member],#wRing'))selectFeature()
 })
});
aside.addEventListener('click',e=>{
 const k=e.target.closest('[data-for]')?.dataset.for;
 if(k){const input=$('val_'+k);input?.focus();input?.select()}
});
function stepEvents(parent){
 for(const el of all('.step[data-key]',parent)){
  const orig=el.dataset.key,ring=orig==='ring',k=ring?'p':direct[orig]||orig;
  const [,lo,hi,inc]=defs[k],input=el.querySelector('input'),scale=isInch(k)?25.4:1;
  const display=()=>input.value=+(fieldValue(orig)/scale).toFixed(5);
  let editing=false;
  function update(value,typing=false,drag=false){
   if(!Number.isFinite(value))return;
   let x=ring?(value-v.s)/2:orig==='fitBore'?value-v.bearingOD:orig==='fitJournal'?v.bearingID-value:value;
   x=+x.toFixed(5);
   if(typing&&(x<lo||x>hi||inc===1&&!Number.isInteger(x)||k==='wz'&&x%2)){
    input.setAttribute('aria-invalid','true');return
   }
   input.removeAttribute('aria-invalid');
   if(direct[orig]&&(x<lo||x>hi)){
    toast('Різниця перевищує 5 мм. Перевірте діаметри підшипника.');display();return
   }
   x=clamp(x,lo,hi);if(inc===1)x=Math.round(x);if(k==='wz')x=Math.round(x/2)*2;
   if(v[k]!==x){
    if(!editing)record();
    editing=typing||drag;sourceKey=orig;v[k]=x;
    for(const key of ['p','ring','seatGap','journalGap','fitBore','fitJournal']){
     const other=$('val_'+key);
     if(other&&other!==input){
      other.value=+(fieldValue(key)/(isInch(key)?25.4:1)).toFixed(5);
      if(direct[key]){
       const [,min,max]=fieldDef(key),unit=isInch(key)?25.4:1;other.min=min/unit;other.max=max/unit
      }
     }
    }
    if($('wRing'))$('wRing').textContent=v.wz+2;
    refresh(false)
   }
   if(!typing)display()
  }
  function syncBolts(){
   if(k==='bolts'&&!!$('val_boltD')!==!!v.bolts){panel();measurements();selectFeature()}
  }
  input.onpointerdown=e=>{
   if(e.button||document.activeElement===input)return;
   e.preventDefault();
   if(document.activeElement.matches('input'))document.activeElement.blur();
   input.focus({preventScroll:true});input.select();
   const x0=e.clientX,start=fieldValue(orig);let moved=false;
   const move=ev=>{
    const n=Math.trunc((ev.clientX-x0)/8);if(!n&&!moved)return;
    moved=true;update(start+n*(ev.shiftKey&&inc<1?inc/5:inc)*(ring?2:1),false,true)
   };
   const up=()=>{
    removeEventListener('pointermove',move);removeEventListener('pointerup',up);removeEventListener('pointercancel',up);
    editing=false;if(moved)syncBolts()
   };
   addEventListener('pointermove',move);addEventListener('pointerup',up);addEventListener('pointercancel',up)
  };
  input.oninput=()=>{if(input.value)update(+input.value*scale,true)};
  input.onblur=()=>{
   if(input.getAttribute('aria-invalid')){input.removeAttribute('aria-invalid');display();toast('Перевірте допустимий діапазон поля.')}
   else display();
   editing=false;persist();syncBolts()
  };
  input.onkeydown=e=>{if(['Enter','Escape'].includes(e.key)){e.preventDefault();input.blur()}};
  for(const btn of el.querySelectorAll('button'))btn.onclick=()=>{
   editing=false;selectFeature(orig);
   update(fieldValue(orig)+inc*Number(btn.dataset.d)*(ring?2:1));syncBolts()
  }
 }
}
const block=(title,sub='')=>'<div class="block">'+title+'<span class="miniCap">'+sub+'</span></div>';
function segment(key,labels,values=labels.map((s,i)=>i)){
 return '<div class="seg '+key+'">'+labels.map((s,i)=>'<button data-param="'+key+'" data-v="'+values[i]+'" class="'+(v[key]===values[i]?'on':'')+'">'+s+'</button>').join('')+'</div>'
}
function fitPage(t){
 if(canCheck(t))return block('Положення збірки')+segment('align',['По центру','Робочий бік','Зворотний'])+
 '<p>Вибирає бік контакту для перегляду й експорту збірки. Поворот зберігає міжосьові відстані та люфт при реверсі.</p>'+
 step('j')+step('root')+'<div id="report"></div>';
 return block(t===1?'Зазори диска':'Зазори колеса')+step('j')+'<div id="report"></div>'
}
function paintReport(){
 const el=$('report');if(!el)return;
 if(!model){el.innerHTML='';return}
 const mm=x=>lengthText(x),degrees=x=>Number.isFinite(x)?fmt(x)+'°':'не визначено';
 const row=(label,text)=>'<div class="reading"><span>'+label+'</span><b>'+text+'</b></div>';
 const range=(a,b,s='мм')=>fmt(a)+' – '+fmt(b)+' '+s;
 let info='',f=model.fit;
 if(f){
  info=block('Вихід при фіксованому вході')+row('Номінальний люфт',degrees(f.nominal));
  if(!f.collision&&!f.bad)info+=row('Оцінка за профілями',range(f.min,f.max,'°'));
  info+=row('Вершина — западина',mm(f.root));
  for(let p of f.pairs){
   info+=block(p.name)+row('Між осями',mm(p.spacing));
   if(Number.isFinite(p.low+p.high)){
    if(p.critical)info+=row('Перетин контурів',p.a.z+' / '+p.b.z)+row('Фаза кроку',fmt(p.phase*100)+' %')+row('Дефіцит по ділильному колу',mm(-p.refinedMargin));
    else if(p.candidate)info+=row('Накладання','Є ризик заклинювання');
    else info+=row('Бічний люфт',cam.inch?range(p.low/25.4,p.high/25.4,'in'):range(p.low,p.high))
   }
  }
  info+='<p>Перевірка поперечних контурів за один крок зубців у 96 положеннях з урахуванням симетрії. Розрахунок виходу є оцінкою для жорстких деталей без похибок посадки.</p>';
  if(f.critical.length)info+='<p class="alert">Дефіцит уздовж ділильного кола показує потрібне зміщення до контакту. Глибина перетину в просторі не обчислюється.</p>';
  if(v.form)info+='<p>Для похилих зубців використано найменший запас по фазах. Перевірка не охоплює всі 3D-поверхні.</p>';
  if(f.collision||f.bad)info+='<p class="alert">Збірку повернуто до центрального положення. Перевірте зазор, кут і кількість зубців.</p>'
 }else{
  const result=model.special??=special(v,model);
  if(result.disc){
   const {disc,pins}=result;
   info=block('Ексцентрик у положенні 0°')+row('Диск — ролик',mm(disc.initial))+row('Палець — отвір',mm(pins.initial))+row('Хід диска',degrees(disc.range))+row('Хід пальців',degrees(pins.range))+'<p>Хід диска і пальців оцінено окремо від нейтрального положення. Сумарний люфт залежить від фази ексцентрика.</p>'
  }else if(result.wave){
   const {wave}=result;
   info=block('Початкове положення · 0°')+row('Радіальний проміжок',mm(wave.initial))+row(['Хід генератора','Хід гнучкого колеса','Хід вінця'][output(v)],degrees(wave.range))+'<p>Оцінка у деформованому стані зі спрощеним профілем. Не враховано пружність, натяг і навантаження.</p>'
  }
 }
 el.innerHTML=info
}
function fitStatus(){
 const c=$('clearances');if(!c)return;
 let f=model?.fit;
 c.hidden=tab!==0||!model||(!f&&![1,4].includes(v.type));
 if(c.hidden)return;
 const text=f?f.bad?'Контакт не визначено':f.collision?'Ризик накладання':'Люфт виходу ≈ '+fmt(f.nominal)+'°':'Перевірити зазори';
 c.innerHTML='<span>'+text+'</span><span>Деталі ›</span>';
 c.onclick=()=>{tab=3;panel();aside.scrollTop=0}
}

function panel(){
 const t=v.type;
 $('kind').innerHTML=tile(t)+types[t]+icon('chev');
 const showFit=canCheck(t)||[1,4].includes(t);
 if(!showFit&&tab===3)tab=0;
 $('tabs').classList.toggle('four',showFit);
 $('tabs').innerHTML=['Параметри','Отвори','3D-профіль',...(showFit?['Люфт']:[])].map((s,i)=>'<button class="'+(tab===i?'on':'')+'">'+s+'</button>').join('');
 all('#tabs button').forEach((b,i)=>b.onclick=()=>{tab=i;$('derived').hidden=true;panel();measurements();persist()});
 let out='';
 if(tab===3)out=fitPage(t);
 else if(tab===0){
  out=fields[t].map(step).join('')+'<button id="clearances" hidden></button>';
  if(t===10)out+='<div class="reading beltResult"><label for="beltLength">Довжина ременя</label><output id="beltLength" for="val_d1 val_d2 val_dist" aria-live="polite"></output></div><p>За заданими діаметрами шківів, без поправки на товщину ременя й натяг.</p>';
  if(t===0||t===4){
   out+=block('Схема передачі');
   out+=members(v).map((r,i)=>'<div class="role"><button type="button" data-member="'+i+'">'+r+'</button>'+['Вхід','Фікс.','Вихід'].map((txt,k)=>'<button aria-label="'+r+' — '+txt+'" data-i2="'+i+'" data-role="'+k+'" class="'+([v.input,v.fixed,3-v.input-v.fixed][k]===i?'on':'')+'">'+txt+'</button>').join('')+'</div>').join('')
  }
  if(t===1)out+=block('Циклоїдальні диски')+segment('discs',['Один','Два · 180°'],[1,2])+(v.discs===2?step('sep'):'');
  if(t===4)out+='<p id="waveDirection"></p>';
 }else if(tab===1){
  const target=seats[t],seat=bearingSeat(v);
  if(target){
   out=block('Підшипник',target.name)+segment('bearing',['Без підшипника','Власні розміри']);
   if(seat){
    out+=['bearingID','bearingOD','bearingWidth'].map(step).join('')+'<div id="seatScheme"></div>';
    out+=block('Посадки','+ зазор · − натяг')+step('seatGap')+step('journalGap');
    out+='<p>ΔD і Δd задано на діаметр. Змініть зазор або кінцевий діаметр.</p>';
    out+=step('fitBore')+step('fitJournal')+step('h')+'<div id="seatInfo"></div>';
    if(t===1)out+=step('shaftD');
    out+='<p>'+['Ø вала задає отвори осей у пластині водила.','Шийка зміщена відносно осі вхідного вала.','Ø вала наведено для довідки. Окремого вала в моделі немає.'][Math.min(t,2)]+'</p>'
   }
  }
  out+=block('Діаметри отворів',cam.inch?'дюйми':'міліметри');
  for(let k of bores[t]){
   if(k===seat?.key)continue;
   if(k==='bolts')out+=block('Монтажні отвори');
   out+=step(k);
   if(k==='bolts'&&v.bolts)out+=step('boltD')
  }
  if(t===0&&seat&&v.plate)out+=step('bore');
  if(t===0&&!seat)out+='<p>Усі сателіти мають однаковий отвір. Отвори під осі у водилі відповідають сателітам.</p>'+(v.plate?step('bore'):'');
  if(t===1)out+='<div id="pinDiagram"></div><p id="pinHole"></p>';
  out+='<p>Введіть 0 для суцільної деталі.</p>';
  if(t===1)out+=block('Вал з ексцентриком')+(seat?'':step('shaftD')+step('shaftGap'))+step('shaftEnd')+
   '<div id="shaftInfo" aria-live="polite"></div>'+(seat?'':'<p>Зазор між ексцентриком і диском задано на радіус. Щоб прибрати вал, задайте діаметр 0.</p>')
 }else{
  if(toothed.includes(t)){
   out+=block('Форма зубців')+segment('form',forms);
   if(v.form){
    out+=step('beta')+block(t===0?'Напрям сонця':'Напрям шестерні')+segment('hand',['Правий','Лівий'],[1,-1]);
    if(v.form===2)out+=step('gap');
    out+='<p id="helixInfo"></p>'
   }
  }
  if(t===7)out+=block('Напрям черв’яка')+segment('hand',['Правий','Лівий'],[1,-1]);
  out+=block('Розміри деталі')+step('h');
  if(t===0){
   out+=block('Водило')+segment('plate',['Без пластини','З пластиною'])+(v.plate?['th','bore','sep'].map(step).join(''):'');
  }
  out+='<p>Для перегляду об’ємної моделі натисніть 3D над кресленням. Експортуйте її у STEP, STL або 3MF.</p>'
 }
 if(tab===0&&[0,2,3,10,11].includes(t))out+=block('Міжосьова відстань',t===3?'I':'')+'<div id="centersDiagram"></div>';
 if(tab===0&&t===1)out+=block('Палець та отвір диска')+'<div id="pinDiagram"></div>';
 if(tab===1&&[0,4,5].includes(t))out+='<div id="rimDiagram"></div>';
 if(tab===2&&t!==6)out+='<div id="widthDiagram"></div>';
 $('fields').innerHTML=out;
 if(cam.key){cam.key='';redraw()}
 $('extra').innerHTML=step('x')+step('y')+'<p style="font-size:12px;line-height:1.5;color:var(--sub)">Зсув початку координат під час експорту збірки. Розміри креслень у файлах завжди в міліметрах.</p>';
 stepEvents(aside);tint();fitStatus();if(tab===3&&model?.type===v.type)paintReport();
 for(let btn of all('[data-param]'))btn.onclick=()=>{
  const key=btn.dataset.param,val=Number(btn.dataset.v);
  if(v[key]!==val){record();v[key]=val;refresh()}
  if(key!=='bearing'){
   document.querySelector('[data-param="'+key+'"].on')?.focus({preventScroll:true});
   selectFeature(key)
  }
 };
 for(const b of all('[data-member]'))b.onclick=()=>{
  const key='role'+b.dataset.member;
  selectFeature(cam.key===key?'':key)
 };
 for(let btn of all('[data-role]')){
  btn.onclick=()=>{
   const roles=[v.input,v.fixed,3-v.input-v.fixed],i=+btn.dataset.i2,k=+btn.dataset.role,j=roles.indexOf(i);if(j===k){selectFeature('role'+i);return}
   record();[roles[k],roles[j]]=[roles[j],roles[k]];[v.input,v.fixed]=roles;time=0;refresh();
   document.querySelector('[data-i2="'+i+'"][data-role="'+k+'"]')?.focus({preventScroll:true});
   selectFeature('role'+i)
  }
 }
}
function tint(){
 if(!model)return;
 const id={0:{s:'sun',p:'planet-1',ring:'ring',w:'ring',n:'planet-1'},1:{shaftD:'input',shaftEnd:'input',e:'input',pd:'roller-1',od:'pin-1'},2:{dr:'input',dr2:'wheel'},3:{dr:'input',dr2:'wheel',dr3:'pinion',dr4:'output'},4:{wz:'flex',wall:'flex',defl:'flex',clear:'wave',w:'ring',b:'wave'},5:{dr:'pinion',dr2:'ring'},6:{dr:'input',dr2:'output'},7:{starts:'worm',q:'worm',len:'worm',dr2:'wheel'},8:{dr:'pinion',teeth:'rack'},10:{d1:'input',d2:'output'},11:{dr:'input',dr2:'output'}}[v.type]||{};
 for(const el of all('#fields .step[data-key]')){
  const g=model.parts.find(p=>p.id===id[el.dataset.key]);if(!g)continue;
  el.closest('.line').classList.add('tint');el.closest('.line').style.setProperty('--c',roleColors[roleOf(g,v)]||'#b4c9ff')
 }
}
function shaftDrawing(g){
 const k=Math.min(252/g.h,32/g.r),left=145-g.h*k/2,right=290-left;
 const point=(s,side)=>[145+s.z*k,35-(s.x+side*s.r)*k].join(',');
 const outline=[...g.stations.map(s=>point(s,1)),...g.stations.slice().reverse().map(s=>point(s,-1))];
 const length=lengthText(g.h),short=right-left<96;
 return '<svg class="shaftDrawing" viewBox="0 0 290 '+(short?107:96)+'" role="img" aria-label="'+tr('Довжина вала')+' '+length+'">'+
  '<polygon points="'+outline.join(' ')+'" fill="currentColor" fill-opacity=".2" stroke="currentColor" stroke-linejoin="round"/>'+
  '<path d="M'+(left-10)+' 35H'+(right+10)+'" stroke="var(--sub)" stroke-dasharray="10 3 2 3"/>'+
  '<path d="M'+left+' 40V85M'+right+' 40V85M'+left+' 80H'+right+'" stroke="currentColor" opacity=".65"/>'+
  '<path d="M'+left+' 80l6 -2v4ZM'+right+' 80l-6 -2v4Z" fill="currentColor"/>'+
  (short?'':'<rect x="108" y="71" width="74" height="19" fill="var(--panel)"/>')+
  '<text x="145" y="'+(short?101:84)+'" fill="currentColor" text-anchor="middle" font-size="12" font-weight="600">'+length+'</text></svg>'
}
function waveDirection(){
 return model.drive===1?'Вхід і вихід обертаються в одному напрямку.':'Вхід і вихід обертаються в протилежних напрямках.'
}
function measurements(){
 const m=model,t=v.type,round=[0,1,4,5,9].includes(t);
 const vals=m?[[fmt(m.ratio)+' : 1',''],[fmt(v.rpm*v.dir),'об/хв'],[fmt(v.dir*v.rpm/m.ratio*m.drive),'об/хв'],[fmt((round?m.diameter:m.span[0])/(cam.inch?25.4:1)),cam.inch?'in':'мм']]:[];
 let labels=['Передатне число','Вхідна швидкість','Вихідна швидкість',round?'Зовнішній діаметр':'Загальна ширина'];
 if(t===4&&m&&m.ratio<1)vals[0][0]='1 : '+fmt(1/m.ratio);
 if(t===0||t===4){
  const names=members(v);
  labels[1]='Вхід · '+names[v.input].toLowerCase();
  labels[2]='Вихід · '+names[output(v)].toLowerCase();
  if($('waveDirection'))$('waveDirection').textContent=m?waveDirection():''
 }
 if(m&&m.spatial){labels[3]=t===7?'Міжосьова відстань':'Ø колеса';vals[3][0]=fmt((t===7?m.dist:2*m.parts[1].r)/(cam.inch?25.4:1))}
 if(m&&t===8){labels[0]='Хід за оберт';vals[0]=[fmt(m.linear/(cam.inch?25.4:1)),cam.inch?'in':'мм'];labels[2]='Швидкість рейки';vals[2]=[fmt(-v.dir*v.rpm*m.linear/60/(cam.inch?25.4:1)),cam.inch?'in/s':'мм/с']}
 if(m&&t===9){labels[0]='Зубці';vals[0]=[v.dr,''];labels[2]='Ділильний діаметр';vals[2]=[fmt(m.parts[0].pitch*2/(cam.inch?25.4:1)),cam.inch?'in':'мм']}
 const has=r=>m&&m.parts.some(g=>roleOf(g,v)===r),tone=i=>i===1&&t!==9&&has('in')?' in':i===2&&t!==9&&has('out')?' out':'';
 $('metrics').innerHTML=labels.map((label,i)=>'<div class="metric'+tone(i)+'"><div class="label">'+icon(['ratio','in','out',round?'dia':'ruler'][i])+label+'</div><div class="value">'+(m?vals[i][0]+' <small>'+vals[i][1]+'</small>':'—')+'</div></div>').join('');
 if($('beltLength')){
  // The open belt's path is in mm. For chains loop.length counts links.
  const length=m?.type===10?m.loop.length:null;
  $('beltLength').textContent=length==null?'—':(length/(cam.inch?25.4:1)).toLocaleString(locale(),{
   maximumFractionDigits:cam.inch?3:2,useGrouping:false
  })+(cam.inch?' in':' мм')
 }
 if($('seatInfo')&&v.bearing){
  const seat=bearingSeat(v);
  const row=(name,value)=>'<div class="reading"><span>'+name+'</span><b>'+lengthText(value)+'</b></div>';
  $('seatInfo').innerHTML=row('Запас по ширині',seat.reserve)+
   (seat.reserve<0?'<p class="alert">h &lt; B · '+tr('Збільште товщину деталі.')+'</p>':'')+
   (v.seatGap<0||v.journalGap<0?'<p class="alert">Задано натяг. Перевірте допуски й можливість монтажу.</p>':'');
  $('seatScheme').innerHTML=seatScheme(v,lengthText)
 }
 if($('pinDiagram'))$('pinDiagram').innerHTML=pinScheme(v,lengthText);
 for(const [id,render] of [['centersDiagram',centerScheme],['rimDiagram',rimScheme],['widthDiagram',widthScheme]]){
  if($(id))$(id).innerHTML=m?render(v,m,lengthText):''
 }
 markScheme();
 if($('shaftInfo')){
  const {journalD,limit}=shaftDimensions(v),shaft=m?.parts.find(g=>g.stations);
  const row=(label,x,prefix='')=>'<div class="reading"><span>'+label+'</span><b>'+prefix+lengthText(x)+'</b></div>';
  $('shaftInfo').innerHTML=v.shaftD&&limit>0?(shaft?shaftDrawing(shaft):'')+
   row('Ø ексцентрика',journalD)+row('Допустимий Ø вала',limit,'&lt; '):''
 }
 if($('helixInfo'))$('helixInfo').textContent='Торцевий модуль '+lengthText(v.m/Math.cos(v.beta*Math.PI/180))+'. Напрями спряжених зубців узгоджуються автоматично.';
 if($('pinHole'))$('pinHole').textContent='Ø отвору під вихідний палець з урахуванням ексцентриситету й зазору — '+lengthText(v.od+2*(v.e+v.j))+'.'
}
function refresh(rebuild=true){
 $('project').textContent=project();explain();persist();
 $('undo').disabled=!undo.length;$('redo').disabled=!redo.length;
 
 $('speed').querySelector('b').textContent=v.rpm;
 $('dir').classList.toggle('on',v.dir<0);
 try{model=build(v);$('err').hidden=true;$('note').textContent=model.notes.join(' ')}
 catch(e){model=null;play(false);$('err').hidden=false;$('err').textContent=e.message;$('note').textContent=e.message}
 if(rebuild)panel();
 for(let k of ['flat','solid'])$(k).style.opacity=model?1:.08;
 for(let k of ['exp','play','home','dir','three','save'])$(k).disabled=!model;
 measurements();fitStatus();paintReport();redraw()
}
const cache=new Map();
click('kind',()=>{
 openDialog('Тип передачі','<div class="catalog">'+order.map(i=>'<button data-type="'+i+'" class="'+(v.type===i?'on':'')+'">'+tile(i)+types[i]+'</button>').join('')+'</div>');
 for(let btn of all('[data-type]',content))btn.onclick=()=>{
  modal.close();let i=Number(btn.dataset.type);if(v.type===i)return;
  cache.set(v.type,{...v});record();v={...(cache.get(i)||preset(i)),rpm:v.rpm,dir:v.dir,name:v.name};
  tab=0;time=0;refresh();center();aside.scrollTop=0
 }
});

let frame;
function play(on){
 if(on&&!model)return;
 let changed=running!==on;running=on;
 $('play').innerHTML=icon(on?'pause':'play');$('play').title=on?'Пауза (пробіл)':'Запустити (пробіл)';$('play').ariaLabel=$('play').title;
 if(changed&&on){then=performance.now();frame=requestAnimationFrame(tick)}else if(!on)cancelAnimationFrame(frame)
}
function tick(now){if(!running)return;let dt=clamp((now-then)/1000,0,.15);then=now;time+=dt*v.rpm*v.dir*tau/60;redraw();frame=requestAnimationFrame(tick)}
function zoom(z,x=0,y=0){
 let next=clamp(z,.2,8),k=next/cam.zoom;cam.x=x+(cam.x-x)*k;cam.y=y+(cam.y-y)*k;cam.zoom=next;
 $('percent').textContent=Math.round(next*100)+'%';redraw()
}
function center(){
 const bevel=v.type===6;
 Object.assign(cam,{x:0,y:0,tilt:bevel?-2.18:-.66,turn:bevel?.54:-.34});zoom(1)
}
function mode(m){
 if(m===3)try{mode3()}catch{toast('Для 3D увімкніть апаратне прискорення та WebGL 2 у браузері.');return}
 cam.mode=m;
 $('cutToggle').hidden=m!==3;$('cutPanel').hidden=m!==3||!cam.cut;$('two').classList.toggle('on',m===2);$('three').classList.toggle('on',m===3);
 $('flat').hidden=m!==2;$('solid').hidden=m!==3;center();persist()
}
function hidePop(){popup.hidden=true;activePop=''}
function menu(k,html,top=true){
 if(!popup.hidden&&k===activePop){hidePop();return false}
 activePop=k;popup.innerHTML=html;popup.hidden=false;
 const r=$(k).getBoundingClientRect();
 popup.style.left=clamp(r.right-popup.offsetWidth,7,innerWidth-popup.offsetWidth-7)+'px';
 popup.style.top=(top?r.bottom+8:r.top-popup.offsetHeight-12)+'px';return true
}
function openDialog(title,html){
 hidePop();modal.querySelector('h2').textContent=title;content.innerHTML=html;modal.showModal()
}
function rename(){
 openDialog('Назва проєкту','<label for="rename">Назва для збереження файлів</label><input id="rename" maxlength="60"><button id="apply" class="primary">Готово</button>');
 $('rename').value=tr(project());const before=$('rename').value;$('rename').select();$('rename').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();$('apply').click()}};
 click('apply',()=>{const name=$('rename').value.trim();if(name!==before){record();v.name=name}modal.close();refresh(false)})
}
function help(){
 openDialog('GearLab · Довідка','<p><strong>Тип передачі.</strong> Оберіть одну з 12 передач угорі панелі або готовий варіант у «Прикладах».</p><p><strong>Кольори.</strong> Жовтий — вхід, голубий — вихід, синій — нерухома деталь.</p><p><strong>Параметри.</strong> Зубці вінця = зубці сонця + 2 × зубці сателіта.</p><p><strong>Керування.</strong> Пробіл — пуск і пауза. Коліщатко — масштаб. Перетягування в 3D обертає модель, із Shift — пересуває.</p><p><strong>Проєкт.</strong> Значення можна тягнути мишею вліво-вправо. Ctrl+S зберігає файл .gl, Ctrl+O відкриває. Усе обробляється у вашому браузері.</p><p><strong>Обмеження.</strong> Профілі зубців спрощені. Перед виготовленням перевірте зачеплення, допуски й міцність у CAD.</p>')
}
const helpFormat={
 svg:'Плоскі профілі в міліметрах. Для об’ємного зачеплення в Bambu Studio використовуйте 3MF.',
 dwg:'Креслення DWG 2000 з окремими шарами для деталей.',
 dxf:'Креслення DXF 2000. Замкнені полілінії та кола.',
 step:'Об’ємні тіла STEP AP214 для CAD. Контур зубців апроксимовано. Параметри редагуються у проєкті .gl.',
 stl:'Бінарна сітка STL у міліметрах. Для слайсера виберіть окрему деталь або розкладку.',
 '3mf':'У збірці деталі згруповано в один об’єкт зі збереженням координат. У розкладці це окремі об’єкти.'
};
function exportDialog(){
 if(!model)return;play(false);
 const risk=model.fit?.critical||[];
 let profiles;
 const currentModel=model;
 const stepPreview=(target=Number($('stepAccuracy').value))=>{
  if(profiles?.target!==target)profiles=stepProfiles(v,currentModel,target);
  return profiles
 };
 const options='<option value="all">Механізм у зборі</option><option value="flat">Розкласти деталі в ряд</option>'+model.parts.map(g=>'<option value="'+g.id+'">'+g.name+(g.z&&g.id!=='worm'?' · Z = '+g.z:'')+'</option>').join('');
 openDialog('Експорт моделі','<div id="formats">'+Object.keys(helpFormat).map(s=>'<button>'+s.toUpperCase()+'</button>').join('')+'</div><p id="explain"></p><label for="target">Що експортувати</label><select id="target">'+options+'</select><p id="exnote"></p><button class="primary" id="download"></button>');
 $('target').insertAdjacentHTML('afterend','<div id="svgStyle" hidden><label for="svgMode">Подання SVG</label><select id="svgMode"><option value="filled">Заливка з отворами</option><option value="outline">Контури для різання</option></select></div>');
 $('explain').insertAdjacentHTML('afterend','<div id="stepOptions" hidden><label for="stepAccuracy">Цільова похибка профілю, мм</label><select id="stepAccuracy"><option>0.05</option><option selected>0.01</option><option>0.005</option><option>0.001</option></select><p id="stepResult"></p></div>');
 $('stepOptions').insertAdjacentHTML('afterend','<div id="meshOptions" hidden><label for="meshQuality">Сітка для друку</label><select id="meshQuality"><option value="full">Як у моделі</option><option value="compact">Компактна · профіль 0,01 мм</option></select><p id="meshCount"></p></div>');
 const meshFormat=()=>format==='3mf'||format==='stl';
 const exportDetail=()=>format==='step'?stepPreview():meshFormat()&&$('meshQuality').value==='compact'?stepPreview(.01):null;
 if(risk.length){
  $('download').insertAdjacentHTML('beforebegin','<div class="riskNote" id="risk"><strong>Перетин профілів за цикл</strong><p>'+risk.map(p=>p.name+' ('+p.a.z+' / '+p.b.z+')').join('<br>')+'</p><label><input type="checkbox" id="acceptRisk"> Експортувати попри ризик</label></div>');
  $('acceptRisk').onchange=()=>{$('download').disabled=!$('acceptRisk').checked}
 }
 const note=()=>{
  if(risk.length){$('acceptRisk').checked=false;$('download').disabled=true}
  $('stepOptions').hidden=format!=='step';
  $('meshOptions').hidden=!meshFormat();
  if(meshFormat()){
   const detail=exportDetail(),items=layout(detail?.model||model,$('target').value);
   const amount=triangleCount(items);
   const info=$('meshCount');
   info.textContent='Трикутників ≈ '+amount.toLocaleString(locale());
   if(amount>=1000000)info.textContent+='. Велика сітка. Спробуйте компактний профіль або окрему деталь.';
   if(detail&&model.fit?.active&&$('target').value==='all')info.textContent+='. Для перевірки контакту виберіть «Як у моделі». Апроксимація може змінити малий зазор.';
   info.classList.toggle('warning',amount>=1000000)
  }
  if(format==='step'){
   const q=stepPreview();
   $('stepResult').textContent='Максимум за вибіркою для профілів моделі ≈ '+Number(q.measured.toFixed(6))+' мм. Перевірено хорди поперечних профілів. Просторові поверхні та деформації не оцінено.'
   $('stepResult').textContent+=' Для друку у Bambu Studio виберіть 3MF. Сітку STEP створює імпортер.'
  }
  $('svgStyle').hidden=format!=='svg';
  const entire=$('target').value==='all',is3=['step','stl','3mf'].includes(format),complex=model.spatial||toothed.includes(v.type)&&v.form;
  let text=format==='stl'?'STL не містить одиниць. Імпортуйте в міліметрах. ':is3?'Усі розміри в мм. ':'Масштаб 1:1 у мм. ';
  if(!is3&&model.parts.some(g=>g.stations)&&['all','flat','input'].includes($('target').value))
   text+='Вал показано з торця. Для об’ємної деталі виберіть STEP, STL або 3MF. ';
  if(!is3&&complex)text+='2D містить лише опорний переріз. Для об’ємної форми виберіть STEP, STL чи 3MF. ';
  if(entire&&format==='svg'&&$('svgMode').value==='filled'&&v.type===0&&v.plate)text+='Верхнє водило приховано в заливці. Експортуйте його окремо. ';
  if(entire&&format==='3mf'&&model.fit?.active)text+='Для перевірки посадки. Щоб зубці не спеклися, друкуйте деталі окремо. ';
  if(entire&&model.fit){
   const fit=model.fit;
   text+='Положення — '+(fit.active?(v.align===1?'робочий бік':'зворотний бік'):'по центру')+'. ';
   if(fit.bad||fit.collision)text+='Увага, можливе накладання. Перевірте вкладку «Люфт». ';
   else text+='Номінальний люфт виходу ≈ '+fmt(fit.nominal)+'°. ';
  }
  if($('target').value==='flat')text+='Між окремими деталями залишено 5 мм для розкладки. Для зачеплення оберіть «Механізм у зборі». ';
  if(entire&&[0,1,3].includes(v.type))text+='Для виготовлення виберіть окрему деталь або розкладку. ';
  if(v.bearing)text+='Експортуються посадкові місця без підшипників. ';
  if(v.type===4){
   if(entire)text+=waveDirection()+' У зборі колесо деформоване. Для вільної форми виберіть його окремо.';
   else if(['flat','flex'].includes($('target').value))text+='Гнучке колесо має вільну круглу форму. '
  }
  if([6,7,11].includes(v.type))text+='Профіль спрощено. Перевірте його у CAD.';
  $('exnote').textContent=text;$('exnote').classList.toggle('warning',Boolean(entire&&(model.fit?.collision||model.fit?.bad)||!is3&&complex||[4,6,7,11].includes(v.type)))
 };
 const select=f=>{
  format=f;all('#formats button').forEach(btn=>btn.classList.toggle('on',btn.textContent.toLowerCase()===f));
  $('explain').textContent=helpFormat[f];$('download').innerHTML=icon('down')+'Завантажити '+f.toUpperCase();note()
 };
 for(let b of all('#formats button'))b.onclick=()=>select(b.textContent.toLowerCase());
 select(cam.mode===3&&['svg','dxf','dwg'].includes(format)?'3mf':format);$('target').onchange=note;
 $('meshQuality').onchange=note;
 $('svgMode').onchange=note;$('stepAccuracy').onchange=note;
 click('download',async()=>{
  if(risk.length&&!$('acceptRisk').checked)return;
  const confirmedModel=model;
  const btn=$('download'),target=$('target').value,f=format,detail=exportDetail(),gs=layout(detail?.model||model,target);
  btn.disabled=true;btn.textContent='Створюю файл…';
  try{
   await new Promise(ok=>setTimeout(ok,28));
   if(!modal.open||btn!==$('download')||model!==confirmedModel||target!==$('target').value||f!==format||detail!==exportDetail()||risk.length&&!$('acceptRisk').checked)return;
   let cost=gs.reduce((acc,g)=>acc+(!g.outer.r?g.outer.length:g.holes[0]?.length||100)*(1+Math.abs(g.twist||0)*g.h*20),0);
   if(['step','stl','3mf'].includes(f)&&cost>1800000)throw Error('Модель завелика. Виберіть одну деталь або зменште ширину зубців.');
   const filled=$('svgMode').value==='filled';
   const data=f==='svg'?svg(filled&&target==='all'?gs.filter(g=>g.kind!=='plate'):gs,filled):f==='step'?stepFile(gs,detail):f==='3mf'?mf(gs,target==='all'):f==='stl'?stl(gs):cad(gs,f==='dwg');
   download(data,'-'+target+'.'+f,f==='svg'?'image/svg+xml':'application/octet-stream');modal.close()
  }catch(e){$('exnote').textContent=e.message;console.error(e)}
  finally{btn.disabled=!!risk.length&&!$('acceptRisk')?.checked;btn.textContent='Завантажити '+format.toUpperCase()}
 })
}
click('close',()=>modal.close());modal.onclick=e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}};
click('exp',exportDialog);click('help',help);click('docs',help);click('namebtn',rename);
click('mobile',()=>aside.classList.toggle('open'));
const preferences=['grid','guide','labels','marks','fill','centers','inch','explode','cut','cutFlip'];
function setTheme(name){
 cam.theme=name;document.documentElement.dataset.theme=name;
 try{localStorage.setItem('GearLabTheme',name)}catch{}
}
const themes=['light','blueprint','dark'];
try{let t=localStorage.getItem('GearLabTheme');if(themes.includes(t))setTheme(t)}catch{}
click('save',()=>{
 download(JSON.stringify(snapshot(),null,2),'.gl','application/octet-stream');
 baseline=JSON.stringify(v);persist()
});
click('open',()=>$('file').click());
async function loadProject(f,restore=null){
 if(!f)return;
 try{
  if(f.size>40000)throw Error();
  let {GearLab,params,view={}}=JSON.parse(await f.text());
  if(![1,2].includes(GearLab)||!Number.isInteger(params.type)||params.type<0||params.type>=types.length)throw Error();
  params=migrateWave(migrateSeat(params));
  let next=preset(params.type);
  for(let [k,[name,lo,hi,inc]] of Object.entries(defs)){
   let x=params[k]??next[k];if(!Number.isFinite(x)||x<lo||x>hi||((inc===1||k==='wz')&&!Number.isInteger(x))||k==='wz'&&x%2)throw Error();
   next[k]=x
  }
  for(let [k,allowed] of Object.entries({bearing:[0,1],align:[0,1,2],input:[0,1,2],fixed:[0,1,2],dir:[1,-1],plate:[0,1],form:[0,1,2,3],hand:[-1,1],discs:[1,2]})){
   if(params[k]!==undefined){if(!allowed.includes(params[k]))throw Error();next[k]=params[k]}
  }
  if(next.bearing&&!seats[next.type])throw Error();
  if(next.input===next.fixed||!view||typeof view!=='object')throw Error();
  next.name=String(params.name||'').slice(0,60);
  if(GearLab===1)next.b2=next.b3=next.b4=next.b;
  if(next.type===1&&params.shaftD===undefined){
   const {limit}=shaftDimensions(next);
   if(next.shaftD>=limit)next.shaftD=Math.max(0,Math.floor(limit*3)/5)
  }
  if(!restore)build(next);
  if(!restore&&dirty&&!confirm(tr('Відкрити інший проєкт і замінити поточну чернетку?')))return;
  ready=false;
  baseline=restore?.dirty?restore.baseline:JSON.stringify(next);
  if(!restore)record();
  cache.clear();v=next;time=0;tab=restore?.tab??0;play(false);hidePop();
  for(let k of preferences)if(typeof view[k]==='boolean')cam[k]=view[k];
  cam.cut=!!view.cut;cam.cutFlip=!!view.cutFlip;
  cam.cutAxis=[0,1,2].includes(view.cutAxis)?view.cutAxis:1;
  cam.cutPos=Number.isFinite(view.cutPos)?clamp(view.cutPos,-100,100):0;
  $('cutAxis').value=cam.cutAxis;$('cutPos').value=cam.cutPos;
  $('cutToggle').setAttribute('aria-pressed',String(cam.cut));$('cutFlip').setAttribute('aria-pressed',String(cam.cutFlip));
  if(themes.includes(view.theme))setTheme(view.theme);
  if(cam.mode===3)mode(2);
  refresh();center();if(view.mode===3)mode(3);
  ready=true;persist();
  toast(restore?'Відновлено локальну копію':'Проєкт відкрито')
 }catch(e){ready=true;toast('Не вдалося відкрити проєкт. Виберіть коректний файл GearLab .gl або .json.')}
}
click('share',async()=>{
 const url=location.href.split('#')[0]+'#p='+btoa(encodeURIComponent(JSON.stringify(v)));
 try{await navigator.clipboard.writeText(url);toast('Посилання скопійовано')}
 catch{openDialog('Поділитися посиланням','<input id="link" readonly>');$('link').value=url;$('link').select()}
});
function loadLink(){
 if(!location.hash.startsWith('#p='))return;
 let text='';try{text='{"GearLab":2,"params":'+decodeURIComponent(atob(location.hash.slice(3)))+'}'}catch{}
 loadProject({size:text.length,text:async()=>text})
}
addEventListener('hashchange',loadLink);
$('file').onchange=e=>{loadProject(e.target.files[0]);e.target.value=''};
window.ondragover=e=>e.preventDefault();window.ondrop=e=>{e.preventDefault();if(!modal.open)loadProject(e.dataTransfer.files[0])};

click('undo',()=>history(undo,redo));click('redo',()=>history(redo,undo));
click('reset',()=>{record();v={...preset(v.type),name:v.name};play(false);time=0;refresh();center()});
click('play',()=>play(!running));click('home',()=>{play(false);time=0;redraw()});
click('dir',()=>{record();v.dir*=-1;refresh(false)});
click('speed',()=>{if(menu('speed',step('rpm').replace(/<label.*?<\/label>/,'')+[5,15,30,60,120,300].map(x=>'<button data-r="'+x+'" class="'+(x===v.rpm?'on':'')+'">'+x+' об/хв</button>').join(''),false)){
 stepEvents(popup);for(let b of all('[data-r]',popup))b.onclick=()=>{record();v.rpm=+b.dataset.r;refresh(false);hidePop()}
}});
const examples=[
 ['Планетарний · 5 : 1','Сонце 8 · сателіт 12 · вінець 32',{type:0,s:8,p:12,n:4,b:2.5,b2:3,w:2.5,j:.3,rpm:12}],
 ['Планетарний · 5 : 1 · модуль 0,8','20 / 30 / 80 · Ø 74 мм · зазор 0,08 мм',{type:0,s:20,p:30,n:4,m:.8,b:2.5,b2:3,w:4,j:.08,rpm:12}],
 ['Косозубий · 4 : 1','Планетарна передача · β = 20°',{type:0,form:1,plate:1,bolts:6,h:16,rpm:24}],
 ['Шевронний · 3 : 1','18 і 54 зубці · β = 30°',{type:2,dr:18,dr2:54,form:3,beta:30,h:24}],
 ['Хвильовий · 41 : 1','Вихід · вінець · 80 / 82',{type:4,fixed:1,rpm:15}],
 ['Хвильовий · 50 : 1','100 і 102 зубці · дві хвилі',{type:4,wz:100,rpm:20}],
 ['Циклоїдальний · 47 : 1','48 роликів · Ø 60 мм · e = 0,45 мм',{type:1,pins:48,pcd:60,pd:2.156,e:.45,outs:6,op:30,od:4.8,b:15,j:.02,rpm:12}],
 ['Дводисковий · 23 : 1','Фази 0° та 180° · 6 пальців',{type:1,discs:2,h:6,rb:2,pb:3}],
 ['Двоступеневий · 9 : 1','18 і 54 зубці на обох ступенях',{type:3,dr:18,dr2:54,dr3:18,dr4:54,rpm:90}]
];
click('samples',()=>{
 if(menu('samples',examples.map(([title,sub])=>'<button class="preset">'+title+'<small>'+sub+'</small></button>').join(''))){
  all('.preset',popup).forEach((btn,i)=>btn.onclick=()=>{
   const cfg=examples[i][2];record();play(false);time=0;tab=0;v={...preset(cfg.type),...cfg};hidePop();refresh();center();if(v.form)mode(3);aside.classList.remove('open')
  })
 }
});
click('layers',()=>{
 const rows=[['grid','Сітка','grid'],['guide','Допоміжні лінії','orbit'],['centers','Центри','fit'],['labels','Підписи','info'],['fill','Заливка','layers'],['explode','Рознести рівні 3D','layers'],['edges','Лише грані','orbit']];
 rows.splice(1,0,['marks','Мітки руху','orbit']);
 const segments=(items,name)=>'<div class="seg" id="'+name+'">'+items.map(s=>'<button>'+s+'</button>').join('')+'</div>';
 if(menu('layers','<h3>Тема</h3>'+segments(['Світла','Blueprint','Темна'],'themes')+'<h3>Одиниці в панелі</h3>'+segments(['Міліметри','Дюйми'],'units')+'<h3>Відображення</h3>'+rows.map(([k,label,i])=>'<button class="viewrow" data-k="'+k+'" '+((cam.mode===3&&!['grid','explode','edges','marks'].includes(k))||k==='explode'&&(cam.mode!==3||!model?.parts.some(g=>g.cz))?'disabled':'')+'>'+icon(i)+label+'<span class="check"></span></button>').join(''))){
  function sync(){
   all('#themes button').forEach((b,i)=>b.classList.toggle('on',themes[i]===cam.theme));
   all('#units button').forEach((b,i)=>b.classList.toggle('on',!!i===cam.inch));
   for(let b of all('.viewrow',popup))b.querySelector('span').innerHTML=cam[b.dataset.k]?icon('check'):''
  }
  sync();
  all('#themes button').forEach((b,i)=>b.onclick=()=>{setTheme(themes[i]);sync();persist();redraw()});
  all('#units button').forEach((b,i)=>b.onclick=()=>{cam.inch=!!i;sync();persist();panel();measurements()});
  for(let b of all('.viewrow',popup))b.onclick=()=>{cam[b.dataset.k]=!cam[b.dataset.k];sync();persist();redraw()}
 }
});

click('cutToggle',()=>{
 cam.cut=!cam.cut;$('cutPanel').hidden=!cam.cut;
 $('cutToggle').setAttribute('aria-pressed',String(cam.cut));persist();redraw()
});
$('cutAxis').onchange=()=>{cam.cutAxis=+$('cutAxis').value;cam.cutPos=0;$('cutPos').value=0;persist();redraw()};
$('cutPos').oninput=()=>{cam.cutPos=+$('cutPos').value;persist();redraw()};
click('cutValue',()=>{cam.cutPos=0;$('cutPos').value=0;persist();redraw()});
click('cutFlip',()=>{cam.cutFlip=!cam.cutFlip;$('cutFlip').setAttribute('aria-pressed',String(cam.cutFlip));persist();redraw()});
click('two',()=>mode(2));click('three',()=>mode(3));
click('fit',center);click('percent',center);click('plus',()=>zoom(cam.zoom*1.2));click('minus',()=>zoom(cam.zoom/1.2));
click('full',()=>{let exp=document.body.classList.toggle('expanded');$('full').innerHTML=icon(exp?'back':'full');$('full').title=exp?'Згорнути (Esc)':'Розгорнути креслення (F)';hidePop()});
document.addEventListener('pointerdown',e=>{
 if(!popup.contains(e.target)&&!e.target.closest('#speed,#layers,#samples'))hidePop();
 if(!e.target.closest('aside,#mobile,#popup'))aside.classList.remove('open')
});
document.addEventListener('keydown',e=>{
 if(modal.open)return;
 if(e.key==='Escape'&&cam.key){document.activeElement.blur();selectFeature();return}
 if((e.ctrlKey||e.metaKey)&&e.code==='KeyS'){
  e.preventDefault();document.activeElement?.blur();$('save').click();return
 }
 if(e.target.matches('input,select'))return;
 if(e.key==='Escape'){hidePop();aside.classList.remove('open');if(document.body.classList.contains('expanded'))$('full').click()}
 if(e.code==='Space'&&!e.target.closest('button,summary')&&!e.repeat){e.preventDefault();play(!running)}
 if(e.code==='KeyF'&&!e.ctrlKey&&!e.metaKey)$('full').click();
 if((e.ctrlKey||e.metaKey)&&['KeyZ','KeyY','KeyS','KeyO'].includes(e.code)){e.preventDefault();$(({KeyS:'save',KeyO:'open',KeyZ:e.shiftKey?'redo':'undo',KeyY:'redo'})[e.code]).click()}
});
for(let c of [$('flat'),$('solid')]){
 let drag=null;
 c.ondblclick=()=>{selectFeature();center()};
 c.onwheel=e=>{e.preventDefault();zoom(cam.zoom*Math.exp(-e.deltaY*.0014),e.offsetX-c.clientWidth/2,e.offsetY-c.clientHeight/2)};
 c.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};c.setPointerCapture(e.pointerId)
 };
 c.onpointermove=e=>{
  if(drag?.id!==e.pointerId)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!drag.moved&&Math.hypot(dx,dy)<4)return;
  drag.moved=true;drag.x=e.clientX;drag.y=e.clientY;
  if(cam.mode===3&&!e.shiftKey){cam.tilt+=dy*.009;cam.turn+=dx*.009}else{cam.x+=dx;cam.y+=dy}redraw()
 };
 c.onpointerup=e=>{
  if(drag?.id!==e.pointerId)return;
  const tap=!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4;
  drag=null;
  if(!tap||!model)return;
  const rect=c.getBoundingClientRect();
  const key=pickPart(model,v,e.clientX-rect.left,e.clientY-rect.top);
  selectFeature(key===cam.key?'':key)
 };
 c.onlostpointercapture=c.onpointercancel=e=>{if(drag?.id===e.pointerId)drag=null}
}
window.addEventListener('resize',hidePop);new ResizeObserver(()=>{resize();redraw()}).observe($('view'));
initI18n(()=>{panel();measurements();redraw()});
resize();refresh();
const resume=drafts.entry;
if(resume?.doc)loadProject({text:async()=>JSON.stringify(resume.doc)},resume);
else{ready=true;persist();loadLink()}
document.fonts.ready.then(redraw);




