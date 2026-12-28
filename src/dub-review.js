// This review page includes the answer key. It runs separately from the game.
const {cards,files}=JSON.parse(document.getElementById('data').textContent);
const stage=document.getElementById('stage');
const $=sel=>stage.querySelector(sel);
const esc=x=>String(x).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const order=[239,134,226,228,231,240,105,253];
const byId=n=>cards.find(c=>c.n===n);
const native=cards.filter(c=>c.quote);
const tabs=[
  ['有原声',[...order.map(byId).filter(c=>c?.quote),...native.filter(c=>!order.includes(c.n))]],
  ['补选项',cards.filter(c=>c.got)],['全部',cards]
];
const requested=byId(Number(location.hash.slice(1)));
let card=requested||tabs[0][1][0],tab=tabs.findIndex(([,rows])=>rows.includes(card));
let ctx,active=null;
const decoded=new Map(),clips=[];
const playIcon='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 2Q3 1 4 1.5L14 7.3Q15 8 14 8.7L4 14.5Q3 15 3 14Z"/></svg>';
const stopIcon='<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="2" width="12" height="12" rx="2"/></svg>';
function control(take,label,aria,mode){
  const i=clips.push(take)-1;
  return `<button type="button" class="play ${mode}" data-id="${i}" data-label="${esc(label)}" aria-label="听${esc(aria)}" title="${esc(aria)}" aria-pressed="false">${playIcon}<span>${esc(label)}</span></button>`;
}
function finish(){
  const now=active;
  if(!now)return;
  active=null;
  now.volume?.disconnect();
  cancelAnimationFrame(now.frame);
  if(now.src){
    now.src.onended=null;
    try{now.src.stop();}catch{}
    now.src.disconnect();
  }
  now.btn.setAttribute('aria-pressed','false');
  now.btn.innerHTML=playIcon+'<span>'+esc(now.btn.dataset.label)+'</span>';
  if(now.track)now.track.style.transform='scaleX(0)';
}
async function play(btn){
  const same=active?.btn===btn;
  finish();
  $('#error').textContent='';
  if(same)return;
  const clip=clips[Number(btn.dataset.id)];
  const item=active={btn,track:btn.closest('article')?.querySelector('.track b')};
  btn.setAttribute('aria-pressed','true');
  btn.innerHTML=stopIcon+'<span>停止</span>';
  try{
    ctx ||=new (window.AudioContext||window.webkitAudioContext)();
    if(ctx.state!=='running')await ctx.resume();
    if(active!==item)return;
    if(!decoded.has(clip.file)){
      const bytes=Uint8Array.from(atob(files[clip.file]),c=>c.charCodeAt(0));
      decoded.set(clip.file,ctx.decodeAudioData(bytes.buffer));
      if(decoded.size>5)decoded.delete(decoded.keys().next().value);
    }
    const audio=await decoded.get(clip.file);
    if(active!==item)return;
    if(clip.from+clip.length>audio.duration+.05)throw Error();
    const src=item.src=ctx.createBufferSource();
    src.buffer=audio;
    const volume=item.volume=ctx.createGain();
    src.connect(volume);volume.connect(ctx.destination);
    const start=ctx.currentTime,len=Math.min(audio.duration-clip.from,clip.length);
    volume.gain.setValueAtTime(0,start);
    volume.gain.linearRampToValueAtTime(1,start+.006);
    volume.gain.setValueAtTime(1,start+len-.012);
    volume.gain.linearRampToValueAtTime(0,start+len);
    src.onended=()=>{if(active===item)finish();};
    src.start(start,clip.from,len);
    if(item.track){
      const tick=()=>{
        if(active!==item)return;
        item.track.style.transform='scaleX('+Math.min(1,(ctx.currentTime-start)/len)+')';
        item.frame=requestAnimationFrame(tick);
      };
      tick();
    }
  }catch{
    decoded.delete(clip.file);
    if(active===item){
      finish();
      $('#error').textContent='声音没有放出来。请用系统浏览器打开文件，再点一次。';
    }
  }
}
function source(ex){
  const {by,start,length}=ex;
  return `${esc(by.speaker)} · ${esc(by.region)} · <a href="${esc(by.url)}" target="_blank" rel="noreferrer">《${esc(by.title)}》</a>（${by.year}）${start.toFixed(3)} 至 ${(start+length).toFixed(3)} 秒`;
}
function row(s){
  const {actor,guide}=s;
  return `<li class="${s.added?'new':''}">
    <div><small>${esc(s.label)}${s.added?' · 本次补上':''}</small><p>${esc(s.text)}</p></div>
    <div class="actions">
    ${actor?control(actor,'原声',actor.by.speaker+'原声「'+s.text+'」','native'):''}
    ${guide?control(guide,'AI','AI '+s.label+'「'+s.text+'」','ai'):''}
    ${!actor&&!guide?'<small>待录</small>':''}</div>
    ${actor?`<details><summary>${esc(actor.by.speaker)}原声出处</summary>${source(actor)}</details>`:''}
  </li>`;
}
function show(){
  finish();
  clips.length=0;
  const {n,quote,slots,got,missing}=card;
  const rows=tabs[tab][1];
  stage.innerHTML=`<nav aria-label="按声音筛选">
    ${tabs.map(([title,list],i)=>`<button data-tab="${i}" aria-pressed="${i===tab}">${title} ${list.length}题</button>`).join('')}
    <button id="compare">对照听「汉口」「武昌」</button>
  </nav>
  <div class="jump">
    <select aria-label="按题号选一句听">${rows.map(x=>`<option value="${x.n}" ${card===x?'selected':''}>第 ${x.n} 题　${esc(tab===0?x.quote.topic:x.title)}</option>`).join('')}</select>
    <button data-skip="-1" aria-label="上一题">‹</button><button data-skip="1" aria-label="下一题">›</button>
  </div>
  <p id="error" role="alert"></p>
  <section class="${quote?'pair':'single'}">
    ${quote?`<article>
      <small>答后例句　·　${esc(quote.by.region)}</small>
      <h2>${esc(quote.topic)}</h2>
      <div class="actor">${control(quote,'听原声','第 '+n+' 题 '+quote.by.speaker+'的口述','native')}
      <span>${esc(quote.by.speaker)}　${quote.length.toFixed(1)} 秒</span></div>
      <div class="track" aria-hidden="true"><b></b></div>
      <blockquote>${esc(quote.text)}</blockquote>
      <div class="credit">${source(quote)}</div>
    </article>`:''}
    <div class="lines">
    <div class="cap"><h2>第 ${n} 题</h2><span>${got?'补上 '+got+' 句　':''}还差 ${missing} 句</span></div>
    ${n===105?'<p class="hint">点击同一行的两个按钮，听一听字音和收尾。</p>':''}
    <ul>${slots.map(row).join('')}</ul>
    </div>
  </section>`;
}
function choose(x,t=tab){
  card=x;tab=t;show();
  if(Number(location.hash.slice(1))!==card.n){
    try{history.replaceState(null,'','#'+card.n);}catch{}
  }
}
stage.addEventListener('click',event=>{
  const b=event.target.closest('button');
  if(!b)return;
  if(b.hasAttribute('data-id'))return play(b);
  if(b.id==='compare'){
    choose(byId(105),1);
    if(matchMedia('(max-width:760px)').matches)$('.lines').scrollIntoView({block:'start'});
    return;
  }
  if(b.hasAttribute('data-tab')){
    const t=Number(b.dataset.tab),items=tabs[t][1];
    choose(t===tab?card:items[0],t);
    return;
  }
  if(b.hasAttribute('data-skip')){
    const items=tabs[tab][1];
    choose(items[(items.indexOf(card)+Number(b.dataset.skip)+items.length)%items.length]);
    $('[data-skip="'+b.dataset.skip+'"]').focus({preventScroll:true});
  }
});
stage.addEventListener('change',e=>{
  if(e.target.tagName==='SELECT')choose(byId(Number(e.target.value)));
});
window.addEventListener('hashchange',()=>{
  const x=byId(Number(location.hash.slice(1)));
  if(x&&x!==card)choose(x,tabs.findIndex(([,list])=>list.includes(x)));
});
window.addEventListener('pagehide',finish);
document.addEventListener('visibilitychange',()=>{if(document.hidden)finish();});
show();
