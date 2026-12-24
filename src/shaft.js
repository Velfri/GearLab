import {bearingSeat} from './bearings.js';
// One solid, described by its successive circular sections along Z.
// A pair at equal Z forms a planar shoulder between two parallel axes.
export function shaftDimensions(v){
 const seat=bearingSeat(v),journalD=seat?.journal??(v.b-2*v.shaftGap);
 const limit=Math.min(journalD,seat?.d??Infinity)-2*v.e;
 const length=v.discs*v.h+(v.discs-1)*v.sep+2*v.shaftEnd;
 return {journalD,limit,length}
}

export function configureShaft(v,add,discs){
 if(!v.shaftD)return;
 const {journalD,limit,length}=shaftDimensions(v);
 if(limit<=0)throw Error('Збільште отвір диска або зменште ексцентриситет чи зазор ексцентрика.');
 if(v.shaftD>=limit-1e-8)throw Error('Діаметр вала має бути меншим за '+Number(limit.toFixed(4))+' мм.');
 const r=v.shaftD/2,outer={x:0,y:0,r},journals=[],stations=[];
 const section=(shape,z)=>stations.push({...shape,z});
 section(outer,-length/2);
 for(const [i,disc] of discs.entries()){
  const journal={x:i?-v.e:v.e,y:0,r:journalD/2};
  const bottom=disc.cz-v.h/2,top=disc.cz+v.h/2;
  section(outer,bottom);
  section(journal,bottom);
  section(journal,top);
  section(outer,top);
  journals.push(journal)
 }
 section(outer,length/2);
 const g=add('input','Вал з ексцентриком',outer,[],journalD/2+v.e,'shaft');
 return Object.assign(g,{h:length,stations,journals})
}

// Stretch only the connecting neck in the exploded preview.
export function explodedShaft(g,factor){
 if(!g.stations||g.journals.length!==2||factor===1)return g;
 const offset=(factor-1)*(g.stations[2].z+g.stations[3].z)/2;
 return {...g,h:g.h-2*offset,stations:g.stations.map(s=>({...s,z:s.z+(s.z<0?offset:-offset)}))}
}
