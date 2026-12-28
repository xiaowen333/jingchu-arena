// An index into previously published clips, never new takes. All keys here
// are one-based card numbers followed by a script position (1..3 = choices).
// Crops point to a single unbroken word or phrase. No syllable joins.
import {DUB_TEXT} from './dialect.js';
import {QUIZ} from './data.js';
import times from '../assets/quiz/times.json' with {type:'json'};

const rows=[
  // target, choice, source card, line, [start, end) relative to that line
  [104,1,260,0,2.312,2.940],
  [105,1,255,3],[105,2,255,1],[105,3,255,2],
  [110,1,259,2],[110,2,259,3],[112,1,259,2],
  [113,1,40,4,2.571,3.221],
  [117,1,142,4,4.666,5.395],
  [125,1,294,4,4.757,6.405],[125,3,48,0,.470,1.731],
  [132,1,269,0,.864,1.690],[132,2,99,2,.811,1.520],[132,3,161,1,.672,1.400],
  [136,1,297,1],[136,2,264,2],[136,3,297,2],
  [223,1,223,4,0,.710],[225,1,225,4,0,1.034],[226,1,226,4,0,.460],
  [226,2,'trip1',null,.744,1.215],
  [232,1,232,4,0,1.130],[236,1,236,4,.405,1.193],
  [251,1,175,4,5.296,6.437],[251,2,176,4,2.284,3.590],
  [252,1,174,4,5.548,6.965],
];

export const sharedChoices=Object.fromEntries(rows.map(([n,j,s,k,a,b])=>{
  const cue=typeof s==='string';
  const file=cue?null:'c'+(s-1);
  const [start,length]=cue?[0,Infinity]:times[file][k];
  const text=QUIZ[n-1][j],line=cue?DUB_TEXT[s]:QUIZ[s-1][k];
  // The bridge options display a four-digit year, spoken digit by digit.
  const spoken=text.replace(/^(\d{4}) 年$/,(_,year)=>[...year].map(x=>'零一二三四五六七八九'[x]).join('')+'年');
  const whole=a===undefined;
  if(times['c'+(n-1)]?.[j]||!(whole?text===line:
    line.includes(spoken)&&a>=0&&b-a>.2&&b<=length+.0001))
    throw Error('Unverified choice '+n+' / '+j);
  return ['card'+(n-1)+'_'+j,{
    file,from:start+(a??0),length:whole?length:b-a,shared:true,
    sourceKey:cue?s:'card'+(s-1)+'_'+k,whole,text
  }];
}));
