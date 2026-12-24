// Storage holds only JSON snapshots. No file handles are requested or retained.
export function draftStore(scope,local,session){
 const key='GearLab.3:'+scope,slot=key+':tab';
 let id,entry;
 try{id=session.getItem(slot)}catch{}
 try{
  if(id)entry=JSON.parse(session.getItem(slot+':data'))
 }catch{}
 try{
  if(!entry)entry=JSON.parse(local.getItem(key))
 }catch{}
 if(!id)id=Date.now()+'-'+Math.random().toString(36).slice(2);
 try{session.setItem(slot,id)}catch{}
 return {entry,write(data){
  const value=JSON.stringify({...data,id});
  let saved=false;
  try{session.setItem(slot+':data',value);saved=true}catch{}
  try{local.setItem(key,value);saved=true}catch{}
  return saved
 }}
}
export function beforeExit(event){
 event.preventDefault();
 event.returnValue=true
}
export function dependencyChange(before,v,source){
 if(before?.type!==v.type)return '';
 const change=(name,a,b)=>name+' '+a+' → '+b;
 if(v.type===0&&(before.s!==v.s||before.p!==v.p)){
  const old=before.s+2*before.p,now=v.s+2*v.p;
  const parts=[];
  if(before.s!==v.s)parts.push(change('Сонце',before.s,v.s));
  if(before.p!==v.p)parts.push(change('Сателіт',before.p,v.p));
  if(now!==old)parts.push(change('Вінець',old,now));
  if(source==='ring')parts.reverse();
  return parts.join(' · ')+'. Вінець = сонце + 2 × сателіт. '+now+' = '+v.s+' + 2 × '+v.p+'.'
 }
 if(v.type===4&&v.wz!==before.wz)
  return change('Вінець',before.wz+2,v.wz+2)+'. Вінець має на два зубці більше за гнучке колесо.';
 return ''
}
