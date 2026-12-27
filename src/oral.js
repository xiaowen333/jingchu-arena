import {icon,esc} from './art.js';
import {DUB_TEXT} from './dialect.js';

// Only the noncommercial study edition has this separate, credited collection.
// Nothing here enters the guide's audio, the recording studio or the save file.
const data=typeof document!=='undefined'&&document.getElementById('phonemica');
const cards=data?JSON.parse(data.textContent):[];
export const hasStories=cards.length>0;
const originals=[
  {name:'老K',place:'武汉市',title:'武汉市的一个故事',link:'https://phonemica.net/x/543746312bd553930782ab66/0'},
  {name:'Ben',place:'武昌区',title:'武汉的一个故事',link:'https://phonemica.net/x/5437480c2bd553180882aaeb/0'}
];
const external='target="_blank" rel="noopener noreferrer external"';
const licence='https://creativecommons.org/licenses/by-nc-sa/4.0/';
const elapsed=t=>t.toFixed(1)+'s';
const stamp=t=>[Math.floor(t/60),Math.floor(t%60)].map(n=>String(n).padStart(2,'0')).join(':');

export function storyEntry(){
  if(hasStories)return `<button class="oral-entry" data-action="oral">${icon('volume')}<span><b>武汉人自己讲</b><small>乡音苑真人口述 · ${cards.length} 道听辨题</small></span><strong>听原声 ${icon('next')}</strong></button>`;
  return `<details class="oral-history">
    <summary>${icon('book')}武汉人自己讲<span>真人口述</span>${icon('next')}</summary>
    <p>听听“克老通城”和“吊子煨汤”怎么说。点故事会联网打开乡音苑原页。</p>
    ${originals.map(({name,place,link},i)=>`<a href="${link}" ${external}><span><b>${i?'武汉人煨的排骨藕汤':'老通城的豆皮，四季美的汤包'}</b><small>${name} · ${place} · 从 ${i?'01:51':'00:42'} 听</small></span>${icon('next')}</a>`).join('')}
    <p>原声由乡音苑收录，两位讲述人各有自己的口音。游戏向导使用独立的 AI 配音。</p>
  </details>`;
}
// The curves show measured voiced pitch, not a dictionary tone or a grade.
// Within each word the horizontal scale is time. Unvoiced intervals are gaps.
function contour(card){
  const [start,end]=card.focus;
  const norm=t=>(t-start)/(end-start)*100;
  const chars=Array.from(card.caption[1].replace(/[，。！？」]/g,''));
  let path='';
  card.pitch.forEach((height,i)=>{
    if(height===null)return;
    const x=i/(card.pitch.length-1)*100;
    path+=(i&&card.pitch[i-1]!==null?'L':'M')+x.toFixed(2)+' '+height;
  });
  return `<div class="pitch-coach" hidden>
    <div class="pitch-scale"><b>原声调子</b><span>线越高，声音越高</span></div>
    <div class="pitch-graph">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path d="${path}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" fill="none"/>
      </svg>
      <div class="pitch-letters" aria-hidden="true">${chars.map((c,i)=>`<span style="width:${(norm(card.starts[i+1]??end)-norm(card.starts[i])).toFixed(3)}%">${esc(c)}</span>`).join('')}</div>
      <i class="pitch-cursor" hidden></i>
    </div>
  </div>`;
}
export const oralHTML=()=>['武汉人自己讲','<section class="oral" aria-label="武汉乡音听辨"></section>'];

// Use a different sentence with the same word, always clearly labelled.
const comparisons={snack:['克','phrase2'],garden:['克','stop2'],gate:['人','phrase225'],
  soup:['藕汤','phrase33'],pot:['吊子','phrase33'],ribs:['冇','phrase231']};
