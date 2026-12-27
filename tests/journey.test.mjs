import test from 'node:test';
import assert from 'node:assert/strict';
import {BOARD,CLASSIC,QUIZ} from '../src/data.js';
import {THEMES,LESSONS,TOPIC,NEARBY,LOCAL,topicCards} from '../src/curriculum.js';
import {act,createGame,current,validSave,computer,templates,restoreGame,stampAward,rent} from '../src/game.js';
import {EXHIBITS} from '../src/gallery.js';
import {beginStudy,studyAnswer,recordAnswer,schoolHTML} from '../src/learning.js';

const reload=s=>restoreGame(JSON.parse(JSON.stringify(s)));
const step=(s,command)=>{assert.ok(act(s,command));assert.ok(validSave(s));};
const pick=(s,value)=>step(s,{type:'choose',value});
function land(s,id,mode=1){
  s.phase='land'; s.info=null;s.offer=null;s.move=null;s.dice=[];s.steps=0;s.stamp=null;
  current(s).pos=id;
  step(s,{type:'tick',tourMode:mode});
}
test('All 300 cards belong to exactly one topic; local and exhibition links resolve',()=>{
  assert.equal(QUIZ.length,300);
  assert.equal(THEMES.length,9);
  assert.equal(new Set(QUIZ.map(q=>q[0])).size,QUIZ.length);
  assert.deepEqual(THEMES.flatMap((_,i)=>topicCards(i)).sort((a,b)=>a-b),QUIZ.map((_,i)=>i));
  for(const [id,q] of QUIZ.entries()){
    assert.equal(q.length,5);
    assert.equal(new Set(q.slice(1,4)).size,3);
    assert.ok(q.every(text=>text.trim()===text && text.length && !/[<>&]/.test(text)));
    assert.ok(q[4].length>9 && THEMES[TOPIC[id]]);
  }
  assert.equal(EXHIBITS.length,5);
  for(const e of EXHIBITS) {
    const ids=LESSONS[e.key];
    assert.ok(ids.length>=5&&ids.every(i=>!!QUIZ[i]));
    const run=beginStudy(e.key);
    assert.equal(new Set(run.items.map(c=>c.id)).size,5);
    assert.ok(run.items.every(c=>ids.includes(c.id)));
  }
  for(const b of BOARD.filter(b=>b.type==='place')){
    assert.ok(LOCAL[b.name].length);
    assert.ok(LOCAL[b.name].every(i=>!!QUIZ[i] && NEARBY[b.name].includes(i)));
  }
});
test('Every place on both routes offers related questions without repetition before exhaustion',()=>{
  for(const route of [BOARD,CLASSIC]){
    for(const b of route.filter(b=>b.type==='place')){
      const s=createGame({seed:423,size:route.length});
      const previous=new Set(),n=new Set(NEARBY[b.name]).size;
      for(let i=0;i<=n;i++){
        land(s,b.id);
        assert.equal(s.offer.kind,'visit');
        const {q,order}=s.offer;
        assert.deepEqual([...order].sort(),[0,1,2]);
        assert.ok(NEARBY[b.name].includes(q));
        if(i===0)assert.ok(LOCAL[b.name].includes(q));
        if(i<n)assert.ok(!previous.has(q));
        previous.add(q);
        pick(s,'skip');
        assert.equal(s.offer.kind,'buy');
        pick(s,'skip');
      }
    }
  }
});
test('A cultural stop and its explanation survive reload, charge rent once and cannot duplicate the stamp',()=>{
  let s=createGame({seed:8288});
  s.land[16]={owner:1,level:2};
  const fee=rent(s,16);
  const start=current(s).cash,owner=s.players[1].cash;
  land(s,16);
  assert.equal(s.offer.kind,'visit');
  assert.equal(s.stamp.prize,stampAward(1));
  const bonus=s.stamp.prize;
  assert.equal(current(s).cash,start+bonus);
  s=reload(s);
  for(const value of [-1,null,'ok',9,1.1]){
    const original=JSON.stringify(s);
    assert.equal(act(s,{type:'choose',value}),false);assert.equal(JSON.stringify(s),original);
  }
  pick(s,s.offer.order.indexOf(0));
  assert.equal(s.offer.kind,'story');
  assert.equal(current(s).cash,start+bonus+80);
  assert.equal(current(s).correct,1);
  assert.equal(act(s,{type:'choose',value:0}),false);
  s=reload(s);
  pick(s,'ok');assert.equal(s.offer.kind,'rent');assert.equal(s.offer.due,fee);
  assert.deepEqual(current(s).stamps,[2]);
  pick(s,'pay');
  assert.equal(current(s).cash,start+bonus+80-fee);
  assert.equal(s.players[1].cash,owner+fee);
  assert.equal(act(s,{type:'choose',value:'ok'}),false);
});
test('Wrong answers, pass, optional prompts and visits to owned sites do not change normal settlement',()=>{
  const s=createGame({seed:99});
  const cash=current(s).cash;
  land(s,1);
  pick(s,s.offer.order.indexOf(1));
  assert.equal(s.offer.kind,'story');assert.equal(s.offer.prize,0);assert.equal(current(s).cash,cash);
  pick(s,'ok');pick(s,'buy');assert.equal(s.land[1].level,1);
  land(s,1);pick(s,'skip');assert.equal(s.land[1].level,2);
  s.round=2;land(s,1,2);assert.equal(s.phase,'end');assert.equal(s.land[1].level,3);
  s.round=3;land(s,1,2);assert.equal(s.offer.kind,'visit');
  pick(s,'skip');assert.equal(s.phase,'end');
  land(s,2,0);assert.equal(s.offer.kind,'buy');
  land(s,11,0);assert.equal(s.offer.kind,'quiz');
  land(s,18);assert.equal(s.offer.kind,'festival');
});
test('Old snapshots preserve the original quiz order and reject altered tour prompts',()=>{
  const s=createGame({seed:114});
  s.questions=[5,0,47];land(s,11);
  assert.equal(s.offer.q,47);
  assert.match(QUIZ[47][0],/摆手舞/);
  assert.ok(validSave(reload(s)));
  land(s,1);
  const replace=mutator=>{const clone=reload(s);mutator(clone);assert.equal(validSave(clone),false);};
  replace(v=>v.offer.order=[0,0,2]);
  replace(v=>v.offer.q=12);
  replace(v=>v.tourSeen.push(v.offer.q));
  replace(v=>v.players[0].pos=9);
  replace(v=>delete v.tourSeen);
  pick(s,s.offer.order.indexOf(0));
  replace(v=>v.offer.prize=800);
  replace(v=>v.offer.right=0);
});
test('Practice progress and mistake review are independent of coins and handle double-clicks',()=>{
  assert.equal(beginStudy('review'),null);
  const s=createGame(),snap=JSON.stringify(s),run=beginStudy(0);
  assert.equal(run.items.length,5);
  for(const [index,card] of run.items.entries()){
    run.index=index;
    assert.equal(studyAnswer(run,5),undefined);
    assert.equal(studyAnswer(run,card.order.indexOf(index===1?1:0)),index!==1);
    assert.equal(studyAnswer(run,0),undefined);
  }
  const review=beginStudy('review');
  assert.deepEqual(review.items.map(q=>q.id),[run.items[1].id]);
  assert.equal(studyAnswer(review,review.items[0].order.indexOf(0)),true);
  assert.equal(beginStudy('review'),null);
  recordAnswer(7,false);
  assert.match(schoolHTML()[1],/错题重温 <strong>1/);
  assert.equal(JSON.stringify(s),snap);
});
test('New default and alternating challenges can finish 100-round multiplayer matches',()=>{
  for(const size of [28,44])for(const mode of [1,2])for(const seed of [127,34022,96201]){
    const s=createGame({players:templates(),size,limit:100,seed});
    let commands=0,questions=0;
    while(s.phase!=='done'){
      assert.ok(commands++<18000);
      let a=computer(s);
      if(!a&&s.phase==='ready')a={type:'roll'};
      if(!a&&s.phase==='choose'){
        const o=s.offer;
        if(o.kind==='visit'){
          if(mode===2)assert.equal(s.round%2,1);
          questions++;
        }
        const v={buy:'buy',rail:'skip',gift:2,quiz:0,visit:1,festival:'skip',rent:'pay'};
        a={type:'choose',value:v[o.kind]??'ok'};
      }
      assert.ok(act(s,a||{type:'tick',tourMode:mode}));
      if(s.phase==='choose'||s.phase==='done')assert.ok(validSave(s),s.offer?.kind);
    }
    assert.ok(questions>0);
  }
});

