import { advance, ArenaError, CODE, credential, editRoom, insist, invite,
  makeRoom, project, who } from './engine.js';

const puzzle = new TextEncoder();
async function digest(text){
  const bytes=await crypto.subtle.digest('SHA-256',puzzle.encode(text));
  return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
}
export function archive(data){
  return Object.fromEntries(data.stories.map(s=>[s.id,{...s,by:data.sources[s.source]}]));
}

export function fail(e){
  return e instanceof ArenaError?{status:e.status,code:e.code,message:e.message}:
    {status:500,code:'INTERNAL',message:'这桌碰到点小麻烦，稍等一哈再试。'};
}

// The store commits exactly one revision with a conditional write. Separate
// processes, devices and MCP requests can race without applying two moves.
export function createService(store,{stories,clock=Date.now}={}){
  return async function request(input,{agent=false,subject}={}){
    insist(input&&typeof input==='object'&&!Array.isArray(input),'INPUT','把操作说清楚一哈。');
    const {op}=input;
    const enter=op==='create'||op==='join';
    const key=subject?null:input.ticket??(enter?credential():null);
    insist(subject||typeof key==='string'&&/^[0-9a-f]{48}$/.test(key),
      'SEAT','进桌的凭据没有带上。',403);
    const auth={agent,secret:await digest(subject?'site-agent/'+subject:'ticket/'+key)};
    const enterData=enter&&key&&!input.ticket?{ticket:key}:{};
    const now=clock();
    if(op==='create'){
      await store.expire(now);
      for(let n=0;n<5;n++){
        const room=makeRoom(invite(),input,auth,now,stories);
        if(await store.insert(room))return {...project(room,0,now,stories,agent),...enterData};
      }
      throw new ArenaError(503,'CAPACITY','好多人在开桌，稍等一哈再试。');
    }
    const code=typeof input.code==='string'?input.code.trim().toUpperCase():'';
    insist(CODE.test(code),'CODE','桌号是七位的字母和数字。');
    for(let n=0;n<6;n++){
      const room=await store.get(code);
      insist(room&&room.expires>now,'MISSING','这桌散了，或是桌号打错了。',404);
      const version=room.revision;
      let id=who(room,auth);
      insist(op==='join'||(Number.isInteger(id)&&id>=0),'SEAT','座位凭据对不上，回大厅再进来吧。',403);
      if(id>=0&&advance(room,now)){
        if(!await store.change(room,version))continue;
        if(op==='emote'||op==='leave')continue;
        if(op!=='view'&&op!=='join')throw new ArenaError(409,'STALE','局面变了，先看一眼再出招。');
      }else if(op!=='view'){
        id=editRoom(room,input,auth,now,stories);
        if((room.revision!==version||op==='emote')&&!await store.change(room,version))continue;
        if(op==='leave')return {left:true,code};
        if(op==='emote')return {same:true,revision:room.revision,serverTime:now,due:room.due,emotes:(room.emotes||[]).slice(-6)};
      }
      if(input.revision===room.revision&&op==='view'&&!input.board)
        return {same:true,revision:room.revision,serverTime:now,due:room.due,emotes:(room.emotes||[]).slice(-6)};
      return {...project(room,id,now,stories,agent,input.board===true),...enterData};
    }
    throw new ArenaError(409,'STALE','有人抢到先了，看一哈最新局面。');
  };
}
