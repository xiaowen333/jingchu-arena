import { BOARD, CLASSIC, ALBUM, expandedIndex, boardFor, CHARACTERS, ITEMS, EVENTS, QUIZ } from './data.js';

import { assignHearing,legalHearing,legalHearings } from './listening.js';
import { LOCAL, NEARBY } from './curriculum.js';

export const INITIAL = 5000;
export const PURSES = [2200,INITIAL,8000,12000];
export const LAP = 500;
export const TICKET = 120;
export const CAP = 3;
export const MAX_PLAYERS = CHARACTERS.length;
export const LENGTHS = [12,20,32,50,80,100,150,200];
export const BOT_TEMPO = 2.1;
export const SAVE_VERSION = 3;
const money = n => n.toLocaleString('en-US');
const validId = (s,n) => Number.isInteger(n) && n >= 0 && n < s.land.length;
export const current = s => s.players[s.turn];
export const nextSpot = (s,n) => (current(s).pos + n) % s.land.length;
const totalPips = dice => dice.reduce((sum,n)=>sum+n,0);
export const diceText = dice => dice.length===2 ? dice.join(' + ')+' = '+totalPips(dice) : String(dice[0]);
// A roll and a subsequent event are separate trips. Never include the starting
// square in the count. Older version-2 saves only stored dice and steps left.
export function movement(s) {
  const pos=current(s).pos, count=s.land.length;
  if(s.move?.kind==='rail') return {kind:'rail',from:s.move.from,to:pos};
  const kind=s.move?.kind || (s.dice.length?'dice':'event');
  const total=kind==='dice'?totalPips(s.dice):EVENTS[s.move?.event]?.value;
  if(!total) return null;
  const done=total-s.steps;
  const from=s.move?.from ?? (pos-done+count)%count;
  return {kind,from,total,done,to:(from+total)%count};
}
export const hasPlayer = s => s.players.some(p => !p.bot && !p.out);
export const owns = (s,who) => boardFor(s).filter(b => s.land[b.id]?.owner === who);
export const companion = (s,pid) => CHARACTERS[s.players[pid].character];
const hasSkill = (s,charId,pid=s.turn) => Boolean(s.skills && s.players[pid]?.character === charId);
const baseCost = (s,id) => boardFor(s)[id].price / 2;
export const lapAward = (s,pid=s.turn) => LAP + (hasSkill(s,0,pid) ? 80 : 0);
export const ticketCost = (s,pid=s.turn) => hasSkill(s,1,pid) ? TICKET / 2 : TICKET;
export const quizPrize = (s,right,pid=s.turn) => (right ? 300 : 60) + (hasSkill(s,2,pid) ? 60 : 0);
export const festivalPrize = (s,matched,pid=s.turn) => (matched ? 320 : 80) + (hasSkill(s,2,pid) ? 60 : 0);
export const visitPrize = (s,right,pid=s.turn) => right ? (hasSkill(s,4,pid) ? 120 : 80) : 0;
export const cost = (s,id,pid=s.turn) => hasSkill(s,5,pid) ? Math.round(baseCost(s,id) * 0.85 / 10) * 10 : baseCost(s,id);
export const capital = (s,id) => s.land[id] ? boardFor(s)[id].price + (s.land[id].level-1) * baseCost(s,id) : 0;
export const refund = (s,id) => Math.floor(capital(s,id)*.75);
export const assets = (s,pid) => s.players[pid].cash + owns(s,pid).reduce((a,b)=>a+capital(s,b.id),0);
export const ranking = s => s.players.map((p,i)=>({id:i, ...p, net:assets(s,i), plots:owns(s,i).length}))
  .sort((a,b) => Number(a.out) - Number(b.out) || b.net-a.net || b.cash-a.cash || b.plots-a.plots);
export function lineCount(s,id,pid) {
  return owns(s,pid).filter(b=>b.line === boardFor(s)[id].line).length;
}
export function bonus(s,id,pid) {
  return [0,0,25,50,100][lineCount(s,id,pid)];
}
export function rent(s,id,level = s.land[id]?.level || 1) {
  const site = s.land[id];
  const baseRate = [0,.35,.65,1][level];
  return Math.round(boardFor(s)[id].price * baseRate * (site? 1+bonus(s,id,site.owner)/100 : 1));
}
export const canUpgrade = (s,id) => s.phase==='ready' && !s.built && s.land[id]?.owner === s.turn &&
  s.land[id].level < 3 && current(s).cash >= cost(s,id);
