import {getClip,commitClips,exportPack,clipDuration} from './recordings.js';
import {readTake,markers,segmentPCM,MAX_GROUP,MIN_PART,energy} from './take-audio.js';

const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const long=v=>v.index===0||v.index===4;
const sayTime=t=>t.toFixed(2)+' 秒';
const stopTracks=stream=>stream?.getTracks().forEach(t=>t.stop());
function bars(samples){
  const levels=energy(samples);
  let max=.001;
  for(const level of levels)max=Math.max(max,level);
  return Array.from({length:96},(_,i)=>{
    const a=Math.floor(i*levels.length/96),b=Math.ceil((i+1)*levels.length/96);
    let height=0;
    for(let k=a;k<b;k++)height=Math.max(height,levels[k]);
    return `<i style="height:${Math.max(6,Math.round(height/max*100))}%"></i>`;
  }).join('');
}

export function mountTakes(panel,{cards,wanted,play,muted=false,back}){
  if(!cards.length)throw Error('没有待录的题目');
  let phase='idle',closed=false,epoch=0,onlyLong=false,active=null,selected=new Set();
  let take=null,reader=null,stream=null,timer=null,playing=null,notice='',noticeError=false;
  const ids=cards.flatMap(c=>c.slots.map(v=>v.key));
  const slots=c=>c.slots.filter(v=>!onlyLong||long(v));
  const missing=c=>slots(c).filter(v=>!getClip(v.key));
  const filtered=()=>cards.filter(c=>slots(c).length);
  const picked=()=>slots(active).filter(v=>selected.has(v.key));
  const pendingCount=()=>filtered().reduce((num,c)=>num+missing(c).length,0);
  const canRecord=!!(window.isSecureContext&&navigator.mediaDevices?.getUserMedia&&window.MediaRecorder);
  const jump=(c)=>{
    active=c;
    selected=new Set(missing(c).map(v=>v.key));
  };
  function next(){
    const visible=filtered(),pos=visible.indexOf(active);
    const after=visible.slice(pos+1).concat(visible.slice(0,pos+1));
    return after.find(c=>missing(c).length);
  }
  jump(cards.find(c=>c.n===wanted)||next()||cards[0]);
  function hint(text,error=false){
    notice=text;noticeError=error;
    const box=panel.querySelector('.tk-status');
    if(box){box.textContent=text;box.classList.toggle('warning',error);}
  }
  function pause(){
    if(!playing)return;
    const {stop,button}=playing;
    playing=null;
    stop?.();
    button.textContent=button.dataset.original;
    button.setAttribute('aria-pressed','false');
  }
  function release(){
    clearInterval(timer);
    if(reader?.state==='recording')try{reader.stop();}catch{}
    stopTracks(stream);reader=null;stream=null;
  }
  function reset(text='',error=false){
    ++epoch;pause();release();
    take=null;phase='idle';hint(text,error);paint();
  }
  const action=(id,label,disabled=false,style='')=>`<button type="button" class="${style}" data-take="${id}" ${disabled?'disabled':''}>${label}</button>`;
  function mark(text='',error=false){
    hint(text,error);paint();
  }
  function header(){
    const remaining=pendingCount(),count=ids.filter(id=>getClip(id)).length;
    const tally=onlyLong?'题干与讲解':'全部待录';
    return `<div class="tk-top">
      <div><b>${tally}</b><span>还差 ${remaining} 句</span></div>
      ${back?action('back','逐句录音'):''}
      ${action('pack','导出 '+count+' 句',!count)}
    </div>
    <div class="tk-tabs" role="group" aria-label="选择连录内容">
      <button data-take="all" aria-pressed="${!onlyLong}">按题补录</button><button data-take="long" aria-pressed="${onlyLong}">只录题干和讲解</button>
    </div>
    <div class="tk-picker"><select aria-label="选一道题来录" data-take-card>
      ${filtered().map(c=>`<option value="${c.n}" ${active===c?'selected':''}>${missing(c).length?'余 '+missing(c).length+' 句':'✓ 已录'}　${c.n}　${esc(c.title)}</option>`).join('')}
    </select>${action('next','下一题',!remaining||next()===active)}</div>`;
  }
  function lineSheet(){
    if(phase==='idle'){
      return slots(active).map(v=>{
        const saved=getClip(v.key);
        const picked=selected.has(v.key);
        const sample=saved?`<button type="button" data-take="replay" data-n="${v.index}" aria-label="试听第 ${active.n} 题${v.label}录音" ${muted?'disabled':''}>试听</button>`:'';
        const content=`<span class="tk-name">${esc(v.label)}</span><strong>${esc(v.text)}</strong>`;
        return saved?`<div class="tk-row stored stored-take"><label><input type="checkbox" data-retake data-slot="${v.key}" ${picked?'checked':''} aria-label="重录${esc(v.label)}"><span>重录</span></label><div>${content}</div>${sample}</div>`:
          `<label class="tk-row"><input type="checkbox" data-slot="${v.key}" ${picked?'checked':''}>${content}</label>`;
      }).join('');
    }
    return picked().map(v=>`<div class="tk-row reading"><span class="tk-name">${esc(v.label)}</span><strong>${esc(v.text)}</strong></div>`).join('');
  }
  function buttonStrip(){
    if(phase==='review'){
      const ready=take.rows.every((_,i)=>take.clips[i]&&take.heard.has(i));
      const title=take.prior.size?'保存并替换 '+take.prior.size+' 句':'确认保存 '+take.rows.length+' 句';
      return `${action('discard','放弃本次')}${action('save',title,!ready,'tk-main')}`;
    }
    if(phase==='idle'){
      const num=picked().length;
      return (canRecord?action('start','开始录 '+num+' 句',!num,'tk-main'):'')+
        action('pick','选本机录音',!num,canRecord?'':'tk-main');
    }
    if(phase==='save')return action('wait','正在本机保存…',true);
    return action('abort','取消')+(phase==='record'?action('end','读完了',false, 'tk-live'):'');
  }
  function review(){
    const {data,cuts,rows}=take,total=cuts[cuts.length-1];
    return `<div class="tk-envelope" aria-hidden="true">${bars(data)}${cuts.slice(1,-1).map((v,i)=>`<b data-line-mark="${i}" style="left:${v/total*100}%"></b>`).join('')}</div>
    ${rows.map((v,i)=>`<div class="tk-row stored check">
      <span class="tk-name">${esc(v.label)}${take.prior.has(v.key)?'<br>将替换':''}</span><div><strong>${esc(v.text)}</strong><small data-length="${i}"></small></div>
      <button type="button" data-take="listen" data-n="${i}" aria-label="试听第 ${active.n} 题${esc(v.label)}" aria-pressed="false">试听</button>
    </div>
    ${i<rows.length-1?`<label class="tk-edge"><span>分界 ${i+1}</span><input type="range" data-split="${i}" aria-label="${v.label}结束位置" step=".01"><output>${sayTime(cuts[i+1])}</output></label>`:''}`).join('')}`;
  }
  function paint(){
    if(closed)return;
    const idle=phase==='idle',checking=phase==='review';
    const rows=idle?slots(active):checking?take.rows:picked();
    const hasTitle=rows.some(v=>v.index===0);
    const replace=checking&&take.prior.size?`会替换 ${take.prior.size} 句自录。放弃本次可保留旧录音。`:'';
    const tips=idle?'给熟人讲个事，语速放自然。选项不用念序号，句子之间停一秒，长句中间照常换气。':
      checking?'每句都试听一遍。拖动分界能微调前后两句，调完请重新听这两句。':'把下面几句顺着读完。每句之间，停一秒。';
    panel.innerHTML=`<section class="tk" data-phase="${phase}">
      ${idle?header():''}
      <div class="tk-prompt"><b>第 ${active.n} 题</b><small>${checking?'对一哈录音':phase==='record'?'正在录音':'按顺序读'}</small>
      ${hasTitle?'':`<p>${esc(active.title)}</p>`}</div>
      <p class="tk-tip">${tips}${replace?`<b>${replace}</b>`:''}</p>
      <div class="tk-lines">${checking?review():lineSheet()}</div>
      <div class="tk-foot"><p class="tk-status ${noticeError?'warning':''}" role="status">${esc(notice)}</p>
        <div class="tk-actions">${buttonStrip()}</div></div>
      ${idle?`<input type="file" data-take-file accept="audio/*,.wav,.mp3,.m4a,.ogg,.webm" hidden>
        <p class="tk-privacy">${canRecord?'点开始录音才使用麦克风。':'这里不能开麦，可以选已有录音。'}请只用获准的本人原声。录音只存在这台设备上，不会上传。每句最多 18 秒。</p>`:''}
    </section>`;
    if(checking){
      for(let i=0;i<rows.length;i++)extract(i);
      limits();
    }else if(idle)updateCount();
  }
  function updateCount(){
    const n=picked().length,replace=picked().filter(v=>getClip(v.key)).length,start=panel.querySelector('[data-take=start]');
    if(start){start.textContent='开始录 '+n+' 句';start.disabled=!n||muted;}
    panel.querySelector('[data-take=pick]').disabled=!n||muted;
    if(muted)hint('先回游戏打开声音，方便确认每一句。');
    else if(replace)hint('共 '+n+' 句，含 '+replace+' 句重录。保存之前可放弃。',true);
    else if(!notice)hint(n?'这次录 '+n+' 句，按勾选顺序来。':
      missing(active).length?'请勾选要录的句子。':pendingCount()?'这题录好了，可以去下一题。':'这一组已经录齐。可以导出配音包。');
  }
  function extract(i){
    const {data,cuts,clips,heard}=take;
    const note=panel.querySelector('[data-length="'+i+'"]');
    const btn=panel.querySelector('[data-take="listen"][data-n="'+i+'"]');
    try{
      clips[i]=segmentPCM(data,cuts[i],cuts[i+1]);
      note.textContent=(heard.has(i)?'听过 · ':'')+clipDuration(clips[i])+' 秒';
      note.classList.remove('warning');
      btn.textContent=heard.has(i)?'重听':'试听';
      btn.disabled=muted;
    }catch(e){
      clips[i]=null;heard.delete(i);
      note.textContent=e.message;btn.disabled=true;
      note.classList.add('warning');
    }
    panel.querySelector('[data-take="save"]').disabled=clips.some(v=>!v)||heard.size!==take.rows.length;
  }
  function limits(){
    const cuts=take.cuts;
    panel.querySelectorAll('[data-split]').forEach((slider,i)=>{
      slider.min=(Math.ceil(100*(cuts[i]+MIN_PART))*.01).toFixed(2);
      slider.max=(Math.floor(100*(cuts[i+2]-MIN_PART))*.01).toFixed(2);
      slider.value=cuts[i+1];
      slider.nextElementSibling.textContent=sayTime(cuts[i+1]);
      slider.setAttribute('aria-valuetext',sayTime(cuts[i+1]));
      panel.querySelector('[data-line-mark="'+i+'"]').style.left=cuts[i+1]/cuts[cuts.length-1]*100+'%';
    });
  }
  function listen(pcm,button,index){
    const same=playing?.button===button;
    pause();
    if(!pcm||same||muted)return;
    const current={button};
    button.dataset.original=button.textContent;
    const done=()=>{
      if(playing!==current||closed)return;
      playing=null;
      button.setAttribute('aria-pressed','false');
      button.textContent=button.dataset.original;
      if(phase==='review'&&take){
        take.heard.add(index);
        extract(index);
        const remaining=take.rows.length-take.heard.size;
        hint(remaining?'还有 '+remaining+' 句要听。':'已逐句试听。核对无误再保存。');
      }
    };
    current.stop=play(pcm,done);
    if(!current.stop)return hint('暂时放不出声音，请检查设备的声音设置。',true);
    playing=current;
    button.textContent='停止';button.setAttribute('aria-pressed','true');
  }
  async function inspect(file){
    pause();
    const token=++epoch,rows=picked();
    phase='decoding';mark('正在本机读取录音…');
    try{
      const data=await readTake(file);
      if(closed||token!==epoch)return;
      const {cuts,uncertain}=markers(data,rows.map(v=>v.text));
      const prior=new Map(rows.filter(v=>getClip(v.key)).map(v=>[v.key,getClip(v.key)]));
      take={data,rows,cuts,prior,clips:Array(rows.length).fill(null),heard:new Set()};
      phase='review';
      mark(uncertain?'有些停顿不明显，请拖动分界并逐句核对。':'请对照文字逐句试听。',uncertain);
    }catch(e){if(!closed&&token===epoch)reset(e.message,true);}
  }
  async function record(){
    if(!canRecord||!picked().length||muted)return;
    pause();
    const token=++epoch;
    phase='asking';mark('等待麦克风许可。');
    try{
      const opened=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false});
      if(closed||document.hidden||epoch!==token){stopTracks(opened);return;}
      stream=opened;
      const record=reader=new MediaRecorder(opened),buffers=[];
      record.ondataavailable=e=>{if(e.data.size)buffers.push(e.data);};
      record.onerror=()=>{if(!closed&&token===epoch)reset('录音中断了，本机保存的内容没有改变。',true);};
      record.onstop=()=>{
        stopTracks(opened);
        if(closed||token!==epoch)return;
        clearInterval(timer);
        reader=null;stream=null;
        inspect(new Blob(buffers,{type:record.mimeType}));
      };
      record.start();
      const start=performance.now();
      phase='record';mark('● 正在录音　0 秒');
      timer=setInterval(()=>{
        const elapsed=(performance.now()-start)/1000;
        if(elapsed>=MAX_GROUP-.15)return finish();
        hint('● 正在录音　'+elapsed.toFixed(1)+' / '+MAX_GROUP+' 秒');
      },180);
    }catch{
      if(!closed&&token===epoch)reset('麦克风没有打开，可以改用本机录音。',true);
    }
  }
  function finish(){
    if(phase!=='record')return;
    clearInterval(timer);phase='closing';mark('正在整理录音…');
    try{reader.stop();stopTracks(stream);}catch{reset('录音中断了，请再试一哈。',true);}
  }
  async function save(){
    if(!take||phase!=='review'||take.heard.size!==take.rows.length||take.clips.some(v=>!v))return;
    pause();
    const changes=new Map(take.rows.map((v,i)=>[v.key,take.clips[i]]));
    if([...changes.keys()].some(id=>getClip(id)!==take.prior.get(id)))return reset('已有录音变化，请先核对，不会覆盖。',true);
    const previous=active.n;
    phase='save';mark('正在保存到本机…');
    const status=await commitClips(changes);
    if(closed)return;
    if(status==='failed'){
      phase='review';mark('保存未完成，试听还在，可再次确认。',true);return;
    }
    jump(missing(active).length?active:next()||active);
    const progress='第 '+previous+' 题已保存 '+changes.size+' 句。';
    reset(status==='temporary'?'浏览器未开放存储，本次有效，请离开前导出。':progress+
      (pendingCount()?'还有 '+pendingCount()+' 句。':'这组录完了，记得导出。'));
  }
  function pack(){
    const done=ids.filter(id=>getClip(id));
    if(!done.length)return;
    const link=document.createElement('a'),url=URL.createObjectURL(exportPack(new Set(done)));
    link.href=url;
    link.download='荆楚大亨-街坊补录-'+done.length+'句.json';
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),6000);
    hint('配音包已导出，在游戏「家乡话配音台」点导入即可。');
  }
  function click(event){
    const btn=event.target.closest('[data-take]');
    if(!btn||btn.disabled||closed)return;
    const action=btn.dataset.take;
    if(action==='listen'&&phase==='review'){
      const i=Number(btn.dataset.n);
      return listen(take.clips[i],btn,i);
    }
    if(action==='end')return finish();
    if(action==='save')return save();
    if(action==='abort'||action==='discard'){
      for(const id of selected)if(getClip(id))selected.delete(id);
      return reset('这次录音没有保存。');
    }
    if(phase!=='idle')return;
    if(action==='replay'){
      const v=active.slots.find(s=>s.index===Number(btn.dataset.n));
      return listen(getClip(v.key),btn);
    }
    pause();
    if(action==='back')return back?.(active.n);
    if(action==='pack')return pack();
    if(action==='start')return record();
    if(action==='pick')return panel.querySelector('[data-take-file]').click();
    if(action==='next'){jump(next()||active);return mark();}
    if(action==='long'||action==='all'){
      onlyLong=action==='long';
      jump(slots(active).length?active:next()||filtered()[0]);
      mark();
    }
  }
  function input(e){
    if(phase!=='review'||!e.target.hasAttribute('data-split'))return;
    pause();
    const i=Number(e.target.dataset.split);
    take.cuts[i+1]=Number(e.target.value);
    for(const k of [i,i+1]){take.heard.delete(k);extract(k);}
    limits();
    hint('分界已调整，请重新听相邻两句。');
  }
  function change(e){
    if(phase!=='idle')return;
    const el=e.target;
    if(el.hasAttribute('data-slot')){
      pause();
      if(el.checked)selected.add(el.dataset.slot);else selected.delete(el.dataset.slot);
      hint('');updateCount();
    }else if(el.hasAttribute('data-take-card')){
      pause();jump(cards.find(c=>c.n===Number(el.value)));mark();
    }else if(el.hasAttribute('data-take-file')&&el.files?.length)inspect(el.files[0]);
  }
  function hide(e){
    if(e.type!=='pagehide'&&!document.hidden)return;
    pause();
    if(['record','asking','closing'].includes(phase))reset('页面已离开，麦克风已关闭。本次录音没有保存。');
  }
  panel.addEventListener('click',click);
  panel.addEventListener('input',input);
  panel.addEventListener('change',change);
  document.addEventListener('visibilitychange',hide);
  window.addEventListener('pagehide',hide);
  paint();
  return ()=>{
    ++epoch;closed=true;pause();release();take=null;
    panel.removeEventListener('click',click);
    panel.removeEventListener('input',input);
    panel.removeEventListener('change',change);
    document.removeEventListener('visibilitychange',hide);
    window.removeEventListener('pagehide',hide);
  };
}
