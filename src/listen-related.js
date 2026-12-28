// Reading list. A related recording is independent of the five voice slots
// on the current card. It is never played automatically or counted as a take.
import {esc,icon} from './art.js';
import {QUIZ} from './data.js';
import {keyFor,speakable} from './quiz-dub.js';
import {getClip} from './recordings.js';

const pairs=[
  [104,260,'船连在一起，为么斯容易着火？'],
  [105,18,'伯牙和子期在汉阳相遇'],
  [106,43,'听琴，听出高山流水'],
  [107,18,'俞伯牙和钟子期'],
  [108,282,'“卧龙”是谁举荐的？'],
  [109,283,'诸葛亮在隆中常唱的歌'],
  [110,189,'襄阳和樊城隔着一条汉江'],
  [111,12,'李白在黄鹤楼送孟浩然'],
  [112,279,'汉江从襄阳往哪块流？'],
  [113,40,'汉调的西皮和二黄'],
  [114,40,'听汉剧的两种唱腔'],
  [115,40,'汉调唱的是么斯腔？'],
  [116,40,'看过汉剧身段，再听西皮和二黄'],
  [117,142,'《天仙配》和孝感的传说'],
  [118,42,'从采茶歌到黄梅戏'],
  [119,42,'黄梅戏里的山歌小调'],
  [120,42,'黄梅戏从哪种歌里来？'],
  [121,41,'灯、白幕和影人'],
  [122,41,'师傅怎样拨动影人？'],
  [123,159,'刻皮影跟剪纸有么不同？'],
  [124,41,'白幕后头怎样拨签子？'],
  [125,294,'潜江皮影戏的戏台'],
  [126,244,'从弹拨到按弦，古琴的滑音怎么来？'],
  [127,21,'歌声里的洪湖在哪块？'],
  [128,159,'云梦皮影的刀工'],
  [129,48,'摆手堂前学做农活'],
  [130,298,'踩着锣鼓点子跳摆手舞'],
  [131,267,'吊脚楼底下为何要留空？'],
  [132,269,'利川在哪个自治州？'],
  [133,269,'《龙船调》的家乡'],
  [134,297,'恩施还有一种风俗，来凤摆手舞'],
  [135,263,'长阳的清江、南曲和山歌'],
  [136,264,'廪君与清江的传说'],
  [251,175,'大桥通车与两层桥面'],
  [252,174,'行吟阁和“行吟泽畔”'],
  [253,157,'从情诗到剪纸，“莲”还跟哪个字同音？'],
  [254,170,'从江汉路走到江汉关'],
  [285,192,'孝感的地名和董永'],
  [286,142,'董永和七仙女']
];
export const related=new Map(pairs.map(([q,ref,title])=>[q-1,{q:ref-1,title}]));
export function moreReading(id,prefs){
  const ref=related.get(id);
  if(!ref||prefs.personal&&getClip(keyFor(id,4)))return '';
  const [part]=speakable({question:ref.q,id:'related'},prefs,true);
  if(!part)return '';
  const human=part.source==='human';
  return `<details class="more-reading">
    <summary>延伸听读 · ${esc(ref.title)}</summary>
    <div><b>第 ${ref.q+1} 题</b>
    <button data-action="hear-related" aria-pressed="false" ${prefs.muted?'disabled':''}>${icon('volume')}
      <span>听${human?'自录':' AI '}讲解</span></button></div>
    <p>${esc(QUIZ[ref.q][0])}</p><p>${esc(QUIZ[ref.q][4])}</p>
  </details>`;
}
