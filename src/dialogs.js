import {moreReading} from './listen-related.js';
import {listenChoices} from './listen-choices.js';
import { BOARD, CLASSIC, ALBUM, SCENES, boardFor, CHARACTERS, ITEMS, LINES, QUIZ, EVENTS } from './data.js';
import { current, lineCount, cost, assets, bonus, canUpgrade, owns, rent, ranking, nextSpot, companion, PURSES, INITIAL, LAP, TICKET, LENGTHS, CAP, eventEffect, movement, ticketCost, visitPrize, quizPrize, festivalPrize } from './game.js';
import { art, item, avatar, esc, stylePlayer, sceneIcon, coin, coins, num, face, icon, cloud } from './art.js';
import { coloredName, playerName, manyHumans, logLine } from './screen.js';

import {galleryHTML,hallFor,EXHIBITS} from './exhibits.js';
import {quotePanel} from './voices-in-quiz.js';
import {schoolHTML,studyHTML,soundClue,phraseClue} from './learning.js';
import {catalogHTML} from './question-index.js';
import {TOPIC,THEMES} from './curriculum.js';

import {soundtripHTML,stopIndex} from './soundtrip.js';
import {PLACE_SOUNDS} from './place-sounds.js';
import {hasNarratives,onlyPeople,recorded} from './stories.js';
import {oralHTML,hasStories} from './oral.js';
import {listenButton,soundPanel} from './guide.js';
const voicebookHTML=()=>['家乡话配音台','<section class="studio" aria-label="本机录音"></section>'];

const btn=(action,value,label,cl='primary',disable=false,extra='')=>
  `<button class="btn ${cl}" data-action="${action}" data-value="${value}" ${disable?'disabled':''} ${extra}>${label}</button>`;
