import qrcode from 'qrcode-generator';
import { esc,icon,avatar,cloud,stylePlayer } from './art.js';
import { CHARACTERS,QUIZ } from './data.js';
import { LENGTHS, PURSES } from './game.js';
import { recorded } from './stories.js';

const root=document.getElementById('arena');
const activeId='jingchu.arena.seat.';
const backupId='jingchu.arena.backup.';
const BACKUP_TTL=24*60*60*1000;
const useKey=(code,ticket)=>{
  try{
    const k=activeId+code;
    if(ticket===null)sessionStorage.removeItem(k);
    if(ticket)sessionStorage.setItem(k,ticket);
    return sessionStorage.getItem(k);
  }catch{return null;}
};
const backupKey=(code,ticket)=>{
  try{
    const k=backupId+code;
    if(ticket===null){localStorage.removeItem(k);return null;}
    if(ticket){localStorage.setItem(k,JSON.stringify({ticket,at:Date.now()}));return ticket;}
    const raw=localStorage.getItem(k);
    if(!raw)return null;
    const saved=JSON.parse(raw);
    if(!saved?.ticket||Date.now()-saved.at>BACKUP_TTL){localStorage.removeItem(k);return null;}
    return saved.ticket;
  }catch{return null;}
};
const moveId=a=>a.type==='tick'?'walk':a.type==='roll'?
  a.mode==='fixed'?'fixed:'+a.value:a.mode==='double'?'double':'roll':
  a.type==='upgrade'?'upgrade:'+a.id:a.type==='choose'?'choose:'+a.value:'';
