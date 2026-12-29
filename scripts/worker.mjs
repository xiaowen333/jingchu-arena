import {build} from 'esbuild';
import {cp,readFile,mkdir,writeFile,copyFile,stat,rename,rm} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';

assert(existsSync('public/study.flag'),'Start with npm run build:study');
const manifestPath='.openai/hosting.json';
const config=existsSync(manifestPath)?JSON.parse(await readFile(manifestPath,'utf8')):
  {project_id:'local-test',d1:'DB',r2:null,capabilities:['mcp']};
assert.ok(config.project_id&&config.d1==='DB'&&config.capabilities.includes('mcp')&&!config.static);
const dist='.var/site-'+randomUUID();
for(const folder of ['server','client','client/assets','client/audio','.openai'])
  await mkdir(dist+'/'+folder,{recursive:true});
const {files}=JSON.parse(await readFile('public/manifest.json','utf8'));
const page=await readFile('public/live.html','utf8');
for(const src of new Set(files)){
  assert.match(src,/^(assets|audio)\/[\w.-]+$/);
  assert.ok((await stat('public/'+src)).size<25*1024*1024);
  await copyFile('public/'+src,dist+'/client/'+src);
}
for(const [,asset] of page.matchAll(/(?:href|src)="\/(assets\/[^"]+)"/g))assert.ok(files.includes(asset),asset);
await copyFile('public/live.html',dist+'/client/index.html');
await writeFile(dist+'/.openai/hosting.json',JSON.stringify(config,null,2)+'\n');
await cp('drizzle',dist+'/drizzle',{recursive:true});
await build({entryPoints:['arena/worker.js'],bundle:true,format:'esm',target:'es2022',
  outfile:dist+'/server/index.js',platform:'browser',charset:'utf8',minify:true,loader:{'.html':'text'}});
const handler=(await import('../'+dist+'/server/index.js')).default;
assert.ok(typeof handler.fetch==='function');
const pageResult=await handler.fetch(new Request('https://local.test/'),{});
assert.equal(await pageResult.text(),page);
const list=await handler.fetch(new Request('https://local.test/mcp',{method:'POST',headers:{'content-type':'application/json'},
  body:JSON.stringify({jsonrpc:'2.0',method:'tools/list',id:1})}),{});
assert.equal((await list.json()).result.tools.length,7);
const backup=existsSync('dist')?'.var/last-dist-'+randomUUID():null;
if(backup)await rename('dist',backup);
await rename(dist,'dist');
if(backup)await rm(backup,{recursive:true,force:true});
console.log('Worker, D1 migration and '+files.length+' web assets verified.');