const ok=(label='晓得了')=>btn('close','',label);
const row=(...args)=>`<div class="actions">${args.join('')}</div>`;
const go=(v,label,cls='primary',disabled=false)=>btn('choose',v,label,cls,disabled);
function who(s,pid=s.turn) {
  const trip=s.phase==='choose' && s.move && movement(s);
  let receipt='';
  if(trip) {
    const detail=trip.kind==='dice'?s.dice.map(face).join(' + ')+' '+trip.total+' 点 · 已走 '+trip.done+' 格':
      trip.kind==='event'?'机遇额外前进 '+trip.done+' 格':'高铁直达';
    receipt='<span class="trip-summary">'+detail+'</span>';
  }
  const stamp=s.stamp && s.phase==='choose'?`<button data-action="entry" data-value="${s.stamp.id}" class="stamp-won">${icon('star')}点亮「${ALBUM[s.stamp.id].name}」· ${current(s).stamps.length}/16　+${coins(s.stamp.prize)} ${icon('next')}</button>`:'';
  return `<div class="who">${avatar(s.players[pid].character)}${coloredName(s,pid)}<span class="vertical-rule"></span>${coins(s.players[pid].cash)}${receipt}${stamp}</div>`;
}
const canPlay=s=>s.phase==='ready'&&!current(s).bot&&(!s.network||s.network.mine);
const isPlace=b=>b.type==='place';
const title=b=>isPlace(b)?`<span class="line-name" style="--lc:${LINES[b.line].color}">${LINES[b.line].name}</span>`:'';
function location(b,hint=true) {
  return `<div class="location ${isPlace(b)?'':'special'}">
    ${sceneIcon(b)}<div>${title(b)}<h3>${b.name}</h3>${b.city?`<p>${b.city}</p>`:''}</div>
    </div>${hint?`<p class="story">${b.hint}</p>`:''}`;
}
const fact=(label,value,cls='')=>`<div class="fact ${cls}"><span>${label}</span><b>${value}</b></div>`;
const facts=(...f)=>`<div class="facts">${f.join('')}</div>`;
const desc=(s,id)=>{
  const lot=s.land[id];
  if(lot) return lot.owner===s.turn?'我的地盘':`租金 ${coins(rent(s,id))}`;
  return isPlace(boardFor(s)[id])?`地价 ${coins(boardFor(s)[id].price)}`:({start:'起点奖励',gift:'自选道具',luck:'抽取福袋',rail:'换乘高铁',quiz:'有奖答题',festival:'节庆演出'})[boardFor(s)[id].type];
};
function listPlace(s,id,action,value,left='',disabled=false) {
  const b=boardFor(s)[id];
  return `<button class="route-choice" data-action="${action}" data-value="${value}" ${disabled?'disabled':''}>
    ${left}${sceneIcon(b)}<strong>${b.name}</strong><span>${desc(s,id)}</span>${icon('next')}
  </button>`;
}
const msg=(a,cls='')=>`<p class="caption ${cls}">${a}</p>`;
function compactItems(s,action,pid) {
  return `<div class="item-menu">${ITEMS.map((a,j)=>{
    const cap=s.players[pid].items[j]===CAP;
    return `<button class="item-choice" data-action="${action}" data-value="${j}">
      ${item(a.item)}<b>${a.name}</b><span>${cap&&action==='choose'?'折合 150 金币':'持有 '+s.players[pid].items[j]+' 件'}</span></button>`;
  }).join('')}</div>`;
}
function visitExhibit(b,short=false) {
  const id=hallFor(b.name);
  if(id===undefined)return '';
  return `<button class="link-exhibit" data-action="gallery" data-value="${id}">${icon('cube')}${short?'去看展':'看 3D · '+EXHIBITS[id].name}${icon('next')}</button>`;
}
// The normal deck stores its right answer at index zero. Bring the correct
// archive answer to the same slot before applying the existing saved shuffle.
function hearingVisit(s,b,o,prefs){
  const card=recorded[o.tale],visit=['story','visit'].includes(o.kind);
  const badge=`<div class="visit-name">${sceneIcon(b)}<div><strong>${b.name}</strong>
    <small>武汉话听力题</small></div></div>`;
  if(['story','answer'].includes(o.kind)){
    // The standard build can settle a save made after answering, without
    // bundling or reading in any third-party transcript from the save.
    const content=card?`<p class="caption">${esc(card.quiz.q)}</p><h3>${esc(card.quiz.options[card.quiz.answer])}</h3><p>${esc(card.note)}</p>`:
        '<p class="caption">已完成武汉乡音学习版的听力题。</p>';
    return [o.right?'答对咧！':'来看一哈答案',`<div class="answer-story">
      <div class="visit-name">${sceneIcon(b)}<strong>${b.name}</strong>${o.prize?`<b>+ ${coins(o.prize)}</b>`:''}</div>
      ${content}</div>`+row(visit?visitExhibit(b):'',go('ok',visit?'接到逛'+icon('next'):'把钱收好'))];
  }
  const {q,options,answer}=card.quiz;
  const list=[answer,...[0,1,2].filter(n=>n!==answer)];
  const reward=visit?`答对奖 ${coins(visitPrize(s,true))}`:`答对 ${coins(quizPrize(s,true))}，答错 ${coins(quizPrize(s,false))}`;
  const transcript=card.captions.map(a=>esc(a[1])).join('');
  return ['听武汉人讲',`<div class="real-turn">${who(s)}
    <div class="hearing-spot">${badge}<small>${reward}</small></div>
    <p class="question">${esc(q)}</p><div class="tale-player">
    <details ${prefs.muted?'open':''}><summary>看原文</summary><p>${transcript}</p></details></div>
    <div class="choices">${o.order.map((index,i)=>go(i,`<i>${'甲乙丙'[i]}</i><strong>${esc(options[list[index]])}</strong>${icon('next')}`,'answer-option')).join('')}</div>
    <div class="pass-visit"><button data-action="choose" data-value="text">换道文化题</button>${visit?`<button data-action="choose" data-value="skip">这题先过${icon('next')}</button>`:'<span>先听一哈，再选答案</span>'}</div>
    </div>`];
}
function demand(s,read,prefs) {
  const p=current(s),o=s.offer,id=p.pos,b=boardFor(s)[id];
  if(o.tale)return hearingVisit(s,b,o,prefs);
  switch(o.kind) {
    case 'festival': return ['荆楚节庆',who(s)+concert(b,o,false,s)];
    case 'buy': {
      const along=lineCount(s,id,s.turn), extra=[0,25,50,100][along];
      const projected=Math.round(b.price*.35*(1+extra/100));
      return ['买下来啵？',who(s)+location(b)+
        facts(fact('地价',coins(b.price)),fact('每次收租',coins(projected)),fact('买后余额',coins(p.cash-b.price)))+
        (extra?msg('同一条线凑齐 '+(along+1)+' 处，这条线的租金多收 '+extra+'%。','success'):'')+
        row(go('skip','这回算了','soft'),go('buy',icon('home')+'买下来'))];
    }
    case 'rent': {
      const can=p.items[1]>0;
      return ['来交租咧',who(s)+location(b,false)+
        msg(`这块是 ${coloredName(s,o.to)} 的 ${s.land[id].level} 级地盘。`)+
        facts(fact('应付租金',coins(o.due)),fact('免租牌',p.items[1]+' 张'))+
        (p.cash<o.due?msg('钱不够就自动转让地盘，凑不齐就出局咧。','warning'):'')+
        row(go('pay','支付 '+o.due+' 金币',can?'soft':'primary'),can?go('use',icon('cards')+'用免租牌'):'')];
    }
    case 'visit': {
      const q=QUIZ[o.q];
      return ['到站问一哈',who(s)+`<div class="visit-name">${sceneIcon(b)}
        <div><strong>${b.name}</strong><small>${THEMES[TOPIC[o.q]][0]} · 答对奖 ${coins(visitPrize(s,true))}</small></div>${visitExhibit(b,true)}</div>
        <div class="spoken-question"><p class="question">${q[0]}</p>${read}</div>${soundClue(o.q,prefs)}<div class="choices">${o.order.map((index,i)=>
          go(i,`<i>${'甲乙丙'[i]}</i><strong>${q[index+1]}</strong>${icon('next')}`,'answer-option')).join('')}</div>
        <div class="pass-visit">${s.network?'<span>答对有奖咧</span>':'<button data-action="settings">调一哈出题次数</button>'}<button data-action="choose" data-value="skip">这题先过${icon('next')}</button></div>`];
    }
    case 'story': {
      const q=QUIZ[o.q];
      return [o.right?'答对咧！':'来看一哈答案',`<div class="answer-story">
        <div class="visit-name">${sceneIcon(b)}<strong>${b.name}</strong>${o.right?`<b>+ ${coins(o.prize)}</b>`:''}</div>
        <p class="caption">${q[0]}</p><h3>${q[1]} ${read}</h3><p>${q[4]}</p>${listenChoices(o.q,prefs)}${quotePanel(o.q,prefs)}${moreReading(o.q,prefs)}</div>${phraseClue(o.q,prefs,true)}`+
        row(visitExhibit(b),go('ok','接到逛'+icon('next')))];
    }
    case 'quiz': {
      const q=QUIZ[o.q];
      return ['答题赢金币',who(s)+`<div class="feature compact">${item(b.item)}<h3>${b.name}摊的考题</h3>${read}</div>
        <div class="stall-question"><p class="question">${q[0]}</p>${soundClue(o.q,prefs)}</div><div class="choices">${o.order.map((index,i)=>
          go(i,`<i>${'甲乙丙'[i]}</i><strong>${q[index+1]}</strong>${icon('next')}`,'answer-option')).join('')}</div>`+
        msg(`答对赚 ${quizPrize(s,true)} 金币，冇答对也有 ${quizPrize(s,false)} 金币。`)];
    }
    case 'answer': {
      const q=QUIZ[o.q];
      return [o.right?'答对啦，蛮扎实！':'哎呀，差一口气！',
        `<div class="feature">${item(b.item)}<p class="caption">${q[0]}</p><h3>正确答案是「${q[1]}」${read}</h3><p>${q[4]}</p>${phraseClue(o.q,prefs,true)}
        <strong class="reward">+ ${coins(o.prize)}</strong></div>${listenChoices(o.q,prefs)}${quotePanel(o.q,prefs)}${moreReading(o.q,prefs)}`+row(go('ok','把钱收好'))];
    }
    case 'event': {
      const e=EVENTS[o.e];
      return ['荆楚机遇',who(s)+`<div class="feature">${item(b.item)}<h3>${e.title}</h3><p>${e.text}</p>
        <strong class="reward ${e.value<0?'loss':''}">${eventEffect(s,e)}</strong></div>`+
        (e.value<0&&p.cash<-e.value?msg('钱不够就自动转让地盘，凑不齐就出局咧。','warning'):'')+
        row(go('ok',e.type==='walk'?'出发':'好嘞'))];
    }
    case 'rail': {
      const fare=ticketCost(s);
      return ['搭乘高铁',who(s)+`<div class="feature compact">${item(4)}<h3>下一站，克哪块？</h3></div>`+
        msg(`车票 ${coins(fare)}，选好就坐到那一站。高铁不领起点钱咧。`)+
        `<div class="choices">${o.options.map(n=>listPlace(s,n,'choose',n,'',p.cash<fare)).join('')}</div>`+
        row(go('skip','歇一哈，领 80 金币','soft'))];
    }
    case 'gift':
      return ['锦囊铺',who(s)+`<div class="feature compact">${item(7)}<h3>见面礼，挑一样拿走撒</h3></div>`+
        compactItems(s,'choose',s.turn)+msg('如意骰能指定步数，免租牌能免一次租金，双骰卡能同时掷两颗骰子。每种最多持有 3 件。')];
  }
}
function lineInfo(s,id,pid) {
  const b=boardFor(s)[id], n=lineCount(s,id,pid);
  return `<div class="line-info"><p><b>${LINES[b.line].name}</b><span>已拥有 ${n} / 4</span></p><div>${boardFor(s).filter(x=>x.line===b.line).map(x=>
    `<button class="line-stop ${s.land[x.id]?.owner===pid?'mine':''} ${id===x.id?'here':''}" data-action="other-plot" data-value="${x.id}">${x.name}</button>`).join('')}</div></div>`;
}
function placeMedia(b,prefs){
  const sound=PLACE_SOUNDS[b.name],show=visitExhibit(b);
  if(!sound)return show;
  const i=stopIndex(b.name),muted=prefs.muted||!prefs.sound;
  const action=i>=0?`data-action="soundtrip" data-value="${i}"`:`data-action="spot-sound" aria-pressed="false" ${muted?'disabled':''}`;
  const label=(i>=0?onlyPeople(prefs)?'听音效':hasNarratives&&prefs.local&&prefs.dub?'AI 听游':'听游':muted?'已静音':'试听')+' · '+sound.title;
  return `<div class="place-media"><button class="spot-sound" ${action}>${icon(muted?'muted':'volume')}<span>${label}</span></button>${show}</div>`;
}
function plotDialog(s,id,prefs) {
  const b=boardFor(s)[id],p=current(s),site=s.land[id],itIsMine=site?.owner===s.turn;
  const pid=site?.owner??s.turn;
  const level=site?.level;
  const dist=(id-p.pos+s.land.length)%s.land.length;
  const canTarget=canPlay(s)&&p.items[0]&&dist>0&&dist<=6;
  let html=location(b)+placeMedia(b,prefs);
  const oralLink=hasStories&&({'江汉路':[0,'老通城的豆皮'],'汉剧院':[1,'去民众乐园看戏'],'黄鹤楼':[2,'武昌司门口'],'热干面':[3,'排骨藕汤'],'东湖':[4,'老武汉的吊子']})[b.name];
  if(oralLink)html+=`<button class="hear-origin extra-oral" data-action="oral" data-value="${oralLink[0]}">${icon('volume')}武汉人说 · ${oralLink[1]}${icon('next')}</button>`;
  if(b.type==='festival') html+=row(btn('practice',b.art-20,icon('star')+'试一试 · '+b.title,'teal'));
  if (isPlace(b)) {
    html+=`<div class="ownership"><span>${site?'房主 '+coloredName(s,pid)+' · '+level+' 级':'暂无房主'}</span><b>地价 ${coins(b.price)}</b></div>`;
    html+=facts(...[1,2,3].map(n=>fact(n+' 级租金',coins(rent(s,id,n)),n===level?'chosen':'')));
    html+=lineInfo(s,id,pid)+msg(site&&bonus(s,id,pid)?'租金已含线路加成 +'+bonus(s,id,pid)+'%。':'同一线路拥有 2、3、4 处地盘，租金分别增加 25%、50%、100%。');
    if(itIsMine&&canPlay(s)) {
      if(canUpgrade(s,id)&&canPlay(s)) html+=row(btn('upgrade',id,icon('upgrade')+'花 '+cost(s,id)+' 金币升至 '+(level+1)+' 级'));
      else html+=msg(level===3?'已达最高等级。':s.built?'本回合已经升级过地盘。':'升级需要 '+cost(s,id)+' 金币，余额不足。','warning');
    }
  }
  if(canTarget) html+=row(btn('target',dist,face(dist)+'用如意骰前进 '+dist+' 步','teal'));
  else if(!canUpgrade(s,id) || !canPlay(s)) html+=row(btn('back','', '返回','soft'));
  return ['地点详情',html];
}
function itemsDialog(s,id) {
  const p=current(s),whoId=s.network?.you??(manyHumans(s)?s.turn:0);
  const a=ITEMS[id], count=s.players[whoId].items[id];
  if(canPlay(s)&&id===0&&count) {
    return ['如意骰',msg('点子选好再出发，下一格才算头一格。')+
      `<div class="choices dice-choices">${[1,2,3,4,5,6].map(n=>listPlace(s,nextSpot(s,n),'target',n,'<span class="sr-only">前进 '+n+' 步</span>'+face(n))).join('')}</div>`+
      msg('还剩 '+count+' 件，选好了就用掉 1 件。')];
  }
  const use=canPlay(s)&&id===2&&count;
  return [a.name,`<div class="feature">${item(a.item)}<h3>持有 ${count} 件</h3><p>${a.hint}</p></div>`+
    (!count?msg('锦囊铺和机遇格可以补充道具。'):!canPlay(s)&&id!==1?msg('轮到你甩骰子就能用咧。'):'')+
    (use?row(btn('close','','取消','soft'),btn('double','',icon('die')+'使用双骰卡')):row(ok()))];
}
function playerPage(s,pid) {
  const p=s.players[pid], lots=owns(s,pid), net=assets(s,pid), hero=CHARACTERS[p.character];
  return ['玩家资产',`<div class="identity" style="${stylePlayer(p.character)}">${avatar(p.character)}<div><h3>${esc(p.name)}</h3>
    <p>${p.out?'已出局':boardFor(s)[p.pos].name+' · 已完成 '+p.laps+' 圈'}</p></div><div class="total"><span>总资产</span>${coins(net)}</div></div>`+
    (s.skills&&hero.skill?`<div class="skill-banner" style="${stylePlayer(p.character)}"><b>${hero.skill}</b><span>${hero.skillDesc}</span></div>`:'')+
    facts(fact('现金',coins(p.cash)),fact('地盘价值',coins(net-p.cash)),fact('累计收租',coins(p.income)))+
    (p.stamps&&boardFor(s)===BOARD?`<button class="profile-album" data-action="album" data-value="${pid}">${icon('book')}荆楚图鉴　${p.stamps.length} / 16 枚印记 ${icon('next')}</button>`:'')+
    `<div class="small-title">名下地盘 <span>${lots.length} 处</span></div>`+
    (lots.length?`<div class="choices holdings">${lots.map(b=>`<button class="route-choice" data-action="plot" data-value="${b.id}">
      ${sceneIcon(b)}<strong>${b.name} <small>${s.land[b.id].level} 级</small></strong><span>${canUpgrade(s,b.id)&&canPlay(s)?'<b class="avail">可升级</b>':'租金'} ${coins(rent(s,b.id))}</span>${icon('next')}</button>`).join('')}</div>`:
      msg('还没有地盘，走到空地时可以购买。'))+
    (pid===s.turn&&canPlay(s)&&lots.length?msg(s.built?'本回合已升级过一处地盘。':'点开地盘可升级，每次掷骰前限升级一处。'):'')+
    `<div class="hold-items">${ITEMS.map((a,i)=>`<span>${item(a.item)}${a.name} × ${p.items[i]}</span>`).join('')}</div>`];
}
function leaderboard(s,done=false) {
  const list=ranking(s);
  const chief=list[0];
  const tied=p=>p.net===chief.net&&p.cash===chief.cash&&p.plots===chief.plots&&!p.out;
  const winners=list.filter(tied);
  const head=done?`<div class="champion">${icon('trophy')}<div class="toppers">${winners.map(p=>avatar(p.character)).join('')}</div>
    <h3>${winners.map(p=>esc(p.name)).join('、')}${winners.length>1?'并列第一':'荣登榜首'}</h3>
    <p>第 ${s.round} 轮 · ${list.filter(p=>!p.out).length===1?'仅一人留在场上':'荆楚之旅圆满结束'}${s.skills?' · 荆楚奇才':''}</p></div>`:'';
  return [done?'本局结算':'资产排行',head+
    `<div class="leaderboard">${list.map((p,i)=>`<button class="rank-row" data-action="player" data-value="${p.id}">
      <b class="rank-no">${done&&tied(p)?1:i+1}</b>${avatar(p.character)}
      <span><strong>${esc(p.name)}</strong><small>${p.out?'已出局':'现金 '+num(p.cash)+' · '+p.plots+' 处地盘'}</small></span>
      ${coins(p.net)}${icon('next')}</button>`).join('')}</div>`+
    msg('总资产为现金与地盘价值之和，包含升级投入。')+
    (done?row(btn('close','','查看棋盘','soft'),btn('poster','',icon('download')+'保存战报图','teal'),s.network?btn('arena','',icon('players')+'回牌桌'):btn('setup','',icon('restart')+'再来一局')):'')];
}

