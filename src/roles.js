import {roles} from './config.js';
export const waveIds=['wave','flex','ring'];
const waveNames=['Генератор','Гнучке колесо','Вінець'];
export const members=v=>v.type===4?waveNames:roles;
export const output=v=>3-v.input-v.fixed;
export const roleCode=(v,i)=>i===v.input?'in':i===v.fixed?'fix':'out';
export const roleText=code=>({in:'Вхід',fix:'Фікс.',out:'Вихід'})[code];
// Files from v2.7 had only two configurations with the generator as input.
export function migrateWave(params){
 if(params.type!==4||params.waveFixed===undefined)return params;
 if(![0,1].includes(params.waveFixed))throw Error('Invalid wave configuration');
 const {waveFixed,...rest}=params;
 return {...rest,input:0,fixed:waveFixed?1:2}
}
export function roleOf(g,v){
 const t=v.type,id=g.id;
 if(t===0){const i=id==='sun'?0:id==='ring'?2:1;return v.input===i?'in':v.fixed===i?(i===1?null:'fix'):'out'}
 if(t===1)return g.kind==='shaft'?'in':g.kind==='pin'?'out':g.kind==='roller'?'fix':null;
 if(t===4)return roleCode(v,waveIds.indexOf(id));
 if(t===5)return id==='pinion'?'in':'out';
 return ['input','worm','pinion','gear'].includes(id)&&!(t===3&&id==='pinion')?'in':['wheel','output','rack'].includes(id)&&!(t===3&&id==='wheel')?'out':null
}
export const roleColors={in:'#ffe072',out:'#9fdcff',fix:'#6f9fdc'};
