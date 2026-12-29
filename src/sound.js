// The short Foley clips are embedded in the offline edition.
import {take,lobbyLines} from './quiz-dub.js';
import {spokenQuotes} from './voices-in-quiz.js';
import {RATE} from './recordings.js';
import {DUB_TEXT} from './dialect.js';
import src from '../assets/textures.mp3';
import cuts from '../assets/textures.json';
import scenes from '../assets/scenes.mp3';
import timings from '../assets/scenes.json';
let buffer,loading,epoch=0;
const voices=new Set();
export function unpack(url) {
  const bin=atob(url.slice(url.indexOf(',')+1));
  const out=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)out[i]=bin.charCodeAt(i);
  return out.buffer;
}
function decode(url){
  if(url.startsWith('data:'))return ctx.decodeAudioData(unpack(url));
  return fetch(url).then(r=>{
    if(!r.ok)throw Error('Audio unavailable');
    return r.arrayBuffer();
  }).then(bytes=>ctx.decodeAudioData(bytes));
}
function loadAudio(){
  if(!loading) loading=decode(src).then(b=>buffer=b).catch(()=>null);
  return loading;
}
export function silenceEffects() {
  epoch++;
  for(const v of voices)try{v.stop();}catch{}
  voices.clear();
}
export function playObject(name,{rate=1,level=1,delay=0}={}){
  if(!enabled||!ctx||document.hidden||!cuts[name])return;
  const token=epoch;
  const go=()=>{
    if(!buffer||token!==epoch||!enabled||document.hidden)return;
    const source=ctx.createBufferSource(),amp=ctx.createGain(),[t,d]=cuts[name];
    source.buffer=buffer;
    source.playbackRate.value=rate;
    amp.gain.value=level;
    source.connect(amp).connect(master);
    if(voices.size>=10) {const oldest=voices.values().next().value;oldest.stop();voices.delete(oldest);}
    voices.add(source);
    source.onended=()=>{source.disconnect();amp.disconnect();voices.delete(source);};
    source.start(ctx.currentTime+delay,t,d);
  };
  if(buffer) go(); else loadAudio().then(go);
}
let cueToken=0;
export function clearClue(){
  if(cueToken){clearTimeout(cueToken);cueToken=0;silenceEffects();adjustMix();}
}
export function playClue(sequence,onEnd,onFailure) {
  clearClue();
  if(!enabled||!ctx||ctx.state==='closed')return false;
  silenceEffects();
  const token=epoch;
  const end=()=>{clearClue();onEnd();};
  const fail=()=>{end();onFailure?.();};
  cueToken=setTimeout(fail,9000);
  loadAudio().then(loaded=>{
    if(token!==epoch)return;
    if(!loaded){fail();return;}
    environment.gain.setTargetAtTime(.016,ctx.currentTime,.048);
    let time=0;
    for(const [key,delay,rate,level=1] of sequence){
      playObject(key,{rate,delay:delay+.046,level});
      time=Math.max(time,delay+cuts[key][1]/rate);
    }
    clearTimeout(cueToken);
    cueToken=setTimeout(end,Math.ceil((time+.11)*1000));
  });
  return true;
}
let ctx,master,environment,soundscape,pendingMix,track,desired=-1,ducked=false;
function adjustMix(){
  if(!ctx)return;
  const at=ctx.currentTime;
  master.gain.setTargetAtTime(enabled?(ducked?.24:.62):0,at,.045);
  environment.gain.setTargetAtTime(cueToken?.016:ducked?.051:.188,at,.13);
}
export function duckEffects(on) {
  ducked=on;adjustMix();
}
function transitionScene(){
  if(!ctx)return;
  const id=document.hidden?-1:desired;
  if((track?.id??-1)===id)return;
  if(track){
    const previous=track.source,g=track.gain;
    const now=ctx.currentTime,speed=id<0?.05:.51;
    g.gain.cancelScheduledValues(now);
    g.gain.setTargetAtTime(0,now,speed*.24);
    previous.stop(now+speed);
    track=null;
  }
  if(id===-1)return;
  if(!soundscape){
    if(!pendingMix)pendingMix=decode(scenes).then(b=>{soundscape=b;transitionScene();}).catch(()=>null);
    return;
  }
  const source=ctx.createBufferSource(),gain=ctx.createGain();
  const [begin,duration]=timings[id],now=ctx.currentTime;
  source.buffer=soundscape;source.loop=true;
  source.loopStart=begin;source.loopEnd=begin+duration;
  source.connect(gain).connect(environment);
  gain.gain.setValueAtTime(0,now);
  gain.gain.linearRampToValueAtTime([.71,.61,1,.96][id],now+.59);
  source.onended=()=>{source.disconnect();gain.disconnect();};
  source.start(now,begin);track={id,source,gain};
}
export function ambientScene(index) {
  desired=Number.isInteger(index)&&timings[index]?index:-1;
  transitionScene();
}
let enabled=false;
export function audioEnabled(on) {
  enabled=!!on;
  if(!enabled) silenceEffects();
  adjustMix();
}
export function unlock(voice=false) {
  if(!enabled&&desired<0&&voice!==true) return;
  try {
    if(!ctx) {
      const API=window.AudioContext||window.webkitAudioContext;
      if(!API) return;
      ctx=new API();
      master=ctx.createGain();
      master.connect(ctx.destination);
      environment=ctx.createGain();environment.connect(ctx.destination);
      master.gain.value=enabled?.62:0;environment.gain.value=.188;adjustMix();
      loadAudio();transitionScene();
    }
    if(ctx.state==='suspended') ctx.resume().catch(()=>{});
  } catch { enabled=false; }
}
// Separate from the effects channel, so a player can listen with music
// and game sounds disabled. The caller enforces the global mute switch.
export function playRecording(pcm,volume,onDone) {
  unlock(true);
  if(!ctx||ctx.state==='closed'||document.hidden)return null;
  try{
    const source=ctx.createBufferSource(),gain=ctx.createGain();
    const clip=ctx.createBuffer(1,pcm.length,RATE),audio=clip.getChannelData(0);
    for(let i=0;i<pcm.length;i++)audio[i]=pcm[i]/32768;
    source.buffer=clip;gain.gain.value=volume;
    source.connect(gain).connect(ctx.destination);
    let closed=false;
    const cleanup=()=>{
      if(closed)return;
      closed=true;source.onended=null;source.disconnect();gain.disconnect();
    };
    source.onended=()=>{cleanup();onDone?.();};
    source.start();
    return ()=>{if(!closed){source.stop();cleanup();}};
  }catch{return null;}
}
// esbuild expands this local glob into data URLs inside the single HTML file.
// Decode only what is playing. Keep a small cache so that long tours and
// repeated dice rolls don't leave hundreds of seconds of PCM in memory.
const spokenBuffers=new Map();
const revisions=typeof __QUIZ_REVISIONS__==='undefined'?{}:__QUIZ_REVISIONS__;
function decodeLine(key){
  const parts=take(key);
  if(parts?.shared&&!parts.file)return decodeLine(parts.sourceKey);
  const quote=spokenQuotes[key];
  if(quote)key='excerpt-'+quote.clip;
  if(parts)key=parts.file;
  let ready=spokenBuffers.get(key);
  if(ready)spokenBuffers.delete(key);
  else{
    if(quote)ready=decode(quote.audio);
    else if(parts) {
      const archive=document.getElementById('quiz-audio');
      const data=archive?Promise.resolve().then(()=>unpack(archive.querySelector('[data-cut="'+key+'"]').textContent)):
        fetch('/audio/'+key+'.mp3?v='+revisions[key]).then(res=>{if(!res.ok)throw Error('No recording');return res.arrayBuffer();});
      ready=data.then(raw=>ctx.decodeAudioData(raw));
    }else ready=(Object.hasOwn(lobbyLines,key)?import(`../assets/arena/${key}.mp3`):import(`../assets/wuhan/${key}.mp3`))
      .then(file=>decode(file.default));
    ready.catch(()=>{if(spokenBuffers.get(key)===ready)spokenBuffers.delete(key);});
  }
  spokenBuffers.set(key,ready);
  if(spokenBuffers.size>12)spokenBuffers.delete(spokenBuffers.keys().next().value);
  return ready;
}

