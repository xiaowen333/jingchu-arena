// Local human takes, at the same 24 kHz sample rate as personal clips.
// Guess boundaries between independent lines. Do not shorten pauses within one line.
import {MAX_SECONDS,RATE,trimSound} from './recordings.js';

export const MAX_GROUP=5*(MAX_SECONDS+2);
export const MIN_PART=.24;
const FRAME=RATE/100;
const seconds=n=>Math.round(n*1000)/1000;
export async function readTake(file){
  if(!file?.size||file.size>25*1024*1024)throw Error('请选择 25 MB 以内的一题录音。');
  const Decoder=window.OfflineAudioContext||window.webkitOfflineAudioContext;
  let buffer;
  try{buffer=await new Decoder(1,1,RATE).decodeAudioData(await file.arrayBuffer());}
  catch{throw Error('这段音频读不出来。可以试哈 WAV、MP3 或手机录音。');}
  if(buffer.duration>MAX_GROUP+.5)throw Error('一组录音最多 100 秒，请分题录。');
  const result=new Float32Array(buffer.length);
  for(let c=0;c<buffer.numberOfChannels;c++){
    const data=buffer.getChannelData(c);
    for(let i=0;i<data.length;i++)result[i]+=data[i]/buffer.numberOfChannels;
  }
  return result;
}

export function energy(pcm){
  const power=new Float32Array(Math.ceil(pcm.length/FRAME));
  for(let i=0;i<power.length;i++){
    const stop=Math.min(pcm.length,(i+1)*FRAME);
    let sum=0;
    for(let j=i*FRAME;j<stop;j++)sum+=pcm[j]*pcm[j];
    power[i]=Math.sqrt(sum/FRAME);
  }
  return power;
}

// Speech/noise gate from this take, not a fixed pause timer.
// A small smooth of the mask keeps a click from becoming its own line.
function regions(level){
  const sorted=level.slice().sort();
  const high=sorted[Math.floor(.975*sorted.length)]||0;
  if(!Number.isFinite(high)||high<.003)throw Error('冇听清声音，靠近麦克风再试一哈。');
  const gate=Math.max(.0015,Math.min(.17*high,Math.max(high*.042,sorted[Math.floor(.12*level.length)]*2.8)));
  const voiced=new Int32Array(level.length+1);
  for(let i=0;i<level.length;i++)voiced[i+1]=voiced[i]+(level[i]>=gate?1:0);
  const groups=[];
  for(let i=0;i<level.length;i++){
    if(voiced[Math.min(i+5,level.length)]-voiced[Math.max(0,i-4)]<4)continue;
    const end=groups[groups.length-1];
    if(!end||i-end.to>18)groups.push({at:i,to:i+1});
    else end.to=i+1;
  }
  return groups.filter(r=>r.to-r.at>=7);
}
const expectedUnits=s=>Math.max(1,Array.from(s.replace(/[^\u3400-\u9fff0-9]/g,'')).length)+1;
export function markers(pcm,lines){
  if(!lines.length||lines.length>5)throw Error('选一至五句来录。');
  const level=energy(pcm),n=lines.length,t=pcm.length/RATE;
  if(t<n*MIN_PART)throw Error('这段音频太短了，没法分成 '+n+' 句。');
  const parts=regions(level);
  if(!parts.length)throw Error('冇听清人声，再试一哈。');
  if(n===1)return {cuts:[0,t],uncertain:false};
  const gaps=parts.slice(1).map((p,i)=>{
    const start=parts[i].to;
    return {pos:(start+p.at)/200,width:(p.at-start)/100};
  });
  const weights=lines.map(expectedUnits);
  const total=weights.reduce((a,b)=>a+b,0);
  const start=parts[0].at/100,end=parts[parts.length-1].to/100;
  // Optimize the complete sequence, rather than cutting at every breath.
  // Use time within the voiced part, so long lead-in silence doesn't dominate.
  const expected=weights.map(w=>Math.max(.25,(end-start)*w/total));
  const nodes=[{pos:0},...gaps,{pos:t}];
  let paths=[{index:0,score:0,cuts:[0],soft:false}];
  for(let k=0;k<n;k++){
    const next=[];
    for(let j=k===n-1?nodes.length-1:k+1;j<=nodes.length-n+k;j++){
      const {pos,width}=nodes[j];
      let best;
      for(const prev of paths){
        if(j<=prev.index)continue;
        const prevPos=nodes[prev.index].pos;
        if(pos-prevPos<MIN_PART)continue;
        const a=prev.index?prevPos:start,b=k===n-1?end:pos;
        const ratio=Math.max(.01,b-a)/expected[k];
        // Text length is a soft hint. The speaker controls the actual tempo.
        const score=prev.score+Math.log(ratio)**2*.75+
          (width?Math.max(0,.88-width)*2.25:0);
        if(best&&best.score<=score)continue;
        best={index:j,score,cuts:[...prev.cuts,k===n-1?t:seconds(pos)],
          soft:prev.soft||width<.44||ratio<.42||ratio>2.55};
      }
      if(best)next.push(best);
    }
    paths=next;
  }
  if(paths[0])return {cuts:paths[0].cuts,uncertain:paths[0].soft};
  // No defensible silence boundary. Only offer tentative manual markers.
  const cuts=[0];
  let sum=0;
  for(let i=0;i<n-1;i++){
    sum+=weights[i];
    cuts.push(seconds(MIN_PART*(i+1)+(t-n*MIN_PART)*sum/total));
  }
  return {cuts:[...cuts,t],uncertain:true};
}

export function segmentPCM(data,from,to){
  const clip=data.subarray(Math.round(from*RATE),Math.round(to*RATE));
  // Leave ordinary breaths alone. Bound long outside silence, then use
  // the studio's original checks, fades and conservative gain adjustment.
  const rms=energy(clip);
  let peak=0;
  for(const v of rms)peak=Math.max(v,peak);
  const gate=Math.max(.0015,peak*.032);
  let left=0,right=rms.length;
  while(left<right&&rms[left]<gate)left++;
  while(right>left&&rms[right-1]<gate)right--;
  const voiced=clip.subarray(Math.max(0,left-12)*FRAME,(right+16)*FRAME);
  if(!voiced.length)throw Error('没听到这一句，挪一哈分界。');
  return trimSound({length:voiced.length,numberOfChannels:1,getChannelData:()=>voiced});
}
