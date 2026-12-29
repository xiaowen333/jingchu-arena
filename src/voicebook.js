// This dialog is the only part of the game with a microphone control.
// Closing it releases the stream and discards unconfirmed takes.
import {icon,sceneIcon,esc} from './art.js';
import {mountTakes} from './takes.js';
import {remainingCards} from './recording-list.js';
import {words} from './voices-in-quiz.js';
import {take,gaps,cardKeys} from './quiz-dub.js';
import {studioGroups as cueGroups,recordingIds as validCues,recordingsReady} from './guide.js';
import {MAX_SECONDS,getClip,clipCount,clipDuration,commitClips,decodeClip,exportPack,importPack} from './recordings.js';
import {playRecording,playDub} from './sound.js';

export const voicebookHTML=()=>['家乡话配音台','<section class="studio" aria-label="本机录音"></section>'];
const release=stream=>stream?.getTracks().forEach(t=>t.stop());
function waveform(pcm){
  // A real (downsampled) peak trace of the staged or saved audio.
  const count=72;
  let graph='';
  for(let i=0;i<count;i++){
    let peak=0;
    for(let x=Math.floor(i*pcm.length/count);x<(i+1)*pcm.length/count;x+=4)peak=Math.max(peak,Math.abs(pcm[x]||0));
    graph+=`<i style="height:${Math.max(6,peak/328)}%"></i>`;
  }
  return `<div class="clip-wave" aria-hidden="true">${graph}</div>`;
}
const action=(name,label,symbol='',cl='')=>`<button class="${cl}" data-voice="${name}">${symbol?icon(symbol):''}${label}</button>`;
function downloadPack(){
  const link=document.createElement('a');
  const url=URL.createObjectURL(exportPack());
  link.download='荆楚大亨-家乡话配音包-'+clipCount()+'句.json';
  link.href=url;document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),7000);
}

