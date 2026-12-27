import test from 'node:test';
import assert from 'node:assert/strict';
import { BOARD, CLASSIC, ALBUM, expandedIndex, EVENTS, LINES, QUIZ } from '../src/data.js';
import {
  createGame, current, templates, act, assets, bonus, rent, refund, canUpgrade,
  validSave, ranking, computer, INITIAL, PURSES, LAP, CAP, TICKET, LENGTHS, movement, diceText, restoreGame, stampAward
} from '../src/game.js';
import {simulate} from './simulate.mjs';

const newGame=(n=4,seed=2,limit=20)=>createGame({players:templates().slice(0,n),seed,limit});
const run=(s,a)=>assert.ok(act(s,a),JSON.stringify(a)+' in '+s.phase);
const tick=s=>run(s,{type:'tick'});
const select=(s,value)=>run(s,{type:'choose',value});
const fixed=(s,value)=>run(s,{type:'roll',mode:'fixed',value});
function stop(s,id) {
  current(s).pos=id;
  s.phase='land';
  s.steps=0;
  tick(s);
}
function playRoll(s) {
  assert.equal(s.phase,'dice');tick(s);
  while(s.phase==='walk') tick(s);
  assert.equal(s.phase,'land');tick(s);
}
const place=(s,id,owner,level=1)=>s.land[id]={owner,level};

