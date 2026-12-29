import {BOARD} from './data.js';
import {HEARING} from './curriculum.js';
import {icon} from './art.js';
import {announce,stopTalking,speaking,dubbed} from './guide.js';
import {onlyPeople} from './stories.js';
import {hasStories} from './oral.js';
import {JOURNEY} from './dialect.js';
import {getClip} from './recordings.js';
import {ambientScene,clearClue,playClue,unlock,silenceEffects} from './sound.js';
import {hallFor} from './exhibits.js';

// A short, self-contained listening route. Each scene has a plain language
// equivalent plus its own observation question and optional 3D destination.
const route=JOURNEY.map(v=>({...v,spot:BOARD[v.place]}));
const notes=[
  '“过早”就是吃早饭。“过早了冇”是在问你吃了没。面窝用米浆炸成，厚处松软，薄处焦脆。',
  '黄鹤楼在武昌蛇山上，朝西隔江可望汉阳。',
  '古琴台在汉阳月湖畔，相传是伯牙与子期相遇的地方。',
  '舞台上，锣鼓点可以配合演员的出场、亮相和身段。',
  '《茶经》有十篇，专讲煮茶的一篇叫“五之煮”。',
  '去荆楚馆打开漆盒，再转动越王勾践剑，看看两种花纹。',
  '秭归是屈原的故乡。船上鼓声定节拍，划手听鼓声一齐下桨。',
  '梭子带着纬线穿过经线，织工把纬线一行一行打紧。',
  '这两声模拟了正鼓音和侧鼓音。进荆楚馆就能自己敲。'
];

