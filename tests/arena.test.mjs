import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {openStore} from '../arena/sqlite.mjs';
import {archive,createService} from '../arena/service.js';
import {CODE,EXPIRY,TURN} from '../arena/engine.js';
import {handle} from '../arena/http.js';
import {rpc} from '../mcp/protocol.js';

const stories=archive(JSON.parse(readFileSync('study/phonemica/long/stories.json','utf8')));
async function fixture(t,size=2,study=true){
  const store=openStore(':memory:');t.after(()=>store.close());
  let now=1000000;
  const req=createService(store,{clock:()=>now,stories:study?stories:null});
  const host=await req({op:'create',initial:8000,limit:12,name:'江豚'});
  const {code}=host;
  assert.match(code,CODE);
  const tokens=[host.ticket];
  const call=(i,op,state={},extra={})=>req({op,code,ticket:tokens[i],revision:state.revision,...extra},{agent:i===1});
  for(let i=1;i<size;i++){
    const guest=await call(i,'join',{}, {name:'江豚',character:0});
    assert.equal(guest.you,i);
    tokens.push(guest.ticket);
    await call(i,'ready',guest);
  }
  const start=async()=>call(0,'start',await call(0,'view'));
  const play=(s,move)=>call(s.game.turn,'play',s,{move});
  const after=async(s,i=0)=>{now=s.due;return call(i,'view');};
  return {req,call,code,tokens,store,after,start,play,tick:ms=>{now+=ms;}};
}

test('2–4 seats, names and lobby permissions, host transfer, conditional join',async t=>{
  const {call,code,req,tokens}=await fixture(t,4);
  const s=await call(0,'view');
  assert.equal(new Set(s.seats.map(x=>x.character)).size,4);
  assert.equal(new Set(s.seats.map(x=>x.name)).size,4);
  assert.deepEqual(s.seats.map(x=>x.agent),[false,true,false,false]);
  await assert.rejects(call(4,'join'),{code:'FULL'});
  await assert.rejects(call(1,'start',s),{code:'PHASE'});
  await assert.rejects(req({code,ticket:tokens[1],op:'view'}),{code:'SEAT'});
  await assert.rejects(req({op:'create',name:'<foo>'}),{code:'NAME'});
  await assert.rejects(req({op:'create',limit:500}),{code:'OPTIONS'});
  assert.equal((await call(1,'view',s)).same,true);
  await call(0,'leave',s);
  const b=await call(1,'view');
  assert.equal(b.you,0);
  assert.ok(b.controls.includes('start'));
  assert.equal((await call(1,'start',b)).game.players.length,3);
  await assert.rejects(call(4,'join'),{code:'STARTED'});
});

test('only one concurrent roll is accepted, no credentials, seeds or answers escape',async t=>{
  const {call,req,tokens,start,after,play,store,code}=await fixture(t);
  const s=await start();
  await assert.rejects(call(1,'play',s,{move:'roll'}),{code:'TURN'});
  await assert.rejects(call(0,'play',s,{move:'fixed:7'}),{code:'TURN'});
  const race=await Promise.allSettled([play(s,'fixed:1'),play(s,'fixed:1')]);
  assert.equal(race.filter(x=>x.status==='fulfilled').length,1);
  assert.equal(race.find(x=>x.status==='rejected').reason.code,'STALE');
  const a=await call(0,'view');
  assert.deepEqual(a.game.dice,[1]);
  const travel=await play(a,'walk');
  assert.equal(travel.trip.total,1);
  assert.equal(travel.game.players[0].pos,1);
  const q=await after(travel);
  assert.equal(q.game.offer.tale,'simenkou');
  assert.equal(q.prompt.options.length,3);
  assert.ok(q.prompt.transcript);
  const other=await call(1,'view');
  assert.ok(!other.legal.length);
  for(const x of [q,other]){
    const data=JSON.stringify(x);
    for(const secret of tokens)assert.ok(!data.includes(secret));
    assert.doesNotMatch(data,/"(ticket|secret|seed|order|events|tourSeen|questions|answer|right)":/);
  }
  assert.ok(!JSON.stringify(await store.get(code)).includes(tokens[0]));
  const text=await play(q,'choose:text');
  assert.equal(text.game.offer.tale,undefined);
  const reply=await play(text,'choose:0');
  assert.equal(reply.prompt.correct,text.prompt.options[0]===reply.prompt.answer);
  const buy=await play(reply,'choose:ok');
  assert.equal(buy.game.offer.kind,'buy');
  const end=await play(buy,'choose:buy');
  const next=await after(end,1);
  assert.equal(next.game.turn,1);
  assert.equal(next.ahead.length,12);
  assert.ok(next.legal.some(m=>m.id==='double'));
  await assert.rejects(req({code,op:'view',ticket:'a'.repeat(48)}),{code:'SEAT'});
});

