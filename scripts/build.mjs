import {build} from 'esbuild';
import { QUIZ } from '../src/data.js';
import {createHash} from 'node:crypto';
import {readFile,writeFile,mkdir,rm,copyFile} from 'node:fs/promises';
const inline=async(path,loader={})=>(await build({
  entryPoints:[path],minify:true,write:false,bundle:true,target:['es2020','safari15'],loader,
  charset:'utf8',legalComments:'none'
})).outputFiles[0].text;
const [html,css,js,license,three,qr]=await Promise.all([
  readFile('src/index.html','utf8'),
  inline('src/styles.css',{'.webp':'dataurl','.woff':'dataurl'}),
  inline('src/app.js',{'.mp3':'dataurl'}),
  readFile('assets/OFL.txt','utf8'),
  readFile('assets/THREE-LICENSE.txt','utf8'),
  readFile('assets/QR-LICENSE.txt','utf8')
]);
// Keep the CC BY-NC-SA learning collection out of the standalone original.
async function oralCollection(web=false){
  async function audioRef(source,tag){
    if(web){
      const file='oral-'+tag+'.mp3';
      await copyFile(source,'public/assets/'+file);
      return '/assets/'+file;
    }
    return 'data:audio/mpeg;base64,'+(await readFile(source)).toString('base64');
  }
  const path='study/phonemica/';
  const cards=JSON.parse(await readFile(path+'cards.json','utf8'));
  const waves=JSON.parse(await readFile(path+'waves.json','utf8'));
  for(const card of cards){
    const {id,focus,answer,options,caption}=card;
    if(!/^[a-z]+$/.test(id)||!waves[id]||focus[0]<0||focus[0]>=focus[1]||focus[1]>waves[id].seconds+.002||
        !options[answer]||caption.length!==3||waves[id].wave.length!==60||
        waves[id].pitch.length!==100||waves[id].starts.length!==Array.from(caption[1].slice(0,-1)).length)throw new Error('Invalid listening excerpt '+id);
    Object.assign(card,waves[id],{audio:await audioRef(path+id+'.mp3','word-'+id)});
  }
  const oral=JSON.parse(await readFile(path+'long/stories.json','utf8'));
  const examples=JSON.parse(await readFile(path+'voices/quotes.json','utf8'));
  Object.assign(oral.sources,examples.sources);
  oral.examples=examples.extra;
  oral.quotes=examples.quotes;
  oral.words=examples.words;
  for(const [key,word] of Object.entries(oral.words)){
    const part=/^card(\d{1,3})_([123])$/.exec(key);
    const clip=oral.stories.find(c=>c.id===word.clip);
    if(!part||word.text!==QUIZ[part[1]]?.[part[2]]||!oral.quotes[part[1]]||
       !clip?.captions.some(([,line])=>line.includes(word.text))||
       !(word.from>=0&&word.length>=.19&&word.from+word.length<=clip.seconds))
      throw Error('Invalid original phrase '+key);
  }
  for(const [id,record] of Object.entries(oral.examples)){
    if(!/^[a-z]+$/.test(id)||!oral.sources[record.source]?.url.startsWith('https://phonemica.net/')||
      record.end<=record.start||!record.text)throw Error('Incomplete source for '+id);
    record.audio=await audioRef(path+'voices/'+id+'.mp3','quote-'+id);
  }
  const seen=new Set();
  for(const clip of oral.stories){
    const {id,source,seconds,captions,quiz}=clip;
    if(!/^[a-z]+$/.test(id)||seen.has(id)||!oral.sources[source]?.url?.startsWith('https://phonemica.net/')||
      seconds<6||seconds>60||Math.abs(clip.end-clip.start-seconds)>.001||
      captions.length<2||captions[0][0]!==0||captions.some(([t,line],i)=>t>=seconds||!line||i&&t<=captions[i-1][0])||
      !clip.note||!quiz.q||quiz.options.length!==3||!quiz.options[quiz.answer])throw new Error('Invalid narrative '+id);
    seen.add(id);
    clip.audio=await audioRef(path+'long/'+id+'.mp3','story-'+id);
  }
  for(const [key,entry] of Object.entries(oral.quotes)){
    const original=oral.examples[entry.clip]||oral.stories.find(c=>c.id===entry.clip);
    if(!original||!/^\d+$/.test(key)||Number(key)>=300||!entry.topic||!entry.text||
      !(entry.from>=0&&entry.length>0&&entry.from+entry.length<=original.end-original.start+.002))
      throw Error('Invalid oral excerpt for quiz '+key);
  }
  if(web)await copyFile('study/stories.webp','public/assets/stories.webp');
  const artwork=web?'/assets/stories.webp':'data:image/webp;base64,'+(await readFile('study/stories.webp')).toString('base64');
  return '<style>.oral-photo.trip-painting:after{background-image:url('+artwork+')}</style>'+
    '<script type="application/json" id="narratives">'+JSON.stringify(oral).replaceAll('<','\\u003c')+'</script>'+
    '<script type="application/json" id="phonemica">'+JSON.stringify(cards).replaceAll('<','\\u003c')+'</script>';
}
const study=process.argv.includes('--study');
const pack=study?await oralCollection():'';
const content=html.replace('<!-- oral collection -->',()=>pack)
  .replace('/* stylesheet */',()=>css)
  .replace('/* app */',()=>js.replace(/<\/script/gi,'<\\/script'))
  .replace('</head>',()=>'<!-- Ma Shan Zheng (subset)\n'+(license+'\nThree.js\n' +three+'\n'+qr).split('--').join('—')+'-->\n</head>');