export function mountVoicebook(dialog,prefs,wanted){
  const panel=dialog.querySelector('.studio');
  let tab=0,index=0,phase='opening',notice='',pending,stopPlayback,sample=false;
  function goToLine(line){
    if(!Number.isInteger(line)||line<0||line>=cardKeys.length*5)return;
    const slot=line%5,q=Math.floor(line/5);
    tab=slot===4?9:slot>0?8:7;
    index=tab===8?q*3+slot-1:q;
  }
  let leaveTakes;
  function continuous(n){
    stopPreview();phase='group';
    leaveTakes=mountTakes(panel,{
      cards:remainingCards(),wanted:n,muted:prefs.muted,
      play:(pcm,done)=>playRecording(pcm,prefs.volume,done),
      back:current=>{
        leaveTakes();leaveTakes=null;
        const line=gaps().find(k=>Math.floor(k/5)===current-1);
        goToLine(line??(current-1)*5);
        phase='idle';paint();
      }
    });
  }
  goToLine(wanted);
  function cardControls(id,disabled){
    const match=/^card(\d+)_([0-4])$/.exec(id);
    const q=match?Number(match[1]):-1,current=match?5*q+Number(match[2]):-1;
    const missing=gaps();
    const next=missing.find(x=>x>current)??missing[0];
    const buttons=q<0?'':`<section class="record-card">
      ${cardKeys[q].map((key,i)=>{
        const label=['题干','选项一','选项二','选项三','讲解'][i];
        const title=getClip(key)?'自录':words[key]?'原声':take(key)?'内置':'待录';
        return `<button data-voice="jump" data-n="${5*q+i}" ${disabled}
          aria-pressed="${key===id}" title="${label} · ${title}">${label}<small>${title}</small></button>`;
      }).join('')}
    </section>`;
    return buttons+`<section class="record-gaps">
      <span>${q<0?'文化题库':'第 '+(q+1)+' 题'} · ${missing.length?'还差 '+missing.length+' 句':'已经录齐了'}</span>
      ${missing.length?`<button data-voice="jump" data-n="${next}" ${disabled}>下一句待录 ${icon('next')}</button>`:''}
    </section>`;
  }
  let recorder,microphone,epoch=0,timer,closed=false;
  const cue=()=>cueGroups[tab][1][index];
  const recordingAvailable=window.isSecureContext&&navigator.mediaDevices?.getUserMedia&&window.MediaRecorder;
  function stopPreview(){
    stopPlayback?.();stopPlayback=null;sample=false;
  }
  function controls(){
    if(phase==='opening'||phase==='saving'||phase==='decoding')return '<p class="caption">正在读取录音…</p>';
    if(phase==='request')return action('cancel','取消录音','close','btn soft');
    if(phase==='recording')return action('stop','停止录音','stop','btn primary');
    if(phase==='replace'||phase==='remove')return action('cancel','取消','','btn soft')+
      action('commit',phase==='replace'?'确认导入':'确认移除',phase==='replace'?'import':'close','btn primary');
    if(phase==='preview')return action('cancel','放弃','','btn soft')+
      action('commit',getClip(cue().id)?'替换本句':'保存到本机','save','btn primary');
    return (recordingAvailable?action('record','开始录音','mic','btn primary'):'')+action('pick','选取音频','import','btn teal');
  }
  let navKey='';
  function paint(note=''){
    if(closed)return;
    notice=note;
    const list=cueGroups[tab][1],c=cue();
    const busy=phase!=='idle',prior=getClip(c.id),audio=phase==='preview'?pending.get(c.id):prior;
    const disabled=busy?'disabled':'';
    const guide=prefs.muted?'全局已静音。返回打开声音后可以试听。':
      !prefs.personal?'回到向导打开“优先播放家乡话录音”即可在游戏里听到。':
      !prefs.guide?'自动向导已关。打开后会在对应场合播放。':
      tab===2&&prefs.readQuiz?'自动读题时会优先读题，关闭自动读题即可听报站。':
      !recordingAvailable?'当前浏览器不能直接录音，可以选取本机的 MP3 或 WAV。':
      tab===1?'双骰报合计点数。请把点数读得简明、清楚。':'照着读，或用家乡话说。每句最多 18 秒。';
    const builtIn=tab<7||words[c.id]||take(c.id);
    const hasClip=audio&&['idle','preview'].includes(phase);
    let nav=panel.querySelector('.studio-nav'),stage=panel.querySelector('.studio-stage');
    if(!nav||!stage){
      navKey='';
      panel.innerHTML='<div class="studio-nav"></div><div class="studio-stage"></div>';
      nav=panel.querySelector('.studio-nav');
      stage=panel.querySelector('.studio-stage');
    }
    const nextNav=tab+':'+clipCount()+':'+(busy?1:0);
    if(navKey!==nextNav){
      navKey=nextNav;
      nav.innerHTML=`<div class="studio-tabs" role="group" aria-label="台词类别">
        ${cueGroups.map(([label,items],i)=>`<button data-voice="tab" data-n="${i}" aria-pressed="${i===tab}" ${disabled}>${label}<small>${items.filter(v=>getClip(v.id)).length}/${items.length}</small></button>`).join('')}
        </div>
        <div class="cue-nav">
          <button data-voice="prev" aria-label="上一句" ${disabled}>${icon('back')}</button>
          <select aria-label="选择台词" data-line ${disabled}>${list.map((v,i)=>`<option value="${i}" ${index===i?'selected':''}>${getClip(v.id)?'✓ ':''}${String(i+1).padStart(2,'0')}　${esc(v.name)}</option>`).join('')}</select>
          <button data-voice="next" aria-label="下一句" ${disabled}>${icon('next')}</button>
        </div>`;
    }else{
      const select=nav.querySelector('[data-line]');
      if(select&&Number(select.value)!==index)select.value=String(index);
    }
    stage.innerHTML=`<div class="cue-script">
        <div>${c.place?sceneIcon(c.place):icon(tab===1?'die':'mic')}${builtIn?`<button data-voice="sample" aria-pressed="${!!(sample&&stopPlayback)}" ${busy||prefs.muted?'disabled':''}>${icon(sample?'stop':'volume')}${sample?'停止':words[c.id]?'听街坊原声':'听内置配音'}</button>`:'<small>等你来配音</small>'}<small>${index+1} / ${list.length}</small></div>
        <p>“${esc(c.text)}”</p>
        ${cardControls(c.id,disabled)}
      </div>
      ${hasClip?`<div class="clip-inspect">
        <span>${phase==='preview'?'新录音':'已保存'} · ${clipDuration(audio)} 秒</span>${waveform(audio)}
        <button data-voice="play" aria-pressed="${!!stopPlayback&&!sample}">${icon(stopPlayback&&!sample?'stop':'volume')}${stopPlayback&&!sample?'停止':'试听'}</button>
        ${phase==='idle'?action('remove','移除'):''}</div>`:''}
      <p class="studio-status" role="status" data-phase="${phase}">${esc(notice||guide)}</p>
      <div class="actions studio-actions">${controls()}</div>
      <input type="file" data-audio accept="audio/*,.wav,.mp3,.m4a,.ogg,.webm" hidden>
      <input type="file" data-pack accept=".json,application/json" hidden>
      ${remainingCards().length?`<button class="record-by-question" data-voice="group" ${disabled}>${icon('mic')}<b>按题连录</b><span>一句接一句，录完再听</span>${icon('next')}</button>`:''}
      <div class="pack-controls">
        <b>配音包 · ${clipCount()} 句</b>
        <button data-voice="import" ${disabled}>${icon('import')}导入</button>
        <button data-voice="export" ${busy||!clipCount()?'disabled':''}>${icon('download')}导出</button>
      </div>
      <p class="studio-privacy">点“开始录音”才会请求麦克风。确认保存后，录音只留在本机浏览器，不会上传。导出的配音包含原声，请只分享获准使用的录音。</p>`;
  }
  function cancel(text=''){
    ++epoch;clearInterval(timer);stopPreview();
    if(recorder?.state==='recording')try{recorder.stop();}catch{}
    release(microphone);recorder=null;microphone=null;
    phase='idle';pending=null;paint(text);
  }
  async function inspect(file,pack=false){
    if(!file)return;
    stopPreview();const mark=++epoch;
    phase='decoding';paint();
    try{
      const clips=pack?await importPack(file,validCues):new Map([[cue().id,await decodeClip(file)]]);
      if(mark!==epoch||closed)return;
      pending=clips;
      if(pack){
        phase='replace';
        const replace=[...pending.keys()].filter(k=>getClip(k)).length;
        paint('导入 '+pending.size+' 句，其中 '+replace+' 句会替换本机录音。只导入你信任的配音包。');
      }else{
        phase='preview';
        paint(prefs.muted?'全局已静音。确认保存后可回到向导打开声音。':'先试听，满意后保存。未保存的录音在退出时丢弃。');
      }
    }catch(e){if(mark===epoch&&!closed)cancel(e.message);}
  }
  async function capture(){
    if(!recordingAvailable)return;
    stopPreview();const mark=++epoch;
    phase='request';paint('等待麦克风许可，也可以取消后选取文件。');
    try{
      const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false});
      if(mark!==epoch||closed||document.hidden){release(stream);return;}
      microphone=stream;
      const rec=recorder=new MediaRecorder(stream);
      const parts=[];
      rec.ondataavailable=e=>{if(e.data.size)parts.push(e.data);};
      rec.onerror=()=>{if(mark===epoch)cancel('这次录音没能完成，请重新录制或选取音频。');};
      rec.onstop=()=>{
        release(stream);
        if(mark!==epoch||closed)return;
        clearInterval(timer);
        microphone=null;recorder=null;
        inspect(new Blob(parts,{type:rec.mimeType}));
      };
      rec.start();
      phase='recording';paint('● 正在录音　0.0 / '+MAX_SECONDS+' 秒');
      const started=performance.now();
      timer=setInterval(()=>{
        const elapsed=(performance.now()-started)/1000;
        if(elapsed>=MAX_SECONDS-.09)return finish();
        const target=panel.querySelector('.studio-status');
        if(target)target.textContent='● 正在录音　'+elapsed.toFixed(1)+' / '+MAX_SECONDS+' 秒';
      },100);
    }catch(e){
      if(mark===epoch&&!closed)cancel(e.name==='NotAllowedError'?'麦克风未获许可，可以选取本机的短录音。':'当前无法开启麦克风，请选取一段现成的录音。');
    }
  }
  function finish(){
    clearInterval(timer);
    if(recorder?.state==='recording'){
      try{recorder.stop();release(microphone);phase='decoding';paint();}
      catch{cancel('本次录音未能完成。');}
    }
  }
  async function commit(){
    if(!pending)return;
    const undo=phase==='remove',pack=phase==='replace',count=pending.size;
    stopPreview();phase='saving';paint('正在保存…');
    const result=await commitClips(pending);
    navKey='';
    if(!closed)cancel(result==='failed'?'浏览器存储不可用，原录音没有改变。':
      undo?'已移除本句录音。':result==='temporary'?'浏览器未开放存储，本次有效。可导出配音包备用。':
      pack?'已导入 '+count+' 句家乡话。':'已保存。点右箭头，继续录下一句。');
  }
  function preview(builtin=false){
    if(stopPlayback){const same=builtin===sample;stopPreview();if(same)return paint(notice);}
    if(prefs.muted)return paint('全局已静音，返回向导打开声音后可以试听。');
    const audio=pending?.get(cue().id)||getClip(cue().id);
    if(!audio&&!builtin)return;
    sample=builtin;
    const done=()=>{sample=false;stopPlayback=null;paint(notice);};
    const fail=()=>{sample=false;stopPlayback=null;paint('当前浏览器不能播放这段配音。');};
    stopPlayback=builtin?playDub(words[cue().id]?.key||cue().id,prefs.volume,done,fail):playRecording(audio,prefs.volume,done);
    if(!stopPlayback)sample=false;
    paint(stopPlayback?notice:'当前不能播放，请在支持音频的浏览器中打开。');
  }
  function click(event){
    const btn=event.target.closest('[data-voice]');
    if(!btn||btn.disabled)return;
    const name=btn.dataset.voice;
    if(name==='play')return preview();
    if(name==='sample'&&phase==='idle')return preview(true);
    if(name==='cancel')return cancel();
    if(name==='stop')return finish();
    if(name==='commit')return commit();
    if(phase!=='idle')return;
    if(stopPlayback){stopPreview();paint();}
    const n=cueGroups[tab][1].length;
    switch(name){
      case 'tab':tab=Number(btn.dataset.n);index=0;paint();break;
      case 'group':{
        const key=/^card(\d+)_/.exec(cue().id);
        continuous(key?Number(key[1])+1:undefined);
        break;
      }
      case 'jump':goToLine(Number(btn.dataset.n));paint();break;
      case 'prev':case 'next':index=(index+n+(name==='next'?1:-1))%n;paint();break;
      case 'pick':panel.querySelector('[data-audio]').click();break;
      case 'record':capture();break;
      case 'remove':phase='remove';pending=new Map([[cue().id,null]]);paint('从本机移除“'+cue().name+'”的录音？');break;
      case 'import':panel.querySelector('[data-pack]').click();break;
      case 'export':downloadPack();paint('配音包已生成，文件中包含你的录音。');break;
    }
  }
  function select(event){
    if(phase!=='idle')return;
    const input=event.target;
    if(input.hasAttribute('data-line')){stopPreview();index=Number(input.value);paint();panel.querySelector('[data-line]').focus({preventScroll:true});}
    if(input.files?.length)inspect(input.files[0],input.hasAttribute('data-pack'));
  }
  function hidden(event){
    if(!document.hidden&&event.type!=='pagehide')return;
    if(['request','recording'].includes(phase))cancel('页面已离开，录音已停止。');
    else if(stopPlayback){stopPreview();paint(notice);}
  }
  panel.addEventListener('click',click);
  panel.addEventListener('change',select);
  document.addEventListener('visibilitychange',hidden);
  window.addEventListener('pagehide',hidden);
  paint();
  recordingsReady.then(()=>{
    if(closed)return;
    if(wanted?.session&&remainingCards().length)continuous(wanted.session);
    else{phase='idle';paint();}
  });
  return ()=>{
    closed=true;leaveTakes?.();cancel();
    panel.removeEventListener('click',click);
    panel.removeEventListener('change',select);
    document.removeEventListener('visibilitychange',hidden);
    window.removeEventListener('pagehide',hidden);
  };
}

