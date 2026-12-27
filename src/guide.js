// The game only reads its own public captions and questions. Player names,
// imported data and local history are never passed to a system reader.
import {BOARD, QUIZ, boardFor} from './data.js';
import {current} from './game.js';
import {EXHIBITS} from './gallery.js';
import {icon,esc} from './art.js';
import {loadRecordings,getClip,clipCount} from './recordings.js';

import {hasNarratives,longEntry,useStories,onlyPeople} from './stories.js';
import {storyEntry} from './oral.js';
import {DUB_TEXT,JOURNEY,PHRASES} from './dialect.js';

export const stops=Object.fromEntries(BOARD.filter(b=>b.type==='place')
  .map(b=>[b.name,DUB_TEXT['stop'+b.art]]));
const standard={
  welcome:"欢迎来到荆楚大亨，出发吧！",
  quiz:"来试试这道湖北文化题。",
  good:"回答正确，真棒！",
  good2:"答对了，继续加油！",
  good3:"对，就是这个答案！",
  miss:"差一点就答对了，一起看看讲解。",
  miss2:"没关系，下次再试。",
  rent:"到了别人的地盘，记得付租金。",
  buy:"要买下这块地吗？",
  deal:"购买成功！",
  gift:"选一件道具吧。",
  train:"高铁进站了，你想去哪里？",
  event:"遇到新事件，打开看看。",
  festival:"跟着节奏，试试看。",
  study:"开始答题挑战吧。",
  result:"旅程结束，来看看谁赢了。",
  tower:"黄鹤楼主楼外观五层，飞檐层层向上收小。站在蛇山上，隔江就能望见汉阳。",
  chime:"曾侯乙编钟的钟口像两片弧瓦相合。敲正鼓部和侧鼓部，能发出两个不同的乐音。",
  lacquer:"楚式漆盒以黑色作底，朱红色描绘凤鸟。把盖子打开，看看内壁的色彩。",
  sword:"越王勾践剑出土于湖北江陵的楚墓。转动剑身，观察菱形暗格纹和剑格上的嵌饰。",
  boat:"秭归端午有赛龙舟的习俗。请击鼓，观察两侧船桨如何随着鼓点同步划动。",
  cheer:"全答对了，接着来！",
  ...Object.fromEntries(JOURNEY.map((v,i)=>['trip'+i,v.story])),
  ...Object.fromEntries(Object.entries(PHRASES).map(([i,[,v]])=>['phrase'+i,v]))
};
export const lines=Object.fromEntries(Object.entries(standard).map(([id,meaning])=>[id,[DUB_TEXT[id],meaning]]));
const numerals=['零','一','二','三','四','五','六','七','八','九','十','十一','十二'];
export function rollWords(s) {
  const sum=s.dice.reduce((n,v)=>n+v,0);
  return (s.dice.length===2?s.dice.map(d=>numerals[d]).join('加')+'，共':'')+numerals[sum]+'点！';
}
// Stable IDs for small optional clips. Dynamic questions and player data
// are never editable prompts, and a fixed die clip speaks only its total.
const lineNames={welcome:'开场',good:'答对了 · 一',miss:'差一点 · 一',quiz:'有奖问答',study:'自由练习',
  buy:'问价',deal:'买地成功',rent:'交租',train:'搭高铁',event:'遇到机遇',gift:'领锦囊',
  festival:'节庆挑战',good2:'答对了 · 二',good3:'答对了 · 三',miss2:'差一点 · 二',result:'游戏结算',cheer:'全部答对'};
