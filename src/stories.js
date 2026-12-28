// The licensed material is injected by the study build only. Treat each
// recording as a single oral-history excerpt, never a voice for game text.
import {esc,icon} from './art.js';
const data=typeof document!=='undefined'&&document.getElementById('narratives');
export const archive=data?JSON.parse(data.textContent):{stories:[],sources:{}};
export const stories=archive.stories.map((s,index)=>({...s,index,by:archive.sources[s.source]}));
export const hasNarratives=stories.length>0;
export const recorded=Object.fromEntries(stories.map(s=>[s.id,s]));
export const totalTime=stories.reduce((sum,s)=>sum+s.seconds,0);
export const nativeTime=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
export function captionAt(card,t){
  let i=0;
  while(i+1<card.captions.length&&card.captions[i+1][0]<=t)i++;
  return card.captions[i][1];
}
export const longEntry=()=>hasNarratives?`<button class="oral-entry true-story" data-action="wuhan">${icon('mic')}<span><b>武汉人讲武汉</b><small>3 位讲述人 · ${stories.length} 段长句 · ${nativeTime(totalTime)}</small></span><strong>听原声 ${icon('next')}</strong></button>`:'';
const link='target="_blank" rel="noopener noreferrer external"';
export function credit(card){
  const {by,start,end}=card;
  return `<b>${esc(by.speaker)} · ${by.region} · ${by.year}</b>
    <p>乡音苑 Phonemica　<a href="${esc(by.url)}" ${link}>《${by.title}》</a>　${nativeTime(start)}–${nativeTime(end)}</p>
    <p>原速连续节选，低频过滤、音量平衡、淡入淡出、转码。字幕和听题为游戏整理。编者为 Kellen Parker van Dam、Steve Hansen、Qi Jiayao。</p>
    <p><a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" ${link}>CC BY-NC-SA 4.0</a> · 署名、非商业性使用、相同方式共享。场景为游戏创作。</p>`;
}
export const onlyPeople=prefs=>hasNarratives&&prefs.voices==='only'&&prefs.local;
export const useStories=prefs=>hasNarratives&&prefs.local&&prefs.voices!=='guide';
export const places={
  '起点':['wuchang','wuhanese'],
  '黄鹤楼':['simenkou','wuchang'],
  '东湖':['wuchang','lotus'],
  '武汉大学':['fiction','wuchang'],
  '汉剧院':['date'],
  '江汉路':['date','grandma','wedding'],
  '汉绣坊':['grandma','wedding'],
  '古琴台':['wuhanese'],
  '热干面':['stew','kitchen','clay'],
  '小龙虾':['lotus','clay','stew'],
  '高铁站':['accent','hometown','wuhanese']
};
export function storyFor(name,n=0){
  const ids=places[name];
  return ids&&recorded[ids[n%ids.length]];
}


const stampKey='jingchu.wuhan.1';
function getStamps(){
  try{
    const values=JSON.parse(localStorage.getItem(stampKey));
    if(Array.isArray(values))return new Set(stories.map(s=>s.id).filter(id=>values.includes(id)));
  }catch{}
  return new Set();
}
export const stamps=getStamps();
export function stamp(id){
  stamps.add(id);
  try{localStorage.setItem(stampKey,JSON.stringify(Array.from(stamps)));}catch{}
}