function compareHTML(id){
  const [word,cue]=comparisons[id];
  const [left,right]=DUB_TEXT[cue].split(word);
  return `<div class="oral-compare">
    <button data-oral="compare" aria-pressed="false">${icon('volume')}<span>AI 向导</span></button>
    <p>“${esc(left)}<b>${word}</b>${esc(right)}”</p>
  </div>`;
}
export function mountOral(dialog,view,prefs,playDub){
  const panel=dialog.querySelector('.oral');
  const run=view.oral??(view.oral={index:cards[view.value]?view.value:0,picks:[],caption:false});
  const q=selector=>panel.querySelector(selector);
  let player,mode='',part=false,frame,last=-1,failed=false,disposed=false;
  const heard=()=>run.picks.filter(Number.isInteger).length;
  const score=()=>cards.filter((c,i)=>run.picks[i]===c.answer).length;
  const active=()=>cards[run.index];
  let trackPitch=false,stopGuide;
  function endCompare(){
    const previous=stopGuide;
    stopGuide=null;previous?.();
    const button=q('[data-oral=compare]');
    if(button){
      button.setAttribute('aria-pressed','false');
      button.querySelector('span').textContent='AI 向导';
    }
  }
  function compare(){
    if(prefs.muted||disposed||document.hidden)return;
    if(stopGuide){endCompare();return;}
    stop();
    const button=q('[data-oral=compare]');
    const fail=()=>{endCompare();button.querySelector('span').textContent='重试试听';};
    stopGuide=playDub(comparisons[active().id][1],prefs.volume,endCompare,fail);
    if(!stopGuide){fail();return;}
    button.setAttribute('aria-pressed','true');
    button.querySelector('span').textContent='停止试听';
  }
  function follow(t){
    const graph=q('.pitch-coach');
    if(!graph||graph.hidden)return;
    const {starts,focus:[a,b]}=active(),position=Math.min(1,Math.max(0,(t-a)/(b-a)));
    const inRange=t>=a&&t<b&&!!player;
    const cursor=q('.pitch-cursor');
    cursor.hidden=!inRange;
    cursor.style.left=(position*100).toFixed(2)+'%';
    const index=starts.filter(v=>v<=t).length-1;
    graph.querySelectorAll('.pitch-letters span').forEach((letter,i)=>letter.classList.toggle('now',inRange&&i===index));
  }
  const progress=()=>{
    const current=player?.currentTime||0;
    const t=Math.min(current/active().seconds,1);
    if(t!==last){
      q('.oral-wave').style.setProperty('--heard',t*100+'%');
      q('.oral-time').textContent=elapsed(Math.min(current,active().seconds))+' / '+elapsed(active().seconds);
      if(trackPitch)follow(current);
      last=t;
    }
  };
  function resetPlayer(){
    endCompare();
    cancelAnimationFrame(frame);
    mode='';part=false;
    if(player){
      player.onended=player.onerror=null;
      player.pause();
      player.removeAttribute('src');
      player.load();
      player=null;
    }
  }
  function stop(){
    endCompare();
    cancelAnimationFrame(frame);
    player?.pause();
    mode='';
    if(!disposed)controls();
  }
  function tick(){
    if(!mode||disposed)return;
    progress();
    if(mode==='focus'&&player.currentTime>=active().focus[1])stop();
    else frame=requestAnimationFrame(tick);
  }
  function controls(){
    const selected=Number.isInteger(run.picks[run.index]);
    const caption=run.caption||prefs.muted||selected||failed;
    const full=q('[data-oral="full"]'),slow=q('[data-oral="focus"]'),text=q('[data-oral="caption"]');
    if(!full)return;
    const isFull=mode==='full',isFocus=mode==='focus';
    full.innerHTML=isFull?icon('pause')+'暂停':icon('play')+((player?.currentTime>0&&!player.ended&&!part&&player.currentTime<active().seconds-.06)?'继续听':'听原声');
    slow.innerHTML=isFocus?icon('stop')+'停止慢听':icon('volume')+'慢听关键句';
    full.setAttribute('aria-pressed',String(isFull));slow.setAttribute('aria-pressed',String(isFocus));
    slow.disabled=full.disabled=prefs.muted;
    text.hidden=prefs.muted||selected||failed;
    text.textContent=caption?'收字幕':'看字幕';
    text.setAttribute('aria-expanded',String(!!caption));
    q('.oral-caption').hidden=!caption;
    q('.pitch-coach').hidden=!trackPitch;
    if(trackPitch)follow(player?.currentTime??0);
    q('.oral-notice').hidden=!failed;
    q('.oral-wave').classList.toggle('focused',isFocus);
  }
  function play(target){
    if(prefs.muted||disposed||document.hidden)return;
    if(mode===target){stop();return;}
    const resume=target==='full'&&player&&!mode&&!part&&!player.ended&&player.currentTime<active().seconds-.06;
    const start=target==='focus'?active().focus[0]:resume?player.currentTime:0;
    resetPlayer();
    const p=player=new Audio();
    mode=target;part=target==='focus';
    if(part)trackPitch=true;
    failed=false;
    const fail=()=>{
      if(player!==p||disposed)return;
      resetPlayer();failed=true;controls();
    };
    p.onerror=fail;
    p.onended=()=>{if(p===player){progress();stop();}};
    // Use the media player's pitch-preserving speed control for listening.
    // A lowered sample rate would alter the contours we want to hear.
    p.src=active().audio;
    p.volume=prefs.volume;
    p.preservesPitch=true;
    p.playbackRate=target==='focus'?.8:1;
    // Some players do not seek until their metadata is ready.
    const seek=()=>{if(player===p&&start>0&&Math.abs(p.currentTime-start)>.025)p.currentTime=start;};
    if(p.readyState>0)seek();
    else p.addEventListener('loadedmetadata',seek,{once:true});
    controls();tick();
    p.play().catch(()=>{if(mode)fail();});
  }
  function draw(){
    const i=run.index,card=active(),who=originals[card.source];
    const pick=run.picks[i],done=Number.isInteger(pick),right=pick===card.answer;
    const complete=heard()===cards.length;
    const line=card.caption;
    const bars=card.wave.map((n,j)=>`<path d="M${2+j*5} ${50-n*.45}v${n*.90}" />`).join('');
    const ink=`<svg viewBox="0 0 300 100" preserveAspectRatio="none" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.9" stroke-linecap="round">${bars}</svg>`;
    panel.innerHTML=`<div class="oral-photo trip-painting" style="--paint-x:${(i%2)*100}%;--paint-y:${Math.floor(i/2)*50}%">
      <div class="trip-counter">${icon('mic')}真人口述 · ${i+1} / ${cards.length}</div>
      <div class="trip-caption"><div><small>${who.name} · ${who.place} · 2013 年</small><h3>${esc(card.title)}</h3></div></div>
    </div>
    <div class="oral-player">
      <div class="oral-band"><div class="oral-wave" aria-hidden="true">${ink}${ink}</div>
      <span class="oral-time">${elapsed(0)} / ${elapsed(card.seconds)}</span></div>
      ${prefs.muted?`<div class="oral-muted">${icon('muted')}全局静音 · 已显示字幕<button data-action="muted">解除静音</button></div>`:''}
      <div class="oral-controls" ${prefs.muted?'hidden':''}>
        <button data-oral="full"></button><button data-oral="focus" title="只听重点片段，0.8 倍速"></button><button data-oral="caption" aria-controls="oral-text"></button>
      </div>
      ${contour(card)}
      <p class="oral-notice" role="status" hidden>原声暂时无法播放，已显示字幕。可点“听原声”重试。</p>
      <p id="oral-text" class="oral-caption" hidden>“${esc(line[0])}<mark>${esc(line[1])}</mark>${esc(line[2])}”</p>
    </div>
    <div class="oral-quiz">
      <h3>${esc(card.question)}</h3>
      <div class="oral-options">${card.options.map((option,j)=>`<button data-pick="${j}" ${done?'disabled':''} class="${!done?'':j===card.answer?'right':j===pick?'wrong':''}">${done&&(j===card.answer||pick===j)?icon(j===card.answer?'check':'close'):''}${esc(option)}</button>`).join('')}</div>
      <div role="status">${done?`<p class="oral-note"><b>${right?'答对了！':'答案是“'+esc(card.options[card.answer])+'”。'}</b>${esc(card.note)}</p>`:''}</div>
      ${done&&!prefs.muted?compareHTML(card.id):''}
      <div class="oral-nav">
        <div class="oral-rail" role="group" aria-label="选一段口述">${cards.map(({answer},n)=>`<button class="${!Number.isInteger(run.picks[n])?'':run.picks[n]===answer?'pass':'retry'}" aria-label="第 ${n+1} 段，${esc(cards[n].title)}" aria-pressed="${i===n}" data-track="${n}">${n+1}</button>`).join('')}</div>
        <button data-oral="${complete?'again':'next'}">${complete?'再来一轮':done?'下一题':'下一段'}${icon(complete?'restart':'next')}</button>
      </div>
      ${complete?`<p class="oral-score" role="status">听辨完成 · 答对了 ${score()} / ${cards.length} 题</p>`:''}
    </div>
    <button class="long-jump" data-action="wuhan">${icon('mic')}听完整长句 · 武汉人讲武汉${icon('next')}</button>
    <details class="oral-info">
      <summary>乡音苑原声节选 · 非商业学习 · CC BY-NC-SA 4.0</summary>
      <p><a href="${who.link}" ${external}>${who.name}《${who.title}》↗</a>　${stamp(card.t)} 至 ${stamp(card.t+card.seconds)}，2013 年。点链接联网听完整故事。</p>
      <p>乡音苑 Phonemica 收录，K. P. van Dam、S. Hansen 和 J. Qi 编。录音经节选、低频过滤、音量调整、淡化及转码。字幕按口述整理。慢听用 0.8 倍速。曲线由原声估算，空白处没有稳定的音高。每段按自己的音域显示，反映这次说话的调子。</p>
      <p>录音与本组练习适用<a href="${licence}" ${external}>署名－非商业性使用－相同方式共享 4.0 ↗</a>。<a href="https://phonemica.net/terms" ${external}>乡音苑使用条款 ↗</a></p>
    </details>`;
    controls();
  }
  function go(i){
    resetPlayer();failed=false;last=-1;trackPitch=false;run.index=i;
    draw();
    const body=panel.closest('.dialog-body');
    body.scrollTop=0;
    q('[data-track="'+i+'"]').focus({preventScroll:true});
  }
  function click(e){
    if(e.target.closest('a')){stop();return;}
    const button=e.target.closest('button');
    if(!button||button.disabled)return;
    const {track,pick,oral}=button.dataset;
    if(track!==undefined)return go(Number(track));
    if(pick!==undefined&&!Number.isInteger(run.picks[run.index])){
      run.picks[run.index]=Number(pick);
      draw();last=-1;progress();
      const next=q('[data-oral=next],[data-oral=again]');
      next.focus({preventScroll:true});
      next.scrollIntoView({block:'nearest'});
      return;
    }
    if(oral==='compare')compare();
    if(oral==='full'||oral==='focus')play(oral);
    if(oral==='caption'){run.caption=!run.caption;if(!run.caption&&!part)trackPitch=false;controls();}
    if(oral==='again'){run.picks=[];go(0);}
    if(oral==='next'){
      let i=(run.index+1)%cards.length;
      while(Number.isInteger(run.picks[i])&&i!==run.index)i=(i+1)%cards.length;
      go(i);
    }
  }
  function hidden(){if(document.hidden)stop();}
  document.addEventListener('visibilitychange',hidden);
  panel.addEventListener('click',click);
  draw();
  return ()=>{
    disposed=true;
    document.removeEventListener('visibilitychange',hidden);
    panel.removeEventListener('click',click);
    resetPlayer();
  };
}