export const cueGroups=[
  ['对局',Object.entries(lineNames).map(([id,name])=>({id,name,text:lines[id][0]}))],
  ['报点',numerals.slice(1).map((n,i)=>({id:'roll'+(i+1),name:(i+1)+' 点',text:n+'点！'}))],
  ['报站',BOARD.filter(b=>b.type==='place').map(b=>({id:'stop'+b.art,name:b.name,text:stops[b.name],place:b}))],
  ['讲解',EXHIBITS.map(e=>({id:e.key,name:e.name,text:lines[e.key][0],place:BOARD[e.site]}))],
  ['听游',JOURNEY.map(({title,place},i)=>({id:'trip'+i,name:title,text:DUB_TEXT['trip'+i],place:BOARD[place]}))],
  ['方言',Object.entries(PHRASES).map(([i,[name]])=>({id:'phrase'+i,name,text:DUB_TEXT['phrase'+i]}))]
];
export const validCues=new Set(cueGroups.flatMap(([,items])=>items.map(x=>x.id)));
const variants={good:['good','good2','good3'],miss:['miss','miss2']};
const counts={};
export function feedback(right){
  const id=right?'good':'miss';
  counts[id]=((counts[id]??-1)+1)%variants[id].length;
  return variants[id][counts[id]];
}
export function dialogSpeech(view,s,local){
  if(!view)return null;
  const {type,value}=view;
  const o=s.offer,b=boardFor(s)[current(s).pos];
  const speak=(id,label='再听一次')=>({id,label,text:lines[id][local?0:1]});
  function card(q,order,after) {
    const data=QUIZ[q];
    if(after)return {id:'detail',label:'听讲解',text:'正确答案是，'+data[1]+'。'+data[4]};
    return {id:'question',label:'听题',text:data[0]+' '+order.map((n,i)=>'甲乙丙'[i]+'，'+data[n+1]+'。').join(' ')};
  }
  if(type==='gallery')return speak(EXHIBITS[value].key,'听讲解');
  if(type==='study'){
    const c=value.items[value.index];
    return c?card(c.id,c.order,c.selection!==null):null;
  }
  if(type==='entry'||type==='plot'){
    const x=type==='entry'?BOARD.find(v=>v.art===value+20):boardFor(s)[value];
    return x?.hint?{id:'history',label:'听介绍',text:x.name+'。'+x.hint}:null;
  }
  if(type==='choice'){
    if(o.tale)return null;
    if(['visit','quiz'].includes(o.kind))return card(o.q,o.order,false);
    if(['answer','story'].includes(o.kind))return card(o.q,null,true);
    if(o.kind==='buy')return {id:'history',label:'听介绍',text:b.name+'。'+b.hint};
    if(o.kind==='festival')return {id:'history',label:'听介绍',text:b.title+'。'+b.hint};
  }
  return null;
}
export function cueOnOpen(view,s,prefs){
  const {type,value}=view;
  if(type==='gallery')return {id:EXHIBITS[value].key};
  if(type==='school')return {id:'study'};
  if(type==='result')return {id:'result'};
  if(type==='study'){
    const c=value.items[value.index];
    if(!c)return value.items.every(x=>x.order[x.selection]===0)?{id:'cheer'}:null;
    if(prefs.readQuiz&&selectReader(prefs))return dialogSpeech(view,s,prefs.local);
    if(prefs.local&&c.selection===null&&PHRASES[c.id])return phraseSpeech(c.id);
    return;
  }
  if(type!=='choice'||current(s).bot)return;
  const kind=s.offer.kind;
  // Let the speaker's last words hang in the air. These turns have their
  // own musical response and an answer card, with no automatic AI reply.
  if(s.offer.tale)return null;
  const b=boardFor(s)[current(s).pos];
  if(['visit','quiz'].includes(kind)&&prefs.readQuiz&&selectReader(prefs))return dialogSpeech(view,s,prefs.local);
  if(kind==='quiz'&&prefs.local&&PHRASES[s.offer.q])return phraseSpeech(s.offer.q);
  if(kind==='visit')return {id:'stop'+b.art,text:prefs.local&&stops[b.name]?stops[b.name]:b.name+'到了。'};
  if(['story','answer'].includes(kind)){
    if(prefs.readQuiz&&selectReader(prefs))return dialogSpeech(view,s,prefs.local);
    return {id:feedback(s.offer.right)};
  }
  return ({quiz:1,event:1,rail:1,gift:1,festival:1,buy:1,rent:1})[kind]?{id:kind==='rail'?'train':kind}:null;
}
export const phraseSpeech=q=>PHRASES[q]?{id:'phrase'+q,text:DUB_TEXT['phrase'+q],inText:true}:null;
export function listenSpec(v,s,prefs){
  const spec=dialogSpeech(v,s,prefs.local);
  if(spec?.id==='history'&&prefs.local&&!selectReader(prefs)){
    const x=v.type==='entry'?BOARD.find(b=>b.art===v.value+20):
      boardFor(s)[v.type==='plot'?v.value:current(s).pos];
    if(x?.type==='place'&&hasSpeech(prefs,'stop'+x.art))
      return {id:'stop'+x.art,text:stops[x.name],label:'听报站'};
  }
  return spec;
}
export const listenButton=(v,s,prefs)=>{
  const spec=listenSpec(v,s,prefs);
  if(spec&&hasNarratives&&prefs.local&&v.type==='gallery'){
    const personal=prefs.personal&&getClip(spec.id);
    spec.label=personal?'听自录':dubbed(prefs)?'AI 讲解':'本机讲解';
  }
  if(spec&&hasNarratives&&spec.label==='听报站'&&dubbed(prefs)&&!(prefs.personal&&getClip(spec.id)))spec.label='AI 报站';
  return spec?`<button class="read-aloud" data-action="listen" aria-pressed="false" aria-label="${spec.label}">${icon('volume')}<span>${spec.label}</span></button>`:'';
};