test('a timed-out player can resume; leaving is final; inactive rooms expire',async t=>{
  const {call,start,after,tick}=await fixture(t);
  const s=await start();
  assert.equal(s.due-s.serverTime,TURN);
  const auto=await after(s);
  assert.equal(auto.seats[0].auto,true);
  const back=await call(0,'resume',auto);
  assert.equal(back.seats[0].auto,false);
  await call(0,'leave',back);
  const left=await call(1,'view');
  assert.equal(left.host,1);
  assert.ok(left.seats[0].left&&left.seats[0].auto);
  await assert.rejects(call(0,'view'),{code:'SEAT'});
  tick(EXPIRY+5000);
  await assert.rejects(call(1,'view'),{code:'MISSING'});
});

test('four players including MCP finish and rematch using only advertised options',async t=>{
  const {call,start,after,play}=await fixture(t,4,false);
  let s=await start(),steps=0,rolls=0;
  while(s.status!=='done'&&++steps<900){
    if(s.game.turn!==s.you)s=await call(s.game.turn,'view');
    const g=s.game;
    if(g.phase==='ready'){
      rolls++;
      s=await play(s,s.legal.find(x=>x.id==='double')?.id||'roll');
    }else if(g.phase==='dice'){
      const total=g.dice.reduce((a,b)=>a+b);
      s=await play(s,'walk');
      assert.equal(s.trip.total,total);
      assert.equal(s.game.players[g.turn].pos,(g.players[g.turn].pos+total)%s.config.size);
    }else if(g.phase==='choose'){
      assert.ok(s.legal.length);
      s=await play(s,s.legal[0].id);
    }else s=await after(s);
  }
  assert.equal(s.status,'done');
  assert.equal(rolls,48);
  assert.equal((await call(1,'view')).ranking.length,4);
  const lobby=await call(0,'rematch',s);
  assert.equal(lobby.status,'lobby');
  assert.deepEqual(lobby.seats.map(v=>v.ready),[true,false,false,false]);
  assert.deepEqual(lobby.controls,['leave']);
});

test('MCP discovery, tool errors, origin checks and bound agent isolation',async t=>{
  const {req,code,call}=await fixture(t,1);
  const msg=(method,params)=>({id:1,jsonrpc:'2.0',method,params});
  assert.deepEqual((await rpc(msg('server/discover'))).result.supportedVersions,['2026-07-28']);
  const post=(b,subject='a',headers={})=>handle(new Request('https://example.org/mcp',{
    method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(b)
  }),req,{subject});
  const tool=async(name,args,subject)=>(await (await post(msg('tools/call',{name,arguments:args}),subject)).json()).result;
  const join=await tool('arena_join',{code,name:'汉口AI'});
  assert.equal(join.isError,undefined);
  assert.doesNotMatch(join.content[0].text,/ticket|secret|subject/);
  assert.equal((await tool('arena_view',{code},'b')).isError,true);
  assert.equal((await tool('arena_view',{code})).isError,undefined);
  assert.equal((await call(0,'view')).seats.length,2);
  assert.equal((await post(msg('ping'),'a',{origin:'https://other.invalid'})).status,403);
  assert.equal((await post({jsonrpc:'2.0',method:'notifications/initialized'})).status,202);
  assert.equal((await post('x'.repeat(18000))).status,413);
});
