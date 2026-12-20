// Copy the public game runtime only. No branch checkout and no changes to the source worktree.
import {execFileSync} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const [source,ref] = process.argv.slice(2);
if(!source || !/^[0-9a-f]{7,40}$/.test(ref ?? '')) throw new Error('Expected a local penguin-xiake repository path and a reviewed commit hash.');
const git=(...args)=>execFileSync('git',['-C',source,...args],{maxBuffer:4*1024*1024});
const hash=git('rev-parse','--verify',ref+'^{commit}').toString().trim();
const root=fileURLToPath(new URL('../flight/',import.meta.url));
const names=['index.html','src/core.js',...git('ls-tree','-r','--name-only',hash,'--','src/flight').toString().trim().split(/\r?\n/)];
const entries=names.map(name=>{
 if(!/^(index\.html|src\/core\.js|src\/flight\/[a-z0-9_-]+\.(js|css))$/.test(name))throw Error('Unexpected flight file: '+name);
 return [name,git('show',hash+':'+name)];
});
if(!entries[0][1].toString().includes('src/flight/game.js'))throw Error('Not a flight release');
for (const [name,data] of entries) {
 const to=path.join(root,name);
 mkdirSync(path.dirname(to),{recursive:true});
 writeFileSync(to,data);
}
writeFileSync(path.join(root,'revision.txt'),hash+'\n');
console.log('Imported',entries.length,'files at',hash);