test('44 stops, 32 unique illustrations, 8 equal sets and original Hubei quiz',()=>{
  assert.equal(BOARD.length,44);
  assert.equal(CLASSIC.length,28);
  assert.equal(ALBUM.length,16);
  for(const [i,b] of BOARD.entries()) assert.equal(b.id,i);
  const sites=BOARD.filter(b=>b.type==='place');
  assert.equal(new Set(sites.map(b=>b.art)).size,32);
  assert.equal(new Set(sites.map(b=>b.name)).size,32);
  for(let i=0;i<LINES.length;i++) assert.equal(sites.filter(b=>b.line===i).length,4);
  for(const q of QUIZ){assert.equal(q.length,5);assert.equal(new Set(q.slice(1,4)).size,3);}
});
test('initial state, editable seats, unique avatars, no invalid player count',()=>{
  const s=newGame();
  assert.ok(validSave(s));
  assert.equal(s.limit,20);
  assert.equal(current(s).bot,false);
  assert.deepEqual(current(s).items,[1,1,1]);
  assert.throws(()=>createGame({players:[]}));
  assert.throws(()=>createGame({players:[templates()[0],templates()[0]]}));
  assert.throws(()=>createGame({limit:3}));
  const seats=templates();
  seats[0].name='   荆州小店张掌柜  ';
  seats[0].bot=true;seats[1].bot=false;
  const a=createGame({players:seats});
  assert.equal(current(a).name,'荆州小店张掌');
  assert.equal(current(a).bot,false);
  assert.equal(a.players[1].bot,false);
});
test('a selected roll is consumed once, survives a reload, never repeats',()=>{
  const s=newGame();
  fixed(s,3);
  assert.equal(current(s).items[0],0);
  assert.equal(act(s,{type:'roll'}),false);
  tick(s);tick(s);
  assert.equal(current(s).pos,1);
  const restored=JSON.parse(JSON.stringify(s));
  assert.ok(validSave(restored));
  for(const t of [restored,s]) {
    tick(t);tick(t);tick(t);
    assert.equal(t.offer.kind,'buy');
    select(t,'buy');
    assert.equal(act(t,{type:'choose',value:'buy'}),false);
    assert.equal(current(t).cash,INITIAL-360);
    assert.equal(assets(t,0),INITIAL);
  }
  assert.deepEqual(restored,s);
});
for(const route of [BOARD, CLASSIC]) test('every face advances exactly its pip count from all '+route.length+' stops',()=>{
  const seeds=new Map();
  for(let i=0;i<2000 && seeds.size<36;i++) {
    const seed=(123479*i)>>>0, s=newGame(4,seed);
    run(s,{type:'roll',mode:'double'});
    seeds.set(s.dice.join(''),seed);
  }
  assert.equal(seeds.size,36);
  for(const {id:from} of route) {
    for(const [digits,seed] of seeds) {
      const [a,b]=Array.from(digits,Number);
      const cases=[['double',[a,b]]];
      if(b===1) cases.push(['normal',[a]],['fixed',[a]]);
      for(const [mode,expected] of cases) {
        const total=expected.reduce((sum,n)=>sum+n,0);
        const s=createGame({size:route.length,seed});
        current(s).pos=from;
        run(s,{type:'roll',mode,value:a});
        assert.equal(current(s).pos,from);
        assert.deepEqual(s.dice,expected);
        assert.equal(s.steps,total);
        assert.ok(validSave(s));
        tick(s);
        const to=(from+total)%route.length;
        assert.ok(s.logs[0].text.includes('掷出 '+diceText(expected)+' 点，从'+route[from].name+'前进 '+total+' 格到'+route[to].name));
        for(let done=0;done<=total;done++) {
          if(done) tick(s);
          assert.equal(s.phase,done===total?'land':'walk');
          assert.equal(current(s).pos,(from+done)%route.length);
          assert.equal(current(s).laps,Number(from+done>=route.length));
          assert.deepEqual(s.dice,expected);
          assert.deepEqual(movement(s),{kind:'dice',from,total,done,to});
          assert.ok(validSave(s));
        }
        tick(s);
        assert.equal(current(s).pos,to);
      }
    }
  }
});
test('saved walks reject mismatched distance and position and still accept older saves',()=>{
  const s=createGame({size:28});current(s).pos=26;fixed(s,5);tick(s);tick(s);tick(s);
  assert.equal(current(s).pos,0);
  assert.equal(s.steps,3);
  for(const change of [
    a=>a.steps++, a=>a.steps=6, a=>a.players[0].pos++, a=>a.move.from--, a=>a.dice=[4],
    a=>a.move.kind='rail', a=>a.move.mode='double', a=>a.move.kind='event'
  ]) {
    const bad=structuredClone(s);change(bad);assert.equal(validSave(bad),false);
  }
  const old=structuredClone(s);
  old.version=2;delete old.move;
  assert.ok(validSave(old));
  assert.deepEqual(movement(old),movement(s));
  for(const game of [old,s]) {
    while(game.phase==='walk') tick(game);
    assert.equal(current(game).pos,3);
    assert.equal(current(game).laps,1);
  }
});
test('event steps and train travel never inflate the die result',()=>{
  const s=newGame();
  s.events=[EVENTS.findIndex(e=>e.type==='walk'&&e.value===3)];
  fixed(s,4);playRoll(s);
  assert.deepEqual(movement(s),{kind:'dice',from:0,to:4,total:4,done:4});
  select(s,'ok');
  assert.deepEqual(s.dice,[]);
  for(let done=0;done<=3;done++) {
    if(done) tick(s);
    assert.deepEqual(movement(s),{kind:'event',from:4,to:7,total:3,done});
    assert.equal(current(s).pos,4+done);
    assert.ok(validSave(s));
  }
  const t=newGame();current(t).pos=6;fixed(t,2);playRoll(t);
  assert.deepEqual(movement(t),{kind:'dice',from:6,to:8,total:2,done:2});
  const to=t.offer.options[0];select(t,to);
  assert.deepEqual(t.dice,[]);
  assert.deepEqual(movement(t),{kind:'rail',from:8,to});
  assert.equal(t.steps,0);
  assert.ok(validSave(t));
});
test('double die, lap and exact start are counted only once',()=>{
  for(let i=0;i<500;i++) {
    const s=newGame(4,i*177777);
    run(s,{type:'roll',mode:'double'});
    assert.equal(s.dice.length,2);
    for(const d of s.dice) assert.ok(d>=1&&d<=6);
    assert.equal(s.steps,s.dice[0]+s.dice[1]);
    assert.equal(current(s).items[2],0);
  }
  const s=newGame();
  current(s).pos=43;fixed(s,1);playRoll(s);
  assert.equal(current(s).cash,INITIAL+LAP+150);
  assert.equal(current(s).laps,1);
  assert.equal(s.phase,'end');
  const t=newGame();
  current(t).pos=43;fixed(t,2);playRoll(t);
  assert.equal(current(t).cash,INITIAL+LAP);
  assert.equal(t.offer.kind,'buy');
});
test('unowned land, insufficient cash, skipping a purchase',()=>{
  const s=newGame();
  stop(s,5);select(s,'skip');
  assert.equal(s.land[5],null);
  assert.equal(current(s).cash,INITIAL);
  tick(s);current(s).cash=250;stop(s,1);
  assert.equal(s.phase,'end');
  assert.equal(s.land[1],null);
});
test('one paid upgrade per turn and progressive same-route rents',()=>{
  const s=newGame();
  place(s,1,0);
  assert.equal(rent(s,1),140);
  assert.equal(bonus(s,1,0),0);
  for(const [id,rate,expected] of [[2,25,175],[3,50,210],[5,100,280]]) {
    place(s,id,0);
    assert.equal(bonus(s,1,0),rate);
    assert.equal(rent(s,1),expected);
  }
  const total=assets(s,0);
  run(s,{type:'upgrade',id:1});
  assert.equal(rent(s,1),520);
  assert.equal(assets(s,0),total);
  assert.equal(canUpgrade(s,1),false);
  assert.equal(act(s,{type:'upgrade',id:2}),false);
  fixed(s,1);playRoll(s);
  assert.equal(s.land[1].level,3);
  assert.equal(rent(s,1),800);
  assert.equal(assets(s,0),total+200);
  const t=newGame();
  place(t,1,0,3);
  stop(t,1);
  assert.equal(current(t).cash,INITIAL+180);
});
test('rent ownership and immunity apply exactly once',()=>{
  const s=newGame();place(s,1,1,2);stop(s,1);
  assert.equal(s.offer.due,260);
  select(s,'use');
  assert.equal(current(s).items[1],0);
  assert.equal(s.players[1].income,0);
  assert.equal(current(s).cash,INITIAL);
  const t=newGame();
  place(t,1,3,3);stop(t,1);select(t,'pay');
  assert.equal(t.players[3].cash,INITIAL+400);
  assert.equal(t.players[3].income,400);
  assert.equal(current(t).cash,INITIAL-400);
});
test('insolvency liquidates the cheapest property first at 75 percent, then pays the owner',()=>{
  const s=newGame();
  place(s,1,1,2);place(s,3,0);place(s,27,0);
  current(s).cash=100;
  assert.equal(refund(s,27),165);
  stop(s,1);select(s,'pay');
  assert.equal(s.land[27],null);
  assert.equal(s.land[3].owner,0);
  assert.equal(current(s).cash,5);
  assert.equal(s.players[1].income,260);
  assert.equal(current(s).out,false);
});
test('bankruptcy transfers only available funds and two players resolve immediately',()=>{
  const s=newGame(2);place(s,1,1,3);place(s,2,0);
  current(s).cash=20;
  stop(s,1);select(s,'pay');
  assert.equal(s.players[1].income,230);
  assert.equal(current(s).cash,0);
  assert.equal(current(s).out,true);
  assert.equal(s.land[2],null);
  tick(s);
  assert.equal(s.phase,'done');
  assert.equal(ranking(s)[0].id,1);
  assert.ok(validSave(s));
  assert.equal(act(s,{type:'tick'}),false);
});
test('quiz answers, explanation, rewards and no repeats before deck exhaustion',()=>{
  const s=newGame(), seen=new Set();
  for(let i=0;i<QUIZ.length;i++) {
    s.info=null;
    stop(s,i%2?11:39);
    const {q,order}=s.offer;
    assert.deepEqual([...order].sort(),[0,1,2]);
    assert.ok(!seen.has(q));
    seen.add(q);
    const cash=current(s).cash;
    select(s,order.indexOf(i%2));
    assert.equal(s.offer.kind,'answer');
    assert.equal(s.offer.right,i%2===0);
    assert.equal(current(s).cash-cash,i%2?60:300);
    assert.ok(validSave(s));
    select(s,'ok');
  }
  assert.equal(seen.size,QUIZ.length);
});
test('rail only allows offered places, charges once and bypasses lap reward',()=>{
  const s=newGame();
  stop(s,34);
  const opts=s.offer.options;
  assert.equal(new Set(opts).size,3);
  assert.ok(opts[0]<15);
  assert.equal(act(s,{type:'choose',value:34}),false);
  select(s,opts[0]);
  assert.equal(current(s).pos,opts[0]);
  assert.equal(current(s).cash,INITIAL-TICKET);
  assert.equal(current(s).laps,0);
  tick(s);
  assert.equal(s.offer.kind,'buy');
  const t=newGame();current(t).cash=0;stop(t,8);
  assert.equal(act(t,{type:'choose',value:t.offer.options[0]}),false);
  select(t,'skip');assert.equal(current(t).cash,80);
});
test('all chance outcomes safely change state including follow-up movement',()=>{
  for(const [i,e] of EVENTS.entries()) {
    const s=newGame();
    s.events=[i];stop(s,4);
    assert.equal(s.offer.e,i);
    select(s,'ok');
    if(e.type==='walk') {
      assert.equal(s.phase,'walk');
      while(s.phase==='walk') tick(s);
      tick(s);
      assert.equal(current(s).pos,4+e.value);
      assert.equal(s.offer.kind,'buy');
    }
    if(e.type==='bonus') assert.equal(current(s).cash,INITIAL+120);
    if(e.type==='cash') assert.equal(current(s).cash,INITIAL+e.value);
    if(e.type==='item') assert.equal(current(s).items[e.value],2);
    assert.ok(validSave(s));
  }
});
test('pouch overflow is turned into cash',()=>{
  const s=newGame();stop(s,22);current(s).items[0]=CAP;
  select(s,0);
  assert.equal(current(s).items[0],CAP);
  assert.equal(current(s).cash,INITIAL+150);
});
test('the starting seat rotates and inactive seats never get another turn',()=>{
  for(let n=2;n<=4;n++) {
    const s=newGame(n);
    const order=[];
    for(let i=0;i<n*3;i++) {
      order.push(s.turn);
      stop(s,22);select(s,0);tick(s);
    }
    assert.deepEqual(order,Array.from({length:n*3},(_,i)=>(i+Math.floor(i/n))%n));
    assert.equal(s.round,4);
  }
  const s=newGame();
  s.players[1].out=true;s.players[1].cash=0;
  for(let r=1;r<=20;r++) {
    const seen=[];
    for(let i=0;i<3;i++) {
      assert.equal(s.round,r);
      seen.push(s.turn);stop(s,22);select(s,0);tick(s);
    }
    assert.deepEqual(seen.sort(),[0,2,3]);
  }
  assert.equal(s.phase,'done');
});
test('malformed files and invalid commands cannot advance play',()=>{
  for(const edit of [
    s=>s.players[1].character=0, s=>s.players[1].cash=-10,
    s=>s.dice=[7], s=>s.steps=-1, s=>s.events=[1000],s=>s.questions=[1,1],
    s=>s.turn=8,s=>s.logs[0].pid=10,s=>s.logs[0].round='one',s=>s.logs=[],
    s=>s.players[0].items[1]=4,s=>s.land[4]={level:1,owner:0},
    s=>s.phase='end',s=>s.phase='dice',
    s=>{s.phase='choose';s.offer={kind:'rent',due:100,to:0}}
  ]) { const s=newGame();edit(s);assert.equal(validSave(s),false); }
  const s=newGame();
  const before=JSON.stringify(s);
  for(const a of [{type:'tick'},{type:'choose',value:'buy'},{type:'roll',mode:'fixed',value:0},{type:'upgrade',id:35}]) assert.equal(act(s,a),false);
  assert.equal(JSON.stringify(s),before);
  assert.equal(computer(s),null);
});
test('computer commands resolve 540 matches across all seat counts and lengths, including save checks on every step',()=>{
  const found=new Set();
  for(const n of [2,3,4]) for(const limit of LENGTHS) for(let i=0;i<30;i++) {
    const {s,events}=simulate(n,limit,(99911*i+8347)>>>0,true);
    assert.equal(s.phase,'done');
    assert.ok(!ranking(s)[0].out);
    assert.ok(s.round<=limit);
    for(const e of events) found.add(e);
  }
  assert.deepEqual([...found].sort(),['answer','buy','event','festival','gift','quiz','rail','rent']);
});