function options(action,values,selected,labels) {
  return `<div class="segmented">${values.map((v,i)=>
    `<button data-action="${action}" data-value="${v}" aria-pressed="${v===selected}">${labels[i]}</button>`).join('')}</div>`;
}
function setup(draft,s) {
  const {seats,players,limit,size}=draft;
  const skills=draft.skills?1:0;
  return ['新对局',
    `<div class="setup-row seats-pick"><b>几个人玩</b>${options('seats',[2,3,4,5,6],seats,['2 人','3 人','4 人','5 人','6 人'])}</div>
    <div class="setup-row route-pick"><b>走哪条线</b>${options('size',[44,28],size,['文化大环线 44 格','经典 28 格'])}</div>
    <div class="setup-row lengths"><b>玩几轮</b>${options('length',LENGTHS,limit,LENGTHS.map(n=>n+' 轮'))}</div>
    <div class="setup-row purse"><b>起手金币</b>${options('purse',PURSES,draft.initial,PURSES.map(num))}</div>
    <div class="setup-row skill-pick"><b>玩法模式</b>${options('skills',[0,1],skills,['经典均衡','荆楚奇才'])}</div>
    <div class="small-title">挑个伙计 <span>${skills?'各角色带专属绝活，点头像查看':'点头像换人，点名字改个名'}</span></div>
    <div class="seat-list">${players.slice(0,seats).map((p,i)=>
      `<div class="seat"><button class="pick-avatar" data-action="avatar" data-value="${i}" aria-label="玩家 ${i+1} 更换角色">${avatar(p.character)}</button>
        <input aria-label="玩家 ${i+1} 名字" data-seat="${i}" value="${esc(p.name)}" maxlength="6" placeholder="${CHARACTERS[p.character].name}" autocomplete="off">
        ${i===0?'<b class="host">'+icon('person')+' 玩家 1</b>':`<button class="switch-player ${p.bot?'auto':''}" data-action="bot" data-value="${i}">${icon(p.bot?'robot':'person')}${p.bot?'电脑':'同屏'} ${icon('restart')}</button>`}
      </div>`).join('')}</div>`+
    msg(skills?'「荆楚奇才」已开启：六位荆楚角色各自拥有专属被动技能。':'点“电脑”换成同屏，跟伙计轮流甩骰子。')+
    (s.phase!=='done'&&(s.phase!=='ready'||s.turn||s.round>1)?msg('开新局会把这盘的进度换掉咧。','warning'):'')+
    row(btn('close','','取消','soft'),btn('launch','',icon('flag')+'开玩咯'))];
}
function rules(s) {
  return ['游戏规则',`<div class="rules">
    <div class="aim">${icon('trophy')}<div><h3>成为荆楚大亨</h3><p>到达约定轮数时，总资产最高者获胜。只剩一人时直接获胜。</p></div></div>
    <h3>甩骰出发</h3>
    <p>每人起手有 ${coins(s.initial??INITIAL)} 和三种道具各一件。点“甩骰子”或按空格键，确认点数和目的地后点“前进”，也可以再按一次空格键。下一格才是头一格，几点就顺时针走几格。双骰取两颗点数之和。沿途标号显示已走格数，机遇加走和高铁直达单独结算。</p>
    <p>经过起点领 ${coins(LAP)}，正好停在起点再得 ${coins(150)}。每人行动一次为一轮，下一轮由前一位先手的下家先走。</p>
    <p>单机点设置可开“掷骰后自动前进”，也能延长到 200 轮。联机等一哈就会照点数自动走。</p>
    <h3>在 3D 棋盘上游玩</h3>
    <p>按住“甩骰子”向上滑，松手抛出骰子。点棋子打招呼。点地标近看，左右箭头换站，点“地点详情”查地价、租金与文化故事。“本站一问”可以练一道本地题，不影响对局。近看时点编钟、琴弦或节庆模型的不同部位，试着演奏。拖动画面转动视角，用滚轮或双指缩放。点“跟随”或按 Esc 回到棋子。右侧可以俯瞰、切换日照和全屏游玩，顶部可换平面棋盘。</p>
    <p>点“驾船游江”或江上的帆船，点江面、拖摇杆，或用方向键和 WASD 掌舵。点灯名或“驶向江灯”可自动航行。留心偶尔浮出水面的江豚，点它可以看介绍。每到一站，答对题点亮桥灯。进度留在本机。单机游江会暂停，联机时倒计时照走。</p>
    <h3>荆楚文化大环线</h3>
    <p>大环线共 44 格，覆盖全省 17 个市州、直管市及林区。首次停在文化地点即可收集对应印记，奖励 60 金币。每集满 4 枚时，这枚改奖 300 金币。每位玩家单独收集。</p>
    <p>龙舟会、凤凰灯、编钟乐和摆手舞各有一段四拍的表演。听示范或看提示，依次点击图案，完成得 320 金币，观演或失误得 80 金币。图鉴里能随时排练，不计入对局。经典 28 格可阅读图鉴和练习。点右下角的画名可以切换风物。平面棋盘会换背景，立体棋盘会改变光线或植被。</p>
    <h3>语音、乡音与音效</h3>
    ${hasStories?'<p>点“武汉人讲武汉”，听三位武汉人讲述三镇旧事和家乡味道。选故事，点原文重听一句，也能开启连播或做听力题。听“一吊子汤”时点吊子揭盖，左右拖动看里面。17 段均为乡音苑真人原声节选，仅供非商业学习。原作、署名和许可在每段的“原文”或“出处”里。</p><p>默认“真人优先”，开新局、查看相关地点和到站答题时能听到原声。黄鹤楼等景点和两处美食摊也可以听原声赢金币，奖励与原题相同。点“看原文”读整段话，或选“换道文化题”。选“只听真人”，合成语音就不会自己响了。你自己录过的台词仍优先播放。</p>':''}
    <p>点“语音向导”听武汉话。你录过的原声优先，AI 用原创音色试配报点、报站、例句、讲解和部分问答。双骰只报合计点数。想听题干、选项跟讲解都配齐的，进“武汉话听题局”。缺配音的地方看文字就行。</p>
    ${hasStories?'<p>在“武汉人自己讲”里听武汉人的亲身讲述。点“慢听关键句”以 0.8 倍速跟读，亮起的字对应当下读音，金线显示音高。原声来自乡音苑，仅供非商业学习。六道听辨题独立计分，不改变金币和错题本。</p>':''}
    <p>想听到熟悉的乡音，可以在家乡话配音台录下几句，或选取现成音频。打开“优先播放家乡话录音”即可使用。录音与对局存档分开，换设备时可单独导出配音包。</p>
    <h3>走进 3D 荆楚馆</h3>
    <p>棋盘上的 3D 荆楚馆有五件可操作的展品。拖动旋转，双指或滚轮缩放，点击展品尝试拆楼、敲钟、开盒、观剑和击鼓。也能用方向键、加减号和回车操作。每个展品的操作都试过一次，标签会打勾。操作后点“考考刚才的发现”，第一题就和刚才的操作相关。</p>
    <h3>到站问一哈与文化练习</h3>
    <p>到访地盘时会遇到与当地有关的小问题，答对先领 ${coins(80)}，答错不扣钱，也可以跳过。答完再买地、升级或交租。设置里可以改为只在奇数轮出题，或只保留美食摊的问答。</p>
    <p>点“文化问答”可自由练习 ${QUIZ.length} 道题，主题不限，每组 5 题。对局和练习中玩家答错的题都会进入本机错题本，重答正确即可移出。电脑答题不计入。“听声识荆楚”有 10 道听辨题，点“播放声音”听线索，静音时自动展开文字提示。练习记录和对局存档分开保存。</p>
    <h3>买地、升级与收租</h3>
    <p>走到空地可按标价购买。其他玩家走到你的地盘需交租，等级越高租金越高。已售格底部显示房主颜色、房屋等级和租金。</p>
    <p>掷骰前点“升级地盘”或自己的地盘，可以花原价的一半升一级，每回合限一次。走回自己的地盘自动免费升一级，满 3 级再到访奖励 ${coins(180)}。</p>
    <p>底边同色的地盘属于同一线路。持有其中 2、3、4 处，该线所有自有地盘租金分别增加 25%、50%、100%。</p>
    <div class="swatches">${LINES.slice(0,s.land.length===CLASSIC.length?5:8).map(l=>`<b style="--lc:${l.color}">${l.name}</b>`).join('')}</div>
    <h3>湖北奇遇</h3>
    <div class="rule-items">${[4,8,11,14].map((id,i)=>`<div>${sceneIcon(CLASSIC[id])}<p><b>${['机遇','高铁站','热干面和小龙虾','锦囊铺'][i]}</b>　${['随机遇上地方故事，赚金币、拿道具或支付开销。','花 120 金币直达一处地标，也可以留下休息领 80 金币。坐高铁不领起点奖励。','答一道湖北小问题。答对得 300 金币，答错得 60 金币。','免费选一件道具。每种限存 3 件，超出的折合 150 金币。'][i]}</p></div>`).join('')}</div>
    <h3>随身道具</h3>${itemRules()}
    <h3>结算与出局</h3>
    <p>总资产等于现金加上地价和全部升级投入。相同时依次比较现金、地盘数量，仍相同则并列。</p>
    <p>现金付不起租金或事件开销时，从价值最低的地盘开始按投入的 75% 自动转让。仍付不起则交出剩余现金并出局。</p>
    <h3>联机喊伙计，或请 AI 上桌</h3>
    <p>从游戏网址点“联机”，开好桌把邀请发给伙计。想跟 AI 比一盘，就点“请 AI 上桌”。凑齐两到六人，大家点准备，房主开局。</p>
    <p>每步考虑 150 秒，超时电脑先走。点“牌桌”可以接手。答题、掷骰都由服务器记账，你的单机存档照旧留到。</p>
    <h3>和朋友一起玩</h3>
    <p>选择“新对局”，把电脑切换为同屏玩家。大家可以在同一台设备上轮流掷骰。进度自动保存在当前浏览器，也可在设置中导出。</p>
    </div>`+row(ok('晓得了'))];
}
function itemRules() {
  return `<div class="rule-items">${ITEMS.map(a=>`<div>${item(a.item)}<p><b>${a.name}</b>　${a.hint}</p></div>`).join('')}</div>`;
}
function settings(s,prefs,durable,hasBack) {
  const toggle=(label,action,enabled)=>`<div class="setup-row"><b>${label}</b><button class="switch" data-action="${action}" role="switch" aria-label="${label}" aria-checked="${enabled}"></button></div>`;
  const longer=LENGTHS.filter(n=>n>s.limit);
  if(s.network)return ['联机设置',
    `<button class="open-sounds" data-action="speech">${icon('volume')}<b>向导与声音</b><small>武汉话 · 原声 · 音效</small>${icon('next')}</button>`+
    toggle('立体棋盘','world',prefs.world)+toggle('游戏音效','sound',prefs.sound)+toggle('减少动画','reduce',prefs.reduce)+toggle('优先高清 3D','hd',prefs.hd)+
    msg('这桌的轮数、问答和走格都是服务器在管。刷新能接到玩，单机存档给你留到。')+
    row(btn('arena','',icon('players')+'我的牌桌','soft'),ok('晓得了'))];
  return ['游戏设置',
    `<button class="open-sounds" data-action="speech">${icon('volume')}<b>向导与声音</b><small>${prefs.muted?'已静音':'武汉话 · 听游 · 环境声'}</small>${icon('next')}</button>`+
    toggle('立体棋盘','world',prefs.world)+toggle('游戏音效','sound',prefs.sound)+toggle('减少动画','reduce',prefs.reduce)+toggle('优先高清 3D','hd',prefs.hd)+toggle('掷骰后自动前进','autoMove',prefs.autoMove)+toggle('自动快进电脑回合','skipBots',prefs.skipBots)+
    `<div class="setup-row quiz-mode"><b>到站问一哈</b>${options('tourMode',[1,2,0],prefs.tourMode,['每站','隔轮','仅摊位'])}</div>`+
    `<div class="setup-row"><b>游戏速度</b>${options('speed',[1,2,4],prefs.speed,['正常','2 倍','4 倍'])}</div>`+
    (s.phase!=='done'?`<div class="setup-row increase"><b>延长对局<small>当前 ${s.limit} 轮</small></b>${!longer.length?'<small>已达最长轮数</small>':options('extend',longer,0,longer.map(n=>n+' 轮'))}</div>`:'')+
    `<div class="small-title">对局存档</div>`+
    msg(durable?'这盘自动存在浏览器里头，关了再开能接到玩。要换设备，先把存档导出来。':'当前浏览器无法自动保存，请在离开前导出存档。',durable?'':'warning')+
    row(btn('export','',icon('download')+'导出存档','soft'),btn('import','',icon('save')+'读取存档','soft'))+
    '<input type="file" id="file" accept="application/json,.json" hidden>'+
    row(hasBack?btn('back','','完成'):ok('完成'))];
}