test('Narration covers all local stops and uses exactly the settled single or double dice',async()=>{
  const {stops,rollWords,dialogSpeech}=await import('../src/guide.js');
  const numerals=[...'零一二三四五六七八九十','十一','十二'];
  for(let i=1;i<=6;i++){
    assert.equal(rollWords({dice:[i]}),numerals[i]+'点！');
    for(let j=1;j<=6;j++)assert.equal(rollWords({dice:[i,j]}),numerals[i]+'加'+numerals[j]+'，共'+numerals[i+j]+'点！');
  }
  for(const b of BOARD.filter(b=>b.type==='place'))assert.ok(stops[b.name]?.length>7);
  const s=createGame();
  for(let i=0;i<QUIZ.length;i++){
    const order=i%2?[1,2,0]:[0,2,1];
    const card={id:i,selection:null,order},view={type:'study',value:{items:[card],index:0}};
    const expected=QUIZ[i][0]+' '+order.map((x,n)=>'甲乙丙'[n]+'，'+QUIZ[i][1+x]+'。').join(' ');
    assert.equal(dialogSpeech(view,s,true).text,expected);
    card.selection=2;
    assert.equal(dialogSpeech(view,s,true).text,'正确答案是，'+QUIZ[i][1]+'。'+QUIZ[i][4]);
  }
});
