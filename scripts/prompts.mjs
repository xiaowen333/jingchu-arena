// Actor-friendly cue list. It contains no device, player or recording data.
import {readFile,writeFile} from 'node:fs/promises';
import {studioGroups as cueGroups,lines} from '../src/guide.js';
import {take} from '../src/quiz-dub.js';
const {words}=JSON.parse(await readFile(new URL('../study/phonemica/voices/quotes.json',import.meta.url),'utf8'));
const rows=[['配音台类别','序号','场合','武汉口语参考台词','释义参考','建议读法','录音编号','游戏内置']];
const direction={welcome:'像招呼街坊出门，带笑，尾音干脆。',quiz:'问朋友一个问题，句末微微上扬。',
  study:'鼓励尝试，轻快。',buy:'像朋友给建议，留一点等回答的停顿。',deal:'一锤定音，简短。',rent:'善意提醒，语气轻松。',
  train:'先报站，再转身问同伴。',event:'带一点好奇。',gift:'热情邀请。',festival:'说得有节奏，提醒对方别紧张。',
  cheer:'全答对后的祝贺，爽利、带笑。',result:'像宣布比赛结果，收尾慢一些。',tower:'像站在蛇山上指给朋友看，讲到远处时放慢。',
  chime:'“中间”和“旁边”之间略停，让人留意音高。',lacquer:'先引导看颜色，再邀人揭盖。',
  sword:'语气沉稳。“勾践剑”三字读清，再请朋友转动剑身看花纹。',boat:'先听鼓点，再请朋友来擂鼓。',
  trip0:'先问同伴吃了没，再转向摊主点面窝。“过”扬、“早”收，“冇”连到“啊”。',
  phrase0:'把“过早”连起来说。“过”上扬，落在“早”上。',
  phrase2:'“去”用白读，近“克”。“哪块”连着问，别加儿化。',
  phrase3:'“么斯”两个音连着走。像碰见熟人，顺口问一句。',
  phrase33:'“吊子”也写作“铫子”，说到藕汤时像刚闻到香味。',
  phrase231:'“吃”的口语音近“七”，“了”近“了（liǎo）”，“冇”向上带到“啊”。',
  phrase235:'“冇”一带而过，紧跟“得”，像给朋友吃颗定心丸。'};
for(const [category,group] of cueGroups){
  group.forEach(({id,name,text,place},i)=>{
    const mandarin=lines[id]?.[1]||(id.startsWith('stop')?place.name+'到了。':text);
    const note=id.startsWith('card')?'按句读，选项不念序号，答案顺序在游戏中会打乱。':id.startsWith('net')?'跟同桌的熟人讲，句尾利落。':direction[id]||(id.startsWith('roll')?'只报合计点数。清楚、简短，别加其他数字。':
      id.startsWith('trip')?'边走边讲，专名读清楚，给环境声留一点空白。':
      id.startsWith('phrase')?'用武汉街坊拉家常的口气，像在对身边的人讲话。':
      id.startsWith('stop')?'先让人听清地名，再像带路一样自然。':
      id.startsWith('good')?'真心称赞，声音明亮。':'温和鼓励，给人再试一次的信心。');
    const clip=take(id);
    const status=words[id]?(clip?'原声点听 · AI 整组':'学习版原声点听'):
      clip?.shared?'已有 AI 录音':id.startsWith('card')&&!clip?'待录':'AI 试配';
    rows.push([category,i+1,name,text,mandarin===text?'':mandarin,note,id,status]);
  });
}
const csv=rows.map(row=>row.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\r\n');
await writeFile(new URL('../配音台词.csv',import.meta.url),'\ufeff'+csv+'\r\n');
console.log('已生成 '+(rows.length-1)+' 条配音台词。');

