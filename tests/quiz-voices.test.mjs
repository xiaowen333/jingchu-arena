import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
const files='study/phonemica/';
const content=async name=>JSON.parse(await readFile(files+name,'utf8'));
const lib=await content('long/stories.json');
const pack=await content('voices/quotes.json');
const originalCount=lib.stories.length;
Object.assign(lib.sources,pack.sources);
lib.quotes=pack.quotes;
lib.examples=pack.extra;
for(const record of lib.stories)record.audio=record.id+'.mp3';
for(const [id,record] of Object.entries(lib.examples))record.audio=id+'.mp3';
// Exercise the very same study-only data hook used for inline and network builds.
globalThis.document={getElementById:id=>id==='narratives'?{textContent:JSON.stringify(lib)}:null};
const {quotes,nativeIDs,spokenQuotes,quotePanel}=await import('../src/voices-in-quiz.js');
const {QUIZ}=await import('../src/data.js');
const {beginStudy,studyHTML,studyAnswer}=await import('../src/learning.js');
const {speakable,keyFor}=await import('../src/quiz-dub.js');
const {commitClips,RATE}=await import('../src/recordings.js');
delete globalThis.document;
const prefs={personal:true,local:true,voices:'mix',dub:true,readQuiz:true};
test('each oral example is one credited span of an existing Wuhan recording',async()=>{
  assert.equal(originalCount,17);
  assert.equal(nativeIDs.length,30);
  assert.equal(new Set(Object.values(quotes).map(x=>x.by.speaker)).size,5);
  assert.deepEqual((await readdir(files+'voices')).sort(),['quotes.json',...Object.keys(pack.extra).map(k=>k+'.mp3')].sort());
  for(const id of nativeIDs){
    const example=quotes[id];
    assert.ok(QUIZ[id]);
    assert.equal(spokenQuotes[example.key],example);
    assert.match(example.by.url,/^https:\/\/phonemica\.net\/x\/[a-z0-9]{24}\/[01]$/);
    assert.ok(example.start<example.end&&example.length>1);
    const audio=lib.examples[example.clip]||lib.stories.find(r=>r.id===example.clip);
    assert.ok(example.start>=audio.start&&example.end<=audio.end+.001);
    assert.equal(example.audio,example.clip+'.mp3');
    if(audio.captions){
      const extract=audio.captions.filter(([t])=>t>=example.from&&t<example.from+example.length-.001)
        .map(([,s])=>s).join('').replace(/[，、。]$/,'')+'。';
      assert.equal(example.text,extract);
    }else assert.equal(audio.text,example.text);
    const panel=quotePanel(id,prefs);
    assert.ok(panel.includes(example.by.speaker)&&panel.includes(example.by.url));
    assert.match(panel,/CC BY-NC-SA 4.0/);
  }
});
test('personal first, full spoken answers, examples before AI, and no automatic AI in people-only',async()=>{
  const who=(id,p=prefs,manual=false)=>speakable({id:'detail',question:id},p,manual).map(x=>x.source);
  for(const id of nativeIDs){
    const before=speakable({id:'question',question:id,order:[2,0,1]},prefs);
    assert.ok(!before.some(x=>x.source==='original'));
    assert.deepEqual(who(id),quotes[id].direct?['original']:['original','ai']);
    assert.deepEqual(who(id,{...prefs,voices:'only'}),['original']);
    assert.deepEqual(who(id,{...prefs,dub:false}),['original']);
    assert.deepEqual(who(id,{...prefs,voices:'guide'}),['ai']);
    assert.deepEqual(who(id,prefs,true),['ai']);
    assert.deepEqual(speakable({id:'quote',question:id},prefs,true).map(s=>s.key),['voice'+id]);
  }
  await commitClips(new Map([[keyFor(201,4),new Int16Array(RATE)]]));
  assert.deepEqual(who(201),['human']);
  assert.deepEqual(who(201,{...prefs,personal:false}),['original']);
});
test('street voices round preserves question IDs, reveals a source only after choosing and then rotates',()=>{
  const run=beginStudy('locals',undefined,prefs);
  assert.equal(run.items[0].id,201);
  assert.equal(run.items.length,5);
  assert.equal(new Set(run.items.map(x=>quotes[x.id].clip)).size,5);
  for(let k=0;k<5;k++){
    const card=run.items[k];
    assert.ok(nativeIDs.includes(card.id));
    assert.doesNotMatch(studyHTML(run,'',prefs)[1],/speaker-quote|phonemica\.net/);
    assert.equal(studyAnswer(run,card.order.indexOf(0)),true);
    const after=studyHTML(run,'',prefs)[1];
    assert.ok(after.includes(quotes[card.id].text));
    assert.match(after,/data-action="quote"/);
    run.index++;
  }
  assert.ok(!beginStudy('locals',undefined,prefs).items.some(c=>run.items.some(a=>a.id===c.id)));
});

test('catalogue, one-based deep links and studio slots agree for the whole deck',async()=>{
  const {catalogFor,advanceCatalog,entries,quizAddress}=await import('../src/question-index.js');
  const {pickQuestion}=await import('../src/learning.js');
  assert.equal(entries().length,300);
  assert.equal(entries({filter:'full'}).length,243);
  const missing=entries({filter:'missing'});
  assert.equal(missing.length,57);
  assert.equal(missing.reduce((n,e)=>n+e.missing,0),249);
  assert.equal(missing.find(row=>row.q===239).firstGap,239*5+1);
  assert.deepEqual(entries({filter:'native'}).map(row=>row.q),nativeIDs);
  assert.deepEqual(entries({text:'第　２０２题'}).map(row=>row.q),[201]);
  assert.ok(entries({text:'铫子'}).some(row=>row.q===201));
  assert.ok(entries({text:'ben'}).every(row=>quotes[row.q].by.speaker==='Ben'));
  assert.equal(entries({text:'<b>'}).length,0);
  for(const wrong of ['#quiz/000','#quiz/-1','#quiz/301','#quiz/1/2','#quiz/NaN'])
    assert.equal(quizAddress(wrong),null);
  const state=catalogFor();
  for(let i=0;i<QUIZ.length;i++){
    const match=quizAddress('#quiz/'+(i+1));
    assert.deepEqual(match,{type:'study',id:i});
    const selected=pickQuestion(match.id,advanceCatalog(state,i));
    assert.equal(selected.next,i+1===QUIZ.length?undefined:i+1);
    assert.equal(state.page,catalogFor(i).page);
    assert.deepEqual([...selected.items[0].order].sort(),[0,1,2]);
    assert.equal(selected.items[0].id,i);
    assert.ok(studyHTML(selected,'',prefs)[1].includes(QUIZ[i][0]));
  }
});
