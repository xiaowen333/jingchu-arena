import {connectArena} from './arena.js';
import { CHARACTERS, ALBUM, SCENES, EMOTES, boardFor, sceneIndex } from './data.js';
import { createGame, restoreGame, act, computer, current, movement, INITIAL, PURSES, validSave, festivalPattern, hasPlayer, BOT_TEMPO } from './game.js';
import { render as paint, showEmote, coolEmotes } from './screen.js';
import {hasNarratives,recorded,useStories,onlyPeople,stamp} from './stories.js';
import {endNarration,silenceNarration,speakView,addNativeCard,welcome} from './narration.js';
import { dialogHTML } from './dialogs.js';
import { mountOral,hasStories } from './oral.js';
import { mountSoundtrip } from './soundtrip.js';
import {related} from './listen-related.js';
import { play, playNote, playRecording, playDub, playObject, silenceEffects, audioEnabled, unlock, ambientScene, duckEffects, clearClue, playClue } from './sound.js';
import { EXHIBITS } from './exhibits.js';
import { initGuide,recordingsReady,canRead,stopTalking,announce,speakEmote,cueOnOpen,dialogSpeech,rollWords,feedback,reportingRoll,phraseSpeech,listenSpec } from './guide.js';
import { recordAnswer, beginStudy, studyAnswer, pickQuestion } from './learning.js';
import {catalogFor,advanceCatalog,mountCatalog,quizAddress} from './question-index.js';

import {HEARING} from './curriculum.js';
import {PLACE_SOUNDS} from './place-sounds.js';

let worldMod=null,worldLoading=null,pendingSync=null,pendingMode=null,pendingVisit=null,worldPaused=false;
function loadWorld(api){
  if(worldMod||worldLoading)return;
  worldLoading=import('./expedition.js').then(mod=>{
    worldMod=mod;worldLoading=null;
    if(pendingSync){
      const args=pendingSync;pendingSync=null;
      mod.syncWorld(...args);
      if(args[1].world){
        if(pendingMode){const m=pendingMode;pendingMode=null;mod.cityMode(...m);}
        if(pendingVisit!=null){const v=pendingVisit;pendingVisit=null;mod.visit3D(v);}
        if(worldPaused)mod.pause3D();
      }
    }
  }).catch(err=>{
    worldLoading=null;pendingSync=pendingMode=pendingVisit=null;
    console.error('无法加载 3D 模块',err);
    api?.fallback();
  });
}
function syncWorld(state,options,api){
  if(worldMod)return worldMod.syncWorld(state,options,api);
  if(!options.world){
    pendingSync=pendingMode=pendingVisit=null;
    document.body.classList.remove('world','wide-world');
    return;
  }
  pendingSync=[state,options,api];
  loadWorld(api);
}
function pause3D(){worldPaused=true;worldMod?.pause3D();}
function resume3D(){worldPaused=false;worldMod?.resume3D();}
function cityMode(mode,index){
  if(worldMod)return worldMod.cityMode(mode,index);
  pendingMode=[mode,index];
}
function visit3D(id){
  if(worldMod)return worldMod.visit3D(id);
  pendingVisit=id;
}

const GAME='jingchu.save.3', SETTINGS='jingchu.settings';
const dialog=document.getElementById('modal');
const toast=document.getElementById('toast');

