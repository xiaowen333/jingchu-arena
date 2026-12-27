import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {createReadStream,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {Readable} from 'node:stream';
import {fileURLToPath} from 'node:url';
import {createService,archive} from '../arena/service.js';
import {openStore} from '../arena/sqlite.mjs';
import {handle} from '../arena/http.js';
import {addresses,shareWithLocalBrowser} from './lan.mjs';
let links=[];

const root=fileURLToPath(new URL('../',import.meta.url));
const out=resolve(root,'public');
const manifest=async()=>new Set(JSON.parse(await readFile(resolve(out,'manifest.json'),'utf8')).files);
let published=await manifest();
const store=openStore(process.env.JINGCHU_DB||resolve(root,'.var/jingchu.sqlite'));
const stories=existsSync(resolve(out,'study.flag'))?
  archive(JSON.parse(await readFile(resolve(root,'study/phonemica/long/stories.json'),'utf8'))):null;
const service=createService(store,{stories});
const visitors=new Map();
function throttle(ip,enter){
  const now=Date.now();
  let item=visitors.get(ip);
  if(!item||item.end<=now){
    item={end:now+60_000,calls:0,enters:0};
    visitors.set(ip,item);
  }
  // Multiple seats, tabs or a whole household may share one address.
  return ++item.calls<=1800&&(!enter||++item.enters<=60);
}
setInterval(()=>{
  const now=Date.now();
  for(const [ip,item] of visitors)if(item.end<now)visitors.delete(ip);
  store.expire(now).catch(()=>console.warn('房间清理稍后重试'));
},60_000).unref();
const mime={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',
  mp3:'audio/mpeg',webp:'image/webp',woff:'font/woff',svg:'image/svg+xml',png:'image/png',json:'application/json'};

async function handler(req,res){
  const path=req.url.split('?')[0];
  if(path.startsWith('/api/')||path==='/mcp'){
    const request=new Request('http://localhost'+path,{method:req.method,headers:req.headers,
      ...(['GET','HEAD'].includes(req.method)?{}:{body:Readable.toWeb(req),duplex:'half'})});
    const local=path==='/api/arena'&&links.length&&shareWithLocalBrowser(req);
    const play=local?async input=>{
      const reply=await service(input);
      if(reply.status==='lobby')reply.lan=links;
      return reply;
    }:service;
    const response=await handle(request,play,{host:req.headers.host,previewHost:process.env.CODEX_PREVIEW_HOST,limit:enter=>throttle(req.socket.remoteAddress,enter)});
    res.writeHead(response.status,Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));return;
  }
  const front=['/','/index.html','/download'].includes(path);
  if(front)published=await manifest();
  if(!['GET','HEAD'].includes(req.method)||(!front&&!published.has(path.slice(1)))) {
    res.writeHead(404);res.end('Not Found');return;
  }
  const file=front?resolve(out,path!=='/download'&&existsSync(resolve(out,'live.html'))?'live.html':'index.html'):
    resolve(out,path.slice(1));
  const info=await stat(file);
  let start=0,end=info.size-1,status=200;
  const etag='W/"'+info.size+'-'+Math.trunc(info.mtimeMs)+'"';
  const headers={'Content-Type':mime[file.split('.').pop()],ETag:etag,'Cache-Control':'no-cache',
    'X-Content-Type-Options':'nosniff','Accept-Ranges':'bytes','Referrer-Policy':'no-referrer'};
  if(req.headers['if-none-match']===etag){res.writeHead(304,headers);res.end();return;}
  if(path==='/download')headers['Content-Disposition']="attachment; filename*=UTF-8''"+encodeURIComponent('荆楚大亨.html');
  const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
  if(range){
    start=Number(range[1]);
    if(range[2])end=Math.min(Number(range[2]),end);
    if(start>end){res.writeHead(416,{'Content-Range':'bytes */'+info.size});res.end();return;}
    status=206;headers['Content-Range']='bytes '+start+'-'+end+'/'+info.size;
  }
  res.writeHead(status,{...headers,'Content-Length':end-start+1});
  if(req.method==='HEAD'){res.end();return;}
  const stream=createReadStream(file,{start,end});
  stream.on('error',()=>res.destroy());res.on('close',()=>stream.destroy());stream.pipe(res);
}
const port=Number(process.env.PORT||3000);
const server=createServer((req,res)=>handler(req,res).catch(e=>{
  if(res.headersSent)return res.destroy();
  res.writeHead(e.code==='ENOENT'?404:503);res.end('Game unavailable');
}));
server.requestTimeout=15000;
server.headersTimeout=10000;
server.listen(port,process.env.HOST||'0.0.0.0',()=>{
  const {address,port:actual}=server.address();
  console.log('荆楚大亨 listening on port '+actual);
  console.log('本机打开 http://127.0.0.1:'+actual+'/#arena');
  if(address==='0.0.0.0'&&process.argv.includes('--lan')){
    links=addresses(actual);
    for(const origin of links)console.log('同一 Wi-Fi 的伙计打开 '+origin+'/#arena');
    console.log('窗口留到散桌再关。按 Ctrl+C 可以关掉服务。');
  }
});
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>server.close(()=>store.close()));
