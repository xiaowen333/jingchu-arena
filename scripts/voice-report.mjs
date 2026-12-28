// Reproducible, standalone listening check. Everything comes from the published
// recordings and indices. No voice service, personal recording or match data.
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {build} from 'esbuild';
import {QUIZ} from '../src/data.js';
import {cardKeys,take} from '../src/quiz-dub.js';
import {remainingCards} from '../src/recording-list.js';
import {related} from '../src/listen-related.js';
import times from '../assets/quiz/times.json' with {type:'json'};
import stories from '../study/phonemica/long/stories.json' with {type:'json'};
import voices from '../study/phonemica/voices/quotes.json' with {type:'json'};

const out='.var/voice-report/';
await mkdir(out,{recursive:true});
const labels=['题干','选项一','选项二','选项三','讲解'];
const lib='study/phonemica/',sources={...stories.sources,...voices.sources};
const books=Object.fromEntries(stories.stories.map(s=>[s.id,s]));
function human(ex){
  if(!ex)return null;
  const item=books[ex.clip]||voices.extra[ex.clip];
  const by=sources[item.source];
  const f=lib+(books[ex.clip]?'long/':'voices/')+ex.clip+'.mp3';
  assert.match(by.url,/^https:\/\/phonemica\.net\/x\/[a-z0-9]+\/[01]$/);
  assert.ok(ex.from>=0&&item.start+ex.from+ex.length<=item.end+.001);
  return {...ex,by,file:f,start:item.start+ex.from};
}
function ai(id){
  const a=take(id);
  if(!a)return null;
  const file=a.file?'assets/quiz/'+a.file+'.mp3':'assets/wuhan/'+a.sourceKey+'.mp3';
  return {file,from:a.from,length:a.length,origin:a.sourceKey||id,exact:a.whole??true};
}
const span=(from,length)=>from.toFixed(3)+'–'+(from+length).toFixed(3);
const source=r=>r?[r.by.speaker,r.by.region,r.by.url,span(r.start,r.length)]:['','','',''];
const cards=QUIZ.map((row,i)=>{
  const n=i+1;
  const slots=cardKeys[i].map((key,j)=>{
    const actor=human(voices.words[key]);
    const guide=ai(key),heard=actor||guide;
    const added=!times['c'+i]?.[j]&&!!heard;
    if(added)assert.ok(j>0&&j<4);
    if(actor)assert.equal(actor.text,row[j]);
    const status=actor?(guide?'真人点听、AI 整组':'真人点听'):guide?(added?'复用 AI':'已有 AI'):'待录';
    return {key,label:labels[j],text:row[j],status,actor,guide,added};
  });
  return {n,title:row[0],quote:human(voices.quotes[i]),slots,ref:related.get(i),
    got:slots.filter(s=>s.added).length,missing:slots.filter(s=>!s.actor&&!s.guide).length};
});
const pending=cards.filter(c=>c.missing||c.got);
const gains=pending.flatMap(c=>c.slots.filter(s=>s.added).map(s=>({...s,n:c.n})));
const todo=remainingCards(voices.words).flatMap(c=>c.slots.map(s=>({...s,n:c.n})));
const longer=todo.filter(s=>s.index===0||s.index===4);
assert.equal(todo.length,pending.reduce((a,c)=>a+c.missing,0));
assert.deepEqual(todo.map(s=>s.key),pending.flatMap(c=>c.slots.filter(s=>s.status==='待录').map(s=>s.key)));
const files=new Set();
for(const c of pending){
  if(c.quote)files.add(c.quote.file);
  for(const s of c.slots){
    if(s.actor)files.add(s.actor.file);
    if(s.guide)files.add(s.guide.file);
  }
}
async function csv(file,rows){
  const body=rows.map(cols=>cols.map(x=>'"'+String(x??'').replaceAll('"','""')+'"').join(',')).join('\r\n');
  return writeFile(out+file+'.csv','\ufeff'+body+'\r\n');
}
const rows=items=>[['题号','原题','8.1 缺句','本次找回','8.2 缺句',...labels,'答后原声举例','讲述人','地点','原作','原作秒数','原声摘录','另题听读（不计入正题）'],
  ...items.map(c=>[c.n,c.title,c.missing+c.got,c.got,c.missing,...c.slots.map(s=>s.status),
    c.quote?.topic,...source(c.quote),c.quote?.text,c.ref?'第 '+(c.ref.q+1)+' 题 · '+c.ref.title:''])];