let durable=true;
function read(key) {
  try {return JSON.parse(localStorage.getItem(key));} catch {return null;}
}
function store(key,obj) {
  try {localStorage.setItem(key,JSON.stringify(obj));} catch {durable=false;}
}
const oldGame=read(GAME)??read('jingchu.save.2'), oldPrefs=read(SETTINGS);
const prefs={
  world:location.hash==='#flat'?false:['#play','#river'].includes(location.hash)||location.hash.startsWith('#wuhan')||oldPrefs?.world!==false,
  voices:hasNarratives&&['mix','only','guide'].includes(oldPrefs?.voices)?oldPrefs.voices:hasNarratives?'mix':'guide',
  light:[0,1,2].includes(oldPrefs?.light)?oldPrefs.light:'auto',
  hd:oldPrefs?.hd===true,
  muted:oldPrefs?.muted===true,
  guide:oldPrefs?.guide??oldPrefs?.sound!==false,
  caption:oldPrefs?.caption!==false,
  local:true,
  dub:oldPrefs?.dub!==false,
  personal:oldPrefs?.personal!==false,
  readQuiz:oldPrefs?.readQuiz!==false,
  volume:[.37,.72,1].includes(oldPrefs?.volume)?oldPrefs.volume:.72,
  ambient:oldPrefs?.ambient??oldPrefs?.sound!==false,
  tourMode:[0,1,2].includes(oldPrefs?.tourMode)?oldPrefs.tourMode:1,
  speed:[1,2,4].includes(oldPrefs?.speed)?oldPrefs.speed:1,
  sound:oldPrefs?.sound!==false,
  skipBots:oldPrefs?.skipBots===true,
  autoMove:oldPrefs?.autoMove===true,
  scene:Number.isInteger(oldPrefs?.scene)&&SCENES[oldPrefs.scene]?oldPrefs.scene:'auto',
  reduce:typeof oldPrefs?.reduce==='boolean'?oldPrefs.reduce:!!window.matchMedia?.('(prefers-reduced-motion:reduce)')?.matches
};
if(!prefs.guide)prefs.readQuiz=false;
let s=validSave(oldGame)?restoreGame(oldGame,hasNarratives):createGame();
let exploring=false,timer,toastTimer,draft,views=[],lastFocused=null,unmount;
const nowView=()=>views[views.length-1];
function notify(message) {
  clearTimeout(toastTimer);
  toast.textContent=message;
  toast.hidden=false;
  toastTimer=setTimeout(()=>toast.hidden=true,2100);
}
const cityApi={open,unmute(){
  updatePrefs('muted',false);
},sightseeing(active){
  exploring=active;
  document.querySelector('.side').inert=active;
  clearTimeout(timer);
  if(active){silenceNarration();silenceEffects();}
  else schedule();
  updateSoundscape();
},light(light){
  prefs.light=light;store(SETTINGS,prefs);
},fallback(){
  prefs.world=false;paint(s,prefs);
  notify('这台设备开不了 3D，先用平面棋盘接到玩。');
}};
function render(state,options){
  paint(state,options);syncWorld(state,options,cityApi);
}
let solo=null,travelId,clockId;
const statusEl=document.getElementById('room-status');
function liveStatus(room){
  clearTimeout(clockId);
  statusEl.hidden=!room;
  if(!room)return;
  const base=room.status==='lobby'?'等伙计 · '+room.seats.length+'/'+CHARACTERS.length:room.status==='done'?'已结算':
    room.seats[room.you].auto?'电脑托管':room.game.turn===room.you?'轮到你咧':'等一哈';
  const localDeadline=Date.now()+(room.due-room.serverTime);
  function update(){
    const count=Math.ceil((localDeadline-Date.now())/1000);
    const timed=room.status==='playing'&&['choose','ready'].includes(room.game.phase)&&count>0;
    statusEl.classList.toggle('urgent',timed&&room.game.turn===room.you&&!room.seats[room.you].auto&&count<=15);
    statusEl.textContent=document.body.classList.contains('arena-offline')?'正在重连…':
      room.code+' · '+base+(timed?' '+count+'s':'');
    if(room.status!=='done')clockId=setTimeout(update,950);
  }
  update();
}
function arenaReset(){
  clearTimeout(travelId);clearTimeout(timer);
  stopTalking();closeAll(false);
  if(solo)s=solo;
  render(s,prefs);liveStatus(arena.current);
}
function arenaUpdate(next,packet,previous,op,first){
  clearTimeout(travelId);clearTimeout(timer);
  const before=first?null:s,prior=before?.offer?.kind,oldPhase=before?.phase;
  const sameBeat=before&&before.network.mine===next.network.mine&&before.turn===next.turn&&oldPhase===next.phase&&prior===next.offer?.kind&&
    before.offer?.tale===next.offer?.tale&&before.offer?.cursor===next.offer?.cursor;
  if(first||!sameBeat||op==='play'||op==='resume'){
    if(exploring&&(next.network.mine||first||next.phase==='done'))cityMode('home');
    if(first||next.phase==='done'||next.network.mine||views.some(v=>v.type==='choice')){
      stopTalking();closeAll(false);
    }
  }
  liveStatus(packet);
  // Keep the render object stable: 3D dice and token tweens key off match
  // identity. Only the authoritative packet can finish or bill the route.
  if(first)s={...next};else Object.assign(s,next);
  const repaint=()=>{
    render(s,prefs);
    if(!views.length&&!arena.modal)resume3D();
    if(!views.length&&!arena.modal&&!exploring){
      updateSoundscape();
      if(s.phase==='choose'&&s.network.mine)open('choice');
      else if(s.phase==='done')open('result');
    }
  };
  if(sameBeat&&op!=='play'&&op!=='resume'){
    render(s,prefs);return;
  }
  if(s.network.mine&&s.phase==='choose'&&['story','answer'].includes(s.offer?.kind)&&op==='play'){
    if(!s.offer.tale)recordAnswer(s.offer.q,s.offer.right);
    else if(s.offer.right)stamp(s.offer.tale);
  }
  const trip=packet.trip;
  if(trip&&!first&&(!previous?.trip||previous.trip.started!==trip.started)&&!document.hidden){
    const {from,total,to}=trip;
    const end=s.players,ms=Math.max(54,Math.min(prefs.reduce?70:216,(packet.due-packet.serverTime-150)/total));
    let i=0;
    function hop(){
      if(arena.current!==packet)return;
      s.players=end.map((p,j)=>j===s.turn?{...p,pos:(from+i)%s.land.length}:p);
      s.phase=i===total?'land':'walk';
      s.steps=total-i;
      if(i===total){s.players=end;s.players[s.turn].pos=to;}
      if(i)play('step',false);
      render(s,prefs);
      if(!arena.modal&&!views.length)resume3D();
      if(i++<total)travelId=setTimeout(hop,ms);
    }
    hop();return;
  }
  if(!arena.modal&&!views.length&&(!sameBeat||op==='play'))effect({type:s.phase==='ready'&&s.built?'upgrade':'network'},false);
  repaint();
  if(s.phase==='dice'&&!first&&!sameBeat&&!arena.modal){
    announce({id:'roll'+s.dice.reduce((a,b)=>a+b,0),text:rollWords(s)});
  }
  if(s.phase==='ready'&&s.network.mine&&!first&&!s.built&&!sameBeat&&!arena.modal)arenaSpeak('you');
  if(s.phase==='end'&&prior==='buy'&&s.network.mine&&s.land[current(s).pos]?.owner===s.turn)announce({id:'deal'});
}
function arenaSpeak(id){announce({id:'net'+id});}
let lastEmoteAt=0;
const arena=connectArena({notify,unlock,status:liveStatus,speak:arenaSpeak,
  emote(e){
    const mine=e.seat===arena.current?.you;
    const spoke=speakEmote(EMOTES[e.index]?.cue,mine);
    showEmote(e,spoke);
    if(!spoke&&!document.hidden)play('tap');
  },
  pause(){pause3D();clearTimeout(timer);stopTalking();silenceEffects();},
  resume(){if(!dialog.open){resume3D();schedule();}},
  enter(){
    clearTimeout(timer);
    if(exploring)cityMode('home');
    solo=s;closeAll(false);
    liveStatus(arena.current);
  },
  update:arenaUpdate,
  reset:arenaReset,
  exit(){arenaReset();solo=null;refresh(false);resume3D();}
});