// The optional accessibility reader uses only local voices advertised by the
// player's browser. Form a new utterance for the current shuffled option order.
const localAccent=/武汉|湖北|Wuhan|Hubei|hu[-_]bei|wu[-_]han/i;
const voiceAPI=()=>{try{return window.speechSynthesis;}catch{return null;}};
export function deviceVoices(){
  try{
    return (voiceAPI()?.getVoices()||[]).filter(v=>v.localService!==false&&
      (/^(zh|cmn)(?:[-_]|$)/i.test(v.lang)||localAccent.test(v.name)));
  }catch{return [];}
}
function rankVoice(v,local){
  const full=v.lang+' '+v.name;
  if(local&&localAccent.test(full))return 100;
  let n=/^zh[-_]CN|^cmn/i.test(v.lang)?55:30;
  if(/普通话|Mandarin/i.test(v.name))n+=9;
  if(localAccent.test(full))n+=8;
  if(v.default)n+=2;
  if(/(cantonese|粤语|广东话|zh[-_]hk)/i.test(full))n-=30;
  return n;
}
export function selectReader(prefs) {
  const voices=deviceVoices();
  return voices.find(v=>v.voiceURI===prefs.reader)||voices.sort((a,b)=>rankVoice(b,prefs.local)-rankVoice(a,prefs.local))[0];
}
let active=null,cycle=0,captionTimer=0;
let mainPrefs,duck=()=>{},playLocal=()=>null,playBuiltIn=()=>null;
export const dubbed=prefs=>prefs.local&&prefs.dub!==false;
const hasSpeech=(prefs,id)=>!!(selectReader(prefs)||dubbed(prefs)&&DUB_TEXT[id]||prefs.local&&prefs.personal&&getClip(id));
export let recordingsReady=Promise.resolve();
function liveButton(activeLabel){
  document.querySelectorAll('[data-action=listen],[data-action=audition],[data-action=phrase]').forEach(button=>{
    const on=activeLabel&&activeLabel===button;
    button.setAttribute('aria-pressed',String(!!on));
    const span=button.querySelector('span');
    if(!span)return;
    if(!button.dataset.base)button.dataset.base=span.textContent;
    span.textContent=on?'停止':button.dataset.base;
    button.setAttribute('aria-label',span.textContent);
  });
}
export const speaking=()=>!!active;
export const reportingRoll=()=>!!active?.builtinRoll;
// Give a native recording sole use of the same channel as short cues.
export function claimNarration(onInterrupt){
  stopTalking();
  const token=cycle;
  active={stop:onInterrupt,original:true};duck(true);
  return ()=>finishSpeech(token);
}
export function stopTalking() {
  cycle++;
  clearTimeout(captionTimer);
  document.getElementById('spoken')?.remove();
  const saved=active;
  active=null;
  if(saved?.utterance)try{voiceAPI()?.cancel();}catch{}
  saved?.stop?.();
  liveButton(null);
  duck(false);
}
function caption(text,duration,force=false) {
  if(!force&&!mainPrefs.caption)return;
  const modal=document.querySelector('dialog[open]');
  const wrap=document.createElement('div');
  wrap.id='spoken';wrap.setAttribute('role','status');
  wrap.className=modal?'in-dialog':'on-map';
  const x=document.createElement('span');x.textContent=text;wrap.append(x);
  if(modal)modal.querySelector('.dialog-heading')?.after(wrap);
  else document.body.append(wrap);
  if(duration>0&&!modal)captionTimer=setTimeout(()=>wrap.remove(),duration);
}
function finishSpeech(token){
  if(token!==cycle)return;
  liveButton(null);active=null;duck(false);
  if(!captionTimer)document.querySelector('#spoken.on-map')?.remove();
}
export function readerStatus(prefs) {
  const v=selectReader(prefs);
  const personal=prefs.local&&prefs.personal&&clipCount()?'优先使用自己的 '+clipCount()+' 句录音。':'';
  if(onlyPeople(prefs))return personal+'只自动播放武汉真人口述和你的录音。';
  if(useStories(prefs))return personal+'武汉原声讲故事 · '+(dubbed(prefs)?'AI 向导报点和提示':'本机语音提示');
  if(dubbed(prefs))return personal+'武汉话试配 · 原创 AI 音色 · 离线可听';
  return personal+(v?(localAccent.test(v.name+' '+v.lang)?'本机方言音色 · ':'本机朗读 · ')+v.name:'未检测到本机中文语音，可看字幕或选内置武汉话。');
}
function showTextFallback(spec,request){
  if(spec.embedded||spec.inText||spec.id.startsWith('roll'))return; // the board shows the exact roll throughout the walk
  const isRead=['question','detail','history'].includes(spec.id);
  if(isRead){
    if(request)caption('本机暂无可用的中文朗读，请查看题目和文字讲解。',3200,true);
    return;
  }
  if(!request && ['tower','chime','lacquer','sword','boat','study','result'].includes(spec.id))return;
  if(request||mainPrefs.caption)caption(spec.text,Math.max(2250,spec.text.length*246),!!request);
}
function nativeSpeak(spec,request,token){
  const v=selectReader(mainPrefs);
  if(!v||!window.SpeechSynthesisUtterance){
    showTextFallback(spec,request);
    return;
  }
  try{
    const u=new SpeechSynthesisUtterance(spec.text);
    u.voice=v;u.lang=v.lang||'zh-CN';
    u.rate=spec.id==='question'||spec.id==='detail'?.96:1.035;
    u.volume=mainPrefs.volume;
    let watchdog=0;
    active={utterance:u,request,stop:()=>clearTimeout(watchdog)};
    duck(true);liveButton(request);
    const already=['question','detail','history'].includes(spec.id)||spec.id.startsWith('roll');
    if(!already&&!spec.embedded&&!spec.inText)caption(spec.text,0);
    const fail=()=>{
      if(token!==cycle)return;
      stopTalking();showTextFallback(spec,request);
    };
    u.onend=()=>{clearTimeout(watchdog);finishSpeech(token);};
    u.onerror=fail;
    watchdog=setTimeout(fail,Math.max(7800,spec.text.length*560+1400));
    voiceAPI().speak(u);
  }catch{if(token===cycle){stopTalking();showTextFallback(spec,request);}}
}
export function announce(spec,request=null){
  if(!spec||!mainPrefs||document.hidden||!request&&!spec.embedded&&!mainPrefs.guide)return;
  if(mainPrefs.muted){
    if(request){stopTalking();caption('全局静音已开启，可在「向导与声音」中恢复。',2600,true);}
    return;
  }
  if(!request&&!spec.embedded&&navigator.userActivation?.hasBeenActive===false)return;
  const automatic=!request&&!spec.embedded;
  if(!request&&spec.inText)request=document.querySelector('[data-action=phrase]');
  if(!request&&!spec.embedded&&
     (['question','detail'].includes(spec.id)&&selectReader(mainPrefs)||
      EXHIBITS.some(x=>x.key===spec.id)&&hasSpeech(mainPrefs,spec.id))){
    request=document.querySelector('dialog[open] [data-action=listen]');
  }
  const wasPlaying=request&&active?.request===request;
  stopTalking();if(wasPlaying)return;
  const token=cycle;
  let id=spec.id;
  let text=spec.text||lines[id]?.[mainPrefs.local?0:1];
  if(!text)return;
  if(mainPrefs.personal&&mainPrefs.local) {
    // If a player recorded only one congratulation, prefer it to a
    // different narrator. Keep the shown line and recorded cue in sync.
    const alternate=Object.values(variants).find(group=>group.includes(id));
    if(!getClip(id)&&alternate){
      id=alternate.find(k=>getClip(k))||id;
      text=lines[id][0];
    }
    const pcm=getClip(id);
    if(pcm){
      const stop=playLocal(pcm,mainPrefs.volume,()=>finishSpeech(token));
      if(stop){
        active={request,stop};duck(true);liveButton(request);
        if(!id.startsWith('roll')&&!spec.embedded&&!spec.inText)caption(text,0);
        return;
      }
    }
  }
  // A missing recording stays silent in the people-only mode. Long AI
  // exhibit narration is opt-in while original stories are preferred.
  if((automatic||spec.embedded)&&onlyPeople(mainPrefs))return;
  if(automatic&&useStories(mainPrefs)&&EXHIBITS.some(x=>x.key===id))return;
  const roll=id.startsWith('roll');
  if((dubbed(mainPrefs)||spec.explicitWuhan)&&DUB_TEXT[id]){
    const fail=()=>{
      if(token!==cycle)return;
      active=null;liveButton(null);duck(false);
      document.querySelector('#spoken')?.remove();
      if(!document.hidden&&!mainPrefs.muted)nativeSpeak({...spec,id,text},request,token);
    };
    const stop=playBuiltIn(id,mainPrefs.volume,()=>finishSpeech(token),fail,spec.onStart,spec.offset);
    if(stop){
      active={request,stop,builtinRoll:roll};duck(true);liveButton(request);
      if(!roll&&!spec.embedded&&!spec.inText)caption(DUB_TEXT[id],0);
      return;
    }
  }
  nativeSpeak({...spec,id,text},request,token);
}
export function initGuide(prefs,duckSound,playRecording,playDub){
  mainPrefs=prefs;duck=duckSound;playLocal=playRecording;playBuiltIn=playDub;
  function update(){
    const target=document.querySelector('[data-voice-state]');
    if(target)target.textContent=readerStatus(prefs);
    const selector=document.querySelector('#device-reader');
    if(selector){
      selector.innerHTML=voiceOptions(prefs);
      selector.disabled=!deviceVoices().length;
    }
  }
  voiceAPI()?.addEventListener?.('voiceschanged',update);
  deviceVoices();
  recordingsReady=loadRecordings(validCues).then(update);
}
function voiceOptions(prefs){
  return `<option value="auto">自动 · 优先匹配中文语音</option>`+deviceVoices().map((v,i)=>
    `<option value="${i}" ${prefs.reader===v.voiceURI?'selected':''}>${esc(v.name)}</option>`).join('');
}
export function soundPanel(prefs) {
  const toggle=(label,action)=>`<div class="setup-row"><b>${label}</b><button class="switch" data-action="${action}" role="switch" aria-label="${label}" aria-checked="${prefs[action]}"></button></div>`;
  const segment=(label,action,names,values)=>`<div class="setup-row"><b>${label}</b><div class="segmented">
    ${values.map((v,i)=>`<button data-action="${action}" data-value="${v}" aria-pressed="${v===prefs[action]}">${names[i]}</button>`).join('')}</div></div>`;
  return ['向导与声音',`<div class="sound-deck">
    ${longEntry()}
    <div class="narrator-panel">
      <div class="sound-head"><b>${icon('volume')}${dubbed(prefs)?'武汉话向导':'荆楚向导'}</b>
      <button data-action="soundtrip">${icon('play')}${onlyPeople(prefs)?'听音效':hasNarratives&&dubbed(prefs)?'AI 听游':'听游湖北'}</button></div>
      <p data-voice-state>${esc(readerStatus(prefs))}</p>
      ${hasNarratives?'<small class="sample-label">试听向导 · 自录优先，其余为 AI 或本机朗读</small>':''}
      <div class="try-speech">${[['welcome','开场'],['good','答对'],['miss','答错'],['chime','讲解']].map(([v,t])=>`<button data-action="audition" data-value="${v}"><span>${t}</span>${icon('volume')}</button>`).join('')}</div></div>
    <div class="sound-shortcuts">
      <button data-action="voicebook">${icon('mic')}<b>家乡话配音台</b>${icon('next')}</button>
      <button data-action="start-study" data-value="8">${icon('volume')}<b>听声识荆楚</b>${icon('next')}</button>
      <button data-action="start-study" data-value="7">${icon('quiz')}<b>听武汉话</b>${icon('next')}</button>
    </div>
    ${hasNarratives&&prefs.local?segment('自动配音','voices',['真人优先','只听真人','向导'],['mix','only','guide']):''}
    ${storyEntry()}
    ${toggle('全局静音','muted')}
    ${toggle('自动语音向导','guide')}
    ${onlyPeople(prefs)?'<p class="reader-note">只听真人时，报点、读题和其他合成语音不会自动播放。仍可手动试听。</p>':toggle('自动读题、选项与讲解','readQuiz')}
    ${toggle('向导字幕','caption')}
    ${clipCount()?toggle('优先播放家乡话录音','personal'):''}
    ${segment('向导台词','local',['武汉话','普通话'],[true,false])}
    ${prefs.local?toggle('内置武汉话 AI 配音','dub'):''}
    ${segment('人声音量','volume',['轻','标准','响'],[.37,.72,1])}
    <label class="reader-select">本机中文朗读<select id="device-reader" ${deviceVoices().length?'':'disabled'}>${voiceOptions(prefs)}</select></label>
    <p class="reader-note">武汉话配音随游戏离线保存。普通话、完整题目、随机选项和答案讲解使用本机中文朗读。${clipCount()?'选“武汉话”可用自己的录音。':''}</p>
    ${toggle('游戏音效','sound')}
    ${toggle('画卷环境声','ambient')}
    <div class="actions"><button class="btn teal" data-action="back">完成</button></div>
  </div>`];
}
