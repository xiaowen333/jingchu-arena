import * as T from 'three';
import {buildModel,disposeModel} from './models.js';
import {RasterView} from './canvas3d.js';
import {icon} from './art.js';
import {LESSONS} from './curriculum.js';

export const EXHIBITS=[
  {key:'tower',name:'黄鹤楼',short:'黄鹤楼',tag:'武汉 · 蛇山',site:1,
    headline:'五层飞檐，像一只展翅的鹤',
    text:'今天的黄鹤楼在 1985 年落成。主楼外观五层，层层向上收小。登楼西望，江对岸的汉阳，正是崔颢笔下的“晴川历历汉阳树”。',
    note:'按当代黄鹤楼外形创作，展开动画用来观察层次。'},
  {key:'chime',name:'曾侯乙编钟',short:'编钟',tag:'随州 · 擂鼓墩',site:36,
    headline:'同一口钟，能敲出两个音',
    text:'从下方看，钟口像两片瓦合在一起。敲正鼓部和侧鼓部，钟体振动的方式不同，音高也会变。这套战国早期的乐器还铸有大量记录音律的铭文。',
    note:'原套 65 件、三层钟架。这里用 12 口钟演示，音色和音程为模拟。'},
  {key:'lacquer',name:'楚式漆盒',short:'漆盒',tag:'荆州 · 楚漆器',site:16,
    headline:'黑漆衬朱红，凤鸟绕日飞',
    text:'匠人在木胎上一层层髹漆，再用流动的线条描出卷云和凤鸟。黑色作底，朱红的鸟羽就更醒目了。盒盖、盒身和内壁还可以有不同的装饰。',
    note:'依据楚漆器的配色与纹样创作，非特定文物复刻。'},
  {key:'sword',name:'越王勾践剑',short:'勾践剑',tag:'荆州 · 望山一号楚墓',site:15,
    headline:'越王的剑，怎么在楚墓里？',
    text:'1965 年，考古人员在湖北江陵的楚墓中发现了这把青铜剑。剑上的鸟虫书铭文表明它属于越王勾践。至于它怎样来到楚地，学界仍有不同解释。',
    note:'剑身暗格、嵌饰与铭文位置为示意，剑鞘为辅助演示。'},
  {key:'boat',name:'秭归龙舟',short:'龙舟',tag:'宜昌 · 秭归',site:18,
    headline:'鼓点一响，两边的桨一起落',
    text:'秭归乡亲以龙舟竞渡纪念屈原。传说中的寻访与今天的祭祀、竞渡连在了一起。当地有过三个端午的习俗，分别在农历五月初五、十五和二十五。',
    note:'龙舟为民俗示意，特意省去桨手以便观察划桨节奏。'}
];
export function hallFor(site){
  return ({黄鹤楼:0,随州编钟:1,编钟乐:1,楚漆坊:2,荆州古城:3,屈原祠:4,龙舟会:4})[site];
}
// Each physical action links to one observation card. Reaching the same
// gallery from a match does not affect dice, turns, coins or stamps.
const observations=[[0,2],[0,0,7],[7,6],[1,5,6],[0,0,0]];
const discovered=EXHIBITS.map(()=>0);
try{
  const old=JSON.parse(localStorage.getItem('jingchu.museum.1'));
  if(Array.isArray(old))observations.forEach((a,i)=>{if(Number.isInteger(old[i])&&old[i]>=0&&old[i]<(1<<a.length))discovered[i]=old[i];});
}catch{}
const complete=i=>discovered[i]===(1<<observations[i].length)-1;
const markName=i=>complete(i)?'已体验':'0'+(i+1);
function progress(i){
  const n=observations[i].filter((_,bit)=>discovered[i]&(1<<bit)).length;
  return `体验 ${n}/${observations[i].length}`;
}
export function galleryHTML(id,voiceButton='') {
  const e=EXHIBITS[id];
  return ['3D 荆楚馆',`<div class="showcase">
    <div class="exhibit-tabs" role="group" aria-label="切换展品">${EXHIBITS.map((x,i)=>
      `<button class="${complete(i)?'tried':''}" data-action="exhibit" data-value="${i}" aria-pressed="${i===id}" aria-label="${x.name}" title="${x.name} · ${progress(i)}"><small>${complete(i)?icon('check'):markName(i)}</small>${x.short}</button>`).join('')}</div>
    <section class="show-stage" aria-label="${e.name}互动展台">
      <div class="glow-ring"></div>
      <div class="show-canvas"></div>
      <div class="stage-help"><span>${icon('drag')}拖动旋转</span><span>双指或滚轮缩放</span></div>
      <div class="stage-tools">
        <button data-ex="spin" title="自动旋转" aria-label="自动旋转" aria-pressed="false">${icon('orbit')}</button>
        <button data-ex="closer" aria-label="放大" title="放大">${icon('plus')}</button>
        <button data-ex="farther" aria-label="缩小" title="缩小">${icon('minus')}</button>
        <button data-ex="home" title="重置视角" aria-label="重置视角">${icon('restart')}</button>
      </div>
      <div class="stage-hint" role="status"></div>
    </section>
    <div class="exhibit-info">
      <div class="exhibit-tag"><span><b class="museum-count">${progress(id)}</b>　${e.tag}</span>${voiceButton}</div>
      <h3>${e.name}</h3>
      <div class="exhibit-actions" role="group" aria-label="动手试一试"></div>
      <b>${e.headline}</b>
      <p>${e.text}</p>
      <small>${e.note}</small>
      <button class="btn primary exhibit-quiz" data-action="start-study" data-value="${e.key}">${icon('book')}<b class="exam-title">看展答题</b><span>5 题</span>${icon('next')}</button>
    </div>
  </div>`];
}

