const fs = require('node:fs');
const path = require('node:path');
const read=file=>fs.readFileSync(file,'utf8');
const moduleDir=name=>{
 const dir=require.resolve.paths(name).map(p=>path.join(p,name)).find(p=>fs.existsSync(path.join(p,'LICENSE')));
 if(!dir)throw new Error('Missing license for '+name);
 return dir
};
const bundle=read('bundle.js');
const fontDir=moduleDir('@fontsource-variable/inter');
const fonts=['latin','cyrillic','cyrillic-ext'].map((name,i)=>{
 const url=fs.readFileSync(path.join(fontDir,'files','inter-'+name+'-wght-normal.woff2')).toString('base64');
 const range=['U+0000-03FF,U+2000-FFFF','U+0400-045F,U+0490-0491','U+0460-048F,U+0492-052F'][i];
 return '@font-face{font-family:Inter;font-weight:100 900;src:url(data:font/woff2;base64,'+url+') format("woff2");unicode-range:'+range+'}'
}).join('\n');
const license=['@fontsource-variable/inter','earcut','fflate','three','@node-projects/acad-ts'].map(name=>'\n'+name+'\n'+read(path.join(moduleDir(name),'LICENSE'))).join('\n');
const page=read('src/page.html').replace('/*fonts*/',()=>fonts)
 .replace('/*theme*/',()=>read('src/style.css'))
 .replace('/*bundle*/',()=>bundle.replace(/<\/script/gi,'<\\/script'))
 .replace('</body>',()=>'<script type="text/plain" id="third-party-licenses">'+license+'</script></body>');
fs.writeFileSync('index.html',page);
fs.writeFileSync('THIRD_PARTY_LICENSES.txt',license);
console.log('Built index.html', Buffer.byteLength(page),'bytes')
