import {tau,pt} from './model.js';
const icons={
 tiles:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 tune:'M3 6h5m4 0h9M3 12h11m4 0h3M3 18h3m4 0h11M8 4v4h4V4zM14 10v4h4v-4zM6 16v4h4v-4z',
 share:'M9 15l6-6M10 6l2-2a5 5 0 0 1 7 7l-2 2M14 18l-2 2a5 5 0 0 1-7-7l2-2',
 reset:'M3 11a9 9 0 1 1 2.6 7M3 4v7h7',edit:'M15 5l4 4M4 16l-1 5 5-1L21 7a2 2 0 0 0 0-3l-1-1a2 2 0 0 0-3 0Z',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2.3c-1 .7-2 1.3-2 2.7M12 17h.1',
 undo:'M9 5 3 11l6 6M3 11h11a6 6 0 0 1 6 6v2',redo:'M15 5l6 6-6 6M21 11H10a6 6 0 0 0-6 6v2',
 folder:'M3 19V5a1 1 0 0 1 1-1h6l3 3h7a1 1 0 0 1 1 1v3M3 19l3-8h16l-3 9H4z',
 save:'M4 3h13l4 4v13a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4zM8 3v6h8V3M7 21v-8h10v8',
 down:'M12 3v12m-5-5 5 5 5-5M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4',
 layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',full:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
 back:'M9 3v6H3m12-6v6h6M3 15h6v6m6 0v-6h6',fit:'M3 8V4h4m10 0h4v4M3 16v4h4m10 0h4v-4M8 8h8v8H8z',
 play:'M6 4q0-2 2-1l13 8q1 1 0 2L8 21q-2 1-2-1z',pause:'M6 4h4v16H6zM14 4h4v16h-4z',
 reverse:'M3 7h17l-4-4M21 17H4l4 4',chev:'M6 9l6 6 6-6',cross:'M5 5l14 14M5 19 19 5',plus:'M5 12h14M12 5v14',minus:'M5 12h14',menu:'M3 5h18M3 12h18M3 19h18',
 ratio:'M6 18 18 6M10 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0M20 17a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
 in:'M12 2a10 10 0 1 1-9.9 11M3 3l10 10m-7 0h7V6',out:'M12 2a10 10 0 1 0 9.9 11M12 12 22 2m-7 0h7v7',
 dia:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 21 21 3',check:'M4 12l5 5L20 6',
 grid:'M8 3v18M16 3v18M3 8h18M3 16h18',info:'M3 5h18v14H3zM7 9h10M7 13h5',orbit:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M9 12h6M12 9v6',
 ruler:'M4 6v12m16-12v12M4 12h16M8 9l-4 3 4 3m8-6 4 3-4 3'
};
export const icon=id=>'<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="'+(['play','pause'].includes(id)?'currentColor':'none')+'" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7"><path d="'+icons[id]+'"/></svg>';
const c=(x,y,r)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'"/>';
function cog(x,y,r,z,offset=0){
 let path=[];
 for(let i=0;i<z;i++)for(let [theta,R] of [[-.38,.76],[-.23,1],[.23,1],[.38,.76]]){
  let [u,v]=pt(r*R,(i+theta)*tau/z+offset);path.push((x+u).toFixed(2)+','+(y+v).toFixed(2))
 }
 return '<polygon points="'+path.join(' ')+'" fill="currentColor" fill-opacity=".08"/>'+c(x,y,r*.33);
}
let uid=0;
export function tile(i){
 let s='';
 if(i===0){
  s=c(0,0,22)+c(0,0,19.2)+cog(0,0,6.8,8);
  for(let k=0;k<3;k++)s+=cog(...pt(12,k*tau/3-tau/4),6.6,8,.4);
 }else if(i===1){
  s=c(0,0,22)+c(1.3,0,15.7)+c(1.3,0,4);
  for(let k=0;k<16;k++)s+=c(...pt(19.5,k*tau/16),1.2);
  for(let k=0;k<6;k++){let [x,y]=pt(10,k*tau/6);s+=c(1.3+x,y,2.2)}
 }else if(i===2)s=cog(-8,3,17,13)+cog(13,-9,10,8,.2);
 else if(i===3){const id='cut'+(++uid);s='<mask id="'+id+'" maskUnits="userSpaceOnUse" x="-31" y="-24" width="62" height="48"><rect x="-31" y="-24" width="62" height="48" fill="#fff" stroke="none"/><circle cx="15" cy="-7" r="13" fill="#000" stroke="none"/></mask><g mask="url(#'+id+')">'+cog(-22,13,7,9)+cog(-3,3,15,18,.1)+cog(-3,3,6.5,8)+'</g>'+cog(15,-7,14,16)}
 else if(i===4)s=c(0,0,22)+c(0,0,19)+'<ellipse rx="17.5" ry="13"/><ellipse rx="15" ry="10.5"/>'+c(0,0,4);
 else if(i===5)s=c(0,0,22)+cog(0,0,19,18)+cog(8,0,8,8);
 else if(i===6)s='<path d="M-23 -19 0 -8V8L-23 19zM-18 22 -7 11H9L20 22ZM-22 -12 -1 -5M-22 12 -1 5M-22 -4 -1 -2M-22 4 -1 2M-10 21 -4 12M12 21 7 12M2 21V12"/>';
 else if(i===7){s=cog(0,7,15,14)+'<rect x="-23" y="-17" width="46" height="9" rx="1"/>';for(let j=-18;j<23;j+=6)s+='<path d="M'+j+' -19l-5 13"/>'}
 else if(i===8){s=cog(0,-5,15,12)+'<path d="M-25 13h50v6h-50z"/>';for(let j=-22;j<=22;j+=7)s+='<path d="M'+j+' 13l1-4h3l1 4"/>'}
 else if(i===9)s=cog(0,0,21,14);
 else s=(i===10?c(-14,0,9)+c(9,0,15):cog(-14,0,9,8)+cog(9,0,15,12))+c(-14,0,2)+c(9,0,3)+'<path d="M-16 -9 6 -15M-16 9 6 15"/>';
 return '<svg viewBox="-31 -24 62 48" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round">'+s+'</svg>';
}
