import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {RATE,trimSound,importPack,exportPack,commitClips,getClip,clipCount} from '../src/recordings.js';
import {validCues,cueGroups,stops,lines} from '../src/guide.js';
import {BOARD} from '../src/data.js';
import {PLACE_SOUNDS} from '../src/place-sounds.js';
import {HEARING} from '../src/curriculum.js';
import {readFile} from 'node:fs/promises';
function sample(seconds,signal){
  const data=Float32Array.from({length:Math.round(RATE*seconds)},(_,i)=>signal(i/RATE));
  return {length:data.length,numberOfChannels:1,getChannelData(){return data;}};
}
const tone=t=>t>.46&&t<1.01?.45*Math.sin(t*2*Math.PI*330):0;

test('The 107 recordable cues are complete, stable and distinct',()=>{
  assert.equal(validCues.size,107);
  assert.deepEqual(cueGroups.map(([,list])=>list.length),[17,12,32,5,9,32]);
  for(const [n,[,list]] of cueGroups.entries()){
    for(const [i,c] of list.entries()){
      assert.ok(c.text.length);
      if(n===2){
        assert.equal(c.id,'stop'+c.place.art);
        assert.equal(stops[c.place.name],c.text);
      }else if(n===1)assert.equal(c.id,'roll'+(i+1));
      else assert.equal(c.text,lines[c.id][0]);
    }
  }
});
test('Imported sound is trimmed, normalized, bounded, and fades at each edge',()=>{
  const pcm=trimSound(sample(2,tone));
  assert.ok(pcm.length>RATE*.7&&pcm.length<RATE);
  assert.equal(pcm[0],0);assert.equal(pcm.at(-1),0);
  assert.ok(Math.max(...pcm)>26000&&Math.max(...pcm)<30000);
  assert.throws(()=>trimSound(sample(1,()=>0)),/没听清/);
  assert.throws(()=>trimSound(sample(20,tone)),/18/);
  assert.throws(()=>trimSound(sample(.14,()=>.4)),/太短/);
});
test('Sound pack roundtrip and malformed files cannot replace originals, even without storage',async()=>{
  const clip=trimSound(sample(1.3,tone));
  assert.equal(await commitClips(new Map([['welcome',clip],['roll6',clip]])),'temporary');
  assert.equal(clipCount(),2);
  const pack=exportPack();
  const result=await importPack(pack,validCues);
  assert.equal(result.size,2);
  assert.deepEqual(result.get('welcome'),clip);
  const data=JSON.parse(await pack.text()),pair=data.clips[0];
  for(const clips of [[],[pair,pair],[['not-a-cue',pair[1]]],[['welcome','q']],[null]]){
    await assert.rejects(importPack(new Blob([JSON.stringify({...data,clips})]),validCues));
    assert.strictEqual(getClip('welcome'),clip);
  }
  await assert.rejects(importPack(new Blob(['{']),validCues));
  await commitClips(new Map([['welcome',null],['roll6',null]]));
  assert.equal(clipCount(),0);
});
test('All listening tasks reference playable sources and include a silent equivalent',async()=>{
  const file=await readFile(new URL('../assets/textures.json',import.meta.url));
  const cuts=JSON.parse(file);
  assert.equal(Object.keys(cuts).length,22);
  assert.equal(Object.keys(PLACE_SOUNDS).length,32);
  for(const {name} of BOARD.filter(b=>b.type==='place')){
    const fx=PLACE_SOUNDS[name];
    assert.ok(fx.title&&fx.sequence.length);
    for(const [source,delay,rate] of fx.sequence){
      assert.ok(cuts[source]&&rate>0&&delay>=0);
      assert.ok(delay+cuts[source][1]/rate<6.6);
    }
  }
  assert.equal(Object.keys(HEARING).length,10);
  for(const {sequence,description} of Object.values(HEARING)){
    assert.ok(description.length>=13);
    assert.ok(sequence.length);
    for(const [name,start,rate] of sequence){
      assert.ok(cuts[name]&&rate>0&&start>=0);
      assert.ok(start+cuts[name][1]/rate<6.6);
    }
  }
});

test('The embedded voice bank covers every public prompt and no dynamic text',async()=>{
  const {DUB_TEXT,JOURNEY,PHRASES}=await import('../src/dialect.js');
  const {TOPIC}=await import('../src/curriculum.js');
  const {readdir}=await import('node:fs/promises');
  const keys=Array.from(validCues).sort();
  assert.deepEqual(Object.keys(DUB_TEXT).sort(),keys);
  assert.deepEqual((await readdir(new URL('../assets/wuhan/',import.meta.url))).sort(),keys.map(k=>k+'.mp3').sort());
  for(const [,items] of cueGroups)for(const c of items)assert.equal(c.text,DUB_TEXT[c.id]);
  for(const [i,d] of Array.from('一二三四五六七八九十').concat(['十一','十二']).entries())
    assert.equal(DUB_TEXT['roll'+(i+1)],d+'点！');
  assert.deepEqual(Object.keys(PHRASES).map(Number),TOPIC.flatMap((t,i)=>t===7?[i]:[]));
  for(const [i,stop] of JOURNEY.entries()){
    assert.equal(BOARD[stop.place].type,'place');
    assert.ok(HEARING[stop.card]);
    assert.equal(stop.captions[0][0],0);
    for(let j=1;j<stop.captions.length;j++)assert.ok(stop.captions[j][0]>stop.captions[j-1][0]);
    assert.equal(stop.captions.map(([,text])=>text).join(''),DUB_TEXT['trip'+i]);
  }
  for(const id of ['question','history','detail'])assert.ok(!DUB_TEXT[id]);
});
