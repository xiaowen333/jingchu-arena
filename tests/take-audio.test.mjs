import test from 'node:test';
import assert from 'node:assert/strict';
import {RATE} from '../src/recordings.js';
import {markers,segmentPCM} from '../src/take-audio.js';
function fake(length,sections){
  const pcm=new Float32Array(Math.ceil(length*RATE));
  for(const [from,to,hz=200] of sections)for(let i=Math.round(from*RATE);i<Math.round(to*RATE);i++)
    pcm[i]=.14*Math.sin(i*hz*Math.PI*2/RATE);
  return pcm;
}
const card=['武汉有哪几座山？','蛇山','龟山','东山','这几座山，跟江城的故事有么关系？'];
test('long breaths stay inside a line and cut points lie in the pauses',()=>{
  const data=fake(12.3,[[.2,1.1],[1.7,2.6],[3.52,4.1],[5.14,5.7],[6.71,7.2],[8.29,9.7],[10.39,11.97]]);
  const {cuts,uncertain}=markers(data,card);
  assert.equal(cuts.length,6);
  assert.ok(!uncertain);
  for(const [i,expected] of [0,3.06,4.62,6.205,7.745,12.3].entries())assert.ok(Math.abs(cuts[i]-expected)<.04);
  for(let i=0;i<5;i++){
    const pcm=segmentPCM(data,cuts[i],cuts[i+1]);
    assert.ok(pcm instanceof Int16Array);
    assert.ok(pcm.length>RATE*.4);
    assert.equal(Math.abs(pcm[0])+Math.abs(pcm[pcm.length-1]),0);
  }
  assert.ok(segmentPCM(data,cuts[4],cuts[5]).length>3.7*RATE);
});
test('one take keeps pauses, multiple lines without breaks require review',()=>{
  const clip=fake(5,[[0,1.1],[2.5,5]]);
  assert.deepEqual(markers(clip,['一口气念完']),{cuts:[0,5],uncertain:false});
  assert.equal(segmentPCM(clip,0,5).length,RATE*5);
  const guess=markers(clip,card);
  assert.ok(guess.uncertain);
  assert.equal(guess.cuts.length,6);
  for(let i=1;i<guess.cuts.length;i++)assert.ok(guess.cuts[i]-guess.cuts[i-1]>=.239);
});
test('silence, clipped syllables, empty selection and oversized recordings never silently save',()=>{
  const silence=fake(4,[]);
  assert.throws(()=>markers(silence,card));
  assert.throws(()=>markers(silence,[]));
  assert.throws(()=>segmentPCM(silence,0,1));
  assert.throws(()=>segmentPCM(fake(22,[[1,21]]),0,22),/18/);
  assert.throws(()=>markers(fake(.6,[[0,.4]]),card),/短/);
});
