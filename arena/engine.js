// Shared by the private server and the Worker. Clients only propose an option
// from this turn's menu. Mutations, dice, prices and deadlines belong here.
import { HEARING } from '../src/curriculum.js';
import { CHARACTERS, EMOTES, EVENTS, ITEMS, BOARD, CLASSIC, QUIZ, boardFor } from '../src/data.js';
import { act, assets, canUpgrade, computer, cost, createGame, current, eventEffect,
  LENGTHS, MAX_PLAYERS, movement, nextSpot, PURSES, ranking, rent, ticketCost } from '../src/game.js';

export const VERSION = '8.2.0';
export const EXPIRY = 24 * 60 * 60 * 1000;
export const TURN = 150000;
export const CODE = /^[A-HJ-KM-NP-Z2-9]{7}$/;
const EMOTE_COOLDOWN = 2000;
const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const entropy = () => crypto.getRandomValues(new Uint32Array(1))[0];
export function invite() {
  let code='';
  while (code.length<7) {
    const n=entropy()&31;
    if(n<alphabet.length) code+=alphabet[n];
  }
  return code;
}
export const credential = () => Array.from(crypto.getRandomValues(new Uint8Array(24)), n=>n.toString(16).padStart(2,'0')).join('');
export class ArenaError extends Error {
  constructor(status,code,message){super(message);this.code=code;this.status=status;}
}
export function insist(condition,code,message,status=400){
  if(!condition)throw new ArenaError(status,code,message);
}

function seat(room,name,agent,secret,character,bot=false){
  const taken=room.seats.map(p=>p.character);
  if(!Number.isInteger(character)||!CHARACTERS[character]||taken.includes(character))
    character=CHARACTERS.findIndex((_,i)=>!taken.includes(i));
  insist(room.seats.length<MAX_PLAYERS&&character>=0,'FULL','人已经坐满了，另开一桌吧。',409);
  if(name===undefined||name==='')name=bot?CHARACTERS[character].name:agent?'江城智将':'江城伢';
  insist(typeof name==='string','NAME','取个一到六个字的名字撒。');
  name=name.trim().normalize('NFC');
  insist(/^[\p{L}\p{N}·_-]{1,6}$/u.test(name),'NAME','名字用一到六个字，汉字、字母、数字都行。');
  const exists=n=>room.seats.some(p=>p.name===n);
  if(exists(name)){
    const base=Array.from(name).slice(0,5).join('');
    let i=2;
    while(exists(base+i))i++;
    name=base+i;
  }
  room.seats.push({name,character,agent,bot:!!bot,secret,ready:bot||!room.seats.length,auto:!!bot,left:false});
  return room.seats.length-1;
}

export function makeRoom(code,input,auth,now,stories){
  const {initial=8000,limit=20,size=BOARD.length,skills=false}=input;
  insist(PURSES.includes(initial)&&LENGTHS.includes(limit)&&[BOARD.length,CLASSIC.length].includes(size),
    'OPTIONS','这桌的本钱、轮数或格子数不对咧。');
  const room={code,revision:1,host:0,config:{initial,limit,size,stories:!!stories,skills:!!skills},seats:[],
    game:null,due:null,expires:now+EXPIRY,match:0,emoteSeq:0,emotes:[]};
  seat(room,input.name,auth.agent,auth.secret,input.character);
  return room;
}

function markTime(room,now){
  const g=room.game;
  room.expires=now+EXPIRY;
  room.due=(!g||g.phase==='done') ? null : now+(
    g.phase==='dice'?3650:
    g.phase==='walk'?(g.steps*245+250):
    g.phase==='land'?570:
    g.phase==='end'?1950:
    room.seats[g.turn].auto?1150:TURN);
}