export function dialogHTML(view,s,prefs,draft,durable,hasBack) {
  const {type,value}=view;
  const read=listenButton(view,s,prefs);
  let result;
  switch(type) {
    case 'oral':result=oralHTML();break;
    case 'speech':result=soundPanel(prefs);break;
    case 'voicebook':result=voicebookHTML();break;
    case 'soundtrip':result=soundtripHTML();break;
    case 'gallery':result=galleryHTML(value,read);break;
    case 'school':result=schoolHTML(prefs);break;
    case 'catalog':result=catalogHTML(value);break;
    case 'study':result=studyHTML(value,read,prefs);break;
    case 'choice':result=demand(s,read,prefs);break;
    case 'plot':result=plotDialog(s,value,prefs);break;
    case 'item':result=itemsDialog(s,value);break;
    case 'player':result=playerPage(s,value);break;
    case 'rank':result=leaderboard(s);break;
    case 'result':result=leaderboard(s,true);break;
    case 'log':result=['对局动态',`<ul class="history">${s.logs.map(v=>logLine(s,v,true)).join('')}</ul>`];break;
    case 'setup':result=setup(draft,s);break;
    case 'avatar':result=['选择角色',`<div class="characters">${CHARACTERS.map((c,i)=>
      `<button data-action="assign" data-value="${i}" style="${stylePlayer(i)}" title="${c.skill ? c.skill + '：' + c.skillDesc : ''}">${avatar(i)}<b>${c.name}</b>${c.title?`<small class="char-title">${c.title}</small>`:''}${c.skill?`<small class="char-skill"><b>${c.skill}</b> · ${c.skillDesc}</small>`:''}
        <span>${draft.players[value].character===i?'当前角色':draft.players.slice(0,draft.seats).some(q=>q.character===i)?'交换角色':'选择'}</span></button>`).join('')}</div>`];break;
    case 'rules':result=rules(s);break;
    case 'album':result=album(s,value);break;
    case 'entry':result=entry(s,value);break;
    case 'atlas':result=atlas(s);break;
    case 'scenes':result=scenes(prefs);break;
    case 'practice':result=['节庆排练',concert(ALBUM[value.id],value,true)];break;
    case 'items':result=['道具说明',itemRules()+msg('每种最多持有 3 件，走到锦囊铺可以免费选一件。')+row(ok())];break;
    case 'manage': {
      const lots=owns(s,s.turn).filter(b=>canUpgrade(s,b.id));
      result=['升级地盘',who(s)+msg('掷骰前可升级一处地盘。点右侧按钮，支付金币升一级。')+
        `<div class="choices upgrade-options">${lots.map(b=>{
          const id=b.id,next=s.land[id].level+1;
          return `<div class="upgrade-option">${sceneIcon(b)}
            <div><strong>${b.name}</strong><small>租金 ${rent(s,id)} → ${rent(s,id,next)}</small></div>
            ${btn('upgrade',id,coins(cost(s,id))+' 升 '+next+' 级','teal')}</div>`;
        }).join('')}</div>`];
      break;
    }
    case 'settings':result=settings(s,prefs,durable,hasBack);break;
    case 'importConfirm':result=['读取存档',`<div class="feature compact">${icon('save')}<h3>第 ${value.round} 轮 / 共 ${value.limit} 轮</h3></div>`+
      msg(value.players.map(p=>esc(p.name)).join('、'))+msg('确认读取会替换当前对局。','warning')+
      row(btn('back','','取消','soft'),btn('load','','确认读取'))];break;
    case 'message':result=['存档提示',msg(esc(value))+row(btn('back','','返回','soft'))];break;
    default:return '';
  }
  const [label,body]=result;
  const extra=read&&['entry','plot'].includes(type)?`<div class="narrate-more">${read}</div>`:'';
  return `<div class="dialog-inner view-${type} ${type==='choice'?'kind-'+s.offer.kind+(s.offer.tale?' with-oral':''):''}">
    <div class="dialog-heading">
      ${hasBack?`<button data-action="back" class="dialog-back" aria-label="返回">${icon('back')}</button>`:''}
      <h2 id="dlg-title">${cloud}<span>${label}</span>${cloud}</h2>
      <button data-action="close" class="dialog-x" aria-label="${type==='choice'?'暂时收起':'关闭'}">${icon('close')}</button>
    </div>
    <div class="dialog-body" tabindex="-1">${extra}${body}</div>
  </div>`;
}

