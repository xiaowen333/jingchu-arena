// Recordings are opt-in raw sound clips, played back locally as-is. No cloud
// requests, voice model, transcripts of player audio, or microphone on startup.
const KEY='jingchu.recordings.1';
export const RATE=24000,MAX_SECONDS=18;
const LIMIT=RATE*MAX_SECONDS;
const saved=new Map();
let dbPromise;
// The portable form and the game may be opened on the same origin.
// Neither automatically shares the other's personal voice recordings.
let storageKey=KEY;
function database(){
  return dbPromise ||=new Promise((resolve,reject)=>{
    const request=indexedDB.open(storageKey,1);
    request.onupgradeneeded=()=>request.result.createObjectStore('clips');
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
    request.onblocked=()=>reject(new Error('Storage blocked'));
  });
}
const useful=pcm=>pcm instanceof Int16Array&&pcm.length>=RATE*.19&&pcm.length<=LIMIT;
export async function loadRecordings(allowed,{handout=false}={}){
  if(handout)storageKey=KEY+'.sheet';
  try{
    if(!localStorage.getItem(storageKey))return;
    const db=await database();
    const txn=db.transaction('clips','readonly');
    const req=txn.objectStore('clips').openCursor();
    return await new Promise(resolve=>{
      req.onsuccess=()=>{
        const it=req.result;
        if(!it)return;
        if(allowed.has(it.key)&&useful(it.value))saved.set(it.key,it.value);
        it.continue();
      };
      txn.oncomplete=txn.onabort=()=>resolve();
    });
  }catch{/* All recording features remain optional. */}
}
export function clipCount(){return saved.size;}
export function getClip(id){return saved.get(id);}
export function clipDuration(pcm){return Number((pcm.length/RATE).toFixed(1));}

// Commit the entire import in one transaction. Do not overwrite a persistent
// clip in memory if deleting or replacing it on disk was unsuccessful.
export async function commitClips(changes) {
  const apply=()=>changes.forEach((v,k)=>v?saved.set(k,v):saved.delete(k));
  try{
    const db=await database();
    localStorage.setItem(storageKey,'1');
    const txn=db.transaction('clips','readwrite'),store=txn.objectStore('clips');
    await new Promise((resolve,reject)=>{
      txn.oncomplete=resolve;txn.onabort=reject;
      for(const [id,pcm] of changes)pcm?store.put(pcm,id):store.delete(id);
    });
    apply();changes.forEach((_,k)=>temporary.delete(k));
    if(!saved.size)try{localStorage.removeItem(storageKey);}catch{}
    return 'stored';
  }catch{
    if([...changes.keys()].some(key=>saved.has(key)&&!temporary.has(key)))return 'failed';
    apply();changes.forEach((v,k)=>v?temporary.add(k):temporary.delete(k));
    return 'temporary';
  }
}
const temporary=new Set();
export function trimSound(buffer){
  const len=buffer.length;
  if(len>LIMIT+RATE*.15)throw new Error('这段录音超过 18 秒，请剪短后重试。');
  if(len<RATE*.24)throw new Error('这段录音太短了，请完整读一句。');
  const data=new Float32Array(len);
  for(let j=0;j<buffer.numberOfChannels;j++){
    const channel=buffer.getChannelData(j);
    for(let i=0;i<len;i++)data[i]+=channel[i]/buffer.numberOfChannels;
  }
  // Use 10 ms RMS frames to keep short breaths while ignoring isolated pops.
  const size=RATE/100,frames=[];
  let peak=0,best=0;
  for(let t=0;t<len;t+=size){
    let power=0;
    for(let i=t;i<Math.min(t+size,len);i++){
      const v=data[i];
      peak=Math.max(peak,Math.abs(v));power+=v*v;
    }
    const rms=Math.sqrt(power/size);best=Math.max(best,rms);frames.push(rms);
  }
  const voiced=x=>x>Math.max(.0015,best*.032);
  if(!Number.isFinite(peak)||best<.004||frames.filter(voiced).length<7)throw new Error('没听清声音，请靠近麦克风再试一次。');
  let tail=frames.length;
  while(tail>1&&!voiced(frames[tail-1]))tail--;
  const from=Math.max(0,(frames.findIndex(voiced)-10)*size);
  const to=Math.min(len,(tail+16)*size,from+LIMIT);
  const out=new Int16Array(to-from);
  const gain=32767*Math.min(.89/peak,14);
  for(let i=0;i<out.length;i++){
    out[i]=Math.round(data[i+from]*gain*Math.min(1,i/136,(out.length-i-1)/216));
  }
  if(!useful(out))throw new Error('这段录音太短了，请完整读一句。');
  return out;
}
export async function decodeClip(file){
  if(!file||!file.size||file.size>5*1024*1024)throw new Error('请选择 5 MB 以内的短录音。');
  let rendered;
  try{
    const Reader=window.OfflineAudioContext||window.webkitOfflineAudioContext;
    const context=new Reader(1,1,RATE);
    rendered=await context.decodeAudioData(await file.arrayBuffer());
  }catch{throw new Error('这段音频无法读取。试试短一些的 MP3 或 WAV 文件。');}
  return trimSound(rendered);
}
function to64(pcm){
  const bytes=new Uint8Array(pcm.buffer,pcm.byteOffset,pcm.byteLength);
  const chunks=[];
  for(let i=0;i<bytes.length;i+=8192)chunks.push(String.fromCharCode(...bytes.subarray(i,i+8192)));
  return btoa(chunks.join(''));
}
export function exportPack(allowed){
  const clips=[...saved].filter(([id])=>!allowed||allowed.has(id)).map(([id,pcm])=>[id,to64(pcm)]);
  return new Blob([JSON.stringify({format:KEY,rate:RATE,clips})],{type:'application/json'});
}
export async function importPack(file,allowed){
  const error=new Error('请选择游戏导出的家乡话配音包，原录音没有改变。');
  if(!file||file.size>allowed.size*(LIMIT*8/3+70)+300)throw error;
  let raw;
  try{raw=JSON.parse(await file.text());}catch{throw error;}
  if(raw?.format!==KEY||raw.rate!==RATE||!Array.isArray(raw.clips)||!raw.clips.length||raw.clips.length>allowed.size)throw error;
  const pack=new Map();
  for(const pair of raw.clips){
    if(!Array.isArray(pair)||pair.length!==2)throw error;
    const [id,str]=pair;
    if(!allowed.has(id)||pack.has(id)||typeof str!=='string'||str.length>LIMIT*8/3)throw error;
    let pcm;
    try{
      const bin=atob(str);
      const bytes=new Uint8Array(bin.length);
      for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
      pcm=new Int16Array(bytes.buffer);
    }catch{throw error;}
    if(!useful(pcm))throw error;
    pack.set(id,pcm);
  }
  return pack;
}