function execute(room,action,now){
  const g=room.game;
  // Re-seed for each server action. Offline deterministic saved games keep
  // their original stream. No client can submit a seed, result or destination.
  g.seed=entropy();
  insist(act(g,{...action,tourMode:1,listening:room.config.stories}), 'MOVE','这一步走不得咧，刷新一哈。',409);
  g.logs.length=Math.min(g.logs.length,100);
  if(g.phase==='walk') {
    // Send a single route with an immutable destination. Every client can
    // animate it locally at full speed without a network write per square.
    room.trip={...movement(g),turn:g.turn,started:now};
    while(g.phase==='walk')act(g,{type:'tick'});
    insist(current(g).pos===room.trip.to,'ROUTE','这趟的终点算错了。',500);
  } else room.trip=null;
  markTime(room,now);
  if(room.trip)room.due=now+room.trip.total*245+470;
}

// Advance at most one public beat per revision. A server with no viewers
// needn't spin a timer. A returning player always gets a chance to catch up.
export function advance(room,now){
  if(!room.due||room.due>now)return false;
  const g=room.game;
  if(['dice','land','end'].includes(g.phase))execute(room,{type:'tick'},now);
  else {
    const p=current(g);
    room.seats[g.turn].auto=true;
    p.bot=true;
    const action=computer(g);
    p.bot=false;
    execute(room,action,now);
  }
  room.revision++;
  return true;
}

export function who(room,auth){
  return auth.secret && room.seats.findIndex(p=>!p.left&&!p.bot&&p.secret===auth.secret&&p.agent===auth.agent);
}

export function tableMoves(room,id){
  const me=room.seats[id],host=id===room.host;
  const g=room.game, options=[];
  if(!g){
    if(!host)options.push(me.ready?'unready':'ready');
    if(host&&room.seats.length>=2&&room.seats.every(p=>p.ready))options.push('start');
  }else if(g.phase==='done'){
    if(host)options.push('rematch');
  }else if(!g.players[id].out)options.push(me.auto?'resume':'auto');
  return [...options,'leave'];
}

export function editRoom(room,input,auth,now,stories) {
  const {op}=input;
  const id=who(room,auth);
  if(op==='join'){
    if(id>=0)return id;
    insist(!room.game,'STARTED','这桌已经开了，喊伙计另开一桌吧。',409);
    const index=seat(room,input.name,auth.agent,auth.secret,input.character);
    room.revision++;
    room.expires=now+EXPIRY;
    return index;
  }
  insist(Number.isInteger(id)&&id>=0,'SEAT','座位凭据对不上，回大厅再进来吧。',403);
  if(op==='emote'){
    insist(Number.isInteger(input.emote)&&input.emote>=0&&input.emote<EMOTES.length,'EMOTE','这个表情选不得咧。');
    const actor=room.seats[id];
    insist(!actor.emoteAt||now-actor.emoteAt>=EMOTE_COOLDOWN,'COOLDOWN','慢点喊，歇两秒再来。',429);
    actor.emoteAt=now;
    room.emoteSeq=(room.emoteSeq||0)+1;
    room.emotes=(room.emotes||[]).slice(-7);
    room.emotes.push({seq:room.emoteSeq,seat:id,character:actor.character,name:actor.name,index:input.emote,at:now});
    room.expires=now+EXPIRY;
    return id;
  }
  if(op!=='leave')insist(input.revision===room.revision,'STALE','桌上的局面变了，先看一眼再出招。',409);
  const {game:g,seats}=room;
  if(op==='play'){
    const action=choices(room,id,stories).find(c=>c.id===input.move)?.action;
    insist(action,'TURN','还没轮到你，或者这步下不得。',409);
    execute(room,action,now);
  }else if(op==='addbot'||op==='dropbot'){
    insist(!g&&id===room.host,'PHASE','开局前房主才能增减电脑席位。',409);
    if(op==='addbot'){
      seat(room,undefined,false,null,input.character,true);
    }else{
      const idx=seats.findLastIndex(p=>p.bot);
      insist(idx>=0,'PHASE','桌上没有电脑席位了。',409);
      seats.splice(idx,1);
      if(idx<room.host)room.host--;
    }
  }else{
    insist(tableMoves(room,id).includes(op),'PHASE','这哈还办不到，等一哈再看。',409);
    switch(op) {
      case 'leave':
        if(!g) {
          seats.splice(id,1);
          if(id<room.host)room.host--;
          else if(id===room.host)room.host=seats.findIndex(p=>!p.bot);
        } else {
          Object.assign(seats[id],{left:true,secret:null,auto:true});
          if(id===room.host)room.host=seats.findIndex(p=>!p.left&&!p.bot);
          if(g.turn===id&&['ready','choose'].includes(g.phase))markTime(room,now);
        }
        if(!seats.some(p=>!p.left&&!p.bot))room.closed=true;
        else seats[room.host].ready=true;
        break;
      case 'auto':case 'resume':
        seats[id].auto=op==='auto';
        if(g.turn===id&&['ready','choose'].includes(g.phase))markTime(room,now);
        break;
      case 'ready':case 'unready':seats[id].ready=op==='ready';break;
      case 'start':
        room.game=createGame({...room.config,seed:entropy(),players:seats.map(p=>({...p,bot:false})),first:room.match%seats.length,skills:!!room.config.skills});
        room.match++;
        markTime(room,now);
        break;
      case 'rematch':
        room.host=seats.filter((p,i)=>!p.left&&i<room.host).length;
        room.seats=seats.filter(p=>!p.left);
        room.seats.forEach((p,i)=>Object.assign(p,{ready:p.bot||i===room.host,auto:!!p.bot}));
        room.game=room.trip=room.due=null;
        break;
    }
  }
  room.revision++;
  room.expires=now+EXPIRY;
  // A rematch compacts the seats of players who stayed at the table.
  return op==='rematch'?who(room,auth):id;
}