// Return a cancellation handle immediately, including during decode or resume.
// The audio clock, not an estimated reading speed, drives the tour captions.
export function playDub(key,volume,onDone,onError,onStart,offset=0) {
  const original=spokenQuotes[key],piece=original||take(key);
  if(!piece&&!Object.hasOwn(lobbyLines,key)&&!Object.hasOwn(DUB_TEXT,key)||document.hidden)return null;
  unlock(true);
  if(!ctx||ctx.state==='closed')return null;
  let source,gain,closed=false,watchdog;
  const close=(abort)=>{
    if(closed)return false;
    closed=true;
    clearTimeout(watchdog);
    if(source){
      source.onended=null;
      if(abort&&gain&&ctx.state==='running'){
        // Release a fraction of a syllable when changing screens mid-word.
        // A very short fade avoids a click without queuing the next line.
        try{
          const t=ctx.currentTime;
          gain.gain.cancelScheduledValues(t);
          gain.gain.setValueAtTime(gain.gain.value,t);
          gain.gain.linearRampToValueAtTime(0,t+.012);
          source.onended=()=>{source.disconnect();gain.disconnect();};
          source.stop(t+.014);
          return true;
        }catch{source.onended=null;}
      }
      if(abort)try{source.stop();}catch{}
      source.disconnect();
    }
    gain?.disconnect();
    return true;
  };
  const fail=()=>{if(close(true))onError?.();};
  watchdog=setTimeout(fail,piece?9500:2500);
  Promise.all([decodeLine(key),ctx.state==='running'?null:ctx.resume()]).then(([clip])=>{
    if(closed)return;
    if(document.hidden||ctx.state!=='running'){fail();return;}
    clearTimeout(watchdog);
    source=ctx.createBufferSource();gain=ctx.createGain();
    source.buffer=clip;gain.gain.value=volume;
    source.connect(gain).connect(ctx.destination);
    source.onended=()=>{if(close(false))onDone?.();};
    const at=ctx.currentTime;
    const from=piece?piece.from:offset>0&&offset<clip.duration?offset:0;
    if(from>0){
      gain.gain.setValueAtTime(0,at);
      gain.gain.linearRampToValueAtTime(volume,at+.009);
    }
    if(original||piece?.shared&&!piece.whole){
      // Preserve the original cadence. Soften only the edges of a partial excerpt.
      if(from===0)gain.gain.setValueAtTime(volume,at);
      gain.gain.setValueAtTime(volume,at+piece.length-.025);
      gain.gain.linearRampToValueAtTime(0,at+piece.length);
    }
    if(piece)source.start(at,from,piece.length);
    else source.start(at,from);
    // Some mobile audio routes can disappear without an ended event. Do
    // not let a lost output device hold a move or a whole tour indefinitely.
    watchdog=setTimeout(()=>{if(close(true))onDone?.();},(piece?.length??clip.duration-from)*1000+1600);
    onStart?.(()=>ctx.currentTime-at+from,piece?.length??clip.duration);
  }).catch(fail);
  return ()=>close(true);
}
function tone(freq,duration,level,start=0,shape='sine',to=0) {
  const t=ctx.currentTime+start, g=ctx.createGain(), o=ctx.createOscillator();
  g.gain.setValueAtTime(.0001,t);
  g.gain.exponentialRampToValueAtTime(level,t+.006);
  g.gain.exponentialRampToValueAtTime(.0001,t+duration);
  o.type=shape;
  o.frequency.setValueAtTime(freq,t);
  if(to) o.frequency.exponentialRampToValueAtTime(to,t+duration*.65);
  o.connect(g).connect(master);
  o.start(t);o.stop(t+duration+.02);
  o.onended=()=>{o.disconnect();g.disconnect();};
}
function chime(score,dt=.09) {
  score.forEach((f,i)=>{
    tone(f,.5,.14,dt*i);
    tone(f*2.006,.21,.026,dt*i,'triangle');
  });
}
// Four small, original instruments. The pattern also lights up on screen
// so the activity is playable when audio is disabled.
export function playNote(place,index) {
  if(!enabled||!ctx||ctx.state!=='running'||document.hidden) return;
  const f=place.voice[index];
  if(buffer&&place.festival===0)return playObject('drum',{rate:f/place.voice[1]});
  if(buffer&&place.festival===2)return playObject('bell',{rate:f/495});
  switch(place.festival) {
    case 0:
      tone(f*1.45,.32,.27,0,'sine',f*.56);
      tone(f*3,.055,.08,0,'triangle',f);
      break;
    case 1:chime([f,f*1.5],.055);break;
    case 2:
      tone(f,1.34,.19);
      tone(f*2.01,.94,.069);
      tone(f*2.68,.5,.036);
      tone(f*4.13,.27,.019);
      break;
    case 3:
      tone(f,.35,.13,0,'triangle');
      tone(f*2,.18,.052,.11);
      tone(145,.21,.085,0,'sine',85);
      break;
  }
}
export function play(name,quiet=false) {
  if(!enabled||!ctx||ctx.state!=='running'||document.hidden) return;
  switch(name) {
    case 'roll':
      for(let i=0;i<6;i++) {
        const f=[840,612,740,590,530,440][i];
        tone(f,.065,quiet?.042:.11,(quiet?.032:.054)*i,'triangle',f*.32);
      }break;
    case 'step':tone(quiet?490:640,.092,quiet?.04:.085,0,'sine',320);break;
    case 'cash':chime([659,880,1318],.075);break;
    case 'expense':tone(391,.26,.09,0,'triangle',292);break;
    case 'win':chime([523,659,784,1046,1174,1318,1568,2093],.105);break;
    case 'turn':chime([659,880],.108);break;
    case 'buy':chime([523,784,1046],.073);break;
    case 'event':chime([784,880,659],.06);break;
    default:tone(720,.077,.065,0,'sine',440);
  }
}