export function templates(count = MAX_PLAYERS) {
  return CHARACTERS.slice(0, count).map((c,i) => ({character:i, name:c.name, bot:i !== 0}));
}
export function createGame({players=templates(4),limit=50,seed,size=BOARD.length,initial=INITIAL,first=0,skills=false}={}) {
  if (!PURSES.includes(initial) || ![CLASSIC.length,BOARD.length].includes(size) || !LENGTHS.includes(limit) || !Array.isArray(players) || players.length<2 || players.length>MAX_PLAYERS ||
    !Number.isInteger(first) || first<0 || first>=players.length ||
    new Set(players.map(p=>p.character)).size!==players.length || players.some(p=>!Number.isInteger(p.character)||!CHARACTERS[p.character])) {
    throw new Error('对局设置不正确');
  }
  const s = {
    version:SAVE_VERSION, initial, seed:(seed ?? Math.floor(Math.random()*0x100000000)) >>> 0,
    round:1, limit, turn:first, phase:'ready', built:false, steps:0, dice:[], move:null, offer:null, info:null,
    players:players.map((p,i)=>({
      name:Array.from(p.name?.trim() || CHARACTERS[p.character].name).slice(0,6).join(''),
      character:p.character, bot:i!==0 && !!p.bot, pos:0, cash:initial, items:[1,1,1],
      out:false, laps:0, income:0, correct:0, stamps:[]
    })),
    land:Array(size).fill(null), stamp:null, logs:[], questions:[], events:[]
  };
  if(first) s.offset=first;
  if(skills) s.skills=true;
  log(s,'荆楚之旅开始'+(skills?'（荆楚奇才）':'')+'，每人获得 '+money(initial)+' 金币。',-1,'flag');
  log(s,'头一个出发咧！',first,'dice');
  return s;
}

// A v2 turn in progress finishes on its original board. Rebind lots and
// players by landmark at the next idle turn, before another roll is allowed.
export function restoreGame(s,withAudio=true) {
  if(!withAudio&&['visit','quiz'].includes(s.offer?.kind))delete s.offer.tale;
  // Earlier builds wrote a save on first load, even if the player only
  // opened the listening room. Give only untouched opening positions the new purse.
  if(s.initial===undefined){
    s.initial=2200;
    if(s.version===SAVE_VERSION&&s.phase==='ready'&&s.round===1&&s.turn===0&&!s.built&&
      s.logs.length===2&&s.logs[1].text==='荆楚之旅开始，每人获得 2,200 金币。'&&
      !s.land.some(Boolean)&&s.players.every(p=>p.cash===2200&&!p.pos&&!p.laps&&!p.income&&
        !p.out&&!p.correct&&!p.stamps.length&&p.items.every(n=>n===1))){
      s.initial=INITIAL;
      for(const p of s.players)p.cash=INITIAL;
      s.logs[1].text='荆楚之旅开始，每人获得 '+money(INITIAL)+' 金币。';
    }
  }
  if(s.version!==2 || !['ready','done'].includes(s.phase)) return s;
  const old=s.land;
  s.land=Array(BOARD.length).fill(null);
  for(const [i,id] of expandedIndex.entries()) s.land[id]=old[i];
  for(const p of s.players) {
    p.pos=expandedIndex[p.pos];
    p.stamps=[];
  }
  s.stamp=null;
  s.steps=0;
  s.dice=[];
  s.move=null;
  s.version=SAVE_VERSION;
  log(s,'已切换到 44 格荆楚大环线，原有地盘和金币已保留。',-1,'flag');
  return s;
}

