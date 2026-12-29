import {moreReading} from './listen-related.js';
import {listenChoices} from './listen-choices.js';
import {nativeIDs,quotePanel,quotes} from './voices-in-quiz.js';
import {recordedCards} from './quiz-dub.js';
import {QUIZ, BOARD} from './data.js';
import {THEMES,TOPIC,LESSONS,HEARING,topicCards,AT_STOP} from './curriculum.js';
import {icon,sceneIcon} from './art.js';
import {EXHIBITS} from './exhibits.js';
import {hasStories} from './oral.js';
import {DUB_TEXT,PHRASES} from './dialect.js';

const KEY='jingchu.learning.1';
const progress=new Array(QUIZ.length).fill(0);
const recent=new Map();
try{
  const saved=JSON.parse(localStorage.getItem(KEY));
  if(Array.isArray(saved))progress.forEach((_,i)=>progress[i]=[-1,1].includes(saved[i])?saved[i]:0);
}catch{/* Private play keeps progress only until this page closes. */}
export function recordAnswer(id,correct) {
  if(!Number.isInteger(id)||!QUIZ[id])return;
  progress[id]=correct?1:-1;
  try{localStorage.setItem(KEY,JSON.stringify(progress));}catch{/* Session only. */}
}
const missed=()=>progress.flatMap((v,i)=>v===-1?[i]:[]);
const mastered=ids=>ids.filter(i=>progress[i]===1).length;
const all=QUIZ.map((_,i)=>i);
function shuffle(data) {
  const deck=[...data];
  for(let j=deck.length-1;j>0;j--){
    const n=Math.floor(Math.random()*(j+1));
    [deck[j],deck[n]]=[deck[n],deck[j]];
  }
  return deck;
}
const titleFor=key=>key==='locals'?'街坊开讲':key==='voiced'?'武汉话听题局':key==='all'?'荆楚小测':key==='review'?'错题重温':
    THEMES[key]?.[0]||EXHIBITS.find(x=>x.key===key)?.name;