export const stopIndex=name=>route.findIndex(x=>x.spot.name===name);
export const soundtripHTML=()=>['听游湖北','<section class="audio-journey" aria-label="湖北声音之旅"></section>'];
export function mountSoundtrip(dialog,view,prefs){
  const panel=dialog.querySelector('.audio-journey');
  const length=route.length;
  // A quiet listening screen until the user explicitly starts the route.
  ambientScene(-1);
  const direct=view.value==='intro';
  let standby=direct&&view.at===undefined;
  let clock,frame,pausedAt=0,duration=0,timer,running=false,ended=false,index=view.at??(route[view.value]?view.value:0),disposed=false;
  function stop(pause=false){
    const pos=clock?.()||0;
    pausedAt=pause&&pos>0&&pos<duration-.25?pos:0;
    running=false;clock=null;
    clearTimeout(timer);cancelAnimationFrame(frame);
    clearClue();silenceEffects();stopTalking();ambientScene(-1);
  }
  function draw(){
    const {spot,card,title,story,captions}=route[index];
    const exhibit=hallFor(spot.name);
    const caption=prefs.local?captions.map(([,s])=>`<span>${s}</span>`).join(''):story;
    const personal=prefs.local&&prefs.personal&&getClip('trip'+index);
    const guide=personal?'家乡话录音':onlyPeople(prefs)?'音效与字幕':dubbed(prefs)?'武汉话 · AI 配音':'本机朗读';
    const progress=pausedAt&&duration?pausedAt/duration:0;
    const state=prefs.muted?'全局静音 · 字幕浏览':ended?'听游结束':running||standby?guide:'已暂停';
    const action=standby?'开始听游':running?'暂停':ended?'再听一圈':pausedAt?'继续听游':'播放本站';
    panel.innerHTML=`<div class="trip-painting" style="--paint-x:${(index%3)*50}%;--paint-y:${Math.floor(index/3)*50}%">
      <i class="trip-progress" aria-hidden="true" style="transform:scaleX(${progress})"></i>
      <div class="trip-counter">${icon(prefs.muted?'muted':'volume')}${index+1} / ${length}　${state}</div>
      <div class="trip-caption" aria-live="polite"><div>
        <small>${spot.city} · ${spot.name}</small>
        <h3>${title}</h3>
      </div></div>
    </div>
    <div class="trip-rail" role="group" aria-label="选择地点">${route.map(({spot},i)=>
       `<button aria-label="第 ${i+1} 站，${spot.name}" data-trip="${i}" title="${spot.name}" aria-pressed="${i===index}">${i+1}</button>`).join('')}</div>
    <div class="trip-text"><b>“${caption}”</b><p>${notes[index]}</p></div>
    <div class="transport">
      <button data-trip="prev">${icon('back')}上一站</button>
      <button data-trip="toggle" class="btn teal" aria-pressed="${running}">${icon(running?'pause':ended?'restart':'play')}${action}</button>
      <button data-trip="next">下一站${icon('next')}</button>
    </div>
    <div class="journey-next">
      ${exhibit!==undefined?`<button data-action="gallery" data-value="${exhibit}">${icon('cube')}去看 3D</button>`:''}
      <button data-action="start-study" data-value="8">${icon('quiz')}听声答题 · 5 道${icon('next')}</button>
    </div>
    <div class="trip-help">${hasStories?`<button data-action="wuhan">${icon('mic')}听长句</button><button data-action="oral">${icon('volume')}辨字音</button>`:'点序号重听或换站，答题从本站开始。'}<button data-action="start-study" data-value="7">听武汉话猜意思${icon('next')}</button></div>`;
    view.at=index;view.observation=card;
  }
  function sync(time,seconds){
    const bar=panel.querySelector('.trip-progress');
    const parts=panel.querySelectorAll('.trip-text b span');
    const {captions}=route[index];
    clock=time;duration=seconds;
    let cursor=-1,last=-1;
    function tick(){
      if(!running||disposed)return;
      const t=time();
      while(cursor+1<parts.length&&captions[cursor+1][0]<=t){
        if(cursor>=0)parts[cursor].classList.remove('current');
        parts[++cursor].classList.add('current');
      }
      if(t-last>(prefs.reduce?.4:.055)||t>=seconds){
        bar.style.transform=`scaleX(${Math.min(1,t/seconds)})`;last=t;
      }
      if(t<seconds)frame=requestAnimationFrame(tick);
    }
    tick();
  }
  function start(i,offset=0){
    if(disposed||document.hidden)return;
    stop();index=(i+length)%length;running=true;standby=false;ended=false;
    draw();
    if(!prefs.muted&&prefs.ambient)ambientScene([0,0,0,3,2,3,1,2,3][index]);
    unlock();
    const {card}=route[index];
    const id='trip'+index;
    // Keep the original timing of the foley and captions even where
    // there's no personal narration and synthetic cues are turned off.
    if(onlyPeople(prefs)&&!(prefs.personal&&getClip(id))){
      const started=performance.now();
      sync(()=>offset+(performance.now()-started)/1000,6.13);
    }else announce({id,embedded:true,onStart:sync,offset});
    if(!prefs.muted&&prefs.sound){
      const effects=HEARING[card].sequence.map(([name,delay,rate])=>[name,delay,rate,1.3]);
      // Bring the frying pan in once, just as the customer turns to order.
      if(!index&&!onlyPeople(prefs)&&dubbed(prefs)&&!(prefs.personal&&getClip(id))){
        effects[0]=['oil',1.31,1.16,.97];
      }
      const tail=effects.filter(([,delay])=>delay>=offset).map(([k,t,r,g])=>[k,t-offset,r,g]);
      if(tail.length)playClue(tail,()=>{});
    }
    const next=()=>{
      if(!running||disposed)return;
      if(speaking()){timer=setTimeout(next,110);return;}
      timer=setTimeout(()=>{
        if(index+1<length)start(index+1);
        else{stop();ended=true;draw();}
      },520);
    };
    timer=setTimeout(next,Math.max(250,6130-offset*1000));
  }
  function click(e){
    const btn=e.target.closest('button[data-trip]');
    if(!btn)return;
    const cmd=btn.dataset.trip;
    if(cmd==='toggle'){
      if(running){stop(true);draw();}
      else start(ended?0:index,pausedAt);
    }else start(cmd==='next'?index+1:cmd==='prev'?index-1:Number(cmd));
    panel.querySelector(`[data-trip="${cmd}"]`)?.focus({preventScroll:true});
  }
  function hidden(){
    if(document.hidden&&running){stop(true);draw();}
  }
  panel.addEventListener('click',click);
  document.addEventListener('visibilitychange',hidden);
  if(view.at===undefined&&!direct&&!document.hidden)start(index);else draw();
  return ()=>{
    disposed=true;stop();panel.removeEventListener('click',click);
    document.removeEventListener('visibilitychange',hidden);
  };
}

