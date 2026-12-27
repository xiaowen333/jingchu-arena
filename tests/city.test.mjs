import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {siteAt,landscape} from '../src/jiangcheng.js';
import {beginStudy} from '../src/learning.js';
import {AT_STOP} from '../src/curriculum.js';
import {BOARD,CLASSIC,QUIZ} from '../src/data.js';
import {gates,constrain,castOff,sail} from '../src/course.js';
import {pips} from '../src/art.js';
import {captionAt} from '../src/stories.js';
test('the actor and the rendered chip share all 72 3D locations and the start wrap',()=>{
  for(const route of [BOARD,CLASSIC]){
    const {sites,sections}=landscape(route,0);
    assert.equal(sections.length,route.length);
    assert.deepEqual(sites.map(s=>s.pos.y),route.map(()=>1));
    assert.ok(siteAt(route.length,route.length).pos.distanceTo(sites[0].pos)<1e-7);
    for(let i=0;i<route.length;i++){
      const g=sections[i],c=g.attributes;
      assert.ok(c.position.count>100&&g.index.count>100);
      assert.equal(c.normal.count,c.position.count);
      assert.equal(c.tint.count,c.position.count);
      assert.ok(c.position.array.every(Number.isFinite));
      assert.ok(c.normal.array.every(Number.isFinite));
      const start=sites[i].pos,end=sites[(i+1)%route.length].pos,half=siteAt(i+.5,route.length).pos;
      assert.ok(half.distanceTo(start)<half.distanceTo(end)*1.1);
      assert.ok(half.distanceTo(start)<start.distanceTo(end)*.52);
      assert.ok(half.distanceTo(end)<start.distanceTo(end)*.52);
      g.dispose();
    }
  }
  for(let n=1;n<=6;n++)assert.equal(new Set(pips[n]).size,n);
});
test('every stop offers at least five different local practice questions',()=>{
  for(const b of [...BOARD,...CLASSIC]){
    const bank=AT_STOP[b.name];
    assert.ok(bank&&new Set(bank).size>=5,b.name);
    const runs=Array.from({length:bank.length},()=>beginStudy('stop-'+b.name));
    for(const run of runs){
      assert.equal(run.place,b.name);
      assert.equal(run.items.length,1);
      assert.ok(bank.includes(run.items[0].id));
    }
    assert.equal(new Set(runs.map(r=>r.items[0].id)).size,bank.length,b.name);
    for(const i of bank)assert.ok(QUIZ[i]?.[4],b.name+' '+i);
  }
});
test('the oars brake at both banks and each ring is reachable at varying frame rates',()=>{
  for(const dt of [1/120,1/60,.04,.077,1/10]){
    const b=castOff();
    for(const stick of [{x:1,z:1},{x:1,z:-1},{x:-1,z:1},{x:-1,z:-1}]){
      for(let i=0;i<530;i++){
        sail(b,dt,stick);
        assert.ok(Math.abs(b.bank)<.16&&b.speed<=3.02);
        assert.deepEqual(constrain(b.x,b.z),{x:b.x,z:b.z});
        assert.ok(Number.isFinite(b.heading));
      }
    }
    for(const target of gates){
      assert.ok(target.choices[target.answer]);
      b.goal=target;
      for(let i=0;i<1200;i++)if(sail(b,dt,null))break;
      assert.ok(Math.hypot(target.x-b.x,target.z-b.z)<=.81);
      assert.equal(b.speed,0);b.leg++;
    }
  }
});
test('native speech is continuous, credited, captioned and has no missing listening answers',async()=>{
  const data=JSON.parse(await readFile('study/phonemica/long/stories.json','utf8'));
  assert.equal(data.stories.length,17);
  assert.equal(new Set(data.stories.map(s=>s.id)).size,17);
  assert.equal(Object.keys(data.sources).length,3);
  for(const c of data.stories){
    const src=data.sources[c.source];
    assert.ok(src.url.startsWith('https://phonemica.net/x/'));
    const clip=await readFile('study/phonemica/long/'+c.id+'.mp3');
    assert.ok(clip.includes(src.url)&&clip.includes('CC BY-NC-SA'));
    assert.equal(c.captions[0][0],0);
    assert.ok(Math.abs(c.start+c.seconds-c.end)<.001);
    for(const [t,text]of c.captions)assert.equal(captionAt(c,t+.001),text);
    assert.equal(captionAt(c,c.seconds),c.captions.at(-1)[1]);
    assert.ok(c.quiz.options[c.quiz.answer]);
  }
});


