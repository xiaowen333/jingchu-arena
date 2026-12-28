// Continuous, attributed recordings. The original-only edition contains no oral history.
import {esc,icon} from './art.js';
import {archive as data,recorded,credit} from './stories.js';

function segment(item,key){
  const clip=recorded[item.clip]||data.examples[item.clip];
  const start=clip.start+item.from;
  return {...item,key,by:data.sources[clip.source],audio:clip.audio,start,end:start+item.length};
}
export const quotes=Object.fromEntries(Object.entries(data.quotes||{}).map(([q,item])=>
  [q,segment(item,'voice'+q)]));
export const words=Object.fromEntries(Object.entries(data.words||{}).map(([id,item])=>
  [id,segment(item,'word'+id)]));
export const nativeIDs=Object.keys(quotes).map(Number);
export const spokenQuotes=Object.fromEntries([...Object.values(quotes),...Object.values(words)]
  .map(item=>[item.key,item]));
export function quotePanel(q,prefs){
  const item=quotes[q];
  if(!item)return '';
  return `<aside class="speaker-quote" data-quote="${q}">
    <div class="speaker-header">
      <button data-action="quote" data-value="${q}" aria-pressed="false" aria-label="听真人原声" ${prefs.muted?'disabled':''}>
        ${icon('volume')}<span>${prefs.muted?'已静音':'听原声'}</span></button>
      <div><b>${esc(item.topic)}</b><small>${esc(item.by.speaker)} · ${esc(item.by.region)} · ${Math.round(item.length)} 秒</small></div>
    </div>
    <blockquote>“${esc(item.text)}”</blockquote>
    <details><summary>原声出处和许可</summary>${credit(item)}</details>
  </aside>`;
}