function album(s,pid) {
  const p=s.players[pid], stamps=p.stamps||[], grand=boardFor(s)===BOARD;
  const intro=grand?`<div class="album-head">${avatar(p.character)}<div><h3>${esc(p.name)}的荆楚足迹</h3>
    <p>首访奖 60，每集满 4 枚改奖 300。</p></div>
    <strong>${stamps.length}<small> / ${ALBUM.length}</small></strong></div>`:
    msg('在文化大环线收集 16 枚印记。经典路线也可以看故事、练节拍。');
  const groups=['楚地匠心','戏韵知音','典藏荆楚','节庆排练'];
  return ['荆楚图鉴',intro+
    groups.map((name,i)=>`<div class="album-row"><h3>${name}</h3>
      <div class="album-grid">${ALBUM.slice(i*4,i*4+4).map(b=>{
        const id=b.art-20, lit=stamps.includes(id);
        return `<button class="print ${lit?'lit':''}" data-action="entry" data-value="${id}"
            aria-label="${b.name}${lit?'，已点亮':''}${b.type==='festival'?'，可排练':''}">
          ${sceneIcon(b)}<strong>${b.name}</strong>
          <span>${b.type==='festival'?'去排练 ›':b.city.split(' · ')[0]}</span>${lit?'<i>印</i>':''}</button>`;
      }).join('')}</div></div>`).join('')];
}

