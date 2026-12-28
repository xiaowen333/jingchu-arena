// Each question, answer option and post-answer fact is independently
// addressable. No inferred speech, numeric answer order or dynamic user text.
import times from '../assets/quiz/times.json' with {type:'json'};
import lobby from '../assets/arena/lines.json' with {type:'json'};
import { QUIZ } from './data.js';
import { getClip } from './recordings.js';
import {sharedChoices} from './option-spans.js';
import { quotes, words } from './voices-in-quiz.js';
import { useStories } from './stories.js';
export const lobbyLines=lobby;
export const keyFor=(id,index)=>'card'+id+'_'+index;
export const take=(key)=>{
  const m=/^card(\d{1,3})_([0-4])$/.exec(key);
  if(!m)return null;
  if(Object.hasOwn(sharedChoices,key))return sharedChoices[key];
  const file='c'+m[1];
  const piece=times[file]?.[m[2]];
  return piece?{file,from:piece[0],length:piece[1]}:null;
};
export const voiced=QUIZ.flatMap((_,id)=>times['c'+id]?.every(Boolean)?[id]:[]);
// One consistent index per script line, shared with the studio and CSV.
export const cardKeys=QUIZ.map((_,q)=>Array.from({length:5},(_,i)=>keyFor(q,i)));
export const recordedCards=(prefs={})=>cardKeys.flatMap((ids,q)=>
  ids.every(id=>(prefs.dub!==false&&prefs.voices!=='only'&&take(id))||
    (useStories(prefs)&&words[id])||(prefs.personal!==false&&getClip(id)))?[q]:[]);
// Word excerpts in the study edition are used only after answering.
// They cannot single out the correct choice by giving one option a different voice.
export const available=id=>getClip(id)||words[id]||take(id);
export const sharedWord=id=>Object.hasOwn(sharedChoices,id)||!!words[id];
export const gaps=()=>cardKeys.flatMap((ids,q)=>ids.flatMap((id,i)=>
  !available(id)?[q*5+i]:[]));
export const extras=[
  ['联机',Object.entries(lobby).map(([id,[name,text]])=>({id,name,text}))],
  ['读题',QUIZ.map(([text],q)=>({id:keyFor(q,0),name:text,text}))],
  ['选项',QUIZ.flatMap((row,q)=>row.slice(1,4).map((text,i)=>({
    id:keyFor(q,i+1),name:'第 '+(q+1)+' 题 · '+text,text
  })))],
  ['解题',QUIZ.map((row,q)=>({id:keyFor(q,4),name:'第 '+(q+1)+' 题 · '+row[1],text:row[4]}))]
];
export const extraText=Object.fromEntries(extras.flatMap(([,rows])=>rows.map(c=>[c.id,c.text])));
export function speakable(spec,prefs,manual=false){
  if(!spec||!Number.isInteger(spec.question))return [];
  const canRead=id=>prefs.personal&&getClip(id)?'human':
    prefs.dub&&(manual||prefs.voices!=='only')&&take(id)?'ai':'';
  const entry=(i,slot=-1)=>{
    const key=keyFor(spec.question,i),source=canRead(key);
    return source&&{key,slot,source};
  };
  if(spec.id==='related'){
    if(!manual)return [];
    const linked=entry(4);
    if(!linked||linked.source==='ai'&&prefs.voices==='only')return [];
    return [linked];
  }
  if(spec.id==='word'){
    if(!manual||![1,2,3].includes(spec.index))return [];
    const id=keyFor(spec.question,spec.index),word=words[id];
    const normal=entry(spec.index);
    if(word&&normal?.source!=='human'&&(useStories(prefs)||!normal)){
      return [{key:word.key,slot:-1,source:'native'}];
    }
    return normal?[normal]:[];
  }
  const quote=quotes[spec.question];
  const original=quote&&{key:quote.key,slot:-1,source:'original'};
  if(spec.id==='quote')return original?[original]:[];
  if(spec.id==='detail'){
    const fact=entry(4);
    const lesson=[fact||entry(1)].filter(Boolean);
    if(!original||manual||fact?.source==='human'||!useStories(prefs))return lesson;
    if(quote.direct||!fact)return [original];
    return [original,...lesson];
  }
  const head=entry(0);
  const answers=spec.order.map((index,slot)=>{
    const normal=entry(1+index,slot);
    const word=words[keyFor(spec.question,index+1)];
    if(!normal&&word&&useStories(prefs))return {key:word.key,slot,source:'native'};
    return normal;
  });
  // Don't read a subset of the choices. Pauses or omissions can give away
  // the answer, and would no longer match what the player sees.
  return [head,...(answers.every(Boolean)?answers:[])].filter(Boolean);
}
