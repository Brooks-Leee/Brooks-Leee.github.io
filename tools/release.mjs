// Run once before committing a release. Assets keep immutable URLs per revision.
import {readFileSync,writeFileSync} from 'node:fs';
const site=new URL('../',import.meta.url);
const version=new URL('version.json',site);
const previous=JSON.parse(readFileSync(version,'utf8')).revision;
const now=new Date();
const format=n=>String(n).padStart(2,'0');
const date=[now.getFullYear(),format(now.getMonth()+1),format(now.getDate())];
const revision=date.join('')+[now.getHours(),now.getMinutes(),now.getSeconds()].map(format).join('');
if(revision<=previous)throw new Error('The clock precedes the previous build. Check the timezone before publishing.');
const files=['index.html','home.js','common.js','particles.js','manifest.webmanifest','meadow/index.html',
  'meadow/app.js','meadow/gpu.js','resume/index.html'];
for(const path of files){
 const url=new URL(path,site);
 const before=readFileSync(url,'utf8');
 const next=before
   .replace(/(\?rev=|data-build=")\d{14}/g,'$1'+revision)
   .replace(/(<time data-release>)[\d.]+/g,'$1'+date.join('.'));
 if(next!==before)writeFileSync(url,next);
}
writeFileSync(version,JSON.stringify({revision})+'\n');
console.log('Release',revision);