function prompt(g,stories){
  const o=g.offer;
  if(!o)return null;
  const here=boardFor(g)[current(g).pos];
  if(['visit','quiz','story','answer'].includes(o.kind)){
    const tale=o.tale&&stories?.[o.tale];
    const data=QUIZ[o.q],q=tale?.quiz;
    const list=q?[q.answer,...[0,1,2].filter(i=>i!==q.answer)].map(i=>q.options[i]):data.slice(1,4);
    return {question:q?.q??data[0],
      ...(!tale&&HEARING[o.q]?{sound:HEARING[o.q].description}:{}),...(tale?{speaker:tale.by.speaker,source:tale.by.url,
      transcript:tale.captions.map(line=>line[1]).join('')}:{}),
      ...(o.order?{options:o.order.map(i=>list[i])}:
        {answer:list[0],correct:o.right,earned:o.prize,fact:tale?.note??data[4]})};
  }
  if(o.kind==='festival')return {task:here.task,notes:o.sequence.map(i=>here.notes[i]),played:o.cursor};
  if(o.kind==='event'){
    const e=EVENTS[o.e];
    return {event:e.title,description:e.text,effect:eventEffect(g,e)};
  }
  return null;
}

export function choices(room,id,stories) {
  const g=room.game;
  if(!g||g.turn!==id||room.seats[id].auto||room.seats[id].left)return [];
  const p=current(g),board=boardFor(g),here=board[p.pos],o=g.offer,opts=[];
  const add=(id,label,action)=>opts.push({id,label,action});
  const select=(value,label)=>add('choose:'+value,label,{type:'choose',value});
  if(g.phase==='ready'){
    add('roll','甩骰子',{type:'roll'});
    if(p.items[0])for(let i=1;i<=6;i++)
      add('fixed:'+i,'如意骰走 '+i+' 格到'+board[nextSpot(g,i)].name,{type:'roll',mode:'fixed',value:i});
    if(p.items[2])add('double','用双骰卡，甩两颗',{type:'roll',mode:'double'});
    board.filter(b=>canUpgrade(g,b.id)).forEach(b=>
      add('upgrade:'+b.id,'花 '+cost(g,b.id)+' 加盖'+b.name,{type:'upgrade',id:b.id}));
  }
  if(g.phase==='dice')add('walk','照点子走 '+movement(g).total+' 格',{type:'tick'});
  if(g.phase==='choose') switch(o.kind){
    case 'buy':select('buy','花 '+here.price+' 买下'+here.name+'，收租 '+rent(g,p.pos));select('skip','这回算了');break;
    case 'rent':select('pay','交租 '+o.due);if(p.items[1])select('use','用免租牌');break;
    case 'gift':ITEMS.forEach((v,i)=>select(i,v.name));break;
    case 'rail': {
      const fare=ticketCost(g);
      if(p.cash>=fare)o.options.forEach(i=>select(i,'花 '+fare+' 坐车克'+board[i].name));
      select('skip','歇一哈，领 80');break;
    }
    case 'festival':
      here.notes.forEach((note,i)=>select(i,note));select('skip','看看热闹，领 80');break;
    case 'quiz':case 'visit':
      prompt(g,stories).options.forEach((item,i)=>select(i,item));
      if(o.tale)select('text','换道文化题');
      if(o.kind==='visit')select('skip','先不答了');
      break;
    case 'event':case 'answer':case 'story':select('ok','接到搞');break;
  }
  return opts;
}


