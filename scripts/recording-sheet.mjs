import {build} from 'esbuild';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {remainingCards} from '../src/recording-list.js';

const root='study/phonemica/';
const json=async path=>JSON.parse(await readFile(root+path,'utf8'));
const lib=await json('long/stories.json'),examples=await json('voices/quotes.json');
const cards=remainingCards(examples.words);
const all=cards.flatMap(c=>c.slots);
const total=all.length;
const remaining=all.filter(v=>v.index===0||v.index===4).length;
const byId=Object.fromEntries(lib.stories.map(x=>[x.id,x]));
const escape=str=>str.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const inline=async path=>(await build({
  entryPoints:[path],bundle:true,write:false,charset:'utf8',minify:true,legalComments:'none',
  target:['es2020','safari15'],loader:{'.webp':'dataurl'}
})).outputFiles[0].text;
async function native(id,title){
  const item=byId[id]||examples.extra[id];
  const by=lib.sources[item.source]||examples.sources[item.source];
  const quote=item.text||item.captions.map(([,text])=>text).join('');
  const path=byId[id]?'long':'voices';
  const data=await readFile(root+path+'/'+id+'.mp3');
  if(!by.url.startsWith('https://phonemica.net/x/'))throw Error('Unexpected source');
  return `<figure><figcaption>${title} · ${escape(by.region)}</figcaption>
    <p>${escape(quote)}</p>
    <audio controls preload="none" aria-label="听${by.speaker}的原声" src="data:audio/mpeg;base64,${data.toString('base64')}"></audio>
    <small class="licence"><a target="_blank" rel="noreferrer" href="${by.url}">${by.speaker}《${by.title}》</a>　${by.year} 年 · ${item.start.toFixed(3)} 至 ${item.end.toFixed(3)} 秒</small>
  </figure>`;
}
const [css,js,a,b,c]=await Promise.all([
  inline('src/recording-sheet.css'),inline('src/recording-sheet.js'),
  native('wuchang','记忆中的武昌'),native('homework','在屋里做论文'),native('distance','两地隔不到二十里')
]);
const file=`<!doctype html>
<html lang="zh-CN">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; media-src data: blob:; img-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'">
<title>武汉话补录单 · 荆楚大亨</title>
<style>${css}</style></head>
<body><main>
<div class="intro"><header><small>荆楚大亨　·　家乡话配音台</small><h1>武汉话补录单</h1><p>${cards.length} 道题，${total} 句。其中 ${remaining} 句是题干或讲解。</p></header>
<section><h2>么样录？</h2>
<ol><li>挑一道熟悉的题，像跟街坊讲话一样读。人名、地名照原意说清楚。</li>
<li>只读勾选的句子，句间停一秒。读完可以调整分界，听好再保存。</li>
<li>点「导出」保存配音包。在游戏「家乡话配音台」点「导入」就能用。</li></ol>
<details id="examples"><summary>听三段武汉人讲长句</summary>
${a}${b}${c}
<p class="licence">原速、连续口述，经过低频过滤、音量平衡、淡化与转码。录音由乡音苑 Phonemica 收录，编者为 Kellen Parker van Dam、Steve Hansen 和 Qi Jiayao。录音节选和配套字幕按 <a rel="noreferrer" target="_blank" href="https://creativecommons.org/licenses/by-nc-sa/4.0/">CC BY-NC-SA 4.0</a> 提供。仅限非商业学习，保留署名并以同一许可分享。讲述人没有参与游戏制作。</p>
</details>
<aside>仅录本人同意分享的声音。请及时导出。录音留在本机，导出的配音包只含自录。</aside>
</section></div>
<div id="recorder" aria-label="按题补录">正在打开录音单…</div>
</main><footer>荆楚大亨 · 武汉话非商业学习版　8.2</footer>
<script id="prompts" type="application/json">${JSON.stringify(cards).replaceAll('<','\\u003c')}</script>
<script>${js.replace(/<\/script/gi,'<\\/script')}</script></body></html>`;
await mkdir('.var',{recursive:true});
await writeFile('.var/recording-sheet.html',file);
console.log('录音单',cards.length,'题',total,'句',Math.round(Buffer.byteLength(file)/1024),'KiB');
