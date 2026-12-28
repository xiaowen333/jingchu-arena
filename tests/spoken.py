"""Identify the real inline MP3 passed to each Web Audio source.
No app hooks or user-facing test switches are required. The identifiers
are checksums of the exact encoded data, not estimates from durations.
"""
from pathlib import Path
import json

def tag(b):
    code=2166136261
    for n in b:code=((code^n)*16777619)&0xffffffff
    return str(code)

def spy():
    folder=Path(__file__).resolve().parents[1]/'assets'/'wuhan'
    tracks={tag(f.read_bytes()):f.stem for f in folder.glob('*.mp3')}
    assert len(tracks)==107
    for source in ('arena','quiz'):
        tracks.update({tag(f.read_bytes()):f.stem for f in (folder.parent/source).glob('*.mp3')})
    for source in ('long','voices'):
        group=folder.parents[1]/'study'/'phonemica'/source
        tracks.update({tag(f.read_bytes()):'native-'+f.stem for f in group.glob('*.mp3')})
    return r"""
    (()=>{
     const labels=__TRACKS__,decoded=new WeakMap();
     const Context=window.AudioContext||window.webkitAudioContext;
     const load=Context.prototype.decodeAudioData, play=AudioBufferSourceNode.prototype.start;
     const close=AudioBufferSourceNode.prototype.stop;
     const log=window.dubEvents=[],live=new Set();
     window.peakSpeakers=0;
     const count=()=>window.peakSpeakers=Math.max(live.size,window.peakSpeakers);
     const fired=new WeakMap();
     Context.prototype.decodeAudioData=function(input,...rest){
       let code=2166136261;
       if(input.byteLength<320000)for(const b of new Uint8Array(input))code=Math.imul(code^b,16777619);
       const id=labels[code>>>0];
       if(id&&window.failSpeech)return Promise.reject(Error("Unavailable decoder"));
       return load.call(this,input,...rest).then(async clip=>{
         if(id){
            if(window.delayed)await new Promise(r=>setTimeout(r,window.delayed));
            decoded.set(clip,id);
         }
         return clip;
       });
     };
     AudioBufferSourceNode.prototype.start=function(...args){
       const id=decoded.get(this.buffer);
       if(id){
         const data=this.buffer.getChannelData(0);
         let peak=0,sum=0;
         for(let i=0;i<data.length;i++){const x=data[i];peak=Math.max(peak,Math.abs(x));sum+=x*x}
         const hit={id,peak,power:sum/data.length,duration:this.buffer.duration,
           t:this.context.currentTime,offset:args[1]||0,length:args[2],slot:Array.from(document.querySelectorAll('#modal .answer-option')).findIndex(b=>b.classList.contains('reading-now'))};
         log.push(hit);live.add(hit);count();fired.set(this,hit);
         this.addEventListener('ended',()=>{
           hit.until=this.context.currentTime;
           live.delete(hit);
         });
       }
       return play.apply(this,args);
     };
     AudioBufferSourceNode.prototype.stop=function(...a){
       const hit=fired.get(this);
       if(hit){hit.aborted=true;live.delete(hit)}
       return close.apply(this,a);
     };
    })()
    """.replace('__TRACKS__',json.dumps(tracks))