function makeDraft() {
  const players=s.players.map(({name,character,bot})=>({name,character,bot}));
  const seats=players.length;
  CHARACTERS.forEach((c,character)=>{
    if(!players.some(p=>p.character===character)) players.push({character,name:c.name,bot:true});
  });
  return {seats,initial:INITIAL,limit:s.limit,size:s.version===2?44:s.land.length,skills:!!s.skills,players};
}

let songTimers=[];
function stopSong() {
  for(const timer of songTimers) clearTimeout(timer);
  songTimers=[];
  dialog.querySelectorAll('.sounding').forEach(note=>note.classList.remove('sounding'));
}
function instrument() {
  const v=nowView();
  if(v?.type==='practice') return {b:ALBUM[v.value.id],score:v.value};
  if(v?.type==='choice'&&s.offer?.kind==='festival') return {b:boardFor(s)[current(s).pos],score:s.offer};
}
function demonstrate() {
  const here=instrument();
  if(!here) return;
  stopSong();
  const {b,score}=here;
  score.sequence.forEach((n,i)=>{
    songTimers.push(setTimeout(()=>{
      const button=dialog.querySelector('[data-action="note"][data-value="'+n+'"]');
      const mark=dialog.querySelectorAll('.phrase span')[i];
      button?.classList.add('sounding');
      mark?.classList.add('sounding');
      playNote(b,n);
      songTimers.push(setTimeout(()=>{
        button?.classList.remove('sounding');
        mark?.classList.remove('sounding');
      },405));
    },i*565));
  });
}
function playKey(n) {
  const here=instrument();
  if(!here || !here.b.notes[n]) return;
  stopSong();
  const {b,score}=here;
  playNote(b,n);
  if(nowView().type==='choice') return dispatch({type:'choose',value:n});
  if(score.finished) return;
  if(n!==score.sequence[score.cursor]) score.finished='miss';
  else if(++score.cursor===score.sequence.length) score.finished='win';
  showView();
}
function rehearsal(id) {
  return {id,sequence:festivalPattern(ALBUM[id],n=>Math.floor(Math.random()*n)),cursor:0};
}
function releaseView(){
  endNarration();
  clearClue();
  if(dialog.open&&dialog.classList.contains('type-speech'))silenceEffects();
  if(unmount) {unmount();unmount=null;silenceEffects();}
}
function showView(focusAction) {
  stopTalking();
  releaseView();
  clearTimeout(timer);
  stopSong();
  toast.hidden=true;
  const view=nowView();
  if(!view) {
    if(dialog.open) dialog.close();
    dialog.replaceChildren();
    if(lastFocused?.isConnected) lastFocused.focus({preventScroll:true});
    lastFocused=null;
    resume3D();updateSoundscape();schedule();
    return;
  }
  pause3D();
  const wasOpen=dialog.open;
  if(!wasOpen) lastFocused=document.activeElement;
  if(view.type==='setup'&&!draft) draft=makeDraft();
  dialog.className='modal type-'+view.type;
  dialog.innerHTML=dialogHTML(view,s,prefs,draft,durable,views.length>1);
  if(!wasOpen) dialog.showModal();
  if(view.type==='catalog')mountCatalog(dialog,view.value);
  if(view.type==='speech'){
    const stories=dialog.querySelector('.oral-history');
    if(stories){
      stories.open=view.stories===true;
      stories.ontoggle=()=>{view.stories=stories.open;};
      stories.onclick=e=>{if(e.target.closest('a')){stopTalking();silenceEffects();}};
    }
  }
  if(view.type==='oral'){
    silenceEffects();ambientScene(-1);
    const leave=mountOral(dialog,view,prefs,playDub);
    unmount=()=>{leave();updateSoundscape();};
  }
  if(view.type==='soundtrip'){
    const leave=mountSoundtrip(dialog,view,prefs);
    unmount=()=>{leave();updateSoundscape();};
  }
  if(view.type==='voicebook'){
    silenceEffects();ambientScene(-1);
    let alive=true,leave=null;
    unmount=()=>{alive=false;leave?.();updateSoundscape();};
    import('./voicebook.js').then(({mountVoicebook})=>{
      if(alive)leave=mountVoicebook(dialog,prefs,view.value);
    }).catch(()=>{if(alive)notify('配音台加载失败，请稍后重试。');});
  }
  if(view.type==='gallery'){
    let alive=true,leave=null;
    unmount=()=>{alive=false;leave?.();};
    import('./gallery.js').then(({mountGallery})=>{
      if(alive)leave=mountGallery(dialog,view.value,prefs,playObject,unlock,card=>{view.observation=card;});
    }).catch(()=>{if(alive)notify('3D 荆楚馆加载失败，请稍后重试。');});
  }
  const body=dialog.querySelector('.dialog-body');
  addNativeCard(view,s,prefs,body,stopClueButton);
  if(view.scroll) body.scrollTop=view.scroll;
  if(view.type==='atlas' && view.scroll==null) centerToken();
  const target=focusAction?dialog.querySelector('[data-action="'+focusAction+'"][aria-pressed="true"],[data-action="'+focusAction+'"]'):null;
  (target||body).focus({preventScroll:true});
}
function centerToken() {
  const token=dialog.querySelector('.atlas-stop.is-here');
  if(token) token.scrollIntoView({block:'center',inline:'nearest'});
}
function open(type,value) {
  if(nowView()) nowView().scroll=dialog.querySelector('.dialog-body')?.scrollTop;
  views.push({type,value});
  showView();
  speakView(nowView(),s,prefs);
}
function back() {
  views.pop();
  if(!views.length) draft=null;
  showView();
}
function closeAll(resume=true) {
  releaseView();
  stopSong();
  views=[];
  draft=null;
  if(resume) showView();
  else {
    if(dialog.open) dialog.close();
    lastFocused=null;
    dialog.replaceChildren();
  }
}
function updateSoundscape() {
  ambientScene(!exploring&&prefs.ambient&&!prefs.muted&&!document.hidden&&!['voicebook','soundtrip','oral'].includes(nowView()?.type)?sceneIndex(s,prefs):-1);
}
function refresh(autoShow=true) {
  updateSoundscape();
  render(s,prefs);
  if(autoShow && s.phase==='choose'&&!current(s).bot&&(!s.network||s.network.mine)) open('choice');
  else if(autoShow && s.phase==='done') open('result');
  else schedule();
}
function begin(next) {
  stopTalking();
  clearTimeout(timer);
  closeAll(false);
  s=restoreGame(next,hasNarratives);
  store(GAME,s);
  refresh();
  window.scrollTo(0,0);
}
function duration() {
  const bot=current(s).bot;
  const tempo=prefs.speed*(bot?BOT_TEMPO:1);
  // Hold the settled dice before moving, then keep them visible after landing.
  if(s.phase==='walk' && movement(s)?.done===0)
    return Math.max(bot?65:100,(prefs.reduce?145:220)/tempo);
  if(s.phase==='land') return Math.max(bot?80:180,(prefs.reduce?290:470)/tempo);
  if(s.phase==='dice') return Math.max(bot?180:600,1050/tempo);
  const ms={ready:500,walk:prefs.reduce?60:218,choose:350,end:920};
  return (ms[s.phase]||0)/tempo;
}
function schedule() {
  clearTimeout(timer);
  if(arena.active||arena.modal)return;
  if(exploring||views.length||document.hidden||s.phase==='done') return;
  if(!hasPlayer(s) || (current(s).bot && prefs.skipBots)) {timer=setTimeout(fastForward,120);return;}
  if(!current(s).bot && (['ready','choose'].includes(s.phase) || (s.phase==='dice'&&!prefs.autoMove))) return;
  timer=setTimeout(()=>{
    if(exploring||views.length||document.hidden) return;
    // Let the last syllable of an embedded die total finish before an arrival announcement.
    if(s.phase==='land'&&!current(s).bot&&reportingRoll()){
      timer=setTimeout(settleRoll,45);return;
    }
    dispatch(computer(s)||{type:'tick',tourMode:prefs.tourMode});
  },duration());
}
function settleRoll(){
  if(views.length||document.hidden||s.phase!=='land')return;
  if(reportingRoll()){timer=setTimeout(settleRoll,45);return;}
  dispatch({type:'tick',tourMode:prefs.tourMode});
}
function effect(a,stepped) {
  const bot=current(s).bot;
  if(s.phase==='done') return play('win');
  if(s.phase==='ready' && !bot) return play(a.type==='upgrade'?'buy':'turn');
  if(s.phase==='dice') return play('roll',bot);
  if(stepped) return play('step',bot);
  if(s.phase==='choose' && !bot && ['story','answer'].includes(s.offer?.kind))return s.offer.right?playObject('plucks',{rate:1.22,level:.69}):play('expense');
  if(s.phase==='choose'&&!bot&&s.offer?.kind==='rail')return playObject('train',{level:.66,rate:1.15});
  if(s.phase==='choose'&&!bot&&s.offer?.kind==='visit'&&!HEARING[s.offer.q]&&!s.offer.tale&&
    (!prefs.readQuiz||!canRead({question:s.offer.q,order:s.offer.order},prefs))){
    const spot=boardFor(s)[current(s).pos].name;
    const fx=PLACE_SOUNDS[spot];
    if(fx){
      for(const [name,delay,rate] of fx.sequence)playObject(name,{level:.62,delay,rate});
      return;
    }
  }
  if(s.phase==='choose' && !bot) return play(['visit','event','quiz','gift'].includes(s.offer.kind)?'event':'tap');
  if(s.phase==='end' && (!bot||prefs.speed===1)) {
    if(s.info?.tone==='plus') play('cash');
    else if(s.info?.tone==='minus') play('expense');
    else if(a.value==='buy') playObject('copper',{level:.72,rate:1.12});
  }
}
function dispatch(action) {
  if(arena.active){
    if(!s.network)return arena.open();
    return arena.play(action);
  }
  if(exploring)cityMode('home');
  const stepped=s.phase==='walk' && action.type==='tick';
  const prior=s.offer?.kind;
  const inConcert=nowView()?.type==='choice' && s.offer?.kind==='festival';
  if(action.type==='tick'&&s.phase==='land')action.listening=useStories(prefs);
  if(!act(s,action)) return;
  // Do not let a previous question or a long description play into a move.
  if(action.type==='choose' && !current(s).bot && !inConcert)stopTalking();
  if(action.type==='choose'&&!current(s).bot && ['story','answer'].includes(s.offer?.kind)){
    if(!s.offer.tale)recordAnswer(s.offer.q,s.offer.right);
    else if(s.offer.right)stamp(s.offer.tale);
  }
  clearTimeout(timer);
  if(inConcert && s.offer?.kind==='festival') {
    store(GAME,s);
    showView();
    return;
  }
  closeAll(false);
  store(GAME,s);
  effect(action,stepped);
  refresh();
  if(!current(s).bot && action.type==='choose'&&prior==='buy'&&action.value==='buy') announce({id:'deal'});
  if(action.type==='roll' && !current(s).bot) {
    announce({id:'roll'+s.dice.reduce((a,b)=>a+b,0),text:rollWords(s)});
    const board=document.querySelector('.board-frame');
    const box=board.getBoundingClientRect();
    if(box.top<0 || box.bottom>window.innerHeight) board.scrollIntoView({block:'center'});
  }
}
function fastForward() {
  clearTimeout(timer);
  let i=0;
  while(s.phase!=='done' && (current(s).bot || !hasPlayer(s))) {
    if(++i>s.limit*s.players.length*40) throw Error('回合过长');
    if(!act(s,computer(s)||{type:'tick',tourMode:prefs.tourMode})) throw Error('无法继续回合');
  }
  store(GAME,s);
  play(s.phase==='done'?'win':'turn');
  refresh();
}
function exportSave() {
  const file=new Blob([JSON.stringify(s)],{type:'application/json'});
  const url=URL.createObjectURL(file);
  const link=document.createElement('a');
  link.href=url;
  link.download='荆楚大亨-第'+s.round+'轮.json';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),5000);
}
function updatePrefs(key,value) {
  if(nowView())nowView().scroll=dialog.querySelector('.dialog-body')?.scrollTop;
  prefs[key]=value;
  store(SETTINGS,prefs);
  if(['sound','ambient','muted'].includes(key)) {
    if(prefs.muted)stopTalking();
    audioEnabled(!prefs.muted&&prefs.sound);
    updateSoundscape();
    if(!prefs.muted) {unlock();if(key!=='ambient')play('turn');}
  }
  render(s,prefs);
  if(nowView()) showView(key);
  else schedule();
}
function toggleClue(button,show=button.getAttribute('aria-expanded')!=='true'){
  button.setAttribute('aria-expanded',String(show));
  button.textContent=show?'收起提示':'文字线索';
  dialog.querySelector('.clue-copy').hidden=!show;
}
function stopClueButton(){
  clearClue();
  const b=dialog.querySelector('button.play-clue[aria-pressed=true],.spot-sound[aria-pressed=true]');
  if(!b)return;
  b.setAttribute('aria-pressed','false');
  b.querySelector('span').textContent=b.dataset.base||'再听一次';
}
function command(action,v,button) {
  if(action==='arena')return arena.open();
  if(arena.active&&!s.network)return arena.open();
  if(arena.active&&['fast','extend','setup','load','import','launch','export','bot','seats'].includes(action))return;
  if(s.network&&!s.network.mine&&['roll','advance','target','double','upgrade','choice','choose','manage'].includes(action))return;
  switch(action) {
    case 'world':updatePrefs('world',!prefs.world);break;
    case 'close':closeAll();break;
    case 'back':back();break;
    case 'roll':
      if(!current(s).bot) dispatch({type:'roll'});
      break;
    case 'advance':
      if(s.phase==='dice'&&!current(s).bot) dispatch({type:'tick'});
      break;
    case 'gallery':
      if(EXHIBITS[v])open(action,v);
      break;
    case 'exhibit':
      if(nowView()?.type==='gallery'&&EXHIBITS[v]&&nowView().value!==v){
        nowView().value=v;nowView().observation=undefined;nowView().scroll=0;showView();
        speakView(nowView(),s,prefs);
        dialog.querySelector('.exhibit-tabs [aria-pressed=true]')?.focus({preventScroll:true});
      }
      break;
    case 'school':open('school');break;
    case 'catalog':open('catalog',catalogFor());break;
    case 'pick-question':{
      const onCard=nowView()?.type==='study'&&nowView().value.key==='picked';
      const parent=views[views.length-(onCard?2:1)];
      if(parent?.type!=='catalog')break;
      const selected=pickQuestion(v,advanceCatalog(parent.value,v));
      if(!selected)break;
      if(onCard){
        parent.scroll=0;
        nowView().value=selected;nowView().scroll=0;
        showView();announce(cueOnOpen(nowView(),s,prefs));
      }else open('study',selected);
      break;
    }
    case 'start-study':
    case 'again':{
      const study=beginStudy(v,nowView()?.observation,prefs);
      if(v==='voiced'&&!study){
        if(nowView()?.type!=='speech')open('speech');
        notify('还冇有整题录音，换到真人优先、打开内置配音，或者自己录一题。');return;
      }
      if(study){
        if(action==='again') {nowView().value=study;nowView().scroll=0;showView();announce(cueOnOpen(nowView(),s,prefs));}
        else open('study',study);
      }
      break;
    }
    case 'answer-study':{
      const view=nowView();
      if(view?.type!=='study') break;
      const ok=studyAnswer(view.value,v);
      if(ok===undefined)break;
      if(ok)playObject('plucks',{rate:1.27,level:.65});else play('expense');
      showView(view.value.key==='picked'?'pick-question':'next-study');
      const reading=dialogSpeech(view,s,true);
      announce((prefs.readQuiz||['voiced','locals'].includes(view.value.key))&&canRead(reading,prefs)?reading:{id:feedback(ok)});
      // Keep the next action reachable below the transcript on short screens.
      const pane=dialog.querySelector('.dialog-body');
      if(pane.querySelector('.speaker-quote'))pane.scrollTop=pane.scrollHeight;
      else pane.querySelector('.explain')?.scrollIntoView({block:'nearest'});
      break;
    }
    case 'next-study':{
      const view=nowView();
      if(view?.type!=='study')break;
      const run=view.value;
      if(!run.items[run.index]||run.items[run.index].selection===null)break;
      run.index++;
      if(run.index===run.items.length)play('win');
      view.scroll=0;showView();announce(cueOnOpen(view,s,prefs));break;
    }
    case 'wuhan':startExpedition('stories',v);break;
    case 'voices':if(['mix','only','guide'].includes(v))updatePrefs('voices',v);break;
    case 'speech':open('speech');break;
    case 'oral':if(hasStories)open('oral',v);break;
    case 'soundtrip':open('soundtrip',v);break;
    case 'spot-sound':{
      const view=nowView();
      if(view?.type!=='plot')break;
      const fx=PLACE_SOUNDS[boardFor(s)[view.value].name];
      const wasPlaying=button.getAttribute('aria-pressed')==='true';
      stopClueButton();stopTalking();
      if(!fx||wasPlaying)break;
      const span=button.querySelector('span');
      if(!button.dataset.base)button.dataset.base=span.textContent;
      const failed=()=>{span.textContent='音效不可用';};
      if(playClue(fx.sequence,stopClueButton,failed)){
        button.setAttribute('aria-pressed','true');
        span.textContent='停止播放';
      }else failed();
      break;
    }
    case 'voicebook':open('voicebook',v);break;
    case 'dub':case 'personal':case 'hd':case 'muted':case 'guide':case 'readQuiz':case 'caption':case 'ambient':
      if(action==='readQuiz'&&!prefs.readQuiz)prefs.guide=true;
      if(action==='guide'&&prefs.guide)prefs.readQuiz=false;
      updatePrefs(action,!prefs[action]);break;

    case 'volume':updatePrefs('volume',Number(v));break;
    case 'audition':{
      const playing=button.getAttribute('aria-pressed')==='true';
      announce({id:v},button);
      if(!playing&&!prefs.muted&&prefs.sound){
        if(v==='chime'){
          playObject('bell',{rate:.79,level:.8});
          playObject('bell',{rate:.948,delay:1.4,level:.8});
        }else if(v==='good')playObject('plucks',{rate:1.27,level:.65});
        else if(v==='miss')play('expense');
        else playObject('bells',{level:.69});
      }
      break;
    }
    case 'listen':announce(listenSpec(nowView(),s,prefs),button);break;
    case 'hear-related':{
      const current=dialogSpeech(nowView(),s,prefs.local);
      const ref=current?.id==='detail'&&related.get(current.question);
      if(ref)announce({id:'related',question:ref.q},button);
      break;
    }
    case 'hear-word':{
      const current=dialogSpeech(nowView(),s,prefs.local);
      if(current?.id==='detail')announce({id:'word',question:current.question,index:v},button);
      break;
    }
    case 'quote':announce({id:'quote',question:v},button);break;
    case 'phrase':{
      const phrase=phraseSpeech(v);
      if(phrase)announce({...phrase,explicitWuhan:true},button);
      break;
    }
    case 'clue':{
      const wasPlaying=button.getAttribute('aria-pressed')==='true';
      stopClueButton();
      if(wasPlaying)break;
      stopTalking();
      const fallback=()=>{
        if(button.isConnected)toggleClue(dialog.querySelector('.text-clue'),true);
      };
      if(playClue(HEARING[v].sequence,stopClueButton,fallback)){
        button.setAttribute('aria-pressed','true');
        button.querySelector('span').textContent='停止播放';
      }else fallback();
      break;
    }
    case 'text-clue':toggleClue(button);break;
    case 'demo': stopTalking();demonstrate(); break;
    case 'note': playKey(v); break;
    case 'practice': open('practice',rehearsal(v)); break;
    case 'repeat': nowView().value=rehearsal(v);showView();break;
    case 'locate':centerToken();break;
    case 'choose':
      if(s.phase==='choose' && !current(s).bot) dispatch({type:'choose',value:v});
      break;
    case 'double':dispatch({type:'roll',mode:'double'});break;
    case 'target':dispatch({type:'roll',mode:'fixed',value:v});break;
    case 'upgrade':
      dispatch({type:'upgrade',id:v});
      notify('升级成功，租金上涨！');
      break;
    case 'fast':fastForward();break;
    case 'sound':updatePrefs('sound',!prefs.sound);break;
    case 'reduce':updatePrefs('reduce',!prefs.reduce);break;
    case 'skipBots':updatePrefs('skipBots',!prefs.skipBots);break;
    case 'autoMove':updatePrefs('autoMove',!prefs.autoMove);break;
    case 'scene':
      if(v==='auto'||(Number.isInteger(v)&&SCENES[v])) {
        prefs.scene=v;prefs.light='auto';
        store(SETTINGS,prefs);
        render(s,prefs);updateSoundscape();
        back();
      }
      break;
    case 'tourMode':updatePrefs('tourMode',v);break;
    case 'speed':updatePrefs('speed',v);break;
    case 'export':exportSave();break;
    case 'import':document.getElementById('file').click();break;
    case 'load':
      if(nowView()?.type==='importConfirm' && validSave(nowView().value)) begin(nowView().value);
      break;
    case 'seats':draft.seats=v;showView(action);break;
    case 'length':draft.limit=v;showView(action);break;
    case 'purse':if(draft&&PURSES.includes(v)){draft.initial=v;showView(action);}break;
    case 'size':draft.size=v;showView(action);break;
    case 'skills':if(draft){draft.skills=Boolean(v);showView(action);}break;
    case 'emote':
      if(arena.active&&Number.isInteger(v)&&EMOTES[v]){
        const now=Date.now();
        if(now-lastEmoteAt<2050)break;
        lastEmoteAt=now;
        coolEmotes(2050);
        arena.emote(v);
      }
      break;
    case 'replay-emote':
      if(Number.isInteger(v)&&EMOTES[v]){
        if(prefs.muted)notify('当前已开启全局静音，点右上角喇叭即可恢复。');
        else speakEmote(EMOTES[v].cue,true);
      }
      break;
    case 'poster':
      import('./poster.js').then(({exportPoster})=>{
        exportPoster(s);
        notify('收官战报图已保存！');
      }).catch(()=>notify('战报图生成失败，请稍后重试。'));
      break;
    case 'extend':
      if(act(s,{type:'extend',value:v})) {
        store(GAME,s);
        render(s,prefs);
        showView();
      }
      break;
    case 'bot':draft.players[v].bot=!draft.players[v].bot;showView();break;
    case 'assign': {
      const seat=nowView().value, old=draft.players[seat].character;
      const swap=draft.players.findIndex(p=>p.character===v);
      for(const [pos,next] of [[seat,v],[swap,old]]) {
        const q=draft.players[pos];
        if(q.name===CHARACTERS[q.character].name) q.name=CHARACTERS[next].name;
        q.character=next;
      }
      back();break;
    }
    case 'launch':
      begin(createGame({players:draft.players.slice(0,draft.seats),limit:draft.limit,size:draft.size,initial:draft.initial,skills:!!draft.skills}));
      play('turn');welcome(prefs);break;
    case 'other-plot':nowView().value=v;showView();break;
    case 'setup':draft=makeDraft();open(action,v);break;
    case 'scenes':case 'album':case 'atlas':case 'entry':case 'avatar':case 'rank':case 'result':case 'player':case 'item':case 'plot':case 'choice':
    case 'log':case 'items':case 'manage':case 'settings':case 'rules':open(action,v);break;
  }
}

