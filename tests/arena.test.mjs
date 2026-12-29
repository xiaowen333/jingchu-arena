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

test('2–6 seats, names and lobby permissions, host transfer, conditional join',async t=>{
  const {call,code,req,tokens}=await fixture(t,6);
  const s=await call(0,'view');
  assert.equal(new Set(s.seats.map(x=>x.character)).size,6);
  assert.equal(new Set(s.seats.map(x=>x.name)).size,6);
  assert.deepEqual(s.seats.map(x=>x.agent),[false,true,false,false,false,false]);
  await assert.rejects(call(6,'join'),{code:'FULL'});
  await assert.rejects(call(1,'start',s),{code:'PHASE'});
  await assert.rejects(req({code,ticket:tokens[1],op:'view'}),{code:'SEAT'});
  await assert.rejects(req({op:'create',name:'<foo>'}),{code:'NAME'});
  await assert.rejects(req({op:'create',limit:500}),{code:'OPTIONS'});
  assert.equal((await call(1,'view',s)).same,true);
  await call(0,'leave',s);
  const b=await call(1,'view');
  assert.equal(b.you,0);
  assert.ok(b.controls.includes('start'));
  assert.equal((await call(1,'start',b)).game.players.length,5);
  await assert.rejects(call(6,'join'),{code:'STARTED'});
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

test('rematch keeps the transferred host on their own seat even after earlier seats leave',async t=>{
  const {call,start,store,code}=await fixture(t,4);
  const live=await start();
  await call(0,'leave',live);
  const r=await store.get(code);
  r.game.phase='done';r.due=null;
  await store.change(r,r.revision);
  const done=await call(1,'view');
  assert.ok(done.controls.includes('rematch'));
  const lobby=await call(1,'rematch',done);
  assert.equal(lobby.host,0);
  assert.equal(lobby.you,lobby.host);
  assert.equal(lobby.seats[lobby.you].name,live.seats[1].name);
  assert.ok(lobby.seats[lobby.you].agent);
  assert.equal(lobby.seats.length,3);
});

test('maximum term with MCP and a real listening deck finishes using legal moves only',async t=>{
  const store=openStore(':memory:');t.after(()=>store.close());
  let now=1000;
  const req=createService(store,{clock:()=>now,stories});
  // Both agents must answer from the same public representation that a
  // deployed plugin sees. No tickets or knowledge of the correct order.
  const first=await req({op:'create',size:44,limit:100,initial:12000},{agent:true,subject:'p0'});
  const send=(i,op,s,move)=>req({op,code:first.code,revision:op==='view'?undefined:s?.revision,move},
    {agent:true,subject:'p'+i});
  let s=await send(1,'join');
  s=await send(1,'ready',s);
  s=await send(0,'start',s);
  let visits=0,rolls=0,changes=0;
  while(s.status!=='done'&&++changes<3000){
    const turn=s.game.turn;
    if(turn!==s.you)s=await send(turn,'view');
    assert.equal(s.you,turn);
    assert.equal(s.ticket,undefined);
    if(!s.legal.length){now=s.due;s=await send(turn,'view');continue;}
    let move=s.legal[0].id;
    if(s.game.phase==='ready'){
      if(!rolls)move='fixed:1';
      rolls++;
    }
    if(s.game.phase==='choose'){
      if(s.game.decision==='visit'){
        visits++;
        if(visits===1)assert.ok(s.prompt.transcript&&s.prompt.source);
      }
      if(s.legal.some(o=>o.id==='choose:skip')&&s.game.decision!=='visit')move='choose:skip';
      if(s.prompt?.options)assert.equal(s.prompt.answer,undefined);
    }
    const g=s.game;
    s=await send(turn,'play',s,move);
    if(g.phase==='dice'){
      const distance=g.dice.reduce((sum,v)=>sum+v,0);
      assert.equal(s.trip.total,distance);
      assert.equal(s.game.players[turn].pos,(g.players[turn].pos+distance)%44);
    }
  }
  assert.ok(visits>20);
  assert.equal(rolls,200);
  assert.equal(s.game.round,100);
  assert.equal(s.ranking.length,2);
});

test('live game and MCP seats survive SQLite close and a fresh process connection',async t=>{
  const {mkdtempSync,rmSync}=await import('node:fs');
  const {tmpdir}=await import('node:os');
  const {join}=await import('node:path');
  const dir=mkdtempSync(join(tmpdir(),'jingchu-test-')),path=join(dir,'save.sqlite');
  const api=async(input,agent=false)=>{
    const db=openStore(path);
    try{return await createService(db,{stories})(input,{agent});}
    finally{db.close();}
  };
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const {code,ticket}=await api({op:'create'});
  const b=await api({op:'join',code},true);
  const next=await api({op:'ready',code,ticket:b.ticket,revision:b.revision},true);
  const playing=await api({op:'start',code,ticket,revision:next.revision});
  const roll=await api({op:'play',move:'fixed:5',revision:playing.revision,code,ticket});
  const view=await api({op:'view',code,ticket:b.ticket},true);
  assert.deepEqual(roll.game.dice,view.game.dice);
  assert.equal(roll.revision,view.revision);
  assert.equal(view.you,1);
});

test('a LAN invitation is offered only to the local browser and uses private addresses',async()=>{
  const {addresses,shareWithLocalBrowser}=await import('../scripts/lan.mjs');
  const make=address=>({address,family:'IPv4',internal:false});
  const addrs=addresses(1234,{wifi:['10.0.0.4','192.168.2.3','203.0.113.7','127.0.0.1','10.0.0.4'].map(make)});
  assert.deepEqual(addrs,['http://192.168.2.3:1234','http://10.0.0.4:1234']);
  const local={socket:{remoteAddress:'127.0.0.1'},headers:{host:'localhost:1234','sec-fetch-site':'same-origin'}};
  assert.ok(shareWithLocalBrowser(local));
  assert.equal(shareWithLocalBrowser({...local,socket:{remoteAddress:'192.168.2.7'}}),false);
  assert.equal(shareWithLocalBrowser({...local,headers:{...local.headers,host:'local.invalid'}}),false);
});

test('health endpoint, MCP serverInfo and package.json report the same version, and rematch rotates first seat',async t=>{
  const {VERSION}=await import('../arena/engine.js');
  const pkg=JSON.parse(readFileSync('package.json','utf8'));
  assert.equal(VERSION,pkg.version);
  const health=await (await handle(new Request('https://example.org/api/health'),()=>{})).json();
  assert.equal(health.version,pkg.version);
  const init=await rpc({id:1,jsonrpc:'2.0',method:'initialize',params:{protocolVersion:'2025-11-25'}});
  assert.equal(init.result.serverInfo.version,pkg.version);
  const {call,start,store,code}=await fixture(t,3,false);
  const first=await start();
  assert.equal(first.game.turn,0);
  const r=await store.get(code);
  r.game.phase='done';r.due=null;
  await store.change(r,r.revision);
  const done=await call(0,'view');
  const lobby=await call(0,'rematch',done);
  const r1=await call(1,'ready',lobby);
  const r2=await call(2,'ready',r1);
  const second=await call(0,'start',r2);
  assert.equal(second.game.turn,1);
});

test('6-player online room (join 6, 7th FULL, play, rematch) and 200-round online config with MCP',async t=>{
  // 1) 6-player room: join up to 6, reject 7th with FULL, start, play to completion, rematch.
  const {call,start,after,play}=await fixture(t,6,false);
  await assert.rejects(call(6,'join'),{code:'FULL'});
  let s=await start(),steps=0,rolls=0;
  assert.equal(s.game.players.length,6);
  assert.equal(new Set(s.game.players.map(p=>p.character)).size,6);
  while(s.status!=='done'&&++steps<2400){
    if(s.game.turn!==s.you)s=await call(s.game.turn,'view');
    const g=s.game;
    if(g.phase==='ready'){
      rolls++;
      s=await play(s,s.legal.find(x=>x.id==='double')?.id||'roll');
    }else if(g.phase==='dice'){
      s=await play(s,'walk');
    }else if(g.phase==='choose'){
      s=await play(s,s.legal[0].id);
    }else s=await after(s);
  }
  assert.equal(s.status,'done');
  assert.ok(rolls>0&&s.game.round<=12);
  assert.equal((await call(1,'view')).ranking.length,6);
  assert.equal((await call(5,'view')).game.players.length,6);
  const lobby=await call(0,'rematch',s);
  assert.equal(lobby.status,'lobby');
  assert.equal(lobby.seats.length,6);
  assert.deepEqual(lobby.seats.map(v=>v.ready),[true,false,false,false,false,false]);
  let cur=lobby;
  for(let i=1;i<6;i++)cur=await call(i,'ready',cur);
  const nextMatch=await call(0,'start',cur);
  assert.equal(nextMatch.game.players.length,6);
  assert.equal(nextMatch.game.turn,1);

  // 2) 200-round online config + MCP schema & rules text.
  const tools=(await rpc({id:2,jsonrpc:'2.0',method:'tools/list',params:{}})).result.tools;
  const createTool=tools.find(x=>x.name==='arena_create');
  assert.ok(createTool.inputSchema.properties.limit.enum.includes(150));
  assert.ok(createTool.inputSchema.properties.limit.enum.includes(200));
  const rulesRes=await rpc({id:3,jsonrpc:'2.0',method:'tools/call',params:{name:'arena_rules',arguments:{}}});
  assert.ok(rulesRes.result.content[0].text.includes('2 到 6 人'));

  const store=openStore(':memory:');t.after(()=>store.close());
  let now=2000;
  const req=createService(store,{clock:()=>now,stories:null});
  const first=await req({op:'create',size:44,limit:200,initial:12000},{agent:true,subject:'a0'});
  assert.equal(first.config.limit,200);
  const send=(i,op,st,move)=>req({op,code:first.code,revision:op==='view'?undefined:st?.revision,move},{agent:true,subject:'a'+i});
  let st=await send(1,'join');
  st=await send(1,'ready',st);
  st=await send(0,'start',st);
  let r200Rolls=0,changes=0;
  while(st.status!=='done'&&++changes<6000){
    const turn=st.game.turn;
    if(turn!==st.you)st=await send(turn,'view');
    if(!st.legal.length){now=st.due;st=await send(turn,'view');continue;}
    let move=st.legal[0].id;
    if(st.game.phase==='ready')r200Rolls++;
    if(st.game.phase==='choose'&&st.legal.some(o=>o.id==='choose:skip'))move='choose:skip';
    st=await send(turn,'play',st,move);
  }
  assert.equal(st.status,'done');
  assert.equal(st.game.round,200);
  assert.equal(r200Rolls,400);
});

test('online lobby bots, skills mode, auto-close on human leave, and non-revision-bumping emotes',async t=>{
  const store=openStore(':memory:');t.after(()=>store.close());
  let now=10000;
  const req=createService(store,{clock:()=>now,stories:null});
  const host=await req({op:'create',name:'房主',limit:12,initial:8000,size:44,skills:true});
  assert.equal(host.config.skills,true);
  assert.equal(host.seats.length,1);

  // Host adds 2 bots and removes 1 bot in lobby
  const withBot1=await req({op:'addbot',code:host.code,ticket:host.ticket,revision:host.revision});
  assert.equal(withBot1.seats.length,2);
  assert.equal(withBot1.seats[1].bot,true);
  assert.equal(withBot1.seats[1].ready,true);
  assert.ok(withBot1.controls.includes('start'));

  const withBot2=await req({op:'addbot',code:host.code,ticket:host.ticket,revision:withBot1.revision});
  assert.equal(withBot2.seats.length,3);
  const dropped=await req({op:'dropbot',code:host.code,ticket:host.ticket,revision:withBot2.revision});
  assert.equal(dropped.seats.length,2);

  // Start match with human + bot in skills mode
  const started=await req({op:'start',code:host.code,ticket:host.ticket,revision:dropped.revision});
  assert.equal(started.status,'playing');
  assert.equal(started.game.skills,true);

  // Send Wuhan-dialect emote without bumping revision; verify cooldown and delivery on same-revision view
  const em=await req({op:'emote',code:host.code,ticket:host.ticket,emote:1});
  assert.equal(em.revision,started.revision);
  assert.equal(em.emotes.length,1);
  assert.equal(em.emotes[0].index,1);
  await assert.rejects(req({op:'emote',code:host.code,ticket:host.ticket,emote:2}),{code:'COOLDOWN'});
  now+=2500;
  const em2=await req({op:'emote',code:host.code,ticket:host.ticket,emote:2});
  assert.equal(em2.revision,started.revision);
  assert.equal(em2.emotes.length,2);
  const sameView=await req({op:'view',code:host.code,ticket:host.ticket,revision:started.revision});
  assert.equal(sameView.same,true);
  assert.equal(sameView.emotes.length,2);

  // Human can still play with original revision after emotes (no STALE!)
  const rolled=await req({op:'play',code:host.code,ticket:host.ticket,revision:started.revision,move:'roll'});
  assert.equal(rolled.revision,started.revision+1);

  // Every in-game emote maps to a valid Wuhan dialect voice cue and MP3 recording
  const {EMOTES}=await import('../src/data.js');
  const {DUB_TEXT}=await import('../src/dialect.js');
  const {existsSync}=await import('node:fs');
  assert.equal(EMOTES.length,6);
  for(const item of EMOTES){
    assert.ok(item.label&&item.text&&item.cue);
    assert.ok(DUB_TEXT[item.cue],`Missing DUB_TEXT for ${item.cue}`);
    assert.ok(existsSync(`assets/wuhan/${item.cue}.mp3`),`Missing MP3 for ${item.cue}`);
  }

  // When the last human leaves a room with only bots left (even with stale revision), room closes immediately
  const left=await req({op:'leave',code:host.code,ticket:host.ticket,revision:started.revision});
  assert.equal(left.left,true);
  assert.equal(await store.get(host.code),null);
});



