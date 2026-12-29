import {icon} from './art.js';

export const EXHIBITS=[
  {key:'tower',name:'黄鹤楼',short:'黄鹤楼',tag:'武汉 · 蛇山',site:1,
    headline:'五层飞檐，像一只展翅的鹤',
    text:'今天的黄鹤楼在 1985 年落成。主楼外观五层，层层向上收小。登楼西望，江对岸的汉阳，正是崔颢笔下的“晴川历历汉阳树”。',
    note:'按当代黄鹤楼外形创作，展开动画用来观察层次。'},
  {key:'chime',name:'曾侯乙编钟',short:'编钟',tag:'随州 · 擂鼓墩',site:36,
    headline:'同一口钟，能敲出两个音',
    text:'从下方看，钟口像两片瓦合在一起。敲正鼓部和侧鼓部，钟体振动的方式不同，音高也会变。这套战国早期的乐器还铸有大量记录音律的铭文。',
    note:'原套 65 件、三层钟架。这里用 12 口钟演示，音色和音程为模拟。'},
  {key:'lacquer',name:'楚式漆盒',short:'漆盒',tag:'荆州 · 楚漆器',site:16,
    headline:'黑漆衬朱红，凤鸟绕日飞',
    text:'匠人在木胎上一层层髹漆，再用流动的线条描出卷云和凤鸟。黑色作底，朱红的鸟羽就更醒目了。盒盖、盒身和内壁还可以有不同的装饰。',
    note:'依据楚漆器的配色与纹样创作，非特定文物复刻。'},
  {key:'sword',name:'越王勾践剑',short:'勾践剑',tag:'荆州 · 望山一号楚墓',site:15,
    headline:'越王的剑，怎么在楚墓里？',
    text:'1965 年，考古人员在湖北江陵的楚墓中发现了这把青铜剑。剑上的鸟虫书铭文表明它属于越王勾践。至于它怎样来到楚地，学界仍有不同解释。',
    note:'剑身暗格、嵌饰与铭文位置为示意，剑鞘为辅助演示。'},
  {key:'boat',name:'秭归龙舟',short:'龙舟',tag:'宜昌 · 秭归',site:18,
    headline:'鼓点一响，两边的桨一起落',
    text:'秭归乡亲以龙舟竞渡纪念屈原。传说中的寻访与今天的祭祀、竞渡连在了一起。当地有过三个端午的习俗，分别在农历五月初五、十五和二十五。',
    note:'龙舟为民俗示意，特意省去桨手以便观察划桨节奏。'}
];
export function hallFor(site){
  return ({黄鹤楼:0,随州编钟:1,编钟乐:1,楚漆坊:2,荆州古城:3,屈原祠:4,龙舟会:4})[site];
}
// Each physical action links to one observation card. Reaching the same
// gallery from a match does not affect dice, turns, coins or stamps.
export const observations=[[0,2],[0,0,7],[7,6],[1,5,6],[0,0,0]];
export const discovered=EXHIBITS.map(()=>0);
try{
  const old=JSON.parse(localStorage.getItem('jingchu.museum.1'));
  if(Array.isArray(old))observations.forEach((a,i)=>{if(Number.isInteger(old[i])&&old[i]>=0&&old[i]<(1<<a.length))discovered[i]=old[i];});
}catch{}
export const complete=i=>discovered[i]===(1<<observations[i].length)-1;
const markName=i=>complete(i)?'已体验':'0'+(i+1);
export function progress(i){
  const n=observations[i].filter((_,bit)=>discovered[i]&(1<<bit)).length;
  return `体验 ${n}/${observations[i].length}`;
}
export function galleryHTML(id,voiceButton='') {
  const e=EXHIBITS[id];
  return ['3D 荆楚馆',`<div class="showcase">
    <div class="exhibit-tabs" role="group" aria-label="切换展品">${EXHIBITS.map((x,i)=>
      `<button class="${complete(i)?'tried':''}" data-action="exhibit" data-value="${i}" aria-pressed="${i===id}" aria-label="${x.name}" title="${x.name} · ${progress(i)}"><small>${complete(i)?icon('check'):markName(i)}</small>${x.short}</button>`).join('')}</div>
    <section class="show-stage" aria-label="${e.name}互动展台">
      <div class="glow-ring"></div>
      <div class="show-canvas"></div>
      <div class="stage-help"><span>${icon('drag')}拖动旋转</span><span>双指或滚轮缩放</span></div>
      <div class="stage-tools">
        <button data-ex="spin" title="自动旋转" aria-label="自动旋转" aria-pressed="false">${icon('orbit')}</button>
        <button data-ex="closer" aria-label="放大" title="放大">${icon('plus')}</button>
        <button data-ex="farther" aria-label="缩小" title="缩小">${icon('minus')}</button>
        <button data-ex="home" title="重置视角" aria-label="重置视角">${icon('restart')}</button>
      </div>
      <div class="stage-hint" role="status"></div>
    </section>
    <div class="exhibit-info">
      <div class="exhibit-tag"><span><b class="museum-count">${progress(id)}</b>　${e.tag}</span>${voiceButton}</div>
      <h3>${e.name}</h3>
      <div class="exhibit-actions" role="group" aria-label="动手试一试"></div>
      <b>${e.headline}</b>
      <p>${e.text}</p>
      <small>${e.note}</small>
      <button class="btn primary exhibit-quiz" data-action="start-study" data-value="${e.key}">${icon('book')}<b class="exam-title">看展答题</b><span>5 题</span>${icon('next')}</button>
    </div>
  </div>`];
}