await mkdir('public',{recursive:true});
// The live game streams one card at a time. The standalone file also works
// from file://, with no server, browser voice, tracking or remote request.
const tracks=JSON.parse(await readFile('assets/quiz/times.json','utf8'));
const payloads=[];
const revisions={};
await mkdir('public/audio',{recursive:true});
for(const file of Object.keys(tracks)){
  if(!/^c\d+$/.test(file))throw Error('Unexpected card id');
  const src='assets/quiz/'+file+'.mp3';
  const bytes=await readFile(src);
  const encoded=bytes.toString('base64');
  // A card can gain new options without changing its number. Invalidate
  // just that recording so the browser never reuses the old cut points.
  revisions[file]=createHash('sha256').update(bytes).digest('hex').slice(0,12);
  payloads.push('<script type="application/octet-stream" data-cut="'+file+'">'+encoded+'</script>');
  await writeFile('public/audio/'+file+'.mp3',bytes);
}
const bundled=content.replace('<!-- quiz archive -->',()=>'<div id="quiz-audio" hidden>'+payloads.join('')+'</div>');
// External, content-addressed textures and speech keep the first web view
// small. The downloadable build above still embeds every file individually.
await rm('public/assets',{recursive:true,force:true});
await mkdir('public/assets',{recursive:true});
const built=await build({
  entryPoints:['src/styles.css','src/app.js'],assetNames:'[name]-[hash]',entryNames:'[name]-[hash]',
  chunkNames:'chunk-[hash]',splitting:true,format:'esm',
  outdir:'public/assets',publicPath:'/assets',bundle:true,minify:true,target:['es2020','safari15'],
  charset:'utf8',legalComments:'none',metafile:true,
  define:{__QUIZ_REVISIONS__:JSON.stringify(revisions)},
  loader:{'.mp3':'file','.webp':'file','.woff':'file'}
});
const pathFor=src=>Object.entries(built.metafile.outputs).find(([,meta])=>meta.entryPoint===src)[0].slice(6);
const oral=study?await oralCollection(true):'';
const live=html.replace('<!-- oral collection -->',()=>oral)
  .replace('<style>/* stylesheet */</style>','<link rel="stylesheet" href="'+pathFor('src/styles.css')+'">')
  .replace('<script>/* app */</script>','<script type="module" src="'+pathFor('src/app.js')+'"></script>')
  .replace('</head>',()=>'<!-- '+(license+'\n' +three+'\n'+qr).split('--').join('—')+'-->\n</head>');
await writeFile('public/live.html',live);
await writeFile('public/manifest.json',JSON.stringify({
  files:Object.keys(built.metafile.outputs).map(p=>p.slice(7)).concat(Object.keys(tracks).map(n=>'audio/'+n+'.mp3'),
    study?['assets/stories.webp',...Array.from(oral.matchAll(/\/assets\/(oral-[a-z-]+\.mp3)/g),m=>'assets/'+m[1])]:[])
}));
await writeFile('public/index.html',bundled);
if(study)await writeFile('public/study.flag','true');
else await rm('public/study.flag',{force:true});
console.log((study?'含乡音苑非商业长篇口述与听辨材料的学习版':'原创配音版')+'已生成 public/index.html，'+(Buffer.byteLength(bundled)/1048576).toFixed(2)+' MiB');