test('all cultural stops are distinct and the route visits all 17 Hubei jurisdictions',()=>{
  assert.equal(new Set(ALBUM.map(b=>b.art)).size,16);
  const areas=new Set(BOARD.filter(b=>b.city).map(b=>b.city.split(' · ')[0]));
  const names='武汉 黄石 十堰 宜昌 襄阳 鄂州 荆门 孝感 荆州 黄冈 咸宁 随州 恩施州 仙桃 潜江 天门 神农架林区'.split(' ');
  for(const name of names) assert.ok(areas.has(name),name);
  assert.equal(new Set(expandedIndex).size,28);
  for(const b of CLASSIC) {
    const updated=BOARD[expandedIndex[b.id]];
    assert.equal(updated.type,b.type);
    assert.equal(updated.name,b.name);
    assert.equal(updated.price,b.price);
  }
});
test('all stamps, milestone awards, repeat visits and festival sequences are per seat',()=>{
  const s=createGame();
  let cash=current(s).cash;
  for(const [number,b] of ALBUM.entries()) {
    s.info=null;
    stop(s,b.id);
    assert.ok(validSave(s));
    assert.equal(s.stamp.id,b.art-20);
    const prize=(number+1)%4?60:300;
    assert.equal(stampAward(number+1),prize);
    cash+=prize;
    assert.equal(current(s).cash,cash);
    if(b.type==='festival') {
      const sequence=s.offer.sequence;
      for(let i=0;i<sequence.length;i++) {
        assert.ok(validSave(s));
        assert.equal(s.offer.cursor,i);
        assert.equal(act(s,{type:'choose',value:100}),false);
        select(s,sequence[i]);
      }
      cash+=320;
      assert.equal(current(s).cash,cash);
    } else select(s,'skip');
    assert.equal(s.phase,'end');
    s.info=null;
    stop(s,b.id);
    assert.equal(s.stamp,null);
    assert.equal(current(s).cash,cash);
    assert.equal(current(s).stamps.length,number+1);
    if(b.type==='festival') {
      select(s,(s.offer.sequence[0]+1)%b.notes.length);
      cash+=80;
      assert.equal(current(s).cash,cash);
    } else select(s,'skip');
    assert.ok(validSave(s));
  }
  tick(s);
  assert.equal(s.stamp,null);
  assert.deepEqual(current(s).stamps,[]);
});
test('an old v2 game moves its assets exactly once, after completing any unfinished turn',()=>{
  for(const inFlight of [false,true]) {
    const s=createGame({size:28,limit:32,seed:121});
    s.version=2;
    for(const p of s.players) delete p.stamps;
    delete s.stamp;
    current(s).pos=21;
    s.players[1].pos=26;
    place(s,17,1,2);place(s,27,0,3);
    const before=assets(s,1);
    if(inFlight) {
      fixed(s,4);tick(s);tick(s);
      assert.equal(s.steps,3);
      assert.ok(validSave(s));
      restoreGame(s);
      assert.equal(s.land.length,28);
      while(s.phase==='walk') tick(s);
      assert.equal(current(s).pos,25);
      tick(s);select(s,0);select(s,'ok');tick(s);
    } else restoreGame(s);
    assert.equal(s.version,3);
    assert.equal(s.land.length,44);
    assert.equal(s.limit,32);
    assert.equal(s.players[0].pos,expandedIndex[inFlight?25:21]);
    assert.equal(s.players[1].pos,expandedIndex[26]);
    assert.equal(assets(s,1),before);
    assert.deepEqual(s.land[expandedIndex[17]],{owner:1,level:2});
    assert.deepEqual(s.land[expandedIndex[27]],{owner:0,level:3});
    assert.ok(validSave(s));
    const aside=structuredClone(s);
    restoreGame(s);
    assert.deepEqual(aside,s);
  }
});
test('an extension leaves pending dice, route, money and the random stream untouched',()=>{
  const s=createGame({limit:12});
  current(s).pos=41;
  fixed(s,5);
  const before=structuredClone(s);
  for(const value of [20,32,50,80,100]) {
    run(s,{type:'extend',value});
    assert.equal(s.limit,value);
    assert.equal(act(s,{type:'extend',value}),false);
    assert.deepEqual(movement(s),movement(before));
    assert.deepEqual(current(s),current(before));
    assert.equal(s.seed,before.seed);
    assert.ok(validSave(s));
  }
  assert.equal(act(s,{type:'extend',value:12}),false);
  playRoll(s);
  assert.equal(current(s).pos,2);
  assert.equal(current(s).laps,1);
});


test('opening cash is shared by every seat, chosen explicitly and old games keep their balances',()=>{
  assert.equal(newGame().initial,5000);
  for(const size of [28,44])for(const initial of [2200,5000,8000,12000]){
    assert.ok(PURSES.includes(initial));
    const s=createGame({size,initial});
    assert.ok(s.players.every(p=>p.cash===initial));
    assert.ok(validSave(s));assert.deepEqual(restoreGame(structuredClone(s)),s);
    assert.ok(s.logs[1].text.includes(initial.toLocaleString('en-US')));
    assert.ok(!validSave({...s,initial:initial+1}));
  }
  assert.throws(()=>createGame({initial:-1}));
  const legacy=createGame({initial:2200});
  delete legacy.initial;
  assert.ok(validSave(legacy));
  assert.equal(current(restoreGame(structuredClone(legacy))).cash,5000);
  const progressed=structuredClone(legacy);
  progressed.players[1].cash=1020;
  assert.deepEqual(restoreGame(progressed).players.map(p=>p.cash),[2200,1020,2200,2200]);
  fixed(legacy,3);assert.ok(validSave(legacy));
  assert.equal(restoreGame(legacy).players[0].cash,2200);
  assert.equal(legacy.initial,2200);
});

