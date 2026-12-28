import {QUIZ} from './data.js';
import {THEMES,TOPIC} from './curriculum.js';
import {cardKeys,take} from './quiz-dub.js';
import {getClip} from './recordings.js';
import {quotes,nativeIDs} from './voices-in-quiz.js';
import {icon,esc} from './art.js';

// Permanent numbers in the script, links and studio start at 1. Indexes used
// by the engine stay zero-based, regardless of the current filter or shuffle.
const PAGE=6;
const filters=[['all','全部'],['native','有原声'],['full','整题有声'],['missing','待补录']];
const clean=s=>s.normalize('NFKC').replace(/\s+/g,'').toLowerCase();
const search=QUIZ.map((row,q)=>clean([...row.slice(0,4),THEMES[TOPIC[q]][0],quotes[q]?.by.speaker||''].join('|')));
export const catalogFor=(id=0)=>({text:'',filter:'all',page:Math.floor(id/PAGE)});
export function advanceCatalog(state,id){
  const found=entries(state);
  const pos=found.findIndex(r=>r.q===id);
  if(pos<0)return;
  state.page=Math.floor(pos/PAGE);
  return found[pos+1]?.q;
}
export function quizAddress(hash){
  if(hash==='#quiz')return {type:'school'};
  if(hash==='#quiz/list')return {type:'catalog'};
  const number=Number(/^#quiz\/(\d{1,3})$/.exec(hash)?.[1]);
  if(number>=1&&number<=QUIZ.length)return {type:'study',id:number-1};
  return null;
}
export function entries({text='',filter='all'}={}){
  const keyword=clean(text);
  const number=/^(?:第)?0*(\d{1,3})(?:题)?$/.exec(keyword);
  const list=[];
  for(let q=0;q<QUIZ.length;q++){
    if(number?Number(number[1])!==q+1:!search[q].includes(keyword))continue;
    const slots=cardKeys[q].map(key=>getClip(key)||take(key));
    const missing=slots.filter(x=>!x).length;
    if(filter==='native'&&!quotes[q]||filter==='full'&&missing||filter==='missing'&&!missing)continue;
    const label=!missing?'整题有声':missing===5?'仅文字':missing===3&&slots[0]&&slots[4]?'题干和讲解':(5-missing)+'/5 句有声';
    list.push({q,label,missing,firstGap:missing?q*5+slots.findIndex(x=>!x):null});
  }
  return list;
}
export function catalogHTML(state){
  return ['题库点读',`<section class="q-index">
    <label class="q-search">${icon('book')}<input type="search" maxlength="60" aria-label="搜题号、关键词或讲述人" value="${esc(state.text)}" placeholder="搜题号、关键词或讲述人" enterkeyhint="search"></label>
    <div role="group" aria-label="按配音找题" class="q-filters">${filters.filter(([id])=>id!=='native'||nativeIDs.length).map(([id,label])=>
    `<button data-index-filter="${id}" aria-pressed="${state.filter===id}">${label}</button>`).join('')}</div>
    <div class="q-results"></div></section>`];
}
export function mountCatalog(dialog,state){
  const panel=dialog.querySelector('.q-index'),input=panel.querySelector('input');
  const results=panel.querySelector('.q-results');
  function render(){
    const found=entries(state),count=found.length;
    const pages=Math.max(1,Math.ceil(count/PAGE));
    state.page=Math.min(pages-1,Math.max(0,state.page));
    const from=state.page*PAGE;
    const page=found.slice(from,from+PAGE);
    results.innerHTML=`<div class="q-count">
      <span role="status">${count?'共 '+count+' 题':'冇搜到，再换个词试哈'}</span>
      ${pages>1?`<div><button data-index-turn="-1" aria-label="上一页" ${from?'':'disabled'}>上页</button><b>${state.page+1} / ${pages}</b><button data-index-turn="1" aria-label="下一页" ${state.page+1===pages?'disabled':''}>下页</button></div>`:''}
      </div>
      ${page.map(({q,label,missing,firstGap})=>`<div class="q-index-row">
      <button data-action="pick-question" data-value="${q}">
        <b>${q+1}</b><span>${esc(QUIZ[q][0])}<small>${THEMES[TOPIC[q]][0]}<i>·</i>${label}${quotes[q]?`<em>${icon('volume')}${esc(quotes[q].by.speaker)}原声</em>`:''}</small></span>
      </button>
      ${missing?`<button data-action="voicebook" data-value="${firstGap}" aria-label="给第 ${q+1} 题补录，还缺 ${missing} 句">${icon('mic')}补录</button>`:''}
      </div>`).join('')}
      ${count?'':'<button class="q-reset" data-index-filter="reset">看全部题目</button>'}
      <p class="caption">点题目答题，答完再听讲解。这里显示已有的录音，播放跟到你的声音设置走。</p>`;
  }
  input.oninput=()=>{state.text=input.value;state.page=0;render();};
  input.onkeydown=e=>{
    if(e.key==='Enter'&&!e.isComposing){
      e.preventDefault();
      results.querySelector('[data-action="pick-question"]')?.click();
    }
  };
  panel.onclick=e=>{
    const filter=e.target.closest('[data-index-filter]')?.dataset.indexFilter;
    const turn=e.target.closest('[data-index-turn]')?.dataset.indexTurn;
    if(!filter&&!turn)return;
    if(filter){
      if(filter==='reset')input.value=state.text='';
      state.filter=filter==='reset'?'all':filter;
      state.page=0;
      for(const btn of panel.querySelectorAll('.q-filters button'))
        btn.setAttribute('aria-pressed',String(btn.dataset.indexFilter===state.filter));
    }else state.page+=Number(turn);
    render();
    if(turn)results.querySelector('[data-index-turn="'+turn+'"]:enabled')?.focus({preventScroll:true});
    if(filter==='reset')input.focus();
  };
  render();
}
