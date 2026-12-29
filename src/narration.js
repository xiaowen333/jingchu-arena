import {icon,esc} from './art.js';
import {boardFor} from './data.js';
import {current} from './game.js';
import {getClip} from './recordings.js';
import {EXHIBITS} from './exhibits.js';
import {claimNarration,stopTalking,announce,cueOnOpen} from './guide.js';
import {captionAt,recorded,credit,hasNarratives,storyFor,useStories,onlyPeople} from './stories.js';
import {unlock,clearClue} from './sound.js';

// Long, continuous speech should not accumulate if a player advances quickly.
// Pause and re-use just one audio element. Follow the decoder's playhead so
// captions remain aligned even when 3D rendering slows down.
export class Reader {
  constructor(prefs,change){
    this.prefs=prefs;this.change=change;this.el=new Audio();
    this.el.preload='metadata';this.el.setAttribute('playsinline','');
    this.serial=0;this.position=0;this.running=false;this.ended=false;
  }
  select(card){
    this.pause(false);
    this.card=card;
    this.ended=this.failed=false;this.position=0;
    this.el.src=card.audio;
    this.el.onended=()=>{
      if(!this.running||!this.el.ended)return;
      this.ended=true;this.position=this.card.seconds;
      this.pause(false);this.change('end');
    };
  }
  play(offset){
    if(this.dead||document.hidden||!this.card)return;
    if(this.prefs.muted){this.change('muted');return;}
    if(this.running)this.pause(false);
    if(offset==null)offset=this.ended?0:this.position;
    this.finish=claimNarration(()=>this.pause(true));
    clearClue();unlock();
    this.el.volume=this.prefs.volume;
    this.running=true;this.ended=this.failed=false;
    const ticket=++this.serial;
    const fail=()=>{
      if(this.dead||this.serial!==ticket)return;
      this.failed=true;this.pause(false);this.change('failed');
    };
    this.el.onerror=fail;
    try{
      this.position=offset;this.el.currentTime=offset;
      this.el.play()?.catch(fail);
    }catch{fail();return;}
    const tick=()=>{
      if(this.dead||this.serial!==ticket)return;
      const t=this.el.currentTime;
      if(Math.abs(this.position-t)>.038){this.position=t;this.change('tick');}
      this.frame=requestAnimationFrame(tick);
    };
    this.change('play');tick();
  }
  toggle(){if(this.running)this.pause();else this.play();}
  seek(value){
    if(this.dead||!this.card)return;
    this.position=Math.max(0,Math.min(this.card.seconds-.05,value));
    this.ended=false;
    try{this.el.currentTime=this.position;}catch{}
    this.change('seek');
  }
  pause(notify=true){
    this.serial++;
    const active=this.running;
    this.running=false;
    cancelAnimationFrame(this.frame);
    this.el.onerror=null;
    this.el.pause();
    this.finish?.();this.finish=null;
    if(active&&notify)this.change('pause');
  }
  dispose(){
    if(this.dead)return;
    this.dead=true;this.pause(false);this.el.onended=null;
    this.el.removeAttribute('src');this.el.load();
  }
}
const lastSeen=new Set();
let currentStrip=null;
export function endNarration(){
  currentStrip?.dispose();
  currentStrip=null;
}
function onMap(card,prefs,container,beforePlay){
  const root=document.createElement('aside');
  root.className='recorded-story'+(container?'':' welcome-story');
  root.dataset.narration=card.id;
  root.innerHTML=`<div class="story-control">
    <button type="button" data-narrate="toggle" aria-label="听武汉话原声">${icon('play')}</button>
    <div class="story-inset"><b>武汉原声 · ${esc(card.by.speaker)} <small>${Math.round(card.seconds)} 秒</small></b>
    <p></p></div>
    <button type="button" data-narrate="source" aria-expanded="false">出处</button>${container?'':'<button data-narrate="exit" aria-label="关闭原声">'+icon('close')+'</button>'}</div>
    <i></i><section hidden>${credit(card)}</section>`;
  if(container){
    const slot=container.querySelector('.tale-player');
    const nearby=container.querySelector('.answer-story,.feature:has(.reward),.ownership');
    if(slot)slot.prepend(root);
    else if(nearby)nearby.after(root);
    else if(container.querySelector('.show-stage'))container.querySelector('.show-stage').before(root);
    else if(container.querySelector('.actions'))container.querySelector('.actions').before(root);
    else container.prepend(root);
  }else document.querySelector('#scenery').append(root);
  const q=sel=>root.querySelector(sel);
  const source=q('section'),toggle=q('[data-narrate=toggle]'),subtitle=q('p'),bar=q('i');
  const reader=new Reader(prefs,update);
  const entry={reader,card,dispose(){
    reader.dispose();root.remove();
    if(currentStrip===entry)currentStrip=null;
  }};
  function update(why){
    if(why!=='tick'){
      const action=reader.running?'pause':reader.ended?'restart':'play';
      toggle.innerHTML=icon(prefs.muted?'muted':action);
      toggle.setAttribute('aria-label',reader.running?'暂停原声':reader.ended?'重听原声':'听武汉话原声');
      toggle.setAttribute('aria-pressed',String(reader.running));
      root.classList.toggle('is-playing',reader.running);
      if(!container&&(why==='end'||why==='failed')){entry.dispose();return;}
    }
    const text=prefs.muted?'全局静音中，可在声音设置中恢复':reader.failed?'请点播放重试':reader.running&&prefs.caption||reader.position>0&&!reader.ended&&prefs.caption?captionAt(card,reader.position):card.title;
    if(subtitle.textContent!==text)subtitle.textContent=text;
    bar.style.transform='scaleX('+Math.min(1,reader.position/card.seconds)+')';
  }
  root.addEventListener('click',e=>{
    if(e.target.closest('a'))reader.pause();
    const btn=e.target.closest('[data-narrate]');
    if(!btn)return;
    e.stopPropagation();
    if(btn.dataset.narrate==='exit'){entry.dispose();return;}
    if(btn.dataset.narrate==='source'){
      source.hidden=!source.hidden;
      btn.setAttribute('aria-expanded',String(!source.hidden));
      if(!source.hidden)reader.pause();
      return;
    }
    if(!reader.running)beforePlay?.();
    reader.toggle();
  });
  reader.select(card);update('new');
  currentStrip=entry;
  return entry;
}
export function addNativeCard(view,s,prefs,container,beforePlay){
  if(!hasNarratives)return;
  // Every standard quiz now selects its own explanation, including silence
  // for text-only cards. A place anecdote here could displace that reading.
  if(view.type==='choice'&&!s.offer?.tale&&['story','answer'].includes(s.offer?.kind))return;
  let card;
  if(view.type==='gallery'&&EXHIBITS[view.value].key==='tower')card=recorded.wuchang;
  if(view.type==='plot')card=storyFor(boardFor(s)[view.value]?.name);
  if(view.type==='choice'&&s.offer?.tale)card=recorded[s.offer.tale];
  else if(view.type==='choice'&&!current(s).bot&&['buy','rail'].includes(s.offer?.kind)){
    const b=boardFor(s)[current(s).pos];
    card=storyFor(b.name,s.players[s.turn].laps||0);
  }
  if(card)onMap(card,prefs,container,beforePlay);
}
export function speakView(view,s,prefs){
  const spec=cueOnOpen(view,s,prefs);
  const own=spec&&prefs.personal&&prefs.local&&getClip(spec.id);
  const question=view.type==='choice'&&s.offer?.tale;
  const after=question&&['story','answer'].includes(s.offer.kind);
  if(!after&&currentStrip&&useStories(prefs)&&prefs.guide&&!prefs.muted&&!own&&!document.hidden&&
     navigator.userActivation?.hasBeenActive!==false ){
    const card=currentStrip.card;
    if(question||view.type!=='choice'||!lastSeen.has(card.id)){
      lastSeen.add(card.id);
      currentStrip.reader.play();return;
    }
  }
  announce(spec);
}
export function welcome(prefs){
  endNarration();lastSeen.clear();
  if(useStories(prefs)&&prefs.guide&&!prefs.muted&&!(prefs.personal&&getClip('welcome'))){
    onMap(recorded.wuchang,prefs).reader.play();
  }else announce({id:'welcome'});
}
export function silenceNarration(){
  endNarration();stopTalking();
}