function scenes(prefs) {
  return ['风物画卷',
    `<button data-action="scene" data-value="auto" aria-pressed="${prefs.scene==='auto'}" class="follow-route">
      ${icon('map')}随行切换 <span>走到不同路段，换一幅风景</span>${icon('check')}</button>
      <div class="scene-grid">${SCENES.map((scene,id)=>`
        <button data-action="scene" data-value="${id}" aria-pressed="${prefs.scene===id}">
          <span class="scene-thumb" data-scene="${id}"></span>
          <strong>${scene.name}</strong><small>${scene.sub}</small>
        </button>`).join('')}</div>`+msg('选中画卷即可固定背景，随时可以切回随行模式。')];
}

function entry(s,id) {
  const b=ALBUM[id], grand=boardFor(s)===BOARD;
  const group=b.type==='festival'?'荆楚节庆':LINES[b.line].name;
  return [group,`<div class="entry-art">${sceneIcon(b)}</div>
    <div class="entry-title"><h3>${b.title||b.name}</h3><p>${b.city}</p></div>`+
    msg(b.hint,'entry-text')+visitExhibit(b)+
    row(grand?btn('plot',b.id,icon('map')+'查看棋格','soft'):btn('back','','返回','soft'),
      b.type==='festival'?btn('practice',id,icon('star')+'开始排练'):grand?btn('back','','返回','teal'):'')];
}

