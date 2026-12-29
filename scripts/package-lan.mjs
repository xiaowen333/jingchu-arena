// A sealed copy of the built client and the dependency-free Node runtime.
// Copy an explicit list so no SQLite file, local setting or credential ships.
import {mkdir,readFile,writeFile,copyFile,chmod,rename,rm} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {dirname} from 'node:path';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';

const dest='.var/lan-'+randomUUID();
assert.ok(existsSync('public/study.flag'),'Please run npm run build:study first');
async function include(src,out=src){
  const to=dest+'/'+out;
  await mkdir(dirname(to),{recursive:true});
  await copyFile(src,to);
}
const {files}=JSON.parse(await readFile('public/manifest.json'));
for(const file of files){
  assert.match(file,/^(assets|audio)\/[\w.-]+$/);
  await include('public/'+file);
}
for(const name of [
  'scripts/serve.mjs','scripts/lan.mjs','drizzle/0000_rooms.sql',
  'arena/engine.js','arena/http.js','arena/service.js','arena/sqlite.mjs','arena/storage.js',
  'src/game.js','src/data.js','src/listening.js','src/curriculum.js',
  'mcp/stdio.mjs','mcp/protocol.js','study/phonemica/long/stories.json','study/phonemica/README.md',
  'study/phonemica/voices/quotes.json',
  'public/index.html','public/live.html','public/study.flag','public/manifest.json',
  'assets/OFL.txt','assets/THREE-LICENSE.txt','assets/QR-LICENSE.txt','配音台词.csv'
])await include(name);
await include('.var/recording-sheet.html','武汉话补录单.html');
await include('.var/voice-report/武汉话实听.html','武汉话实听.html');
for(const name of ['配音进度','逐题核对','已找回选项','待录台词','题干与讲解']){
  await include('.var/voice-report/'+name+'.csv','核对表/'+name+'.csv');
}
await include('docs/局域网版.md','先读我.md');
await include('docs/MCP.md','MCP.md');
const {name,type,version,engines}=JSON.parse(await readFile('package.json'));
await writeFile(dest+'/package.json',JSON.stringify({name,type,version,private:true,engines,
  scripts:{start:'node scripts/serve.mjs --lan',mcp:'node mcp/stdio.mjs'}},null,2)+'\n');
await writeFile(dest+'/开一桌.cmd',[
  '@echo off','chcp 65001 > nul','cd /d "%~dp0"','node scripts/serve.mjs --lan','pause',''
].join('\r\n'));
await writeFile(dest+'/开一桌.command','#!/bin/sh\ncd "$(dirname "$0")" || exit 1\nexec node scripts/serve.mjs --lan\n');
await chmod(dest+'/开一桌.command',0o755);
const backup=existsSync('.var/jingchu-lan')?'.var/previous-lan-'+randomUUID():null;
if(backup)await rename('.var/jingchu-lan',backup);
await rename(dest,'.var/jingchu-lan');
if(backup)await rm(backup,{recursive:true,force:true});
console.log('局域网版已放到 .var/jingchu-lan');