let gpu,cpu,software;
function stageRenderer(preferGPU){
  if(gpu?.getContext().isContextLost()) {gpu.dispose();gpu=null;}
  if(!preferGPU&&software)return cpu;
  if(gpu)return gpu;
  let canvas=document.createElement('canvas');
  try{
    const context=canvas.getContext('webgl2',{antialias:true,alpha:true,powerPreference:'low-power',premultipliedAlpha:true});
    if(context) {
      // Translating WebGL to a CPU can cost considerably more than drawing
      // these small meshes directly. The device hint is never persisted.
      const ext=context.getExtension('WEBGL_debug_renderer_info');
      software=!!ext&&/swiftshader|llvmpipe|softpipe|software rasterizer/i.test(context.getParameter(ext.UNMASKED_RENDERER_WEBGL));
      if(software&&!preferGPU) {
        context.getExtension('WEBGL_lose_context')?.loseContext();
        return cpu??=new RasterView(document.createElement('canvas'));
      }
      if(software)cpu??=new RasterView(document.createElement('canvas'));
      const renderer=gpu=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
      renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));
      renderer.setClearColor(0x000000,0);
      return renderer;
    }
  }catch{canvas=document.createElement('canvas');}
  software=true;
  return cpu??=new RasterView(canvas);
}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function mountGallery(dialog,id,prefs,sound,unlock,onDiscovery){
  const root=dialog.querySelector('.showcase'),stage=root.querySelector('.show-stage'),
    host=root.querySelector('.show-canvas'), buttons=root.querySelector('.exhibit-actions'),
    hint=root.querySelector('.stage-hint'), spinBtn=root.querySelector('[data-ex=spin]');
  const events=new AbortController();
  const on=(element,event,listener,opts={})=>element.addEventListener(event,listener,{signal:events.signal,...opts});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(31,1,.07,88);
  const hemi=new T.HemisphereLight(0xffefcf,0xabc3ca,1.57);
  const key=new T.DirectionalLight(0xffedcc,2.08);
  key.position.set(-4,7,4);
  const rim=new T.DirectionalLight(0x89e7ff,2.21);
  rim.position.set(3,4,-4);
  const fill=new T.DirectionalLight(0xffdfb8,.72);
  fill.position.set(4,.8,3);
  scene.add(key,rim,fill,hemi);
  const r=stageRenderer(prefs.hd), canvas=r.domElement;
  canvas.setAttribute('role','button'); canvas.tabIndex=0;
  canvas.setAttribute('aria-label',EXHIBITS[id].name+'立体模型，用方向键旋转，加减号缩放，回车操作');
  host.append(canvas);
  host.dataset.renderer=r.isWebGLRenderer?'webgl2':'canvas';
  const model=buildModel(id),{object,view}=model;
  scene.add(object);
  const ray=new T.Raycaster();
  let yaw=view.yaw,pitch=view.pitch,zoom=1,spin=false,velocity=0,lastTime=0,frame=0,ended=false;
  let boxWidth=0,boxHeight=0,drawNow=true;
  let lastStatus='';
  function spinSet(to){spin=to;spinBtn.setAttribute('aria-pressed',String(spin));}
  function resize() {
    const w=host.clientWidth,h=host.clientHeight;
    if(w<=0||h<=0||w===boxWidth&&h===boxHeight)return;
    boxWidth=w;boxHeight=h;
    camera.aspect=w/h;
    r.setSize(w,h,false);
    camera.updateProjectionMatrix();
    request();
  }
  const ro=new ResizeObserver(resize);ro.observe(host);
  function request() {
    if(!frame&&!ended&&!document.hidden)frame=requestAnimationFrame(draw);
    drawNow=true;
  }
  function labels(){
    model.labels().forEach((label,i)=>{
      let button=buttons.children[i];
      if(!button){button=document.createElement('button');button.dataset.ex=i;buttons.append(button);}
      if(button.textContent!==label)button.textContent=label;
      const seen=!!(discovered[id]&(1<<i));
      if(button.classList.contains('sampled')!==seen)button.classList.toggle('sampled',seen);
    });
    const description=model.info();
    if(lastStatus!==description){hint.textContent=description;lastStatus=description;}
  }
  function draw(time){
    frame=0;
    if(ended||document.hidden)return;
    const dt=lastTime?Math.min(.094,(time-lastTime)/1000):.016;
    if(!drawNow && lastTime && dt<(r.isWebGLRenderer?1/60-.002:1/24-.003)){frame=requestAnimationFrame(draw);return;}
    drawNow=false;lastTime=time;
    if(spin) yaw+=.4*dt;
    if(Math.abs(velocity)>.004){yaw+=velocity*dt;velocity*=Math.exp(-5.18*dt);}else velocity=0;
    const pending=model.tick(dt,prefs.reduce);
    const dim=model.night||0;
    if(id===0){
      hemi.intensity=1.57-1.08*dim;key.intensity=2.08-1.65*dim;fill.intensity=.72-.54*dim;
      stage.style.setProperty('--night',String(dim));
    }
    labels();
    // Fit the footprint as well as the height at both phone and desktop ratios.
    const rise=Math.max(0,pitch-view.pitch);
    const side=Math.abs(Math.sin(yaw));
    // Extra vertical room when the longer pieces turn end-on.
    const high=view.height+rise*[.58,1.88,.14,.85,1.51][id]+
      (id===1||id===4?side*Math.max(0,pitch-.22)*2.03:0);
    const framing=Math.max(high,view.width/camera.aspect);
    const distance=framing*.5/Math.tan(camera.fov*Math.PI/360)/zoom;
    camera.position.set(0,view.focus+distance*Math.sin(pitch),distance*Math.cos(pitch));
    camera.lookAt(0,view.focus,0);
    object.rotation.y=yaw;
    if(r.isWebGLRenderer)r.render(scene,camera);
    else {
      r.setSize(boxWidth,boxHeight,!pending&&!spin&&!velocity&&!pointers.size);
      r.render(scene,camera,dim);
    }
    if(pending||spin||velocity) frame=requestAnimationFrame(draw);
    else lastTime=0;
  }
  function invoke(n,note){
    unlock();
    if(id===3&&n===2)reset();
    model.action(n,sound,note);
    const next=discovered[id]|(1<<n);
    if(next!==discovered[id]){
      discovered[id]=next;
      try{localStorage.setItem('jingchu.museum.1',JSON.stringify(discovered));}catch{}
      root.querySelector('.museum-count').textContent=progress(id);
      const tab=root.querySelector('.exhibit-tabs [aria-pressed=true]');
      tab.title=EXHIBITS[id].name+' · '+progress(id);
      if(complete(id)){tab.classList.add('tried');tab.querySelector('small').innerHTML=icon('check');}
    }
    const index=id===2&&n===1&&model.labels()[1].includes('云气')?2:observations[id][n];
    onDiscovery(LESSONS[EXHIBITS[id].key][index]);
    root.querySelector('.exam-title').textContent='考考刚才的发现';
    if(prefs.reduce && [0,2,3].includes(id))model.tick(2,true);
    labels();request();
  }
  function zoomTo(z){zoom=clamp(z,.65,2.65);request();}
  function setView(dy,dp){
    spinSet(false);yaw+=dy;pitch=clamp(pitch+dp,-.23,1.45);request();
  }
  function reset(){spinSet(false);velocity=0;yaw=view.yaw;pitch=view.pitch;zoom=1;request();}
  function tap(x,y){
    let note;
    if(id===1){
      const b=canvas.getBoundingClientRect();
      ray.setFromCamera({x:2*(x-b.left)/b.width-1,y:1-2*(y-b.top)/b.height},camera);
      for(const hit of ray.intersectObject(object,true)) {
        const v=hit.object.parent.userData.note;
        if(v!==undefined){note=v;break;}
      }
    }
    invoke(0,note);
  }
  const pointers=new Map();
  let press,pinch=0;
  const span=()=>{const [a,b]=pointers.values();return Math.max(1,Math.hypot(b.x-a.x,b.y-a.y));};
  on(canvas,'pointerdown',e=>{
    if(e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,t:e.timeStamp});
    velocity=0;spinSet(false);unlock();
    if(pointers.size===1)press={x:e.clientX,y:e.clientY};
    else {press=null;pinch=span();}
  });
  on(canvas,'pointermove',e=>{
    const prev=pointers.get(e.pointerId);
    if(!prev)return;
    const {clientX:x,clientY:y,timeStamp:t}=e;
    pointers.set(e.pointerId,{x,y,t});
    if(pointers.size>1){
      const dist=span();zoomTo(zoom*dist/pinch);pinch=dist;return;
    }
    if(press&&Math.hypot(x-press.x,y-press.y)<4)return;
    press=null;
    const delta=(x-prev.x)*5.3/boxWidth;
    setView(delta,(y-prev.y)*2.8/boxHeight);
    velocity=prefs.reduce?0:clamp(delta*1000/Math.max(9,t-prev.t),-4.3,4.3);
  });
  function release(e){
    if(!pointers.has(e.pointerId))return;
    const prev=pointers.get(e.pointerId);
    if(e.timeStamp-prev.t>86||e.type!=='pointerup')velocity=0;
    pointers.delete(e.pointerId);
    if(press&&e.type==='pointerup')tap(e.clientX,e.clientY);
    press=null;request();
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture']) on(canvas,event,release);
  on(canvas,'wheel',e=>{e.preventDefault();zoomTo(zoom*Math.exp(-clamp(e.deltaY,-150,150)*.00163));},{passive:false});
  on(canvas,'keydown',e=>{
    const actions={ArrowLeft:()=>setView(-.22,0),ArrowRight:()=>setView(.22,0),ArrowUp:()=>setView(0,.14),ArrowDown:()=>setView(0,-.14),
      '+':()=>zoomTo(zoom*1.17),'=':()=>zoomTo(zoom*1.17),'-':()=>zoomTo(zoom/1.17),Home:reset,Enter:()=>invoke(0),' ':()=>invoke(0)};
    if(Object.prototype.hasOwnProperty.call(actions,e.key)){e.preventDefault();actions[e.key]();}
  });
  on(root,'click',e=>{
    const btn=e.target.closest('[data-ex]');if(!btn)return;
    const key=btn.dataset.ex;
    if(key==='closer') zoomTo(zoom*1.23);
    else if(key==='farther') zoomTo(zoom/1.23);
    else if(key==='home') reset();
    else if(key==='spin'){spinSet(!spin);velocity=0;request();}
    else invoke(+key);
  });
  on(document,'visibilitychange',()=>{if(!document.hidden){lastTime=0;request();}});
  labels();resize();request();
  return ()=>{
    ended=true;cancelAnimationFrame(frame);ro.disconnect();
    events.abort();canvas.remove();disposeModel(model);
    r.renderLists?.dispose();scene.clear();
  };
}