dialog.addEventListener('cancel',e=>{e.preventDefault();back();});
dialog.addEventListener('input',e=>{
  if(draft && e.target.hasAttribute('data-seat')) draft.players[Number(e.target.dataset.seat)].name=e.target.value;
});
dialog.addEventListener('change',async e=>{
  if(e.target.id!=='file') return;
  const file=e.target.files[0], view=nowView();
  if(!file) return;
  e.target.value='';
  try {
    if(file.size>900000) throw Error();
    const loaded=JSON.parse(await file.text());
    if(!validSave(loaded)) throw Error();
    if(nowView()===view) open('importConfirm',loaded);
  } catch {
    if(nowView()===view) open('message','这个存档没读出来，你这盘的进度还在。');
  }
});
document.addEventListener('click',e=>{
  const el=e.target.closest('button[data-action]');
  if(!el) {
    if(e.target===dialog) {
      const box=dialog.getBoundingClientRect();
      if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom) back();
    }
    return;
  }
  if(el.disabled||!el.isConnected) return;
  const {action,value}=el.dataset;
  unlock();
  if(!['roll','fast','target','choose','sound','double','note','demo','answer-study','muted','listen','quote','hear-word','hear-related','audition','phrase','clue','text-clue','spot-sound','oral','emote','replay-emote'].includes(action)) play('tap');
  if(['choose','answer-study','next-study','listen','quote','hear-word','hear-related','phrase','gallery','audition'].includes(action)){
    stopClueButton();
    if(!instrument())silenceEffects();
  }
  if(action==='plot'&&prefs.world&&el.classList.contains('cell')){visit3D(Number(value));return;}
  command(action, value!==undefined && /^\d+$/.test(value)?Number(value):value,el);
});
document.addEventListener('toggle',event=>{
  const node=event.target;
  if(node.matches?.('.more-reading:not([open])')&&node.querySelector('[data-action=hear-related][aria-pressed=true]'))stopTalking();
},true);
document.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||arena.modal||e.repeat) return;
  const typing=e.target.closest('input,textarea,select,[contenteditable]');
  if(dialog.open){
    if(typing) return;
    if(['1','2','3'].includes(e.key)){
      const opts=dialog.querySelectorAll('.answer-option:not([disabled])');
      const pick=opts[Number(e.key)-1];
      if(pick){e.preventDefault();unlock();pick.click();}
      return;
    }
    if(e.key==='Enter'&&!e.target.closest('button,a,summary')){
      const primary=dialog.querySelector('button[data-action="choose"][data-value="ok"]:not([disabled]),button[data-action="next-study"]:not([disabled])');
      if(primary){e.preventDefault();unlock();primary.click();}
    }
    return;
  }
  if(['fly','river'].includes(document.getElementById('board').dataset.view)||typing) return;
  if(arena.active&&/^[1-6]$/.test(e.key)){
    e.preventDefault();unlock();command('emote',Number(e.key)-1);return;
  }
  if(e.code!=='Space') return;
  if(e.target.closest('button:not([data-action="roll"]):not([data-action="advance"])')) return;
  if((s.phase==='ready'||s.phase==='dice')&&!current(s).bot) {
    e.preventDefault();
    unlock();
    command(s.phase==='ready'?'roll':'advance');
  }
});
document.addEventListener('visibilitychange',()=>{updateSoundscape();if(document.hidden){pause3D();clearTimeout(timer);stopClueButton();silenceEffects();stopSong();stopTalking();}else{resume3D();schedule();}});
window.addEventListener('pageshow',()=>{resume3D();schedule();});
window.addEventListener('pagehide',()=>{stopTalking();silenceEffects();ambientScene(-1);});
window.addEventListener('pageshow',updateSoundscape);
initGuide(prefs,duckEffects,playRecording,playDub);
audioEnabled(prefs.sound&&!prefs.muted);
store(GAME,s);
function startExpedition(mode,index=0,wait=false){
  if(mode==='stories'&&!hasNarratives){open('speech');return;}
  silenceNarration();clearTimeout(timer);
  closeAll(false);
  if(!prefs.world)prefs.world=true;
  render(s,prefs);
  if(!prefs.world){schedule();return;}
  resume3D();cityMode(wait&&mode==='stories'?'standby':mode,index);
  const stage=document.querySelector('.board-frame');
  const rect=stage.getBoundingClientRect();
  if(rect.top<0||rect.bottom>innerHeight)stage.scrollIntoView({block:'center'});
}
const storyId=hash=>/^#wuhan(?:\/[a-z]+)?$/.test(hash);
const studioBatch=hash=>/^#studio\/batch(?:\/(\d{1,3}))?$/.exec(hash);
const listenFirst=arena.hash()||studioBatch(location.hash)||['#listen','#voices','#river','#speech','#studio'].includes(window.location.hash)||quizAddress(location.hash)||storyId(location.hash);
refresh(!listenFirst);
function listenLink(){
  const {hash}=window.location;
  if(arena.hash()){arena.open();return;}
  if(arena.active)return;
  if(nowView()?.type==='voicebook')return;
  const targetQuiz=quizAddress(hash);
  const recordSet=studioBatch(hash);
  if(targetQuiz||recordSet||['#speech','#studio'].includes(hash)){
    if(exploring)cityMode('home');
    closeAll(false);
    if(recordSet){open('voicebook',{session:Number(recordSet[1])||true});return;}
    if(!targetQuiz){open(hash==='#studio'?'voicebook':'speech');return;}
    if(targetQuiz.type==='school'){open('school');return;}
    const index=catalogFor(targetQuiz.id);
    views.push({type:'school'});
    if(targetQuiz.type==='catalog'){open('catalog',index);return;}
    views.push({type:'catalog',value:index});
    open('study',pickQuestion(targetQuiz.id,advanceCatalog(index,targetQuiz.id)));return;
  }
  if(storyId(hash)||hash==='#river'){
    const id=hash.slice('#wuhan/'.length);
    startExpedition(hash==='#river'?'river':'stories',recorded[id]?.index||0,true);return;
  }
  if(hash==='#play'||hash==='#flat'){
    if(exploring)cityMode('home');
    closeAll(false);prefs.world=hash==='#play';refresh();return;
  }
  if(!['#listen','#voices'].includes(hash))return;
  const target=hash==='#listen'?'soundtrip':hasStories?'oral':'speech';
  if(target!=='speech'&&target===nowView()?.type)return;
  if(['soundtrip','oral'].includes(nowView()?.type))views.pop();
  if(nowView()?.type!=='speech')open('speech');
  if(target==='speech'){
    nowView().stories=true;showView();
    dialog.querySelector('.oral-history')?.scrollIntoView({block:'nearest'});
  }else open(target,target==='soundtrip'?'intro':0);
}
if(quizAddress(location.hash)){
  // A direct link can open before IndexedDB has supplied personal recordings.
  // Wait before calculating the available questions and the replay label.
  const initial=location.hash;
  clearTimeout(timer);
  recordingsReady.then(()=>{
    if(location.hash===initial&&!nowView()&&!arena.active)listenLink();
  });
}else if(listenFirst)listenLink();
window.addEventListener('hashchange',listenLink);
if(!durable && !dialog.open) notify('浏览器未开启存储，可在设置中导出存档。');
