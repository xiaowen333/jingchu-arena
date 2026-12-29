import { BOARD, ITEMS, LINES, boardFor, ALBUM, SCENES, sceneIndex, EMOTES } from './data.js';
import { current, companion, owns, rent, BOT_TEMPO, canUpgrade, movement, diceText } from './game.js';
import { item, avatar, esc, stylePlayer, sceneIcon, coin, coins, face, startArrow, dieIcon, cloud, icon } from './art.js';

const $=id=>document.getElementById(id);
export const manyHumans=s=>s.players.filter(p=>!p.bot).length>1;
export const playerName=(s,pid)=>esc(s.players[pid].name);
export const coloredName=(s,pid)=>`<b style="color:${companion(s,pid).color}">${playerName(s,pid)}</b>`;
function coords(i,x,y) {
  const w=x-1,h=y-1;
  if(i<=w) return [1+i,1];
  if(i<=w+h) return [x,1+i-w];
  if(i<=w+h+w) return [x-(i-w-h),y];
  return [1,y-(i-w-h-w)];
}
const cells=[];
function initBoard(route) {
  const large=route===BOARD;
  for(const cell of cells) cell.remove();
  cells.length=0;
  document.body.classList.toggle('grand',large);
  for(const b of route) {
    const el=document.createElement('button');
    const [x,y]=large?coords(b.id,14,10):coords(b.id,9,7);
    const [mx,my]=large?coords(b.id,9,15):coords(b.id,7,9);
    el.style.cssText=`--x:${x};--y:${y};--mx:${mx};--my:${my};--lc:${LINES[b.line]?.color||'#d99b51'};`;
    el.dataset.action='plot';
    el.dataset.value=b.id;
    el.id='plot-'+b.id;
    $('board').append(el);
    cells.push(el);
  }
  document.querySelector('.petals').innerHTML=Array.from({length:9},(_,i)=>
    `<i style="--l:${(i*73+11)%98}%;--t:${(i*29+27)%71}%;--a:${11+i%4*2}s;--d:-${2+i*2.3}s"></i>`).join('');
}
const fill=(el,content)=>{
  if(el._content!==content){el.innerHTML=content;el._content=content;}
};
function tools(prefs,s) {
  const invite=s.network?'牌桌':'联机';
  fill($('tools'),`<button class="tool chart-switch" data-action="world" title="${prefs.world?'切换到平面棋盘':'进入立体棋盘'}" aria-label="${prefs.world?'切换到平面棋盘':'进入立体棋盘'}">${icon(prefs.world?'map':'cube')}<span>${prefs.world?'平面':'3D 棋盘'}</span></button>
    <button class="tool round-tool" data-action="muted" title="${prefs.muted?'恢复声音':'全局静音'}" aria-label="${prefs.muted?'恢复声音':'全局静音'}" aria-pressed="${prefs.muted}">${icon(prefs.muted?'muted':'volume')}</button>
    <button class="tool round-tool" data-action="settings" title="游戏设置" aria-label="游戏设置">${icon('settings')}</button>
    <button class="tool" data-action="rules" aria-label="游戏规则">${icon('book')}<span>游戏规则</span></button>
    ${s.network?'':`<button class="tool teal-tool" data-action="setup" aria-label="新对局">${icon('restart')}<span>新对局</span></button>`}
    <button class="tool arena-tool" data-action="arena" aria-label="${s.network?'联机牌桌':'联机对战'}">${icon('players')}<span>${invite}</span></button>`);
}
function drawCell(s,b) {
  const cell=cells[b.id], site=s.land[b.id], p=current(s);
  const on=s.players.reduce((list,q,i)=>{if(!q.out && q.pos===b.id) list.push(i); return list;},[]);
  const active=p.pos===b.id&&!p.out&&s.phase!=='done';
  const key=[on.join(','),on.map(i=>s.players[i].character).join(''),active?s.turn:'',site?site.owner+'-'+site.level+'-'+rent(s,b.id)+'-'+s.players[site.owner].character:'',s.players.map(p=>p.name).join('|')].join('/');
  if(cell._state===key) return;
  cell._state=key;
  const chars=on.map(k=>s.players[k].character);
  const tokens=on.length?`<span class="tokens n-${on.length}" aria-hidden="true">${chars.map((c,i)=>avatar(c,'token'+(on[i]===s.turn&&active?' leading':''))).join('')}</span>`:'';
  const desc=site?s.players[site.owner].name+'的'+site.level+'级地盘，租金 '+rent(s,b.id)+' 金币':b.type==='place'?'地价 '+b.price+' 金币':b.hint;
  cell.setAttribute('aria-label',b.name+'，'+desc+(on.length?'，停留玩家 '+on.map(i=>s.players[i].name).join('、'):''));
  cell.className=`cell ${b.type} ${active?'active':''} ${site?'owned':''} ${on.length?'occupied':''} ${b.art>=20?'cultural':''} ${b.name.length>4?'long-name':''}`;
  if(active) cell.style.setProperty('--turn-color',companion(s,s.turn).color);
  const smallPrice=site?`<span class="owned-badge" style="${stylePlayer(s.players[site.owner].character)}"><span class="owner-houses">${icon('home').repeat(site.level)}</span><b>${rent(s,b.id)}</b></span>`:`<span class="price">${coin}${b.price}</span>`;
  let html;
  if(b.type==='start') html=`<span class="start-main"><b>起点</b>${startArrow}</span>`;
  else if(b.type==='place') html=`${sceneIcon(b)}<span class="spot-name">${b.name}</span>${smallPrice}`;
  else html=`${sceneIcon(b)}<span class="special-name">${b.name}</span>`;
  fill(cell,html+tokens);
}
function roster(s) {
  const multi=manyHumans(s);
  return `<div class="panel-title"><h2>${icon('players')}玩家一览</h2>
    <button data-action="rank" class="minor" aria-label="资产排行">${icon('trophy')}<span>资产排行</span>${icon('next','chev')}</button></div>
    <div class="roster count-${s.players.length}">${s.players.map((p,i)=>{
      const active=s.phase!=='done'&&s.turn===i&&!p.out;
      const seat=s.network?.seats[i];
      const tag=seat?(seat.bot?'电脑':seat.auto?'托管':i===s.network.you?'你':seat.agent?'MCP':'真人'):p.bot?'电脑':multi?'玩家'+(i+1):'你';
      const lots=owns(s,i).length;
      const hero=companion(s,i);
      const skillTip=s.skills&&hero.skill?`${hero.skill}：${hero.skillDesc}`:'';
      return `<button class="player ${active?'selected':''} ${p.out?'eliminated':''}" data-action="player" data-value="${i}" style="${stylePlayer(p.character)}" ${skillTip?`title="${esc(skillTip)}"`:''} aria-label="${esc(p.name)}，${tag}，持有 ${p.cash} 金币，${lots} 处地盘，查看资产">
        ${avatar(p.character)}
        <span class="p-details"><span class="p-name"><strong>${esc(p.name)}</strong><span class="role ${p.bot||seat?.bot?'':'self'}">${tag}</span></span>
          <span class="stats">${coins(p.cash)}<span class="plots">${icon('home')}${lots}</span></span></span>
        <span class="p-state">${p.out?'出局了':active?'<span class="now">在走咧</span>':icon('next')}</span>
      </button>`;
    }).join('')}</div>`;
}
function pouch(s) {
  const who=s.network?.you??(manyHumans(s)?s.turn:0);
  const name=s.network||who===0&&!manyHumans(s)?'我的道具':'随身家当';
  return `<div class="panel-title"><h2>${icon('bag')}${name}</h2><button class="minor item-help" data-action="items" aria-label="道具说明">${icon('help')}</button></div>
    <div class="cards">${ITEMS.map((a,i)=>{
      const quantity=s.players[who].items[i];
      return `<button data-action="item" data-value="${i}" class="card type-${i} ${quantity===0?'empty':''}" aria-label="${a.name}，剩余 ${quantity} 件">
        <span class="card-image">${item(a.item)}</span><span class="card-name">${a.name}</span><b class="qty">${quantity}</b></button>`;
    }).join('')}</div>`;
}
export function logLine(s,v,history=false) {
  return `<li>${history?`<span class="history-round">第 ${v.round} 轮</span>`:''}<span class="log-dot" style="--pc:${v.pid>=0?companion(s,v.pid).color:'#c38832'}"></span><span>${v.pid>=0?coloredName(s,v.pid)+' ':''}${esc(v.text)}</span></li>`;
}
function journal(s) {
  const emotes=s.network?`<div class="emote-bar" role="group" aria-label="快捷武汉话语音喊话">${EMOTES.map((e,i)=>
    `<button type="button" data-action="emote" data-value="${i}" title="${esc(e.text)}（快捷键 ${i+1}）">${icon('volume')}<span>${e.label}</span></button>`).join('')}</div>`:'';
  return `<div class="panel-title"><h2>${icon('scroll')}对局动态</h2>
    <button data-action="log" class="minor" aria-label="全部对局动态">${icon('expand')}</button></div>
    ${emotes}
    <ul class="loglist">${s.logs.slice(0,12).map(v=>logLine(s,v)).join('')}</ul>`;
}
let emoteCoolTimer=0;
export function coolEmotes(ms=2100){
  clearTimeout(emoteCoolTimer);
  const bar=document.querySelector('.emote-bar');
  if(!bar)return;
  bar.classList.add('cooling');
  emoteCoolTimer=setTimeout(()=>document.querySelector('.emote-bar')?.classList.remove('cooling'),ms);
}
export function showEmote(e,spoken=false) {
  const item=EMOTES[e?.index];
  if(!item)return;
  const host=document.querySelector('.board-frame');
  if(!host)return;
  let layer=host.querySelector('.emote-layer');
  if(!layer){
    layer=document.createElement('div');
    layer.className='emote-layer';
    layer.setAttribute('aria-live','polite');
    host.append(layer);
  }
  while(layer.children.length>=3)layer.firstElementChild.remove();
  const bubble=document.createElement('button');
  bubble.type='button';
  bubble.className='emote-bubble'+(spoken?' speaking':'');
  bubble.dataset.action='replay-emote';
  bubble.dataset.value=String(e.index);
  bubble.title='点一下重听这句武汉话';
  bubble.style.cssText=stylePlayer(e.character??0);
  bubble.innerHTML=`${avatar(e.character??0)}<div><small>${esc(e.name||'')}</small><b>${esc(item.text)}</b></div><span class="emote-wave" aria-hidden="true"><i></i><i></i><i></i></span>`;
  layer.append(bubble);
  setTimeout(()=>bubble.classList.add('fade'),3400);
  setTimeout(()=>bubble.remove(),3900);
}
function actionZone(s,trip,prefs) {
  const route=boardFor(s);
  const p=current(s), name=esc(p.name);
  const player=p.bot||manyHumans(s)?name:'你';
  if(s.phase==='done') return `<div class="main-action"><button class="roll" data-action="result">${icon('trophy')}看结果</button></div>`;
  if(s.network&&!s.network.mine&&['ready','choose'].includes(s.phase)){
    const actor=s.network.seats[s.turn];
    const task={festival:'在打节拍',visit:'在答题',quiz:'在答题',buy:'在看地价',rail:'在选路线',gift:'在挑锦囊'}[s.offer?.kind];
    const phrase=actor.auto?'电脑在托管':s.phase==='ready'?'在想么样走':task||'在出招咧';
    return `<div class="turn-feedback net-wait">${avatar(p.character)}<div><strong>${name} · ${phrase}<span class="wait-dots" aria-hidden="true"><i></i><i></i><i></i></span></strong>
      <span>${s.network.seats[s.network.you].auto?'点牌桌可接手':'等一哈，轮到你会提醒'}</span></div></div>`;
  }
  if(s.phase==='ready' && !p.bot) {
    const improve=route.some(b=>canUpgrade(s,b.id));
    const label=s.network?'轮到你咧 · '+name:manyHumans(s)?'玩家 '+(s.turn+1)+' · '+name+' 行动':'轮到你咧';
    return `<div class="main-action">
      <div class="turn-label"><i></i>${label}<i></i></div>
      <button class="roll" data-action="roll" title="${prefs.world?'点一哈，或者往上甩骰子':'掷骰子'}" aria-label="掷骰子" aria-keyshortcuts="Space">
        ${dieIcon}<span>甩骰子</span>
      </button></div>
      <div class="corner-tools">
        <button class="guide-pick" data-action="speech" aria-label="向导与声音">${icon(prefs.muted?'muted':'volume')}语音向导</button>
        ${improve?'<button class="manage" data-action="manage">'+icon('upgrade')+'升级地盘</button>':''}
      </div>
      <button class="scene-pick" data-action="scenes" aria-label="切换风物画卷">${icon('picture')}${SCENES[sceneIndex(s,prefs)].name}${icon('next')}</button>`;
  }
  if(s.phase==='choose'&&!p.bot) return `<div class="main-action"><div class="turn-label">${route[p.pos].name}</div><button class="roll" data-action="choice">${icon('next')}接到选</button></div>`;
  if(trip?.total) {
    const {kind,total,done,to,from}=trip;
    const preview=s.phase==='dice';
    const rolled=kind==='dice';
    const title=rolled?player+'掷出 '+diceText(s.dice)+' 点':player+'因机遇额外前进 '+total+' 格';
    const result=rolled?s.dice.map(n=>'<div class="die-wrap settled">'+face(n)+'</div>').join(''):avatar(p.character);
    const waiting=preview && !p.bot && (s.network?s.network.mine:!prefs.autoMove);
    return `<div class="rolling ${preview?'roll-preview':'journey'}" data-from="${from}" data-to="${to}" data-distance="${total}">
      <div class="dice" aria-hidden="true">${result}</div>
      <div class="note-pill"><strong>${title}</strong>
        <span class="step-count">${preview?route[from].name+' → '+route[to].name:'已走 '+done+' / '+total+' 格 · '+(s.steps?'前往':'抵达')+route[to].name}</span>
      </div>${waiting?`<button class="roll advance" data-action="advance" aria-keyshortcuts="Space"><span>前进 ${total} 格</span>${icon('next')}</button>`:''}</div>`;
  }
  let note='', title='';
  if(s.phase==='ready') {title=name+' 在出招咧';}
  if(s.phase==='walk'||s.phase==='land') {
    title=trip?.kind==='rail'?player+'乘高铁直达'+route[p.pos].name:
      s.phase==='walk'?'机遇加走，还剩 '+s.steps+' 格':player+'抵达'+route[p.pos].name;
  }
  if(s.phase==='choose') title=player+'抵达'+route[p.pos].name;
  if(s.phase==='end') {title=esc(s.info.message);note=esc(s.info.note);}
  return `<div class="turn-feedback ${s.info?.tone||''}">${avatar(p.character)}<div><strong>${title}</strong>${note?`<span>${note}</span>`:''}</div></div>`;
}
let lastFrame=null;
function animateStep(before,after,speed) {
  if(!before || !after || !after.animate) return;
  const target=after.getBoundingClientRect();
  const x=before.left+before.width/2-target.left-target.width/2;
  const y=before.top+before.height/2-target.top-target.height/2;
  const h=target.height;
  after.animate([
    {transform:'translate('+x+'px,'+y+'px) scale('+(before.height/h)+')'},
    {transform:'translate('+x*.48+'px,'+(y*.48-h*.29)+'px) scale(1.05)',offset:.49},
    {transform:'translateY(0) scale(1.06,.94)',offset:.9},
    {transform:'none'}
  ],{duration:152/speed,easing:'ease-in-out'});
}
export function render(s,prefs) {
  const route=boardFor(s);
  if(cells.length!==route.length) initBoard(route);
  const scene=String(sceneIndex(s,prefs));
  if($('scenery').dataset.scene!==scene) $('scenery').dataset.scene=scene;
  const moving=!prefs.reduce && lastFrame?.game===s && lastFrame.phase==='walk' &&
    lastFrame.player===s.turn && current(s).pos===(lastFrame.pos+1)%route.length;
  const before=moving&&!prefs.world?document.querySelector('.token.leading')?.getBoundingClientRect():null;
  tools(prefs,s);
  document.body.classList.toggle('reduce',prefs.reduce);
  document.documentElement.style.setProperty('--tempo',prefs.speed*(current(s).bot?BOT_TEMPO:1));
  fill($('round'),`${cloud}<span class="counter">第 <b>${s.round}</b><em>/</em><span>${s.limit}</span> 轮</span>${cloud}`);
  const who=s.network?.you??(manyHumans(s)?s.turn:0);
  const prints=s.players[who].stamps?.length||0;
  $('map-tools').classList.toggle('in-play',!['ready','done'].includes(s.phase)||current(s).bot);
  fill($('map-tools'),`<button data-action="album" data-value="${who}">${icon('book')}荆楚图鉴 ${route===BOARD?`<b>${prints}/${ALBUM.length}</b>`:''}</button>
    <div class="culture-tools">
      <button data-action="gallery" data-value="0">${icon('cube')}3D 荆楚馆</button>
      <button class="area-study" data-action="school">${icon('quiz')}文化问答</button>
    </div>
    <button data-action="atlas">${icon('map')}${route.length} 格大图${icon('expand')}</button>`);
  const trip=['dice','walk'].includes(s.phase)||(s.phase==='land'&&s.move)?movement(s):null;
  for(const b of route) {
    drawCell(s,b);
    const cell=cells[b.id];
    const step=trip?.total?(b.id-trip.from+route.length)%route.length:0;
    if(step && step<=trip.total && step>trip.done) cell.dataset.upcoming=step;
    else if(cell.hasAttribute('data-upcoming')) cell.removeAttribute('data-upcoming');
    cell.classList.toggle('destination',!!trip?.total&&b.id===trip.to&&s.steps>0);
    if(step && step<=trip.done) cell.dataset.step=step;
    else if(cell.hasAttribute('data-step')) cell.removeAttribute('data-step');
  }
  if(before) animateStep(before,document.querySelector('.token.leading'),prefs.speed*(current(s).bot?BOT_TEMPO:1));
  fill($('turn'),actionZone(s,trip,prefs));
  const old=$('fast');
  if(current(s).bot&&s.phase!=='done') {
    if(!old) $('scenery').insertAdjacentHTML('beforeend','<button class="fast" id="fast" data-action="fast" aria-label="电脑走快点">'+icon('fast')+'快进</button>');
  } else old?.remove();
  fill($('company'),roster(s));
  if(!prefs.reduce && lastFrame?.game===s) {
    s.players.forEach((p,i)=>{
      const d=p.cash-lastFrame.cash[i];
      if(!d) return;
      const wallet=$('company').querySelector('[data-value="'+i+'"] .coins');
      wallet?.animate?.([{color:d>0?'#248559':'#d2331d',transform:'scale(1.13)'},{transform:'scale(1)'}],
        {easing:'ease-out',duration:520/prefs.speed});
    });
  }
  lastFrame={game:s,phase:s.phase,player:s.turn,pos:current(s).pos,cash:s.players.map(p=>p.cash)};
  fill($('bag'),pouch(s));
  fill($('journal'),journal(s));
  const live=s.phase==='ready'?'第'+s.round+'轮，轮到'+current(s).name+'行动':
    s.phase==='dice'?current(s).name+'掷出 '+diceText(s.dice)+' 点，从'+route[trip.from].name+'前进 '+trip.total+' 格到'+route[trip.to].name:s.logs[0];
  $('live').textContent=typeof live==='string'?live:((s.players[live.pid]?.name||'')+live.text);
}
