import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {QUIZ} from '../src/data.js';
import {lobbyLines,take,keyFor,voiced,speakable,extras,gaps,recordedCards} from '../src/quiz-dub.js';
import {canRead,recordingIds,studioGroups} from '../src/guide.js';
import {commitClips,RATE} from '../src/recordings.js';

const preferences={personal:true,dub:true,local:true,voices:'mix'};
test('Wuhan cue sheet, missing prompts and all recorded fragments are accounted for',async()=>{
  const files=(path)=>readdir('assets/'+path);
  const voiceFiles=await files('arena');
  const cards=JSON.parse(await readFile('assets/quiz/times.json'));
  assert.deepEqual(voiceFiles.sort(),[...Object.keys(lobbyLines).map(k=>k+'.mp3'),'lines.json'].sort());
  assert.deepEqual((await files('quiz')).sort(),[...Object.keys(cards).map(k=>k+'.mp3'),'times.json'].sort());
  assert.equal(recordingIds.size,107+12+5*QUIZ.length);
  assert.equal(recordingIds.size,studioGroups.flatMap(([,v])=>v).length);
  for(const [,list] of extras)for(const row of list)assert.ok(row.id&&row.name&&row.text);
  assert.equal(voiced.length,243);
  assert.equal(gaps().length,223);
  assert.deepEqual(recordedCards(preferences),voiced);
  assert.deepEqual(recordedCards({...preferences,voices:'only'}),[]);
  assert.equal(Object.keys(cards).length,261);
  const empty=[],partial=[];
  let total=0,aliased=0,reused=0;
  for(let q=0;q<QUIZ.length;q++){
    const source=cards['c'+q];
    if(!source)empty.push(q+1);
    else if(!source.every(Boolean)){
      assert.deepEqual(source.map(Boolean),[true,false,false,false,true]);
      partial.push(q+1);
    }
    let end=-1;
    for(let i=0;i<5;i++){
      const piece=take(keyFor(q,i));
      if(!source?.[i]){
        if(piece){
          aliased++;
          if(piece.sourceKey==='trip1'){
            assert.equal(piece.text,'楼上');
            assert.ok(piece.length>.4&&piece.from+piece.length<1.3);
            continue;
          }
          const ref=take(piece.sourceKey);
          assert.ok(i>0&&i<4&&piece.shared&&!ref.shared);
          assert.equal(piece.text,QUIZ[q][i]);
          assert.equal(piece.file,ref.file);
          assert.ok(piece.from>=ref.from&&piece.length>.2);
          assert.ok(piece.from+piece.length<=ref.from+ref.length+.0001);
          if(piece.whole)reused++;
        }else assert.equal(piece,null);
        continue;
      }
      assert.ok(piece.from>end&&piece.length>.13&&piece.length<20);
      end=piece.from+piece.length;
      total++;
    }
    assert.equal(voiced.includes(q),!!source?.every(Boolean));
  }
  assert.equal(total,1251);
  assert.equal(aliased,26);
  assert.equal(reused,9);
  const range=(a,n)=>Array.from({length:n},(_,i)=>a+i);
  assert.deepEqual(empty,[...range(104,33),...range(251,4),285,286]);
  assert.deepEqual(partial,range(223,18));
});

test('all 300 questions, six shuffles and mixed recordings keep the displayed slot order',async()=>{
  const orders=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
  for(let q=0;q<QUIZ.length;q++){
    assert.equal(new Set(QUIZ[q].slice(1,4)).size,3);
    for(const order of orders){
      const spec={question:q,id:'question',order};
      const list=speakable(spec,preferences);
      assert.equal(speakable(spec,{...preferences,voices:'only'}).length,0);
      assert.equal(canRead(spec,preferences),!!list.length);
      const selections=list.filter(v=>v.slot>=0);
      const all=order.every(i=>take(keyFor(q,i+1)));
      assert.deepEqual(selections.map(v=>v.slot),all?[0,1,2]:[]);
      for(const part of selections)assert.equal(part.key,keyFor(q,order[part.slot]+1));
      if(voiced.includes(q)){
        assert.equal(list.length,4);
        assert.equal(speakable({...spec,id:'detail'},preferences)[0].key,keyFor(q,4));
      }
    }
  }
  const q=voiced[0],card={question:q,id:'question',order:[1,2,0]};
  const sample=new Int16Array(RATE);
  const map=new Map([[keyFor(q,0),sample],[keyFor(q,2),sample]]);
  await commitClips(map);
  assert.deepEqual(speakable(card,preferences).map(x=>x.source),['human','human','ai','ai']);
  assert.deepEqual(speakable(card,{...preferences,dub:false}).map(x=>x.slot),[-1]);
  assert.equal(speakable(card,{...preferences,personal:false})[0].source,'ai');
  const target=Math.floor(gaps()[0]/5);
  const missing=gaps().filter(n=>Math.floor(n/5)===target);
  await commitClips(new Map(missing.map(n=>[keyFor(target,n%5),sample])));
  assert.deepEqual(gaps().length,223-missing.length);
  assert.ok(recordedCards(preferences).includes(target));
  assert.ok(!recordedCards({...preferences,personal:false}).includes(target));
});