// A reproducible random stream and two decks without replacement, all saved with the match.
function random(s) {
  s.seed = (Math.imul(s.seed,1664525)+1013904223) >>> 0;
  return s.seed / 4294967296;
}
function pick(s,k) { return Math.floor(random(s)*k); }
function shuffle(s,arr) {
  for(let i=arr.length-1;i>0;i--) {
    const j=pick(s,i+1);
    [arr[i],arr[j]]=[arr[j],arr[i]];
  }
  return arr;
}
function draw(s,key,n) {
  if (!s[key].length) s[key]=shuffle(s,Array.from({length:n},(_,i)=>i));
  return s[key].pop();
}
function log(s,text,pid=s.turn,mark='') {
  s.logs.unshift({round:s.round,pid,text,mark});
  if(s.logs.length>1200) s.logs.length=1200;
}
function finish(s,message,note='',tone='normal') {
  s.phase='end';
  s.info={message,note,tone};
  s.offer=null;
}
function offer(s,kind,payload={}) {
  s.phase='choose';
  s.offer={kind, ...payload};
}
function giveCard(s,id) {
  const p=current(s);
  if (p.items[id] >= CAP) {
    p.cash+=150;
    return ITEMS[id].name+'已满，折合 150 金币';
  }
  p.items[id]++;
  return '获得'+ITEMS[id].name;
}
function liquidate(s,id) {
  const p=current(s), value=refund(s,id);
  s.land[id]=null;
  p.cash+=value;
  log(s,'转让'+boardFor(s)[id].name+'，收回 '+value+' 金币。');
}
function debit(s,due,to=null) {
  const p=current(s);
  const plots=owns(s,s.turn).sort((a,b)=>refund(s,a.id)-refund(s,b.id));
  for(const site of plots) {
    if(p.cash>=due) break;
    liquidate(s,site.id);
  }
  const paid=Math.min(due,p.cash);
  p.cash-=paid;
  if(to!==null) {
    s.players[to].cash+=paid;
    s.players[to].income+=paid;
    log(s,'向'+s.players[to].name+'支付租金 '+paid+' 金币。');
  } else log(s,'支出 '+paid+' 金币。');
  if(paid<due) {
    p.out=true;
    log(s,'本钱用完了，这盘先歇一哈。');
    finish(s,'钱不够，这盘出局咧','已支付 '+paid+' 金币','minus');
  }
}
function roll(s,mode,value) {
  const p=current(s);
  if(mode==='fixed') {
    if(!p.items[0] || !Number.isInteger(value) || value<1 || value>6) return false;
    p.items[0]--;
    s.dice=[value];
  } else if (mode==='double') {
    if(!p.items[2]) return false;
    p.items[2]--;
    s.dice=[1+pick(s,6),1+pick(s,6)];
  } else if (!mode || mode==='normal') s.dice=[1+pick(s,6)];
  else return false;
  // Only this action rolls. The confirmation, route, steps and receipts all
  // consume the same faces, including after restoring a saved turn.
  s.move={kind:'dice',from:p.pos,mode:mode||'normal'};
  s.steps=totalPips(s.dice);
  s.phase='dice';
  const {from,to,total}=movement(s);
  const extra=mode==='fixed'?'使用如意骰，':mode==='double'?'使用双骰卡，':'';
  log(s,extra+'掷出 '+diceText(s.dice)+' 点，从'+boardFor(s)[from].name+'前进 '+total+' 格到'+boardFor(s)[to].name+'。',s.turn,'dice');
  return true;
}
function reveal(s) {
  if(!s.move) {
    s.move={kind:'dice',from:current(s).pos,mode:s.dice.length===2?'double':'normal'};
  }
  s.phase='walk';
}
function step(s) {
  const p=current(s);
  // Recover the origin once when continuing an old save in mid-roll.
  if(!s.move && s.dice.length) {
    s.move={kind:'dice',from:movement(s).from,mode:s.dice.length===2?'double':'normal'};
  }
  const trip=movement(s);
  p.pos=trip?(trip.from+trip.done+1)%s.land.length:nextSpot(s,1);
  if(p.pos===0) {
    const award=lapAward(s);
    p.cash+=award;
    p.laps++;
    log(s,'经过起点，领取 '+award+' 金币。',s.turn,'flag');
  }
  if(--s.steps===0) s.phase='land';
}
export const stampAward=n=>n%4===0?300:60;
export const stampAwardFor=(s,n,pid=s.turn)=>stampAward(n)+(hasSkill(s,3,pid)?40:0);
function collect(s,b) {
  const p=current(s);
  s.stamp=null;
  if(!(b.art>=20) || p.stamps.includes(b.art-20)) return;
  p.stamps.push(b.art-20);
  const prize=stampAwardFor(s,p.stamps.length);
  p.cash+=prize;
  s.stamp={id:b.art-20,prize};
  log(s,'点亮「'+b.name+'」印记，已集 '+p.stamps.length+' / '+ALBUM.length+'，获得 '+prize+' 金币。',s.turn,'stamp');
}
export function festivalPattern(b,drawIndex) {
  const count=b.notes.length;
  const sequence=[drawIndex(count)];
  while(sequence.length<4) {
    const prev=sequence[sequence.length-1];
    sequence.push((prev+1+drawIndex(count-1))%count);
  }
  return sequence;
}
// A separate deck preserves the familiar stall prompts in older saves. Defer
// the business visit until after the question, including on reload and skip.
function chooseLocal(s,place) {
  const seen=s.tourSeen??=[];
  const all=NEARBY[place];
  let pool=LOCAL[place].filter(i=>!seen.includes(i));
  if(!pool.length) pool=all.filter(i=>!seen.includes(i));
  if(!pool.length) {
    s.tourSeen=seen.filter(i=>!all.includes(i));
    pool=LOCAL[place].filter(i=>i!==seen[seen.length-1]);
    if(!pool.length) pool=all.filter(i=>i!==seen[seen.length-1]);
  }
  const q=pool[pick(s,pool.length)];
  s.tourSeen.push(q);
  return q;
}
function land(s,mode) {
  const b=boardFor(s)[current(s).pos];
  collect(s,b);
  if(s.version===SAVE_VERSION && b.type==='place' && LOCAL[b.name] &&
      (mode===1 || (mode===2 && s.round%2===1))) {
    offer(s,'visit',{q:chooseLocal(s,b.name),order:shuffle(s,[0,1,2])});
    return;
  }
  settle(s);
}
function settle(s) {
  const p=current(s), id=p.pos, b=boardFor(s)[id], site=s.land[id];
  switch(b.type) {
    case 'place':
      if(!site) {
        if(p.cash>=b.price) offer(s,'buy');
        else {log(s,'现金不足，错过'+b.name+'。'); finish(s,'到达'+b.name,'钱没带够，先路过');}
      } else if(site.owner===s.turn) {
        if(site.level<3) {
          site.level++;
          log(s,'重游'+b.name+'，免费升至 '+site.level+' 级。');
          finish(s,b.name+'免费升级','租金升至 '+rent(s,id)+' 金币','plus');
        } else {
          p.cash+=180;
          log(s,b.name+'生意兴隆，收入 180 金币。');
          finish(s,b.name+'生意兴隆','+180 金币','plus');
        }
      } else offer(s,'rent',{due:rent(s,id),to:site.owner});
      break;
    case 'start':
      p.cash+=150;
      log(s,'刚好停到起点，再拿 150 金币。');
      finish(s,'回起点咧，双喜临门！','+'+(lapAward(s)+150)+' 金币','plus');
      break;
    case 'rail': {
      // Three routes chosen from three different parts of the province.
      const options=[0,1,2].map(n=>{
        const route=boardFor(s).filter(v=>v.type==='place' && Math.floor(v.id*3/s.land.length)===n);
        return route[pick(s,route.length)].id;
      });
      offer(s,'rail',{options});
      break;
    }
    case 'festival':
      offer(s,'festival',{sequence:festivalPattern(b,n=>pick(s,n)),cursor:0});
      break;
    case 'gift': offer(s,'gift');break;
    case 'quiz': offer(s,'quiz',{q:draw(s,'questions',QUIZ.length),order:shuffle(s,[0,1,2])});break;
    case 'luck': offer(s,'event',{e:draw(s,'events',EVENTS.length)});break;
  }
}
function eventValue(s,e) {return e.type==='bonus' ? Math.max(120,owns(s,s.turn).length*e.value):e.value;}
export function eventEffect(s,e) {
  if(e.type==='item') return current(s).items[e.value]===CAP?'道具已满，改领 150 金币':'获得'+ITEMS[e.value].name;
  if(e.type==='walk') return '额外前进 '+e.value+' 格，抵达'+boardFor(s)[nextSpot(s,e.value)].name;
  const amount=eventValue(s,e);
  return (amount>0?'+':'')+amount+' 金币';
}
function applyEvent(s) {
  const e=EVENTS[s.offer.e], p=current(s), n=eventValue(s,e);
  const note=eventEffect(s,e);
  log(s,'遇上“'+e.title+'”，'+note+'。');
  if(e.type==='walk') {
    s.phase='walk';
    s.move={kind:'event',from:p.pos,event:s.offer.e};
    s.dice=[];
    s.offer=null;
    s.steps=n;
    return;
  }
  finish(s,e.title,note,n<0?'minus':'plus');
  if(e.type==='item') giveCard(s,n);
  else if(n<0) debit(s,-n);
  else p.cash+=n;
}
function choose(s,value) {
  const p=current(s), id=p.pos, b=boardFor(s)[id], o=s.offer;
  switch(o.kind) {
    case 'festival': {
      if(value!=='skip' && !int(value,0,b.notes.length-1)) return false;
      const matched=value===o.sequence[o.cursor];
      if(matched && ++o.cursor<o.sequence.length) return true;
      const prize=festivalPrize(s,matched);
      p.cash+=prize;
      const result=matched?'演出圆满':value==='skip'?'观演留念':'再接再厉';
      log(s,'参加'+b.title+'，'+result+'，获得 '+prize+' 金币。');
      finish(s,b.name+' · '+result,'+'+prize+' 金币','plus');
      break;
    }
    case 'buy':
      if(value==='buy' && !s.land[id] && p.cash>=b.price) {
        s.land[id]={owner:s.turn,level:1};
        p.cash-=b.price;
        log(s,'买下'+b.name+'，花费 '+b.price+' 金币。');
        finish(s,'买下'+b.name,'−'+b.price+' 金币');
      } else if(value==='skip') {
        log(s,'路过'+b.name+'，这回先不买。');
        finish(s,'路过'+b.name);
      } else return false;
      break;
    case 'rent':
      if(value==='use' && p.items[1]>0) {
        p.items[1]--;
        log(s,'使用免租牌，省下 '+o.due+' 金币。');
        finish(s,'使用免租牌','省下 '+o.due+' 金币','plus');
      } else if(value==='pay') {
        finish(s,'向'+s.players[o.to].name+'支付租金','−'+o.due+' 金币','minus');
        debit(s,o.due,o.to);
      } else return false;
      break;
    case 'event':
      if(value!=='ok') return false;
      applyEvent(s);
      break;
    case 'rail': {
      const fare=ticketCost(s);
      if(value==='skip') {
        log(s,'在高铁站歇了哈子，领到 80 金币。');
        p.cash+=80;
        finish(s,'在高铁站歇脚','+80 金币','plus');
      } else if(o.options.includes(value) && p.cash>=fare) {
        p.cash-=fare;
        s.move={kind:'rail',from:p.pos};
        s.dice=[];
        p.pos=value;
        s.phase='land';
        s.offer=null;
        log(s,'花 '+fare+' 金币乘高铁直达'+boardFor(s)[value].name+'。');
      } else return false;
      break;
    }
    case 'gift': {
      if(!Number.isInteger(value) || !ITEMS[value]) return false;
      const result=giveCard(s,value);
      log(s,'在锦囊铺'+result+'。');
      finish(s,'锦囊到手咧',result,'plus');
      break;
    }
    case 'visit':
    case 'quiz': {
      if(o.tale&&value==='text'){delete o.tale;return true;}
      if(o.kind==='visit' && value==='skip') {settle(s);break;}
      if(!Number.isInteger(value) || !o.order.includes(value)) return false;
      const visit=o.kind==='visit',right=o.order[value]===0, prize=visit?visitPrize(s,right):quizPrize(s,right);
      if(right) p.correct++;
      p.cash+=prize;
      log(s,'在'+b.name+(visit?'':'摊')+(right?'答对啦':'差一点点')+(prize?'，获得 '+prize+' 金币。':'。'));
      offer(s,visit?'story':'answer',{q:o.q,right,prize});
      if(o.tale){
        (s.heard??=[]).push(o.tale);
        s.offer.tale=o.tale;
      }
      break;
    }
    case 'story':
      if(value!=='ok') return false;
      settle(s);
      break;
    case 'answer':
      if (value!=='ok') return false;
      finish(s,o.right?'答对啦，蛮扎实！':'冇得事，下回再来！','+'+o.prize+' 金币','plus');
      break;
    default: return false;
  }
  return true;
}
function nextTurn(s) {
  const remaining=s.players.filter(p=>!p.out).length;
  if(remaining<=1) {s.phase='done';return;}
  // Rotate the first seat by one each round (ABCD, BCDA, CDAB, DABC).
  // Positions are counted even for eliminated players, so no survivor is skipped.
  const n=s.players.length;
  const first=((s.offset||0)+s.round-1)%n;
  let next=(s.turn+1)%n;
  while(next!==first && s.players[next].out) next=(next+1)%n;
  if(next===first) {
    if(s.round===s.limit) {s.phase='done';return;}
    s.round++;
    next=(first+1)%n;
    while(s.players[next].out) next=(next+1)%n;
    log(s,'第 '+s.round+' 轮，由'+s.players[next].name+'先行。',-1,'flag');
  }
  s.turn=next;
  s.built=false;
  s.steps=0;
  s.dice=[];
  s.move=null;
  s.stamp=null;
  s.info=null;
  s.phase='ready';
}
function upgrade(s,id) {
  if(!canUpgrade(s,id)) return false;
  s.land[id].level++;
  s.built=true;
  current(s).cash-=cost(s,id);
  log(s,'花费 '+cost(s,id)+' 金币，将'+boardFor(s)[id].name+'升至 '+s.land[id].level+' 级。');
  return true;
}

