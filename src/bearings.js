export const seats={
 0:{key:'b2',name:'Сателіти',match:g=>g.id.startsWith('planet-')},
 1:{key:'b',name:'Циклоїдальні диски',match:g=>g.kind==='disc'},
 2:{key:'b2',name:'Колесо',match:g=>g.id==='wheel'},
 9:{key:'b',name:'Шестерня',match:g=>g.id==='gear'}
};
// Version 2.5 stored an index instead of dimensions. Decode only on import.
export function migrateSeat(params){
 if(!params.bearing||params.bearingID!==undefined)return params;
 const previous=[[12,24,6],[12,28,8],[15,32,9]][params.bearing-1];
 if(!previous||!Number.isInteger(params.bearing))throw Error('Невідомий тип підшипника.');
 const [bearingID,bearingOD,bearingWidth]=previous;
 return {...params,bearing:1,bearingID,bearingOD,bearingWidth}
}
export function bearingSeat(v){
 if(!v.bearing)return null;
 const spec=seats[v.type];
 if(!spec||v.bearing!==1)throw Error('Невідомий тип підшипника.');
 const {bearingID:d,bearingOD:D,bearingWidth:B}=v;
 return {...spec,d,D,B,bore:D+v.seatGap,journal:d-v.journalGap,reserve:v.h-B}
}
export function checkSeat(v,s){
 if(![s.d,s.D,s.B,s.bore,s.journal].every(x=>Number.isFinite(x)&&x>0))
  throw Error('Діаметри та ширина мають бути додатними.');
 if(s.D<=s.d)throw Error('Зовнішній діаметр D має бути більшим за внутрішній d.');
 if(s.bore<=s.d||s.journal>=s.D||s.journal>=s.bore)
  throw Error('Вал і посадковий отвір несумісні. Зменште натяг або змініть діаметри.');
 if(s.reserve<0)throw Error('Товщина деталі менша за ширину підшипника. Мінімум '+s.B+' мм.');
 if(v.type===1){
  if(!v.shaftD)throw Error('Задайте діаметр вхідного вала або вимкніть підшипник.');
  if(s.journal<=2*v.e)throw Error('Ø шийки має перевищувати подвійний ексцентриситет.');
  if(v.shaftD+2*v.e>=s.d)throw Error('Діаметр вала з урахуванням ексцентриситету не проходить у підшипник.');
  if(s.bore+v.od+2*(v.e+v.j)>=v.op)throw Error('Посадковий отвір перетинає отвори вихідних пальців. Зменште D або збільште коло пальців.')
 }
}
