import * as T from 'three';
import {buildModel,disposeModel} from './models.js';
import {RasterView} from './canvas3d.js';
import {icon} from './art.js';
import {LESSONS} from './curriculum.js';
import {EXHIBITS,hallFor,galleryHTML,observations,discovered,complete,progress} from './exhibits.js';
export {EXHIBITS,hallFor,galleryHTML};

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
