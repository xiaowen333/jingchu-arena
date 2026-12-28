// Standalone, offline handout for consenting speakers. No network or game state.
import {loadRecordings,RATE} from './recordings.js';
import {mountTakes} from './takes.js';

const panel=document.getElementById('recorder');
const cards=JSON.parse(document.getElementById('prompts').textContent);
const allowed=new Set(cards.flatMap(c=>c.slots.map(s=>s.key)));
let out,playing;
function pause(){
  for(const audio of document.querySelectorAll('audio'))audio.pause();
}
function play(pcm,done){
  pause();
  try{
    const Context=window.AudioContext||window.webkitAudioContext;
    out ||=new Context();
    if(out.state==='suspended')out.resume().catch(()=>{});
    const src=out.createBufferSource(),buf=out.createBuffer(1,pcm.length,RATE);
    const channel=buf.getChannelData(0);
    for(let i=0;i<pcm.length;i++)channel[i]=pcm[i]/32768;
    src.buffer=buf;src.connect(out.destination);
    src.onended=()=>{src.disconnect();playing=null;done();};
    src.start();
    return playing=()=>{src.onended=null;src.stop();src.disconnect();playing=null;};
  }catch{return null;}
}
const examples=document.getElementById('examples');
const clips=[...examples.querySelectorAll('audio')];
for(const audio of clips){
  audio.addEventListener('play',()=>{
    if(!panel.querySelector('[data-phase=idle]')||playing){audio.pause();return;}
    for(const other of clips)if(audio!==other)other.pause();
  });
}
panel.addEventListener('click',pause,true);
examples.addEventListener('toggle',()=>{if(!examples.open)pause();});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
window.addEventListener('pagehide',pause);
loadRecordings(allowed,{handout:true}).then(()=>{
  mountTakes(panel,{cards,play,wanted:Number(location.hash.slice(1))});
  new MutationObserver(()=>{
    if(panel.querySelector('[data-phase=idle]'))examples.hidden=false;
    else {examples.hidden=true;pause();}
  }).observe(panel,{childList:true,subtree:false});
});
