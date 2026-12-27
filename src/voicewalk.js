import {esc,icon} from './art.js';
import {Reader} from './narration.js';
import {stories,stamps,stamp,captionAt,credit,nativeTime} from './stories.js';
import {tableX,tableZ} from './soup.js';
import {siteAt} from './jiangcheng.js';
import {clip,PI,lerp,point} from './sculpt.js';
import {playObject,play} from './sound.js';

const pad=n=>String(n).padStart(2,'0');
const groups=[...new Set(stories.map(v=>v.group))];
const settings=(x,y,z,yaw,pitch,distance,sky=0,fov=40)=>({mode:'fly',x,y,z,yaw,pitch,distance,sky,fov});
function camera(route,card,t,narrow){
  const site=name=>siteAt(Math.max(0,route.findIndex(b=>b.name===name)),route.length);
  const landmark=(name,y,heading,tilt,distance,sky=0)=>{
    const a=site(name),b=name==='黄鹤楼'?a.pointAt(0,-4.17,y):a.pointAt(0,-2.96,y);
    return settings(b.x,y,b.z,a.yaw+heading,tilt,distance*(1+narrow*.154),sky,40+narrow*6);
  };
  // Each shot has a specific subject, not a 2D zoom of the opening view.
  const arc=t*t*(3-2*t);
  switch(card.id){
    case 'wuchang':return landmark('黄鹤楼',2.53+t*.35,.412-.73*arc,.247+.051*arc,15.33-2.91*arc);
    case 'simenkou':return landmark('黄鹤楼',2.126,-1.041+.68*arc,.52-.21*arc,12.4-2*arc,1);
    case 'grandma':case 'accent':case 'hometown':case 'wedding':
      return landmark('江汉路',1.953,.51-.64*arc,.235+.09*arc,8.61-1.36*arc,({grandma:0,wedding:1,hometown:2,accent:0})[card.id]);
    case 'date':return landmark(route.length>30?'汉剧院':'江汉路',1.62,.58-.906*arc,.294,7.63,1);
    case 'lotus':return landmark('东湖',1.218,.24+.57*arc,.542-.27*arc,6.04-1.167*arc);
    case 'stew':case 'kitchen':case 'clay':{
      const yaw=card.id==='clay'?-.657+1.152*arc:card.id==='stew'?.452-.739*arc:-.387+.509*arc;
      return settings(tableX,1.917,tableZ,yaw,.282+.039*arc,4.786+narrow*1.392,card.id==='kitchen'?1:0,38+narrow*6);
    }
    case 'summer':return settings(1.3,1.203,5.372,-2.406-.71*arc,.317,10.7,0);
    case 'noodles':return landmark('热干面',1.481,.513-.681*arc,.42,5.727-1.165*arc);
    case 'neighbors':return settings(.24,.826,-3.35,-.6+arc,.233,10.412-1.44*arc,1);
    case 'radio':case 'wuhanese':return settings(1.9,1.55,5.601,3.36-.64*arc,.251,10.66+1.81*arc,2);
    case 'fiction':return landmark('武汉大学',1.679,-.502+.701*arc,.428-.179*arc,7.439);
    default:return settings(0,2.8,11.26,.1,.22,15);
  }
}
const btn=(op,name,k,extra='')=>`<button data-world="${op}" aria-label="${name}" title="${name}">${icon(k)}${extra}</button>`;
export class VoiceWalk {
  constructor(board,index,wait){
    this.board=board;this.view=board.panel;
    this.prefs=board.prefs;this.picks={};this.continuous=false;
    this.muted=this.prefs.muted;
    this.reader=new Reader(board.prefs,event=>this.changed(event));
    this.q=sel=>this.view.querySelector(sel);
    this.select(+index||0,!wait);
  }
  select(n,playNow=true){
    clearTimeout(this.later);
    const card=this.card=stories[(n+stories.length)%stories.length]||stories[0];
    this.reader.select(card);this.overlay=null;this.turn=0;this.pitch=0;
    const serving=card.id==='stew';
    this.soup=['stew','clay','kitchen'].includes(card.id)?{recipe:card.id,amount:serving?1:0,target:serving?1:0,user:false}:null;
    this.view.dataset.tale=card.id;
    this.view.innerHTML=`<div class="walk-cover"></div>
      <div class="experience-header">
        ${btn('home','返回棋盘','back','<span>返回棋盘</span>')}
        <div class="walk-tags">
          ${btn('source','口述原作与字幕','scroll','<span>原文</span>')}
          ${btn('catalog','选故事','book','<span>选故事</span>')}
          ${btn('wide','切换沉浸视角','expand')}
        </div>
      </div>
      <div class="walk-head"><small>武汉人讲武汉　/　${card.group}　${pad(card.index+1)} · ${stories.length}</small>
        <h2>${card.title}</h2>
        <p>${icon('mic')}${esc(card.by.speaker)} · ${card.by.region}　乡音苑真人口述</p>
      </div>
      ${this.soup?`<svg class="steam" role="presentation" fill="none" stroke-linecap="round" stroke="white"><path/><path/><path/></svg>
      <button data-world="lid" class="walk-lid" aria-label="揭开或盖上吊子" aria-pressed="${serving}">${icon('cube')}<span>${serving?'盖回去':'揭锅盖'}</span></button>`:''}
      <div class="walk-bottom">
        <p class="walk-line" aria-live="polite"></p>
        <div class="walk-seek"><span>0:00</span><input type="range" min="0" max="${card.seconds}" step=".01" aria-label="拖动到原声时间" value="0"><span>${nativeTime(card.seconds)}</span></div>
        <div class="walk-deck">
          ${btn('continuous','连续播放故事','fast','<span>连播</span>')}
          <div class="walk-play">
            ${btn('earlier','上一段','back')}
            <button data-world="speak"></button>
            ${btn('later','下一段','next')}
          </div>
          ${btn('hear-quiz','听一句答一题','quiz','<span>答题</span>')}
        </div>
      </div><div class="walk-overlay" hidden></div>`;
    this.slider=this.q('input');
    this.slider.oninput=()=>this.reader.seek(+this.slider.value);
    this.slider.onchange=()=>this.board.invalidate(.08);
    this.board.fly(this.camera(),.69);
    this.changed('new');
    if(playNow)this.reader.play();
    else this.reader.el.preload='metadata';
    this.q('[data-world="speak"]').focus({preventScroll:true});
  }
  camera(){
    const width=this.board.w||this.board.host.clientWidth,height=this.board.h||this.board.host.clientHeight;
    const a=this.prefs.reduce?.302:this.reader.position/this.card.seconds;
    const v=camera(this.board.route,this.card,a,clip(1.35-width/height));
    v.yaw+=this.turn;
    if(this.soup){
      const u=this.soup.amount;
      v.pitch+=.515*u;
      v.y+=.251*u;
      v.distance-=.789*u;
    }
    v.pitch=clip(v.pitch+this.pitch,.094,1.25);
    return v;
  }
  syncAudio(){
    this.reader.el.volume=this.prefs.volume;
    if(this.muted===this.prefs.muted)return;
    this.muted=this.prefs.muted;
    this.changed('muted');
  }
  changed(event){
    const {reader:r,card}=this;
    const t=r.position;
    const line=this.q('.walk-line');
    const content=this.prefs.muted?'全局静音中 · 可查看原文与字幕':r.failed?'声音未启动，请点下方按钮重试':r.ended?'听完了 · 试着答一道题':r.running||t>0?captionAt(card,t):'“'+card.captions[0][1].replace(/[，。]$/,'')+'”';
    if(line.textContent!==content)line.textContent=content;
    const slider=this.slider;
    slider.value=t;
    slider.style.setProperty('--played',t/card.seconds*100+'%');
    const stamp=nativeTime(t);
    if(slider.previousElementSibling.textContent!==stamp)slider.previousElementSibling.textContent=stamp;
    if(event==='tick')return;
    const speak=this.q('[data-world=speak]');
    speak.setAttribute('aria-pressed',String(r.running));
    speak.innerHTML=(this.prefs.muted?icon('muted'):icon(r.running?'pause':r.ended?'restart':'play'))+
      (this.prefs.muted?'解除静音':r.running?'暂停':r.ended?'再听一遍':t>0?'继续听':'听武汉原声');
    this.q('[data-world=continuous]').setAttribute('aria-pressed',String(this.continuous));
    this.q('[data-world=hear-quiz]').classList.toggle('invitation',r.ended&&!this.continuous);
    clearTimeout(this.later);
    if(r.ended&&this.continuous&&!this.prefs.muted&&card.index+1<stories.length&&!this.overlay){
      this.later=setTimeout(()=>{
        if(!this.board.paused&&!this.overlay)this.select(card.index+1);
      },685);
    }
    this.board.invalidate();
  }
  menu(type){
    this.reader.pause();
    clearTimeout(this.later);
    this.overlay=type;
    const root=this.q('.walk-overlay');
    for(const el of this.view.children)if(el!==root)el.inert=!!type;
    if(!type){root.hidden=true;root.replaceChildren();this.q('[data-world=speak]').focus({preventScroll:true});return;}
    const {card}=this;
    const title=type==='catalog'?'武汉人讲武汉':type==='source'?card.title:'听见了么事？';
    let body='';
    if(type==='catalog'){
      body=`<p>三位讲述人 · 共 ${stories.length} 段　答对 ${stamps.size} / ${stories.length} 题</p>`+groups.map(group=>
        `<div class="walk-group"><b>${group}</b>${stories.filter(s=>s.group===group).map(s=>
          `<button data-world="select-story" data-id="${s.index}" aria-pressed="${s===card}"><span>${stamps.has(s.id)?icon('check'):pad(s.index+1)}</span>${s.title}<small>${esc(s.by.speaker)}　${Math.round(s.seconds)}秒</small></button>`
        ).join('')}</div>`).join('');
    }else if(type==='source'){
      body=`<p>点击任一句，听原声</p><div class="walk-transcript">${card.captions.map(([t,line],i)=>
        `<button data-world="sentence" data-id="${i}"><small>${nativeTime(t)}</small>${esc(line)}</button>`).join('')}</div>
        <div class="walk-credit">${credit(card)}</div>`;
    }else{
      const {q,options,answer}=card.quiz,pick=this.picks[card.id],done=Number.isInteger(pick);
      body=`<p>${card.title} · ${esc(card.by.speaker)}　已答对 ${stamps.size} / ${stories.length}</p>
        <h4>${esc(q)}</h4>
        <div class="walk-answers">${options.map((text,i)=>`<button data-world="response" data-id="${i}" ${done?'disabled':''} class="${!done?'':answer===i?'right':pick===i?'miss':''}">${esc(text)}</button>`).join('')}</div>
        <div class="walk-feedback" role="status">${done?pick===answer?'答对了！':'原话说的是“'+esc(options[answer])+'”。':''}</div>
        ${done?`<p class="walk-note">${esc(card.note)}</p>`:''}
        <div class="walk-actions">${btn('retry','重听本段','restart','重听本段')}${btn('later','下一段','next','下一段')}</div>`;
    }
    root.hidden=false;
    root.innerHTML=`<section role="dialog" aria-label="${title}"><header><h3>${title}</h3>${btn('dismiss','返回故事','close')}</header>${body}</section>`;
    root.onclick=e=>{if(e.target===root)this.menu(null);};
    this.q('.walk-overlay [data-world=dismiss]').focus({preventScroll:true});
    if(type==='catalog')this.q('.walk-overlay [aria-pressed=true]')?.scrollIntoView({block:'nearest'});
  }
  action(op,index){
    const n=Number(index),{reader:r,card}=this;
    switch(op){
      case 'speak':
        if(this.prefs.muted)this.board.api.unmute();
        r.toggle();break;
      case 'lid':
        if(!this.soup)return false;
        this.soup.user=true;
        this.setLid(1-this.soup.target);break;
      case 'continuous':this.continuous=!this.continuous;this.changed('continuous');break;
      case 'catalog':case 'source':case 'hear-quiz':this.menu(op);break;
      case 'dismiss':this.menu(null);break;
      case 'earlier':this.select(card.index-1);break;
      case 'later':this.select(card.index+1);break;
      case 'select-story':this.select(n);break;
      case 'sentence':this.menu(null);r.play(card.captions[n][0]);break;
      case 'retry':delete this.picks[card.id];this.menu(null);r.play(0);break;
      case 'response':
        if(Number.isInteger(this.picks[card.id]))break;
        this.picks[card.id]=n;
        if(card.quiz.answer===n){stamp(card.id);playObject('plucks');}else play('expense');
        this.menu('hear-quiz');break;
      default:return false;
    }
    return true;
  }
  setLid(target,manual=true){
    if(this.soup.target===target)return;
    this.soup.target=target;
    const control=this.q('.walk-lid');
    control.querySelector('span').textContent=target?'盖回去':'揭锅盖';
    control.setAttribute('aria-pressed',String(!!target));
    this.board.invalidate();
    if(manual)playObject('wood',{rate:target?1.282:.874,level:.435});
  }
  pick(x,y,ray){
    const pan=this.board.city.pot;
    if(this.soup&&pan?.visible&&!this.overlay&&ray.intersectObject(pan,true)[0])this.action('lid');
  }
  label(){
    if(!this.soup)return;
    const {city,w,h,clock}=this.board,steam=this.q('.steam');
    steam.style.opacity=this.soup.amount;
    if(this.soup.amount<.07)return;
    // Project the three rising plumes from the soup surface even during orbit.
    const paths=steam.children;
    for(let i=0;i<paths.length;i++){
      let d='';
      for(let j=0;j<10;j++){
        const t=j/9,a=t*6-clock*2.25+i*1.724;
        const p=city.project(point(tableX+(i-1)*.241+.109*t*Math.sin(a),2.371+t*(.809+.122*Math.sin(a)),tableZ+t*.105*Math.cos(a)),w,h);
        d+=(j?' L':'M')+p.x.toFixed(1)+' '+p.y.toFixed(1);
      }
      paths[i].setAttribute('d',d);
    }
  }
  step(t,dt){
    const b=this.soup;
    if(b){
      // The local speaker describes the lid here. A player's own action
      // always takes precedence over the guided demonstration.
      if(!b.user&&b.recipe==='clay'&&!this.prefs.reduce){
        const z=this.reader.position;
        this.setLid(z>=9.7&&z<12.171?1:0,false);
      }
      const delta=this.prefs.reduce?1:dt*1.57;
      b.amount+=clip(b.target-b.amount,-delta,delta);
    }
    const v=this.camera();
    Object.assign(this.board.settings,v);
    this.board.extraMoving=!this.prefs.reduce&&(this.reader.running||!!b&&b.amount!==b.target);
  }
  drag(x,y,dx,dy){
    this.turn-=dx*.006;
    this.pitch=clip(this.pitch+dy*.004,-.25,.88);
    this.board.transition=null;this.board.invalidate(.148);
  }
  key(e){
    if(this.overlay||e.target.closest('button')&&e.code==='Space')return;
    switch(e.code){
      case 'ArrowRight':this.action('later');break;
      case 'ArrowLeft':this.action('earlier');break;
      case 'Space':if(!e.repeat)this.action('speak');break;
      default:return;
    }
    e.preventDefault();
  }
  pause(){clearTimeout(this.later);this.reader.pause();}
  dispose(){this.reader.dispose();clearTimeout(this.later);delete this.view.dataset.tale;}
}