const purseHints={2200:' · 精打细算',5000:' · 标准经营',8000:' · 轻松逛',12000:' · 豪爽开局'};
const choices=(items,value,suffix='',labels=null)=>items.map(n=>`<option value="${n}" ${n===value?'selected':''}>${n.toLocaleString('en-US')}${labels?.[n]??suffix}</option>`).join('');
const path=()=>location.hash.match(/^#(arena|join|room)(?:\/([a-z2-9]{7}))?$/i);
const canNetwork=()=>['http:','https:'].includes(location.protocol);
const link=(room,i)=> (room.lan?.[i]||location.origin)+location.pathname+'#join/'+room.code;
const localOnly=room=>!room.lan&&['localhost','127.0.0.1','[::1]'].includes(location.hostname);
function scan(room,d){
  const invite=link(room,d.nic);
  const qr=qrcode(0,'M');
  qr.addData(invite);qr.make();
  const message=room.hosted?'先确认伙计能打开这个私有站点，再扫码进桌。':
    localOnly(room)?'这个地址只能本机用。要喊手机上桌，用 npm run lan 启动局域网版。':
    invite.startsWith('http://')?'手机跟电脑连到同一个 Wi-Fi，扫一扫就能进桌。':'拿手机扫一扫就能进桌。';
  return cover(`<h2 id="arena-title">扫码来一盘</h2>
    <p class="arena-kicker">桌号 ${esc(room.code)} <i></i> 还空 ${CHARACTERS.length-room.seats.length} 个位子</p>
    <div class="arena-qr" role="img" aria-label="入桌二维码">${qr.createSvgTag({scalable:true,cellSize:4,margin:16})}</div>
    <p class="arena-note">${message}</p>
    ${room.lan?.length>1?`<label class="a-field">选电脑连的网<select data-lan>${room.lan.map((v,i)=>`<option value="${i}" ${i===d.nic?'selected':''}>${esc(v)}</option>`).join('')}</select></label>`:''}
    <a class="invite-text" href="${esc(invite)}" rel="noreferrer noopener" target="_blank">${esc(invite)}</a>
    <div class="arena-foot"><button class="a-quiet" data-lobby="close">回牌桌</button><button data-lobby="copy" class="a-btn">复制邀请</button></div>`);
}
const jump=hash=>{try{history.replaceState(null,'',location.pathname+location.search+'#'+hash);}catch{}};
const badge=(x,i,me,host)=>x?`<div class="waiting-seat ${i===me?'mine':''}" style="${stylePlayer(x.character)}">
    ${avatar(x.character)}<span><b>${esc(x.name)}${i===me?' · 我':''}</b><small>${i===host?'房主 · ':''}${x.bot?'电脑':x.agent?'MCP 玩家':'真人'}</small></span>
    <em class="${x.ready&&(!x.auto||x.bot)?'ready':''}">${x.left?'已离桌':x.bot?'自动托管':x.auto?'托管':x.ready?'到齐了':'等准备'}</em></div>`:
    `<div class="waiting-seat empty">${icon('person')}<span>等个伙计</span></div>`;
function cover(inside){
  return `<section class="arena-art"><span class="logo" aria-label="荆楚大亨"></span>
    <div class="arena-legend">${cloud} 武汉 · 长江大桥 ${cloud}</div></section>
    <section class="arena-pane"><button data-lobby="close" class="arena-x" aria-label="收起">${icon('close')}</button>
    ${inside}<div class="arena-msg" aria-live="polite"></div></section>`;
}
const heroTip=i=>{
  const p=CHARACTERS[i]||CHARACTERS[0];
  return `<div class="arena-hero-tip" style="${stylePlayer(i)}"><b>${p.name} · ${p.title}</b><span><em>${p.skill}</em> ${p.skillDesc}</span></div>`;
};
function welcome(d){
  if(!canNetwork())return cover(`<h2 id="arena-title">联机对战</h2><p class="arena-note">你打开的是离线单机版。联机要从同一个游戏网址进，喊房主发个邀请链接来。</p>
    <p class="arena-note">自己开桌的话，在源码目录运行 <code>npm run build:study</code> 和 <code>npm start</code>，再用浏览器打开服务地址。</p>
    <button class="a-btn" data-lobby="close">回棋盘</button>`);
  const join=d.tab==='join';
  const canReclaim=join&&d.code.length===7&&!useKey(d.code)&&!!backupKey(d.code);
  return cover(`<h2 id="arena-title">江城约局</h2>
    <p class="arena-kicker">2–6 人联机 <i></i> 武汉话问答 <i></i> MCP 对战</p>
    <div class="arena-tabs">
      <button data-lobby="createTab" aria-pressed="${!join}">我来开桌</button>
      <button data-lobby="joinTab" aria-pressed="${join}">我有桌号</button></div>
    <form id="enter-room">
      <label class="a-field">你叫么名字<input name="name" autocomplete="nickname" maxlength="6" value="${esc(d.name)}" placeholder="取个名，最多六个字"></label>
      <div class="arena-pick">${CHARACTERS.map((p,i)=>`<button type="button" data-lobby="hero" data-n="${i}" title="${p.name}${p.title?' · '+p.title:''}${p.skill?' · '+p.skill+'：'+p.skillDesc:''}" aria-pressed="${d.character===i}" style="${stylePlayer(i)}">${avatar(i)}<span>${p.name}</span>${p.title?`<small>${p.title}</small>`:''}</button>`).join('')}</div>
      ${heroTip(d.character)}
      ${join?`<label class="a-field">七位桌号<input name="code" class="a-code" maxlength="7" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="填伙计发的桌号" value="${esc(d.code)}" required></label>
        ${canReclaim?`<div class="arena-reclaim"><p class="arena-note">检测到你在这台设备进过 <strong>${esc(d.code)}</strong>，刚才关掉页面可以一键接回座位。</p>
          <button type="button" class="a-soft" data-lobby="reclaim">接回刚才的座位</button></div>`:''}
        <p class="arena-note">选的角色有人坐了，就给你换个空位。进桌记得点准备咧。</p>`:
       `<div class="arena-options">
        <label>玩几轮<select name="limit">${choices(LENGTHS,d.limit,' 轮')}</select></label>
        <label>起手金币<select name="initial">${choices(PURSES,d.initial,'',purseHints)}</select></label>
        <label>棋盘<select name="size">${choices([44,28],d.size,' 格')}</select></label>
        <label>玩法模式<select name="skills"><option value="0" ${!d.skills?'selected':''}>经典均衡</option><option value="1" ${d.skills?'selected':''}>荆楚奇才 · 带技能</option></select></label></div>
        <p class="arena-note">开好桌，喊伙计点链接进来，也能补电脑席位或请 AI 上桌。</p>`}
      <button type="submit" class="a-btn">${icon(join?'person':'players')}${join?'进桌':'开一桌'}${icon('next')}</button>
    </form>`);
}
function roomPanel(d,room){
  const {code,host,seats,you,controls,status,config}=room;
  const waiting=status==='lobby',owner=host===you;
  const inGame=status==='playing',me=seats[you],full=seats.length>=CHARACTERS.length;
  const hasBot=seats.some(s=>s.bot);
  const started=!waiting;
  let action=waiting?owner?'start':me.ready?'unready':'ready':owner&&!inGame?'rematch':'close';
  const title={start:'开局咯',ready:'我准备好咧',unready:'取消准备',close:'回棋盘',rematch:'再来一局'};
  const mcp=`请用荆楚大亨 MCP 以独立玩家身份加入桌号 ${code}。先 arena_join 入座，再用 arena_control 选 ready。每次读取 arena_view 的最新 revision 和 legal，用 arena_play 走棋、答题和经营。等别人时可用 arena_wait（若有）。玩到结算，别替我操作，也别泄露座位凭据。`;
  if(d.qr&&waiting&&!full)return scan(room,d);
  if(d.confirm)return cover(`<h2 id="arena-title">要离桌么？</h2><p class="arena-note">${inGame?'离桌以后，这一局就交给电脑了，不能再接手。想歇口气，先点临时托管就行。':'离开这桌，回到自己的单机存档。'}</p>
    <button class="a-btn" data-lobby="leave">确定离桌</button><button class="a-quiet" data-lobby="cancel">我还要玩</button>`);
  return cover(`<h2 id="arena-title">${waiting?'等伙计上桌':inGame?'江城对局':'这盘收官了'}</h2>
    <p class="arena-kicker">${config.size} 格 <i></i> ${config.limit} 轮 <i></i> 起手 ${config.initial.toLocaleString('en-US')} 金币${config.skills?' <i></i> 荆楚奇才':''}</p>
    <div class="arena-invite">
      <div><small>桌号</small><strong>${code}</strong></div>
      ${waiting&&!full?`<div class="invite-operations"><button data-lobby="scan">扫码</button><button data-lobby="copy">复制邀请</button></div>`:`<span>${seats.length} 人同桌</span>`}
    </div>
    <div class="arena-roster">${Array.from({length:started?seats.length:CHARACTERS.length},(_,i)=>badge(seats[i],i,you,host)).join('')}</div>
    ${waiting&&owner?`<div class="arena-bots">
      ${!full?`<button type="button" class="a-soft" data-lobby="addbot">${icon('robot')} + 补一位电脑</button>`:''}
      ${hasBot?`<button type="button" class="a-quiet" data-lobby="dropbot">− 减一位电脑</button>`:''}
    </div>`:''}
    ${waiting&&!full?`<details class="arena-mcp" ${d.ai?'open':''}><summary>${icon('robot')} 请 AI 上桌 <small> MCP </small>${icon('next')}</summary>
      <p>喊 AI 接好这边的 MCP，把邀战词发过去。等它坐下点了准备，咱们就能开局。</p>
      <button data-lobby="ai">复制邀战词</button>
      ${room.hosted?
        '<p>打开 ChatGPT，选“荆楚大亨”插件。看不到工具就新开对话，再把邀战词发过去。真人跟 AI 各坐一个位子。</p>':
        `<p>本桌服务的 MCP 地址为 <code>${esc(location.origin)}/mcp</code>。也可以用源码里的 <code>node mcp/stdio.mjs</code>。</p>`}
      <input hidden id="arena-prompt" value="${esc(mcp)}"></details>`:''}
    <p class="arena-note">${waiting?owner?seats.length<2?'再来一个或补一位电脑就能开局。':controls.includes('start')?'都到齐咧，就等你开局。':'等伙计点准备。':me.ready?'坐稳了，等房主开局。':'点一下准备，告诉大伙你来了。':
      inGame?'每步有 150 秒考虑，超时电脑先帮你走。刷新页面能接着玩。':'房主可以再开一局。'}</p>
    <div class="arena-foot">
       <button class="a-quiet" data-lobby="confirm">离桌</button>
       ${inGame&&!room.game.players[you].out?`<button class="a-soft" data-lobby="${me.auto?'resume':'auto'}">${me.auto?'我来接手':'临时托管'}</button>`:''}
       <button class="a-btn" data-lobby="${action}" ${action==='start'&&!controls.includes(action)?'disabled':''}>${title[action]}${icon('next')}</button>
    </div>`);
}
function unpack(packet){
  const {game:g,you,seats,code,revision,due,controls}=packet;
  if(!g)return null;
  // Reconstruct just the display order for the existing offline quiz UI.
  // The server independently scores a displayed index on the live turn.
  const o=g.offer;
  if(o?.options&&['visit','quiz'].includes(o.kind)){
    const card=recorded[o.tale],quiz=card?.quiz;
    const values=quiz?[quiz.answer,...[0,1,2].filter(i=>i!==quiz.answer)].map(i=>quiz.options[i]):QUIZ[o.q].slice(1,4);
    o.order=o.options.map(word=>values.indexOf(word));
  }
  g.network={you,seats,code,revision,due,controls,mine:g.turn===you&&!seats[you].auto,question:packet.prompt};
  return g;
}


export function connectArena(ui){
  let room=null,ticket,work=false,pending=null,refreshId,retry=0,offset=0,restoring=false,lastEmoteSeq=0;
  const d={tab:'create',character:0,name:'',initial:8000,limit:20,size:44,skills:false,code:'',confirm:false,ai:false,qr:false,nic:0};
  const message=(text,error=false)=>{
    if(!root.open){if(text)ui.notify(text);return;}
    const el=root.querySelector('.arena-msg');
    if(!el)return;
    el.textContent=text;el.classList.toggle('error',error);
  };
  function form(){
    const el=root.querySelector('#enter-room');
    if(!el)return;
    const data=new FormData(el);
    for(const key of ['initial','limit','size'])if(data.has(key))d[key]=Number(data.get(key));
    if(data.has('skills'))d.skills=data.get('skills')==='1';
    if(data.has('name'))d.name=String(data.get('name')).trim();
    if(data.has('code'))d.code=String(data.get('code')).trim().toUpperCase();
  }
  function deliverEmotes(emotes,initial=false){
    if(!Array.isArray(emotes)||!emotes.length)return;
    if(initial){
      for(const e of emotes)if((e.seq||0)>lastEmoteSeq)lastEmoteSeq=e.seq;
      return;
    }
    for(const e of emotes){
      if((e.seq||0)>lastEmoteSeq){
        lastEmoteSeq=e.seq;
        ui.emote?.(e);
      }
    }
  }
  function draw(){
    const was=root.open,prev=root.querySelector('.arena-pane')?.scrollTop??0;
    root.innerHTML=room?roomPanel(d,room):welcome(d);
    root.className='arena-dialog'+(room?' is-room':'');
    if(!was){ui.pause();root.showModal();}
    else root.querySelector('.arena-pane').scrollTop=prev;
    const details=root.querySelector('details');
    if(details)details.ontoggle=()=>d.ai=details.open;
    if(retry)message('网断了，正在接回去…',true);
    if(!was&&!room&&!restoring)ui.speak('table');
  }
  function hide(){
    if(root.open){root.close();root.replaceChildren();ui.resume();}
    d.confirm=d.qr=false;
    if(!room&&path())jump('play');
  }
  function forget(){
    const code=room?.code||d.code;
    if(code){useKey(code,null);backupKey(code,null);}
    clearTimeout(refreshId);
    pending?.abort();pending=null;
    room=ticket=null;retry=0;restoring=false;lastEmoteSeq=0;d.confirm=d.ai=d.qr=false;d.nic=0;
    document.body.classList.remove('online','arena-offline');
    jump('play');hide();ui.exit();
  }
  async function post(payload,signal){
    const res=await fetch('/api/arena',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(payload),cache:'no-store',credentials:'same-origin',signal});
    if(!res.headers.get('content-type')?.includes('application/json'))
      throw new Error('连不上对战服务，检查一哈游戏网址。');
    const value=await res.json();
    if(!res.ok)throw Object.assign(new Error(value.message),{code:value.code,status:res.status});
    return value;
  }
  function schedule(immediate=false){
    clearTimeout(refreshId);
    if(!room||work)return;
    const remain=room.due?room.due-Date.now()-offset+40:Infinity;
    const delay=document.hidden?5000:room.status==='lobby'?1200:room.status==='done'?2400:
      room.you===room.game.turn?1700:700;
    refreshId=setTimeout(()=>request('view'),immediate?16:retry?Math.min(12000,650*2**retry):Math.max(90,Math.min(delay,remain)));
  }
  function apply(packet,op){
    const previous=room;
    offset=packet.serverTime-Date.now();
    deliverEmotes(packet.emotes,!previous);
    if(packet.same||previous&&packet.revision<=previous.revision)return;
    room=packet;
    if(!previous){
      ticket=room.ticket||ticket;delete room.ticket;
      d.code=room.code;
      useKey(room.code,ticket);
      backupKey(room.code,ticket);
      jump('room/'+room.code);
      document.body.classList.add('online');
      ui.enter();
    }
    if(room.status==='lobby'){
      if(room.seats.length>=CHARACTERS.length)d.qr=false;
      if(previous?.game)ui.reset();
      if(!previous||previous.game||root.open)draw();
      else ui.status(room);
      if(!previous)ui.speak(op==='create'?'made':op==='join'?'join':'back');
      else if(op==='ready'&&!room.controls.includes('start'))ui.speak('wait');
      else if(room.seats.filter(s=>s.agent).length>previous.seats.filter(s=>s.agent).length)ui.speak('agent');
      return;
    }
    const first=!previous?.game;
    if(first||op==='resume'||op==='auto'||room.status==='done'&&previous?.status!=='done')hide();
    else if(root.open)draw();
    const g=unpack(room);
    ui.update(g,room,previous,op,first);
    if(first&&g.phase==='ready')ui.speak(previous?'ready':'back');
  }
  async function request(op,extra={}){
    const quiet=op==='view'&&!restoring;
    if(work)return;
    if(op==='view'&&pending)return;
    if(!quiet){work=true;root.setAttribute('aria-busy','true');}
    clearTimeout(refreshId);
    pending?.abort();
    const controller=pending=new AbortController();
    const timer=setTimeout(()=>controller.abort(),9000);
    let sync=false;
    try{
      const value=await post({op,code:room?.code||d.code||undefined,ticket,revision:room?.revision,...extra},controller.signal);
      if(controller!==pending)return;
      if(retry){message('接上了，接到搞。');document.body.classList.remove('arena-offline');}
      retry=0;restoring=false;
      if(op==='leave'){forget();ui.speak('leave');return;}
      apply(value,op);
    }catch(err){
      if(controller!==pending)return;
      if(['MISSING','SEAT'].includes(err.code)&&op!=='join'){
        forget();d.tab='join';draw();message(err.message,true);return;
      }
      if(err.code==='STALE'){sync=true;message(err.message,true);}
      else if(err.code)message(err.message,true);
      else if(room){
        retry++;
        document.body.classList.add('arena-offline');
        if(retry===1)message('网有点卡，等一哈自动接回去。',true);
      }else{
        if(!root.open)draw();
        message('对战服务还没接上。检查一哈网络和游戏网址。',true);
      }
    }finally{
      clearTimeout(timer);
      if(pending===controller)pending=null;
      if(!quiet){work=false;restoring=false;root.removeAttribute('aria-busy');}
      if(!pending)schedule(sync);
    }
  }
  function open(){
    if(!room){
      const m=path();
      if(m?.[2]){d.code=m[2].toUpperCase();d.tab='join';}
      if(!root.open&&canNetwork()&&m?.[2]&&useKey(d.code)){
        ticket=useKey(d.code);restoring=true;request('view');return;
      }
      if(canNetwork()&&!m)jump('arena');
    }
    d.confirm=false;draw();
  }
  async function copy(text,btn){
    const pane=root.querySelector('.arena-pane');
    pane?.querySelector('.copy-fallback')?.remove();
    try{
      await navigator.clipboard.writeText(text);
    }catch{
      const field=document.createElement('textarea');
      field.className='copy-fallback';
      field.value=text;field.readOnly=true;field.rows=2;
      pane?.append(field);field.select();
      try{if(!document.execCommand('copy'))throw new Error();}
      catch{message('选中下方文字，长按或按复制。');return;}
      field.remove();
    }
    if(btn){
      const orig=btn.dataset.orig||btn.textContent;
      btn.dataset.orig=orig;
      btn.textContent='✓ 已复制';
      btn.classList.add('copied');
      setTimeout(()=>{if(btn.isConnected){btn.textContent=orig;btn.classList.remove('copied');}},1600);
    }
    message('复制好了，发给伙计就行。');
  }
  function dismiss(){
    if(d.qr){d.qr=false;draw();return;}
    if(room&&!room.game){d.confirm=!d.confirm;draw();return;}
    hide();
  }
  root.addEventListener('cancel',e=>{e.preventDefault();if(!work)dismiss();});
  root.addEventListener('change',e=>{
    if(e.target.matches('[data-lan]')){d.nic=Number(e.target.value);draw();}
  });
  root.addEventListener('input',e=>{
    if(e.target.matches('input[name=code]')){
      const code=e.target.value.trim().toUpperCase();
      if(code.length===7&&!useKey(code)&&backupKey(code)){d.code=code;draw();}
    }
  });
  root.addEventListener('click',e=>{
    const button=e.target.closest('button[data-lobby]');
    if(!button||button.disabled||work)return;
    ui.unlock();form();
    const action=button.dataset.lobby;
    switch(action){
      case 'close':dismiss();return;
      case 'createTab':case 'joinTab':d.tab=action==='joinTab'?'join':'create';draw();return;
      case 'hero':d.character=Number(button.dataset.n);
        root.querySelectorAll('[data-lobby=hero]').forEach(b=>b.setAttribute('aria-pressed',b===button));
        root.querySelector('.arena-hero-tip')?.outerHTML&&(root.querySelector('.arena-hero-tip').outerHTML=heroTip(d.character));
        return;
      case 'reclaim':{
        const saved=backupKey(d.code);
        if(!saved){draw();return;}
        ticket=saved;restoring=true;request('view');return;
      }
      case 'confirm':case 'cancel':d.confirm=action==='confirm';draw();return;
      case 'scan':d.qr=true;draw();return;
      case 'copy':copy(link(room,d.nic),button);return;
      case 'ai':copy(root.querySelector('#arena-prompt').value,button);return;
      default:request(action);
    }
  });
  root.addEventListener('submit',e=>{
    e.preventDefault();if(work||room)return;
    ui.unlock();form();
    if(d.tab==='join'&&useKey(d.code)){
      ticket=useKey(d.code);restoring=true;request('view');return;
    }
    ticket=undefined;
    const {name,limit,character,size,initial,skills}=d;
    request(d.tab,{name:name||CHARACTERS[character].name,character,limit,size,initial,skills});
  });
  const onReconnect=()=>{if(!document.hidden)schedule(true);};
  window.addEventListener('online',onReconnect);
  document.addEventListener('visibilitychange',onReconnect);
  return {
    open,hash:()=>!!path(),get active(){return !!room;},get modal(){return root.open||restoring;},
    get current(){return room;},
    play(action){
      if(work||!room)return;
      const move=moveId(action);
      if(!room.legal.some(option=>option.id===move))return ui.notify('莫急，等轮到你再来。');
      request('play',{move});
    },
    emote(index){
      if(!room||!ticket)return;
      post({op:'emote',code:room.code,ticket,emote:index}).then(val=>{
        deliverEmotes(val.emotes,false);
      }).catch(err=>{
        if(err?.message)ui.notify(err.message);
      });
    }
  };
}