const cueList=items=>[['题号','内容','录音编号','武汉话台词','录制参考'],
  ...items.map(s=>[s.n,s.label,s.key,s.text,s.index===0?'当面问一位街坊。人名、地名照原意说清楚。':
    s.index===4?'按意思换气，后半句也照平常的武汉话讲。':'只说选项，不用念序号。'])];
await Promise.all([
  csv('配音进度',rows(cards)),csv('逐题核对',rows(pending)),
  csv('待录台词',cueList(todo)),csv('题干与讲解',cueList(longer)),
  csv('已找回选项',[['题号','选项','录音编号','文字','默认点听','讲述人','地点','原作','原作秒数','真人文件','文件内秒数',
    'AI 来源编号','AI 文件','AI 文件内秒数','AI 用法'],...gains.map(s=>[s.n,s.label,s.key,s.text,s.actor?'武汉街坊原声':'已有 AI 配音',
      ...source(s.actor),s.actor?.file,s.actor?span(s.actor.from,s.actor.length):'',s.guide?.origin,s.guide?.file,
      s.guide?span(s.guide.from,s.guide.length):'',s.guide?(s.guide.exact?'整句复用':'连续原片段'):''])])
]);
const data={cards:pending,files:{}};
for(const file of files)data.files[file]=(await readFile(file)).toString('base64');
const inline=async path=>(await build({entryPoints:[path],bundle:true,write:false,charset:'utf8',
  target:['es2020','safari15'],minify:true,legalComments:'none',loader:{'.webp':'dataurl'}})).outputFiles[0].text;
const css=await inline('src/dub-review.css'),js=await inline('src/dub-review.js');
const html=`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'none'; img-src data:; base-uri 'none'; form-action 'none'">
<title>武汉话实听 · 荆楚大亨</title><style>${css}</style></head>
<body><main><header><p>荆楚大亨　·　武汉话学习版　8.2</p><h1>听武汉人讲长句</h1>
<p>这 ${pending.length} 题找回了 ${gains.length} 个选项，还差 ${todo.length} 句。点「听原声」听武汉人讲生活里的事，点「AI」听原有配音。</p>
</header>
<div id="stage"></div>
<footer><h2>录音是从哪块来的？</h2>
<p>本页列出 8.1 版缺过台词的 ${pending.length} 道题，按脚本顺序显示选项，含答案。已用现成录音补上 ${gains.length} 个选项。还缺 ${todo.length} 句，其中题干和讲解共 ${longer.length} 句。街坊原话是生活例句，另列在五句正题之外。</p>
<p>真人原声由<a href="https://phonemica.net/" target="_blank" rel="noreferrer">乡音苑 Phonemica</a> 收录。编者为 Kellen Parker van Dam、Steve Hansen、Qi Jiayao。每条标明讲述人及出处。节选保留原速，经过低频过滤、响度调整、淡化及转码，字幕依照口述整理。选段及配套学习材料按 <a rel="noreferrer" target="_blank" href="https://creativecommons.org/licenses/by-nc-sa/4.0/">CC BY-NC-SA 4.0</a> 非商业分享，转载请署名，注明改动并保留同一许可。讲述人没有为游戏录制台词。</p>
<p>页面可以离线使用。点开原作或许可链接时才会访问站外网页。</p></footer></main>
<script type="application/json" id="data">${JSON.stringify(data).replaceAll('<','\\u003c')}</script>
<script>${js.replace(/<\/script/gi,'<\\/script')}</script></body></html>`;
await writeFile(out+'武汉话实听.html',html);
console.log('核对完成', {questions:pending.length,native:pending.filter(c=>c.quote).length,
  newOptions:gains.length,newCards:pending.filter(c=>c.got).length,words:gains.filter(s=>s.actor).length,
  missing:todo.length,longer:longer.length,files:files.size,bytes:Buffer.byteLength(html)});