function concert(b,score,practice,s) {
  const state=score.finished, id=b.art-20;
  const winPrize=s?festivalPrize(s,true):320, basePrize=s?festivalPrize(s,false):80;
  const message=state==='win'?'四拍全对，配合得真好！':state==='miss'?'这拍没对上，再听听前面的示范吧。':b.task;
  return `<div class="concert-header">${sceneIcon(b)}<div><small>${b.city}</small><h3>${b.title}</h3></div></div>
    <p class="concert-story">${b.hint}</p>
    <div class="concert" data-piece="${b.festival}">
      <div class="music-header"><strong>${message}</strong><button data-action="demo">${icon('volume')}听示范</button></div>
      <div class="phrase">${score.sequence.map((k,i)=>`<span class="${i<score.cursor?'sung':i===score.cursor&&!state?'cue':''}">${b.notes[k]}</span>`).join(icon('next'))}</div>
      <div class="keys">${b.notes.map((note,i)=>`<button class="music-key" data-action="note" data-value="${i}" ${state?'disabled':''}><b>${note}</b></button>`).join('')}</div>
    </div>`+
    (practice?msg('自由排练，不消耗道具，不影响对局。')+
      row(btn('back','','返回','soft'),btn('repeat',id,icon('restart')+'换一段','teal')):
      msg(`依次点对四拍得 ${winPrize} 金币，失误或观演得 ${basePrize} 金币。`)+
      row(go('skip',`只观演 · 领 ${basePrize} 金币`,'soft')));
}

function atlas(s) {
  const route=boardFor(s), p=current(s);
  const trip=['dice','walk'].includes(s.phase)?movement(s):null;
  const tiles=route.map((_,distance)=>{
    const b=route[nextSpot(s,distance)], target=trip?.to===b.id;
    const players=s.players.map((q,i)=>!q.out&&q.pos===b.id?avatar(q.character):'').join('');
    const title=distance===0?'当前位置':target?'本次落点 · '+distance+' 格':'前进 '+distance+' 格';
    return `<button data-action="plot" data-value="${b.id}" class="atlas-stop ${distance===0?'is-here':target?'target':''}"
        style="--lc:${LINES[b.line]?.color||'#bf7040'}">
        <span class="distance">${title}</span>${sceneIcon(b)}<strong>${b.name}</strong>
        <small>${desc(s,b.id)}</small><span class="tiny-players">${players}</span></button>`;
  });
  return ['环线大图',`<div class="atlas-guide"><span>${coloredName(s,s.turn)} 在<b>${route[p.pos].name}</b>，按前进方向排列</span>
        <button data-action="locate">${icon('map')}定位</button></div>
      <div class="atlas-grid">${tiles.join('')}</div>`];
}

