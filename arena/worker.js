// Deploy this entry point behind Sites authentication. The Node server does
// not trust any identity headers and does not share its SQLite store.
import {handle} from './http.js';
import {archive,createService} from './service.js';
import {roomStore} from './storage.js';
import tales from '../study/phonemica/long/stories.json' with {type:'json'};
import page from '../public/live.html';
const stories=archive(tales);
const documentHeaders={'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache',
  'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
export default {
  async fetch(request,env){
    const {pathname}=new URL(request.url);
    if(pathname==='/mcp'||pathname.startsWith('/api/')){
      const service=createService(roomStore(env.DB),{stories});
      // Only Sites can supply a verified visitor. A tool discovery request
      // without a subject still lists the same bound tool schemas.
      const subject=request.headers.get('oai-authenticated-user-id');
      if(pathname==='/mcp'&&!subject){
        const reject=async()=>{throw new Error('Missing authenticated caller');};
        return handle(request,reject,{subject:'discovery'});
      }
      const run=pathname==='/api/arena'?async input=>{
        const reply=await service(input);
        if(reply.status==='lobby')reply.hosted=true;
        return reply;
      }:service;
      return handle(request,run,{subject});
    }
    if((pathname==='/'||pathname==='/index.html')&&['GET','HEAD'].includes(request.method)){
      return new Response(request.method==='HEAD'?null:page,{headers:documentHeaders});
    }
    if((pathname.startsWith('/assets/')||pathname.startsWith('/audio/'))&&env.ASSETS)
      return env.ASSETS.fetch(request);
    return new Response('Not found',{status:404});
  }
};
