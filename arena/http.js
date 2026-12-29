import { rpc } from '../mcp/protocol.js';
import { fail } from './service.js';
import { ArenaError, insist, VERSION } from './engine.js';

const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',
  'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
function json(data,status=200,extra={}){
  return new Response(data?JSON.stringify(data):null,{status,headers:{...headers,...extra}});
}
async function readBody(request){
  const max=16*1024;
  insist(Number(request.headers.get('content-length'))<=max,'SIZE','发来的东西太多了。',413);
  const reader=request.body?.getReader();
  insist(reader,'INPUT','没收到操作。');
  let total=0, raw='';
  const dec=new TextDecoder();
  while(true){
    const part=await reader.read();
    if(part.done)break;
    total+=part.value.byteLength;
    if(total>max){reader.cancel().catch(()=>{});throw new ArenaError(413,'SIZE','发来的东西太多了。');}
    raw+=dec.decode(part.value,{stream:true});
  }
  return JSON.parse(raw+dec.decode());
}

// A wait covers at most one change. An idle room doesn't hold a database
// connection or a transaction, and a caller can't issue commands by waiting.
async function agentRequest(input,service,subject,signal){
  const call=payload=>service(payload,{agent:true,subject});
  if(input.op!=='wait')return call(input);
  const {code,ticket,revision,seconds=12}=input;
  const end=Date.now()+seconds*1000;
  const view={op:'view',code,ticket};
  const base=await call(view);
  if(base.revision!==revision||base.legal.length||base.status==='done')return base;
  let state=base;
  while(!signal?.aborted&&Date.now()<end){
    const delay=state.due?state.due-state.serverTime+30:1200;
    await new Promise(resolve=>setTimeout(resolve,Math.max(30,Math.min(1200,delay,end-Date.now()))));
    if(signal?.aborted)break;
    state=await call({...view,revision});
    if(!state.same)return state;
  }
  return {...base,serverTime:state.serverTime,timedOut:true};
}

export async function handle(request,service,{subject,limit,host,previewHost}={}){
  const url=new URL(request.url),mcp=url.pathname==='/mcp';
  if(url.pathname==='/api/health'&&['HEAD','GET'].includes(request.method))
    return json({ok:true,version:VERSION,mcp:true});
  if(!mcp&&url.pathname!=='/api/arena')return json({message:'没找到这个入口。'},404);
  if(request.method!=='POST')return json({message:'请用 POST 操作。'},405,{Allow:'POST'});
  try{
    const origin=request.headers.get('origin');
    if(origin){
      let same=false;
      try{
        const parsed=new URL(origin);
        same=['https:','http:'].includes(parsed.protocol)&&(parsed.host===(host||url.host)||
          parsed.protocol==='https:'&&parsed.host===previewHost);
      }catch{}
      insist(same,'ORIGIN','请从开桌的游戏页面进来。',403);
    }
    insist(!['cross-site','same-site'].includes(request.headers.get('sec-fetch-site')),'ORIGIN','请从游戏页面进来。',403);
    insist(/^application\/json\b/i.test(request.headers.get('content-type')||''),'JSON','请发 JSON 数据。',415);
    const body=await readBody(request);
    const op=mcp?body?.params?.name:body?.op;
    if(limit)insist(limit(['create','arena_create','join','arena_join'].includes(op)),
      'FREQUENT','手慢点撒，稍等一哈。',429);
    if(!mcp)return json(await service(body));
    const result=await rpc(body,input=>agentRequest(input,service,subject,request.signal),{bound:!!subject});
    return result?json(result):json(null,202);
  }catch(err){
    if(err instanceof SyntaxError)return json(mcp?{jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}}:{code:'INPUT',message:'数据没看懂。'},400);
    const detail=fail(err);
    return json(detail,detail.status);
  }
}
