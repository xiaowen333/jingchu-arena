import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
const index = new URL('../public/index.html',import.meta.url);
const port = 3000;
createServer(async(req,res)=>{
  const path=req.url.split('?')[0];
  if(!['/','/index.html','/download'].includes(path) || !['GET','HEAD'].includes(req.method)) {
    res.writeHead(404);res.end('Not Found');return;
  }
  try {
    const body=await readFile(index);
    const headers={'Content-Type':'text/html; charset=utf-8','Content-Length':body.length,
      'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'};
    if(path==='/download') headers['Content-Disposition']="attachment; filename*=UTF-8''"+encodeURIComponent('荆楚大亨.html');
    res.writeHead(200,headers);
    res.end(req.method==='HEAD'?undefined:body);
  } catch { res.writeHead(503);res.end('Please build the game first.'); }
}).listen(port,'0.0.0.0',()=>console.log('荆楚大亨 listening on port '+port));
