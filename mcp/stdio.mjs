#!/usr/bin/env node
// Use a real MCP client with this executable. Room keys stay in this process
// and are never returned to the language model or printed to stderr.
import { createInterface } from 'node:readline';
import { rpc } from './protocol.js';
import { ArenaError, insist } from '../arena/engine.js';

const endpoint=new URL('/mcp',process.env.JINGCHU_URL||'http://127.0.0.1:3000');
if(!['http:','https:'].includes(endpoint.protocol)||endpoint.username||endpoint.password)
  throw new Error('JINGCHU_URL 请填游戏服务地址，不带用户名或密码。');
const keys=new Map();
let serial=0;
async function remote(input){
  const {op,...args}=input;
  if(args.code)args.code=args.code.toUpperCase();
  const enter=op==='create'||op==='join';
  if(!enter){
    args.ticket=keys.get(args.code);
    insist(args.ticket,'SEAT','这个 MCP 进程没坐这桌，请先入座。',403);
  }
  let name='arena_'+op;
  if(!enter&&!['view','play','wait'].includes(op)){name='arena_control';args.op=op;}
  const timeout=op==='wait'?Math.max(10000,((args.seconds??12)+8)*1000):8000;
  let response;
  try{
    response=await fetch(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(timeout),
      headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream'},
      body:JSON.stringify({id:++serial,jsonrpc:'2.0',method:'tools/call',params:{name,arguments:args}})});
  }catch{throw new ArenaError(503,'OFFLINE','连不上开桌的服务器，检查 JINGCHU_URL 后先看一哈局面。');}
  insist(response.ok,'HTTP','服务器暂时没接上，HTTP '+response.status,503);
  const reply=await response.json();
  insist(reply.result?.content?.[0]?.text,'MCP','没有收到对战局面。',502);
  const value=JSON.parse(reply.result.content[0].text);
  if(reply.result.isError){
    const {status,code,message}=value.error;
    throw new ArenaError(status,code,message);
  }
  if(value.ticket){keys.set(value.code,value.ticket);delete value.ticket;}
  if(op==='leave')keys.delete(args.code);
  return value;
}
async function action(input){
  if(input.op==='join'&&keys.has(input.code.toUpperCase()))
    return remote({op:'view',code:input.code});
  return remote(input);
}

const mode={bound:true,wait:true};
const lines=createInterface({input:process.stdin,crlfDelay:Infinity,terminal:false});
const pending=new Set();
lines.on('line',line=>{
  if(!line.trim())return;
  const task=(async()=>{
    let result;
    try{result=await rpc(JSON.parse(line),action,mode);}
    catch{result={jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}};}
    if(result)process.stdout.write(JSON.stringify(result)+'\n');
  })().finally(()=>pending.delete(task));
  pending.add(task);
});
await new Promise(resolve=>lines.once('close',resolve));
await Promise.allSettled(pending);
