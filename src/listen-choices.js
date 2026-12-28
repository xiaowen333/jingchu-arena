// Only attached to resolved questions. One click plays exactly one documented span.
import {QUIZ} from './data.js';
import {keyFor,sharedWord,speakable} from './quiz-dub.js';
import {words} from './voices-in-quiz.js';
import {credit} from './stories.js';
import {esc,icon} from './art.js';

export function listenChoices(q,prefs,order=[0,1,2]){
  const indices=order.map(i=>i+1);
  if(!indices.some(i=>sharedWord(keyFor(q,i))))return '';
  const credits=[];
  const buttons=indices.map(index=>{
    const [piece]=speakable({id:'word',question:q,index},prefs,true);
    if(!piece)return '';
    const label=QUIZ[q][index],original=words[keyFor(q,index)];
    const name=piece.source==='human'?'自录':piece.source==='native'?'原声':'AI';
    const by=piece.source==='native'?original.by.speaker:name;
    if(piece.source==='native')credits.push(`<p>「${esc(label)}」 · 原录音第 ${original.start.toFixed(3)} 至 ${original.end.toFixed(3)} 秒</p>${credit(original)}`);
    return `<button type="button" data-action="hear-word" data-value="${index}" data-word="${esc(label)}" data-source="${name}"
      data-kind="${piece.source}" aria-pressed="false" aria-label="听${name}「${esc(label)}」" ${prefs.muted?'disabled':''}>
      ${icon('volume')}<span>${esc(label)}</span><small>${esc(by)}${piece.source==='native'?'原声':''}</small></button>`;
  }).join('');
  if(!buttons)return '';
  return `<aside class="hear-choices" aria-label="点听选项">
    <div>${buttons}</div>
    ${credits.length?`<details><summary>选项原声出处</summary>${credits.join('')}</details>`:''}
  </aside>`;
}