import {AT_MIC} from '../src/listening.js';
import {createGame,act,validSave,restoreGame} from '../src/game.js';
const atStop=(b,heard=[],opts={})=>{
  const s=createGame({seed:43});
  s.players[0].pos=b.id-1;
  if(heard.length)s.heard=heard.slice();
  assert.ok(act(s,{type:'roll',mode:'fixed',value:1}));
  while(s.phase!=='choose')assert.ok(act(s,{type:'tick',tourMode:1,listening:true,...opts}));
  assert.ok(validSave(s));
  return s;
};
test('all 17 native questions use their own progress but the correct visit or stall prize',async()=>{
  const data=JSON.parse(await readFile('study/phonemica/long/stories.json','utf8'));
  const ids=new Set(data.stories.map(x=>x.id));
  assert.deepEqual(new Set(Object.values(AT_MIC).flat()),ids);
  assert.ok(data.stories.every(x=>x.note?.length>10));
  for(const [place,list] of Object.entries(AT_MIC)){
    const b=BOARD.find(s=>s.name===place);
    const food=b.type==='quiz';
    const done=[];
    for(const id of list){
      const state=atStop(b,done);
      assert.equal(state.offer.tale,id);
      assert.equal(state.offer.kind,food?'quiz':'visit');
      const restored=restoreGame(structuredClone(state),false);
      assert.ok(validSave(restored));
      assert.equal(restored.offer.tale,undefined);
      assert.equal(restored.offer.q,state.offer.q);
      for(const ans of [0,1,2]){
        const s=structuredClone(state),cash=s.players[0].cash;
        const slot=s.offer.order.indexOf(ans),prize=food?(ans?60:300):(ans?0:80);
        assert.ok(act(s,{type:'choose',value:slot}));
        assert.ok(validSave(s));
        assert.ok(validSave(restoreGame(structuredClone(s),false)));
        assert.equal(s.players[0].cash,cash+prize);
        assert.equal(s.players[0].correct,ans===0?1:0);
        assert.equal(s.offer.tale,id);
        assert.deepEqual(s.heard,[...done,id]);
        assert.equal(act(s,{type:'choose',value:slot}),false);
        assert.ok(act(s,{type:'choose',value:'ok'}));
        assert.ok(validSave(s));
      }
      done.push(id);
    }
    assert.equal(atStop(b,done).offer.tale,undefined);
  }
});
test('switch to the same text deck, preserve the seed, validate ids and reject repeat prizes',()=>{
  for(const b of BOARD.filter(x=>AT_MIC[x.name])){
    const s=atStop(b);
    const old=atStop(b,[],{listening:false});
    for(const tale of ['__proto__','<svg>',5,{},null]){
      const clone=structuredClone(s);
      clone.offer.tale=tale;
      assert.equal(validSave(clone),false);
    }
    assert.equal(validSave({...s,heard:[s.offer.tale]}),false);
    assert.equal(validSave({...s,heard:['bad']}),false);
    assert.equal(validSave({...s,heard:['lotus','lotus']}),false);
    assert.ok(act(s,{type:'choose',value:'text'}));
    assert.deepEqual(s,old);
    assert.equal(act(s,{type:'choose',value:'text'}),false);
    assert.ok(validSave(s));
  }
});