// All UI, autoplay and bot actions are validated here. A rejected command changes nothing.
export function act(s,a) {
  if(!a || !s || s.phase==='done') return false;
  if(a.type==='extend') {
    if(!LENGTHS.includes(a.value) || a.value<=s.limit) return false;
    s.limit=a.value;
    log(s,'本局已延长至 '+s.limit+' 轮。',-1,'flag');
    return true;
  }
  if(s.phase==='ready') {
    if(a.type==='roll') return roll(s,a.mode,a.value);
    if(a.type==='upgrade') return upgrade(s,a.id);
  }
  if(s.phase==='choose' && a.type==='choose') return choose(s,a.value);
  if(a.type==='tick') {
    switch(s.phase) {
      case 'dice': reveal(s); return true;
      case 'walk': step(s); return true;
      case 'land':
        land(s,a.tourMode);
        if(a.listening===true&&s.phase==='choose')assignHearing(s,boardFor(s)[current(s).pos].name);
        return true;
      case 'end': nextTurn(s); restoreGame(s); return true;
    }
  }
  return false;
}

function desirability(s,id,fees=0) {
  const p=current(s), b=boardFor(s)[id], lot=s.land[id];
  const stampBonus=b.art>=20&&!p.stamps.includes(b.art-20)?stampAwardFor(s,p.stamps.length+1):0;
  if(b.type==='festival') return 210+stampBonus;
  if(b.type==='quiz') return 228;
  if(b.type==='gift') return 195;
  if(b.type==='rail') return 120;
  if(b.type==='luck') return 100;
  if(b.type==='start') return 150;
  if(!lot) {
    if(p.cash-fees<b.price) return stampBonus;
    const line=lineCount(s,id,s.turn);
    return stampBonus + b.price * (.46 + line*.23) * Math.min(1,(s.limit-s.round+1)/5);
  }
  if(lot.owner===s.turn) return stampBonus + (lot.level===3?180:cost(s,id)+45);
  return stampBonus - rent(s,id)*(p.items[1]?0.45:1);
}
const decision=value=>({type:'choose',value});
export function computer(s) {
  const p=current(s);
  if(!p.bot || !['ready','choose'].includes(s.phase)) return null;
  const count=s.land.length, reserve=(s.players.length===2?310:s.players.length<=4?500:580);
  if(s.phase==='ready') {
    if (!s.built && s.round < s.limit-1 && p.cash>reserve+360) {
      const spots=owns(s,s.turn).filter(b=>canUpgrade(s,b.id));
      // Favor sites exposed to other travelers in their next throw.
      const score=b=>{
        const near=s.players.filter((q,i)=>i!==s.turn&&!q.out&&(b.id-q.pos+count)%count>0 &&
            (b.id-q.pos+count)%count<=6).length;
        return rent(s,b.id,s.land[b.id].level+1)-rent(s,b.id)+near*100;
      };
      spots.sort((a,b)=>score(b)-score(a));
      if(spots.length && (score(spots[0])>=165 || p.cash>reserve+670 || random(s)<.45)) return {type:'upgrade',id:spots[0].id};
    }
    if(p.items[0]) {
      const options=Array.from({length:6},(_,i)=>{
        const n=i+1, dest=nextSpot(s,n);
        return {n,score:desirability(s,dest)+(dest<=p.pos?lapAward(s):0)};
      }).sort((a,b)=>b.score-a.score);
      if(options[0].score-options[5].score>=265 || s.round>=s.limit-1 || random(s)<.12)
        return {type:'roll',mode:'fixed',value:options[0].n};
    }
    if(p.items[2] && (p.pos>=count-11 || s.round>=s.limit-1 || (s.round>1 && random(s)<.17))) return {type:'roll',mode:'double'};
    return {type:'roll'};
  }
  const o=s.offer;
  switch(o.kind) {
    case 'festival':return decision(random(s)<.92?o.sequence[o.cursor]:'skip');
    case 'buy': {
      const value=boardFor(s)[p.pos].price;
      return decision(p.cash>=value && (p.cash-value>150 || s.round<=7 || lineCount(s,p.pos,s.turn)>0)?'buy':'skip');
    }
    case 'rent':
      return decision(p.items[1] && (o.due>=135 || s.round>=s.limit-2 || p.items[1]>1 || p.cash<reserve)?'use':'pay');
    case 'gift':
      return decision(!p.items[0]?0:!p.items[1]?1:!p.items[2]?2:p.items[0]<CAP?0:1);
    case 'rail': {
      const fare=ticketCost(s);
      const opts=[...o.options].sort((a,b)=>desirability(s,b,fare)-desirability(s,a,fare));
      return decision(p.cash>=fare && desirability(s,opts[0],fare)>fare+80+25 ? opts[0]:'skip');
    }
    case 'visit':case 'quiz': return decision(o.order.indexOf(random(s)<.72?0:1+pick(s,2)));
    default: return decision('ok');
  }
}