// The wire format is an allow-list. Never ship the room, pre-shuffle order,
// future deck, PRNG, credentials or an unrevealed answer to either client.
export function project(room,id,now,stories,agent=false,boardRequested=false){
  const {game:g}=room;
  const result={code:room.code,revision:room.revision,match:room.match,config:room.config,
    status:!g?'lobby':g.phase==='done'?'done':'playing',you:id,host:room.host,
    seats:room.seats.map(({character,name,agent,bot,auto,left,ready})=>({character,name,agent,bot:!!bot,auto,left,ready})),
    controls:tableMoves(room,id),legal:[],serverTime:now,due:room.due,
    emotes:(room.emotes||[]).slice(-6)};
  if(!g)return result;
  const board=boardFor(g);
  result.prompt=prompt(g,stories);
  result.legal=choices(room,id,stories).map(({id,label})=>({id,label}));
  if(room.trip)result.trip=room.trip;
  if(!agent) {
    const {version,initial,round,limit,turn,phase,built,steps,dice,move,info,players,land,stamp,logs,skills}=g;
    const offer=g.offer&&{...g.offer};
    if(offer?.order){delete offer.order;offer.options=result.prompt.options;}
    result.game={version,initial,round,limit,turn,phase,built,steps,dice,move,info,players,land,stamp,offer,logs:logs.slice(0,50),...(skills?{skills:true}:{})};
  }else{
    const tile=b=>({id:b.id,name:b.name,type:b.type,...(b.price?{price:b.price,line:b.line}:{}),
      ...(g.land[b.id]?{...g.land[b.id],rent:rent(g,b.id)}:{})});
    result.game={round:g.round,limit:g.limit,turn:g.turn,phase:g.phase,decision:g.offer?.kind,
      dice:g.dice,info:g.info,here:tile(board[current(g).pos]),size:board.length,
      ...(g.skills?{skills:true}:{}),
      players:g.players.map((p,i)=>({name:p.name,pos:p.pos,location:board[p.pos].name,
        cash:p.cash,assets:assets(g,i),items:Object.fromEntries(p.items.map((n,i)=>[ITEMS[i].name,n])),
        out:p.out,correct:p.correct,stamps:p.stamps.length})),logs:g.logs.slice(0,5)};
    if(boardRequested)result.board=board.map(tile);
    else if(g.phase==='ready'&&g.turn===id)
      result.ahead=Array.from({length:12},(_,i)=>tile(board[nextSpot(g,i+1)]));
    if(g.phase==='done')result.ranking=ranking(g).map(p=>({name:p.name,total:p.net,seat:p.id,out:p.out}));
  }
  return result;
}