export function beginStudy(key,observation,prefs) {
  const review=key==='review';
  const place=typeof key==='string'&&key.startsWith('stop-')&&key.slice(5);
  const source=place?AT_STOP[place]:key==='locals'?nativeIDs:key==='voiced'?recordedCards(prefs):key==='all'?all:review?missed():THEMES[key]?topicCards(key):LESSONS[key];
  if(!source?.length) return null;
  const old=recent.get(key)||[];
  const weight=i=>(old.includes(i)?3:0)+(progress[i]===0?0:progress[i]===-1?1:2);
  const pool=shuffle(source).sort((a,b)=>weight(a)-weight(b));
  // The first visit starts with a storyteller giving the whole answer.
  // Later hands still use the player's history and variety preference.
  const introduction=key==='locals'&&!old.length&&progress[201]===0&&quotes[201]?.direct;
  const pos=pool.indexOf(introduction?201:observation);
  if(pos>=0)pool.unshift(...pool.splice(pos,1));
  let ids=pool.slice(0,place?1:5);
  if(key==='locals'){
    // A long episode may illustrate several different expressions. Save
    // the other excerpts of that episode for another round.
    const used=new Set();
    ids=pool.filter(q=>{
      const clip=quotes[q].clip;
      if(used.has(clip))return false;
      used.add(clip);return true;
    }).slice(0,5);
  }
  recent.set(key,place?[...old,...ids].slice(1-source.length):ids);
  return {key,observation,place,title:place?place+' · 本站一问':titleFor(key),index:0,items:ids.map(id=>({id,order:shuffle([0,1,2]),selection:null}))};
}
export function studyAnswer(run,slot){
  const card=run.items[run.index];
  if(!card||card.selection!==null||!Number.isInteger(slot)||!Number.isInteger(card.order[slot]))return;
  card.selection=slot;
  const right=card.order[slot]===0;
  recordAnswer(card.id,right);
  return right;
}
export function pickQuestion(id,next){
  if(!Number.isInteger(id)||!QUIZ[id])return null;
  return {key:'picked',title:'第 '+(id+1)+' 题',index:0,next,
    items:[{id,order:shuffle([0,1,2]),selection:null}]};
}
export function phraseClue(q,prefs,answered=false){
  if(!PHRASES[q])return '';
  const example=({0:0,2:0,5:0,33:4,221:1,222:0,231:5,235:5})[q];
  return `<div class="listen-task dialect-example">
    <div><button class="hear-phrase" data-action="phrase" data-value="${q}" aria-pressed="false" ${prefs.muted?'disabled':''}>
      ${icon(prefs.muted?'muted':'volume')}<span>${prefs.muted?'已静音':'听武汉话'}</span></button>
      <p>“${DUB_TEXT['phrase'+q]}”</p></div>
    ${answered?`<p class="meaning">普通话　${PHRASES[q][1]}</p>`:''}
    ${answered&&hasStories&&example!==undefined?`<button class="hear-origin" data-action="oral" data-value="${example}">${icon('volume')}听武汉人怎么说${icon('next')}</button>`:''}
  </div>`;
}
export function soundClue(q,prefs,answered=false){
  if(PHRASES[q])return phraseClue(q,prefs,answered);
  const cue=HEARING[q];if(!cue)return '';
  const silent=prefs.muted||!prefs.sound;
  return `<div class="listen-task">
    <div><button class="play-clue" data-action="clue" data-value="${q}" aria-pressed="false" ${silent?'disabled':''}>
      ${icon('volume')}<span>${silent?'已静音':'播放声音'}</span>
      <i aria-hidden="true">${Array.from({length:8},(_,i)=>`<b style="--i:${i}"></b>`).join('')}</i></button>
      <button class="text-clue" data-action="text-clue" aria-expanded="${silent}">${silent?'收起提示':'文字线索'}</button></div>
    <p class="clue-copy" ${silent?'':'hidden'}>${cue.description}</p>
    </div>`;
}
export function schoolHTML(prefs){
  const voiced=recordedCards(prefs);
  const total=mastered(all),wrong=missed().length;
  return ['荆楚文化问答',`<div class="study-banner">
    <div><b>已掌握 <strong>${total}</strong> / ${QUIZ.length} 题</b><p>一把 5 题 · 答完听故事</p></div>
    <button class="btn primary" data-action="start-study" data-value="all">随机挑战${icon('next')}</button>
    </div>
    <button class="hearing-entry" data-action="start-study" data-value="8">
      ${icon('volume')}<b>听声识荆楚</b><span>听音效猜风物</span><small>${mastered(LESSONS.hearing)}/${LESSONS.hearing.length}</small>${icon('next')}
    </button>
    <button class="hearing-entry voiced-entry" data-action="start-study" data-value="voiced">${icon('mic')}<b>武汉话听题局</b><span>${voiced.length?'配好音的题':'先调一哈声音'}</span><small>${mastered(voiced)}/${voiced.length}</small>${icon('next')}</button>
    ${nativeIDs.length?`<button class="hearing-entry native-entry" data-action="start-study" data-value="locals">
      ${icon('volume')}<b>街坊开讲</b><span>答完听武汉人讲原话</span><small>${mastered(nativeIDs)}/${nativeIDs.length}</small>${icon('next')}</button>`:''}
    <div class="study-title"><b>想答哪一门？</b>
      <button data-action="catalog">${icon('book')}题库点读</button>
      <button data-action="start-study" data-value="review" ${wrong?'':'disabled'}>${icon('restart')}错题重温 <strong>${wrong}</strong></button></div>
    <div class="theme-grid">${THEMES.slice(0,8).map(([name,hint],key)=>{
      const ids=topicCards(key),ok=mastered(ids);
      return `<button data-action="start-study" data-value="${key}" aria-label="${name}">
        ${sceneIcon(BOARD[[42,1,36,18,6,28,11,3][key]])}
        <span><b>${name}</b><small>${key===7?'听武汉话猜意思':hint}</small></span>
        <span class="theme-count">${ok}/${ids.length}</span>
        <i style="--done:${100*ok/ids.length}%"></i>
      </button>`;
    }).join('')}</div>
    ${hasStories?`<button data-action="oral" class="hear-origin extra-oral">${icon('volume')}武汉人自己讲 · 6 道原声听辨题${icon('next')}</button>`:''}
    <p class="caption">这里练习不扣对局的金币。错题在本机给你记到，下回答对了就划掉。</p>`];
}
function ended(run) {
  const correct=run.items.filter(c=>!c.order[c.selection]).length;
  const another=run.key==='review'&&!missed().length?'all':run.key;
  return [run.title,`<div class="scorecard">
    ${icon('trophy')}<strong>答对 ${correct} / ${run.items.length} 题</strong>
    <h3>${correct===run.items.length?'全答对了，蛮扎实！':'冇得事，再来一把！'}</h3>
    </div><div class="study-summary">${run.items.map(c=>`<div class="${c.order[c.selection]?'miss':'hit'}">
      ${icon(c.order[c.selection]?'close':'check')}<span>${QUIZ[c.id][0]}<b>${QUIZ[c.id][1]}</b></span>
    </div>`).join('')}</div>
    <div class="actions"><button class="btn soft" data-action="back">返回</button>
    <button class="btn primary" data-action="again" data-value="${another}">${another==='review'?'重温错题':another===run.key?'再来一把':'随机挑战'}${icon('next')}</button></div>`];
}
export function studyHTML(run,readButton='',prefs={}) {
  const {title,index,items}=run;
  if(index===items.length)return ended(run);
  const card=items[index],q=QUIZ[card.id],answered=card.selection!==null,correct=answered&&!card.order[card.selection];
  const picked=run.key==='picked';
  const repeat=run.next==null;
  const controls=picked?`<button class="btn soft" data-action="back">回题库</button><button class="btn primary" data-action="pick-question" data-value="${run.next??card.id}">${repeat?'再答一遍':'下一题'}${icon(repeat?'restart':'next')}</button>`:
    run.place?`<button class="btn soft" data-action="back">回到景点</button><button class="btn primary" data-action="again" data-value="${run.key}">再来一题${icon('next')}</button>`:`<button class="btn primary" data-action="next-study">${index+1===items.length?'看一哈成绩':'下一题'}${icon('next')}</button>`;
  return [title,`<div class="study-meter">
      ${items.map((a,i)=>`<span class="${a.selection!==null?a.order[a.selection]===0?'hit':'miss':i===index?'here':''}"></span>`).join('')}
    </div>
    <div class="study-category"><span>${run.observation===card.id?(TOPIC[card.id]===8?'刚才的声音':'展品观察题'):THEMES[TOPIC[card.id]][0]}</span>${readButton}<b>${picked?'题库点读':'第 '+(index+1)+' / '+items.length+' 题'}</b></div>
    <p class="question">${q[0]}</p>${soundClue(card.id,prefs,answered)}<div class="choices">
    ${card.order.map((option,i)=>{
      const chosen=card.selection===i;
      const kind=answered?option===0?'hit':chosen?'miss':'':'';
      return `<button data-action="answer-study" data-value="${i}" class="btn answer-option ${kind}" ${answered?'disabled':''}>
      <i>${'甲乙丙'[i]}</i><strong>${q[option+1]}</strong>
      ${kind?icon(kind==='hit'?'check':'close'):!answered?icon('next'):''}</button>`;
    }).join('')}</div>
    ${answered?`<div class="explain ${correct?'hit':'miss'}" role="status"><b>${correct?'答对咧！':'正确答案是「'+q[1]+'」'}</b><p>${q[4]}</p>${listenChoices(card.id,prefs,card.order)}${quotePanel(card.id,prefs)}${moreReading(card.id,prefs)}</div>
      <div class="actions">${controls}</div>`:''}`];
}
