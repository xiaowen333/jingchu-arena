import {build} from 'esbuild';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
const inline=async(path,loader={})=>(await build({
  entryPoints:[path],minify:true,write:false,bundle:true,target:['es2020','safari15'],loader,
  charset:'utf8',legalComments:'none'
})).outputFiles[0].text;
const [html,css,js,license,three]=await Promise.all([
  readFile('src/index.html','utf8'),
  inline('src/styles.css',{'.webp':'dataurl','.woff':'dataurl'}),
  inline('src/app.js',{'.mp3':'dataurl'}),
  readFile('assets/OFL.txt','utf8'),
  readFile('assets/THREE-LICENSE.txt','utf8')
]);
// Keep the CC BY-NC-SA learning collection out of the standalone original.
async function oralCollection(){
  const path='study/phonemica/';
  const cards=JSON.parse(await readFile(path+'cards.json','utf8'));
  const waves=JSON.parse(await readFile(path+'waves.json','utf8'));
  for(const card of cards){
    const {id,focus,answer,options,caption}=card;
    if(!/^[a-z]+$/.test(id)||!waves[id]||focus[0]<0||focus[0]>=focus[1]||focus[1]>waves[id].seconds+.002||
        !options[answer]||caption.length!==3||waves[id].wave.length!==60||
        waves[id].pitch.length!==100||waves[id].starts.length!==Array.from(caption[1].slice(0,-1)).length)throw new Error('Invalid listening excerpt '+id);
    Object.assign(card,waves[id],{audio:'data:audio/mpeg;base64,'+(await readFile(path+id+'.mp3')).toString('base64')});
  }
  const oral=JSON.parse(await readFile(path+'long/stories.json','utf8'));
  const seen=new Set();
  for(const clip of oral.stories){
    const {id,source,seconds,captions,quiz}=clip;
    if(!/^[a-z]+$/.test(id)||seen.has(id)||!oral.sources[source]?.url?.startsWith('https://phonemica.net/')||
      seconds<6||seconds>60||Math.abs(clip.end-clip.start-seconds)>.001||
      captions.length<2||captions[0][0]!==0||captions.some(([t,line],i)=>t>=seconds||!line||i&&t<=captions[i-1][0])||
      !clip.note||!quiz.q||quiz.options.length!==3||!quiz.options[quiz.answer])throw new Error('Invalid narrative '+id);
    seen.add(id);
    clip.audio='data:audio/mpeg;base64,'+(await readFile(path+'long/'+id+'.mp3')).toString('base64');
  }
  const artwork=(await readFile('study/stories.webp')).toString('base64');
  return '<style>.oral-photo.trip-painting:after{background-image:url(data:image/webp;base64,'+artwork+')}</style>'+
    '<script type="application/json" id="narratives">'+JSON.stringify(oral).replaceAll('<','\\u003c')+'</script>'+
    '<script type="application/json" id="phonemica">'+JSON.stringify(cards).replaceAll('<','\\u003c')+'</script>';
}
const study=process.argv.includes('--study');
const pack=study?await oralCollection():'';
const content=html.replace('<!-- oral collection -->',()=>pack)
  .replace('/* stylesheet */',()=>css)
  .replace('/* app */',()=>js.replace(/<\/script/gi,'<\\/script'))
  .replace('</head>',()=>'<!-- Ma Shan Zheng (subset)\n'+(license+'\nThree.js\n'+three).split('--').join('—')+'-->\n</head>');
await mkdir('public',{recursive:true});
await writeFile('public/index.html',content);
console.log((study?'含乡音苑非商业长篇口述与听辨材料的学习版':'原创配音版')+'已生成 public/index.html，'+(Buffer.byteLength(content)/1048576).toFixed(2)+' MiB');