// The same checks gate both imports and a browser's auto-save. A saved prompt must
// correspond to the actual stop, price and active seat, even mid-roll.
const int=(x,lo,hi)=>Number.isSafeInteger(x)&&x>=lo&&x<=hi;
const short=(x,max)=>typeof x==='string'&&x.length<=max;
const seatValid=(s,p)=>validId(s,p.pos) && int(p.character,0,CHARACTERS.length-1) &&
  short(p.name,12) && p.name.trim().length && Array.from(p.name).length<=6 &&
  int(p.cash,0,5000000) && typeof p.bot==='boolean' && typeof p.out==='boolean' &&
  int(p.laps,0,300) && int(p.correct,0,Math.max(300,QUIZ.length)) && int(p.income,0,5000000) &&
  Array.isArray(p.items) && p.items.length===ITEMS.length && p.items.every(x=>int(x,0,CAP));
const uniqueIndices=(a,n)=>Array.isArray(a) && a.length<=n && new Set(a).size===a.length && a.every(i=>int(i,0,n-1));
function validPrompt(s) {
  const p=current(s), b=boardFor(s)[p.pos], lot=s.land[b.id], o=s.offer;
  if(!o || typeof o!=='object' || !legalHearing(s,b.name)) return false;
  switch(o.kind) {
    case 'festival':return b.type==='festival' && Array.isArray(o.sequence) && o.sequence.length===4 &&
      o.sequence.every(n=>int(n,0,b.notes.length-1)) && int(o.cursor,0,o.sequence.length-1);
    case 'buy':return b.type==='place' && !lot && p.cash>=b.price;
    case 'rent':return !!lot && lot.owner!==s.turn && lot.owner===o.to && o.due===rent(s,b.id);
    case 'visit':
    case 'story':
      if(s.version!==SAVE_VERSION || b.type!=='place' || !NEARBY[b.name]?.includes(o.q) ||
         !s.tourSeen || s.tourSeen[s.tourSeen.length-1]!==o.q) return false;
      return o.kind==='visit'?uniqueIndices(o.order,3) && o.order.length===3:
        typeof o.right==='boolean' && o.prize===visitPrize(s,o.right);
    case 'quiz':return b.type==='quiz' && int(o.q,0,QUIZ.length-1) && uniqueIndices(o.order,3) && o.order.length===3;
    case 'answer':return b.type==='quiz' && int(o.q,0,QUIZ.length-1) && typeof o.right==='boolean' && o.prize===quizPrize(s,o.right);
    case 'event':return b.type==='luck' && int(o.e,0,EVENTS.length-1);
    case 'gift':return b.type==='gift';
    case 'rail':return b.type==='rail' && uniqueIndices(o.options,s.land.length) && o.options.length===3 && o.options.every(id=>boardFor(s)[id].type==='place');
    default:return false;
  }
}
export function validSave(s) {
  try {
    if(!s || s.initial!==undefined&&!PURSES.includes(s.initial) || (s.skills!==undefined&&typeof s.skills!=='boolean') || ![2,SAVE_VERSION].includes(s.version) || !LENGTHS.includes(s.limit) || !int(s.round,1,s.limit) ||
       !int(s.seed,0,0xffffffff) || typeof s.built!=='boolean' ||
       !['ready','dice','walk','land','choose','end','done'].includes(s.phase)) return false;
    const all=s.players;
    if(!Array.isArray(all) || !int(all.length,2,MAX_PLAYERS) || !int(s.turn,0,all.length-1) ||
       (s.offset!==undefined&&!int(s.offset,0,all.length-1)) || all[0].bot ||
       !all.every(p=>seatValid(s,p)) || !uniqueIndices(all.map(p=>p.character),CHARACTERS.length) ||
       !all.some(p=>!p.out) || (current(s).out && s.phase!=='end' && s.phase!=='done')) return false;
    if(!Array.isArray(s.land) || ![CLASSIC.length,BOARD.length].includes(s.land.length) ||
       (s.version===2 && s.land.length!==CLASSIC.length) ||
       !s.land.every((lot,i)=>lot===null || (boardFor(s)[i].type==='place' && int(lot.level,1,3) &&
        int(lot.owner,0,all.length-1) && !all[lot.owner].out))) return false;
    if(!legalHearings(s.heard))return false;
    if(s.tourSeen!==undefined && !uniqueIndices(s.tourSeen,QUIZ.length)) return false;
    if(!uniqueIndices(s.questions,QUIZ.length) || !uniqueIndices(s.events,EVENTS.length)) return false;
    if(s.version===2 && (s.stamp!=null || all.some(p=>p.stamps!=null && (!Array.isArray(p.stamps)||p.stamps.length)))) return false;
    if(s.version===SAVE_VERSION) {
      if(!all.every(p=>uniqueIndices(p.stamps,ALBUM.length) && (s.land.length===BOARD.length || !p.stamps.length))) return false;
      if(s.stamp!=null && (!int(s.stamp.id,0,ALBUM.length-1) ||
         s.stamp.id!==boardFor(s)[current(s).pos].art-20 || !current(s).stamps.includes(s.stamp.id) ||
         s.stamp.prize!==stampAwardFor(s,current(s).stamps.length))) return false;
      if((s.phase==='dice'||s.phase==='walk') && !s.move) return false;
    }
    if(!Array.isArray(s.logs) || !int(s.logs.length,1,1200) || !s.logs.every(l=>
      int(l.pid,-1,all.length-1) && int(l.round,1,s.round) && short(l.text,256))) return false;
    if(!Array.isArray(s.dice) || s.dice.length>2 || !s.dice.every(d=>int(d,1,6)) || !int(s.steps,0,12)) return false;
    if(s.phase==='dice' && (!s.steps || totalPips(s.dice)!==s.steps)) return false;
    if(s.phase==='walk' && (!s.steps || (s.dice.length && s.steps>totalPips(s.dice)))) return false;
    if(!['dice','walk'].includes(s.phase) && s.steps!==0) return false;
    if(s.move!=null) {
      const {kind,from,mode,event}=s.move;
      if(!validId(s,from) || s.phase==='ready') return false;
      if(kind==='dice') {
        if(!['normal','fixed','double'].includes(mode) || s.dice.length!==(mode==='double'?2:1)) return false;
      } else if(kind==='event') {
        if(s.dice.length || boardFor(s)[from].type!=='luck' || !int(event,0,EVENTS.length-1) || EVENTS[event].type!=='walk') return false;
      } else if(kind==='rail') {
        if(s.dice.length || s.steps || boardFor(s)[from].type!=='rail' || boardFor(s)[current(s).pos].type!=='place') return false;
      } else return false;
      if(kind!=='rail') {
        const {done}=movement(s);
        if(done<0 || (from+done)%s.land.length!==current(s).pos) return false;
      }
    }
    if(s.phase==='end'||s.phase==='done') {
      if(!s.info || !short(s.info.message,256) || !short(s.info.note,256) ||
         !['normal','minus','plus'].includes(s.info.tone)) return false;
    } else if(s.info!==null) return false;
    return s.phase==='choose'?validPrompt(s):s.offer===null;
  } catch { return false; }
}
