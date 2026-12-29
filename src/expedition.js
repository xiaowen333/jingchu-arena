import * as T from 'three';
import {icon,coins,esc} from './art.js';
import {current,movement,rent,canUpgrade,cost,BOT_TEMPO} from './game.js';
import {boardFor,CHARACTERS,sceneIndex} from './data.js';
import {hasNarratives,storyFor} from './stories.js';
import {RiverRun,lights} from './voyage.js';
import {VoiceWalk} from './voicewalk.js';
import {hallFor} from './exhibits.js';
import {unlock,playObject,play,playNote} from './sound.js';
import {PLACE_SOUNDS} from './place-sounds.js';
import {clip,point,PI,sin,cos,lerp,max,min} from './sculpt.js';
import {createCity,mod,angleLerp} from './miniature.js';
import {lightRig} from './riverlight.js';
import {softRig} from './riversoft.js';
const $=id=>document.getElementById(id);
const now=()=>performance.now()/1000;
const follow=()=>({mode:'follow',yaw:.056,pitch:.252,zoom:1});
const wide=()=>({mode:'map',yaw:0,pitch:1.132,zoom:1});
const skyLabels=['晴昼','晚霞','夜景'];
const followTime=(s,prefs)=>prefs.light==='auto'?[0,0,1,2][sceneIndex(s,prefs)]:Number(prefs.light);
let board;
export function syncWorld(s,prefs,api){
  if(!prefs.world){
    board?.unmount();board=null;
    document.body.classList.remove('world','wide-world');return;
  }
  try{
    if(board&&board.hd!==prefs.hd){board.unmount();board=null;}
    if(!board)board=new Board3D(prefs,api);
    board.update(s);
  }catch(e){fallback(e,api);}
}
function fallback(error,api){
  console.error('无法启动立体棋盘',error);
  board?.unmount();board=null;
  document.body.classList.remove('world','wide-world');
  api.fallback();
}
export function visit3D(id){board?.visit(id);}
export function resume3D(){board?.resume();}
export function pause3D(){board?.pause();}
export function cityMode(mode,index){return board?.mode(mode,index);}
function renderer(host,hd,none){
  let canvas=document.createElement('canvas'),r;
  if(!none){
    try {
      const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance'});
      if(gl){
        const ext=gl.getExtension('WEBGL_debug_renderer_info');
        const software=!!ext&&/swiftshader|llvmpipe|softpipe|software rasterizer/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));
        if(!software)r=lightRig(canvas,gl,false,hd);
        else gl.getExtension('WEBGL_lose_context')?.loseContext();
      }
    }catch{/* Embedded browsers can deny creation even if the API exists. */}
  }
  if(!r){canvas=document.createElement('canvas');r=softRig(canvas,hd);}
  host.dataset.renderer=r.material.isShaderMaterial?'webgl2':'canvas';
  canvas.setAttribute('aria-label','立体荆楚棋盘，拖动转动视角，滚轮或双指缩放。方向键旋转，空格掷骰，回车看当前地点。');
  canvas.setAttribute('role','application');canvas.tabIndex=0;
  host.replaceChildren(canvas);return r;
}
const hudBtn=(op,label,sym,text='')=>`<button data-world="${op}" aria-label="${label}" title="${label}">${icon(sym)}${text?'<span>'+text+'</span>':''}</button>`;
const titleFor=b=>b.type==='start'?'武汉 · 长江码头':b.city||'环游湖北';
function content(){
  return `<div class="city-view"></div>
    <div class="city-shade"></div>
    <div class="city-hud">
      <div class="city-fun">
        ${hasNarratives?hudBtn('stories','听武汉人讲故事','mic','武汉人讲武汉'):hudBtn('voices','听游湖北','volume','听游湖北')}
        ${hudBtn('river','驾船游长江','boat','驾船游江')}
      </div>
      <div class="city-controls" role="group" aria-label="三维视角">
        ${hudBtn('map','全景俯瞰','orbit','全景')+hudBtn('home','回到棋子','locate','跟随')+hudBtn('plus','放大棋盘','plus')+hudBtn('minus','缩小棋盘','minus')+hudBtn('sun','切换日照','sun')+hudBtn('wide','沉浸视角','expand')}
      </div>
      <div class="city-tip" role="status"></div>
      <div class="city-info" hidden></div>
      <div class="city-experience" hidden></div>
      <div class="toss-guide" hidden>${icon('die')}<b>松手甩咯</b></div>
    </div>`;
}
class Board3D {
  constructor(prefs,api){
    this.prefs=prefs;this.api=api;this.hd=prefs.hd;
    this.element=document.createElement('div');
    this.element.className='city';this.element.innerHTML=content();
    this.frame=$('board');this.frame.prepend(this.element);
    document.body.classList.add('world');
    this.host=this.element.querySelector('.city-view');
    this.controls=this.element.querySelector('.city-controls');
    this.tours=this.element.querySelector('.city-fun');
    this.info=this.element.querySelector('.city-info');
    this.tip=this.element.querySelector('.city-tip');
    this.panel=this.element.querySelector('.city-experience');
    this.aimDie=this.element.querySelector('.toss-guide');
    this.settings=follow();this.clock=0;this.last=0;this.until=0;this.frameId=0;this.resizePending=true;this.lastActivity=now();
    this.fingers=new Map();this.keys=new Set();
    this.ripple=[0,0,-20];this.lastRender=-1;
    this.events=new AbortController();
    this.hook=(e,name,fn,options={})=>e.addEventListener(name,fn,{...options,signal:this.events.signal});
    this.hook(this.element,'click',e=>{
      const target=e.target.closest('[data-world]');
      if(target&&!target.disabled){unlock();this.mode(target.dataset.world,target.dataset.id);}
    });
    this.hook(this.frame,'pointerdown',e=>{
      const button=e.target.closest('button[data-action="roll"]');
      if(!button||e.button!==0||this.paused||this.special||this.throwing)return;
      this.throwing={button,id:e.pointerId,x:e.clientX,y:e.clientY};
      button.setPointerCapture(e.pointerId);
    });
    this.hook(this.frame,'pointermove',e=>{
      const begin=this.throwing;
      if(!begin||begin.id!==e.pointerId)return;
      const d=this.coords(e);
      if(begin.y-e.clientY>21){
        this.aimDie.hidden=false;
        this.aimDie.style.left=clip(d.x,63,this.w-63)+'px';
        this.aimDie.style.top=clip(d.y-45,29,this.h-34)+'px';
      }else this.aimDie.hidden=true;
    });
    this.hook(this.frame,'pointerup',e=>{
      const begin=this.throwing;
      if(!begin||begin.id!==e.pointerId)return;
      this.throwing=null;this.aimDie.hidden=true;
      if(begin.y-e.clientY>21&&begin.button.isConnected&&!this.paused){
        e.preventDefault();
        this.throwDrift=clip(3*(e.clientX-begin.x)/this.w,-1,1);
        begin.button.click();
      }
    });
    this.hook(this.frame,'pointercancel',()=>{this.throwing=null;this.aimDie.hidden=true;});
    this.hook(window,'keyup',e=>this.keys.delete(e.code));
    this.hook(window,'blur',()=>{this.clearInput();if(this.river)this.activity?.pause();});
    this.hook(document,'keydown',e=>this.keyboard(e));
    this.resizeHandler=new ResizeObserver(()=>{this.resizePending=true;this.invalidate();});
    this.resizeHandler.observe(this.host);
    this.lost=false;
  }
  ensure(){
    if(this.city)return;
    const r=renderer(this.host,this.hd,this.lost);
    this.city=createCity(r);
    const canvas=this.canvas=r.canvas;
    this.hook(canvas,'webglcontextlost',e=>{
      e.preventDefault();this.lost=true;
      this.city.dispose();this.city=null;this.resizePending=true;
      this.invalidate();
    });
    this.hook(canvas,'pointerdown',e=>this.press(e));
    this.hook(canvas,'pointermove',e=>this.drag(e));
    this.hook(canvas,'pointerup',e=>this.drop(e));
    this.hook(canvas,'pointercancel',e=>this.fingers.delete(e.pointerId));
    this.hook(canvas,'lostpointercapture',e=>this.fingers.delete(e.pointerId));
    this.hook(canvas,'wheel',e=>{
      if(e.ctrlKey||e.metaKey||this.special)return;
      e.preventDefault();this.zoom(Math.exp(clip(e.deltaY,-167,167)*.00167));
    },{passive:false});
    this.hook(canvas,'contextmenu',e=>e.preventDefault());
    this.pending=true;this.resizePending=true;
  }
  get special(){return this.settings.mode==='river'||this.settings.mode==='fly';}
  get free(){
    if(this.s.phase==='done')return true;
    if(this.s.network){
      if(!this.s.network.mine)return true;
      return this.s.phase==='ready'||this.s.phase==='dice'&&!this.toss;
    }
    if(current(this.s).bot)return false;
    return this.s.phase==='ready'||this.s.phase==='dice'&&!this.prefs.autoMove&&!this.toss;
  }
  get route(){return boardFor(this.s);}
  get paused(){return this.dead||document.hidden||$('modal').open||$('arena').open;}
  update(s){
    const q=current(s),last=this.prior,ts=now();
    const different=!last||last.s!==s||last.size!==s.land.length;
    const hopped=!different&&last.turn===s.turn&&last.phase==='walk'&&q.pos===(last.pos+1)%s.land.length;
    const started=s.phase==='dice'&&(last?.phase!=='dice'||different);
    this.s=s;
    this.activity?.syncAudio?.();
    if(different||s.phase!=='dice'||this.prefs.reduce)this.toss=null;
    if(started&&!different&&!this.prefs.reduce){
      const duration=(q.bot?.503:1.04)/this.prefs.speed;
      this.toss={time:ts,duration,values:s.dice.slice(),drift:this.throwDrift??.54};
      this.throwDrift=undefined;
    }
    this.trip=['dice','walk','land'].includes(s.phase)&&s.move?movement(s):null;
    const keepExploration=!different&&s.network&&!s.network.mine&&s.phase!=='done'&&(this.special||this.settings.mode==='visit');
    if(!keepExploration&&(different||last.turn!==s.turn||last.pos!==q.pos&&!hopped||started)){
      this.exitExtra();
      if(this.settings.mode!=='map'||different)this.settings=follow();
      this.transition=null;
      this.info.hidden=true;
    }

    this.renderControls();
    this.from=hopped&&!this.prefs.reduce?last.pos:null;
    this.stepTime=.19/(this.prefs.speed*(q.bot?BOT_TEMPO:1));this.stepStart=ts;
    this.pending=true;
    this.prior={s,pos:q.pos,turn:s.turn,phase:s.phase,size:s.land.length};
    this.tours.hidden=!this.free;
    this.cells=Array.from(this.frame.querySelectorAll('button.cell'));
    if(this.labelSize!==s.land.length){
      this.labelSize=s.land.length;
      for(const cell of this.cells){
        const chip=document.createElement('span');chip.className='city-chip';cell.appendChild(chip);
      }
    }
    for(let i=0;i<s.land.length;i++){
      const b=this.route[i],site=s.land[i],cell=this.cells[i];
      const text=site?`<em style="--owner:${CHARACTERS[s.players[site.owner].character].color}">${icon('home')}${site.level}级 · ${rent(s,i)}</em>`:b.type==='place'?coins(b.price):'';
      let chip=cell.querySelector('.city-chip');
      if(!chip){chip=document.createElement('span');chip.className='city-chip';cell.appendChild(chip);}
      const content=`<b>${b.name}</b>${text}`;
      if(chip._inner!==content){chip.innerHTML=content;chip._inner=content;}
      cell.tabIndex=i===q.pos?0:-1;
    }
    if(this.settings.mode==='visit')this.showVisit();
    this.invalidate(this.from===null?0:this.stepTime+.012);
  }
  renderControls(){
    const mode=this.settings.mode;
    this.frame.dataset.view=mode;
    this.studyControl(mode==='visit'?this.route[this.settings.index]:null);
    const btn=(op)=>this.controls.querySelector('[data-world="'+op+'"]');
    btn('map').setAttribute('aria-pressed',String(mode==='map'));
    btn('home').setAttribute('aria-pressed',String(mode==='follow'));
    const wide=document.body.classList.contains('wide-world');
    btn('wide').setAttribute('aria-pressed',String(wide));
    btn('wide').title=wide?'还原棋盘':'沉浸视角';
    const light=followTime(this.s,this.prefs);
    btn('sun').title='当前'+skyLabels[light]+' · 切换到'+skyLabels[(light+1)%3];
    btn('sun').innerHTML=icon(['sun','sunset','moon'][light]);
    this.element.dataset.sky=light;
    this.controls.hidden=this.special;
    this.info.hidden=mode!=='visit';
    this.panel.hidden=!this.special;
  }
  studyControl(b){
    const btn=$('map-tools').querySelector('.area-study');
    if(!btn)return;
    if(b){
      btn.dataset.action='start-study';
      btn.dataset.value='stop-'+b.name;
      btn.innerHTML=icon('quiz')+'本站一问';
      btn.title=b.name+' · 答一道题';
    }else if(btn.hasAttribute('data-value')){
      btn.dataset.action='school';delete btn.dataset.value;
      btn.innerHTML=icon('quiz')+'文化问答';
      btn.removeAttribute('title');
    }
  }
  clearInput(){this.fingers.clear();this.keys.clear();this.throwing=null;this.aimDie.hidden=true;}
  pause(){
    this.clearInput();
    this.activity?.pause();
    if(this.frameId)cancelAnimationFrame(this.frameId);
    this.frameId=0;
  }
  resume(){this.last=0;this.invalidate();}
  unmount(){
    this.dead=true;this.pause();this.exitExtra();this.studyControl(null);
    this.events.abort();this.resizeHandler.disconnect();clearTimeout(this.tipTimer);
    if(this.city)this.city.dispose();
    this.element.remove();delete this.frame.dataset.view;
    for(const cell of this.cells||[]){
      cell.classList.remove('mapped','label','mini','nearmark');
      cell.querySelector('.city-chip')?.remove();
      cell.removeAttribute('aria-hidden');cell.removeAttribute('tabindex');cell.inert=false;
      cell.style.removeProperty('--sx');cell.style.removeProperty('--sy');
    }
  }
  invalidate(sec=0){
    const t=now();
    this.lastActivity=t;
    this.until=max(this.until,t+sec);this.dirty=true;
    if(!this.frameId&&!this.paused)this.frameId=requestAnimationFrame(()=>this.render());
  }
  hint(text,ms=2060){
    clearTimeout(this.tipTimer);this.tip.textContent=text;this.tip.hidden=false;
    this.tipTimer=setTimeout(()=>{this.tip.textContent='';this.tip.hidden=true;},ms);
  }
  fly(view,duration=.53){
    this.transition=this.pose&&!this.prefs.reduce?{from:this.pose,start:now(),duration}:null;
    this.settings=view;
    this.renderControls();
    this.invalidate();
  }
  poseFor(t){
    const v=this.settings;
    let pose=this.city.setCamera(v,this.w,this.h,t);
    if(!this.transition)return pose;
    const {start,duration,from}=this.transition;
    const f=clip((t-start)/duration);
    if(f>=1){this.transition=null;return pose;}
    const p=f*f*(3-2*f);
    return this.city.setCamera({...v,aim:from.aim.clone().lerp(pose.aim,p),
      dist:lerp(from.distance,pose.distance,p),
      heading:angleLerp(from.heading,pose.heading,p),tilt:lerp(from.height,pose.height,p),angle:lerp(from.fov,pose.fov,p)},this.w,this.h,t);
  }
  render(){
    this.frameId=0;
    if(this.paused)return;
    try{this.draw();}catch(error){fallback(error,this.api);}
  }
  draw(){
    this.ensure();
    const t=now(),dt=clip(t-this.last,0,.085);
    if(this.pending){
      const season=this.prefs.scene===2?2:0;
      this.city.sync(this.s,season,this.trip,this.from,this.stepTime,this.stepStart);
      this.pending=false;this.from=null;
      this.host.dataset.tiles=String(this.s.land.length);
    }
    if(this.resizePending){
      this.w=this.host.clientWidth;this.h=this.host.clientHeight;
      this.resizePending=false;
    }
    if(this.w<=1||this.h<=1)return;
    if(!this.prefs.reduce)this.clock+=dt;
    this.last=t;
    if(this.special)this.stepExtra(t,dt);
    const changing=!!this.transition||this.until>t||this.fingers.size>0||this.extraMoving;
    const nextPose=this.poseFor(t);
    const sameView=!!this.pose&&this.pose.aim.distanceToSquared(nextPose.aim)<1e-9&&['heading','distance','height','fov'].every(k=>Math.abs(this.pose[k]-nextPose[k])<1e-7);
    this.pose=nextPose;
    const viewChange=this.dirty||!sameView||this.changing!==changing;
    const idle=!changing&&!this.toss&&!this.special&&t-this.lastActivity>3;
    const minDelta=this.city.r.software?(this.host.dataset.renderer==='webgl2'?.153:.035):idle?.04:.016;
    if(viewChange||t-this.lastRender>=minDelta){
      this.city.r.resize(this.w,this.h,changing,this.special);
      if(this.toss&&t>=this.toss.time+this.toss.duration*1.049){
        this.toss=null;
        // Once the number is clear, a human can detour before advancing.
        // Leave both shortcuts hidden during automatic movement.
        this.tours.hidden=!this.free;
      }
      if(this.toss)this.host.dataset.cast=this.toss.values.join(',');
      else if(this.host.hasAttribute('data-cast'))delete this.host.dataset.cast;
      this.city.draw({now:t,t:this.clock,toss:this.special?null:this.toss,skyId:this.settings.sky??followTime(this.s,this.prefs),ripple:this.ripple,river:this.river,soup:this.activity?.soup,lights,cameraChange:viewChange},changing);
      if(viewChange&&!this.special)this.labels();
      if(this.special)this.activity?.label?.();
      this.host.classList.add('loaded');
      this.lastRender=t;
      this.dirty=false;
      this.changing=changing;
    }
    if(!this.prefs.reduce||changing||this.river&&!this.river.moored||this.transition)this.frameId=requestAnimationFrame(()=>this.render());
  }


  labels(){
    const {city,w,h,cells}=this,route=this.route,count=route.length;
    const mode=this.settings.mode,map=mode==='map',follow=mode==='follow';
    const focus=city.guideProgress(now()),narrow=w<576;
    const list=[];
    for(let i=0;i<count;i++){
      const site=city.sites[i],cell=cells[i],b=route[i];
      const active=cell.classList.contains('active'),destination=cell.classList.contains('destination');
      const dist=Math.abs(mod(i-focus+count/2,count)-count/2);
      const close=dist<4.5;
      const busy=cell.classList.contains('occupied')||cell.hasAttribute('data-upcoming');
      const p=city.project(site.pointAt(0,busy?.92:0,1.041),w,h);
      const screen=!!p.z&&p.x>7&&p.x<w-7&&p.y>28&&p.y<h-21;
      const aim=cell.classList.contains('active');
      const visible=(map||follow&&close)&&screen;
      let text=false;
      if(visible){
        const offset=map?0:busy?min(22,h*.033):0;
        let x=p.x,y=p.y+offset;
        const halfWidth=map?16:Math.min(58,8.4*b.name.length+11);
        if(map){
          const enough=w>900;
          text=aim||destination||!narrow&&(i%3===0||b.type==='rail')||narrow&&i%6===0;
          if(!enough&&b.name.length===5&&!aim&&!destination)text=false;
        }else text=x>halfWidth*.85&&x<w-halfWidth*.85;
        if(!text&&aim){text=true;x=clip(x,halfWidth,w-halfWidth);}
        list.push({cell,x,y,text,active,destination,dist,weight:aim?9:destination?7:cell.dataset.upcoming?6:b.type==='place'?3:2,halfWidth});
      }else{
        if(cell.classList.contains('mapped'))cell.classList.remove('mapped','mini','label');
        if(cell.getAttribute('aria-hidden')!=='true')cell.setAttribute('aria-hidden','true');
        if(!cell.inert)cell.inert=true;
      }
    }
    const boxes=[];
    list.sort((a,b)=>b.weight-a.weight||a.dist-b.dist);
    for(const node of list){
      const {cell,x,y,halfWidth}=node;
      const above=map?12:Math.min(24,h*.033);
      const text=node.text&&!boxes.some(b=>Math.abs(x-b.x)<b.r+halfWidth&&Math.abs(y-b.y)<above*2.08);
      if(text)boxes.push({x,y,r:map?33:halfWidth});
      cell.style.setProperty('--sx',x.toFixed(1)+'px');
      cell.style.setProperty('--sy',y.toFixed(1)+'px');
      cell.classList.add('mapped');cell.classList.toggle('mini',!text);cell.classList.toggle('label',text);
      cell.removeAttribute('aria-hidden');
      if(cell.inert)cell.inert=false;
    }
    const p=current(this.s);
    this.host.dataset.stop=String(p.pos);
    this.host.dataset.moving=String(focus!==p.pos);
    this.host.dataset.done=String(this.trip?.done||0);
    this.host.dataset.to=String(this.trip?.to??p.pos);
  }
  coords(e){
    const b=this.host.getBoundingClientRect();
    return {x:e.clientX-b.left,y:e.clientY-b.top};
  }
  press(e){
    if(e.button!==0&&e.button!==2)return;
    const {x,y}=this.coords(e);
    this.canvas.focus({preventScroll:true});this.canvas.setPointerCapture(e.pointerId);
    this.fingers.set(e.pointerId,{x,y,x0:x,y0:y,drag:false});
    if(this.fingers.size>1)for(const p of this.fingers.values())p.drag=true;
  }
  drag(e){
    const prev=this.fingers.get(e.pointerId);
    if(!prev)return;
    const {x,y}=this.coords(e);
    if(!prev.drag&&Math.hypot(x-prev.x0,y-prev.y0)<5)return;
    prev.drag=true;
    if(this.fingers.size===1){
      if(this.special)this.dragExtra(x,y,x-prev.x,y-prev.y);
      else this.rotate(-(x-prev.x)*.0068,(y-prev.y)*.0053);
    }else if(this.fingers.size===2&&!this.special){
      const other=[...this.fingers.values()].find(v=>v!==prev);
      const before=Math.hypot(other.x-prev.x,other.y-prev.y),after=Math.hypot(other.x-x,other.y-y);
      if(after>9&&before>9)this.zoom(before/after);
    }
    prev.x=x;prev.y=y;
  }
  drop(e){
    const finger=this.fingers.get(e.pointerId);if(!finger)return;
    this.fingers.delete(e.pointerId);
    if(!finger.drag&&this.fingers.size===0){
      const {x,y}=this.coords(e);unlock();this.pick(x,y);
    }
    this.invalidate(.051);
  }
  rotate(dx,dy){
    const v=this.settings;
    this.transition=null;
    v.yaw=mod(v.yaw+dx+PI,2*PI)-PI;
    v.pitch=clip(v.pitch+dy,v.mode==='map'?.65:.132,v.mode==='map'?1.521:1.336);
    this.invalidate(.113);
  }
  zoom(factor){
    const v=this.settings;
    this.transition=null;
    v.zoom=clip(v.zoom*factor,v.mode==='visit'?.655:v.mode==='map'?.472:.461,v.mode==='visit'?1.86:1.46);
    this.invalidate(.15);
  }
  pick(x,y){
    const {city,w,h}=this;
    if(this.transition||!city)return;
    const ray=new T.Raycaster();
    ray.setFromCamera({x:x/w*2-1,y:1-y/h*2},city.camera);
    if(this.special){this.pickExtra(x,y,ray);return;}
    if(this.settings.mode==='visit'&&this.playSurface(ray.ray))return;
    const hit=ray.intersectObjects([...city.plots,city.ferry,city.trainMesh,city.city,
      ...city.birds.map(b=>b.body),...city.tokens.filter(a=>a.base.visible).map(a=>a.body)].filter(o=>o.visible))[0];
    const obj=hit?.object,actor=city.tokens.find(token=>token.body===obj);
    if(actor){
      const p=this.s.players.find(p=>p.character===actor.id);
      if(!this.prefs.reduce)actor.hello=now();
      playObject('plucks',{rate:1.02+actor.id*.085,level:.58});
      this.hint(p.name+' · '+p.cash.toLocaleString('zh-CN')+' 金币 · '+this.route[p.pos].name);
      this.invalidate();return;
    }
    if(city.birds.some(({body})=>obj===body||obj?.parent===body)){
      playObject('birds');this.hint('白鹤掠过江面 · 到黄鹤楼听风铃');return;
    }
    if(obj===city.ferry&&this.free){this.mode('river');return;}
    if(obj===city.trainMesh||obj===city.city&&hit.point.z>3.6){
      playObject('train',{level:.73});this.hint('武汉长江大桥 · 上层行车，下层通火车');return;
    }
    if(obj===city.city){
      this.hint('长江两岸，武昌、汉口、汉阳合称武汉三镇');return;
    }
    if(obj?.userData.id!==undefined){
      if(this.settings.mode==='visit'&&this.settings.index===obj.userData.id)this.touchExhibit(hit.point);
      else this.visit(obj.userData.id);
      return;
    }
    const p=ray.ray.intersectPlane(new T.Plane(point(0,1,0),0),point());
    if(p){
      playObject('water',{level:.57});
      this.ripple=[p.x,p.z,this.clock];this.invalidate();
    }
  }
  playSurface(ray){
    const id=this.settings.index,b=this.route[id],site=this.city.sites[id];
    if(![16,27,34].includes(b.art))return false;
    // A forgiving local playing plane. Taps in the gaps between two bells
    // must not leak through to another property behind the frame.
    const qin=b.art===27,k=site.scale;
    const anchor=site.pointAt(0,-2.943+(qin?.053*k:0),.878+(qin?.979*k:0));
    const c=cos(site.yaw),s=sin(site.yaw);
    const normal=point(s,qin?1.654:0,c).normalize();
    const plane=new T.Plane().setFromNormalAndCoplanarPoint(normal,anchor);
    const hit=ray.intersectPlane(plane,point());
    if(!hit)return false;
    const x=((hit.x-anchor.x)*c-(hit.z-anchor.z)*s)/k;
    const y=(hit.y-.878)/k;
    if(qin?Math.abs(x)>1.132||y<.719||y>1.24:Math.abs(x)>.939||y<.012||y>1.514)return false;
    this.touchExhibit(hit);return true;
  }
  touchExhibit(hit){
    const id=this.settings.index,b=this.route[id],site=this.city.sites[id];
    // Convert from world coordinates to the actual spot on the instrument.
    // It still works after zooming, orbiting, or changing map size.
    const dx=hit.x-site.x,dz=hit.z-site.z,k=site.scale||1;
    const x=(dx*cos(site.yaw)-dz*sin(site.yaw))/k;
    const y=(hit.y-.878)/k,z=(dx*sin(site.yaw)+dz*cos(site.yaw)+2.943)/k;
    const bell=b.art===16||b.art===34;
    if(bell||b.art===27){
      const i=bell?clip(Math.round(x/.315)+2,0,4):clip(Math.round((.053-z)/.078)+3,0,6);
      const tones=bell?['宫','商','角','徵','羽']:['一弦','二弦','三弦','四弦','五弦','六弦','七弦'];
      const rate=bell?[1,1.125,1.25,1.5,1.667][i]*(y>.68?1.335:.806):[.734,.826,.979,1.099,1.225,1.468,1.652][i];
      playObject(bell?'bell':'qin',{rate,level:.746});
      this.hint((bell?y>.68?'上排 · ':'下排 · ':'古琴 · ')+tones[i],900);
    }else if(b.type==='festival'){
      const i=clip(Math.round(x*1.438)+1,0,b.voice.length-1);
      playNote(b,i);this.hint(b.name+' · '+b.notes[i],900);
    }else{
      const sound=PLACE_SOUNDS[b.name];
      if(!sound){this.api.open('plot',id);return;}
      const [name,,rate]=sound.sequence[0];
      playObject(name,{rate,level:.814});this.hint(b.name+' · '+sound.title,1230);
    }
    if(!this.prefs.reduce){
      const a=this.city.echo;
      a.position.copy(hit).lerp(this.city.camera.position,.036);
      a.userData.struck=now();a.userData.size=k;
      this.invalidate();
    }
  }
  visit(id){
    if(!this.route[id]||!this.free&&this.s.phase!=='dice'){this.api.open('plot',id);return;}
    this.exitExtra();
    const b=this.route[id],k=b.art;
    const high=[0,2,8,10,12,17].includes(k);
    const low=[1,11,13,27,32,35].includes(k)||b.type==='start';
    const distance=high?k===0?11.92:k===10||k===17?7.117:8.142:k===5||k===14?6.11:4.916;
    const floor=high?k===10?2.049:2.446:low?k===11?1.483:1.253:1.734;
    this.fly({mode:'visit',index:id,yaw:k===0?.305:k===1?-.155:.154,pitch:high?.34:id===0?.189:k===35?.546:low?.422:.283,distance,zoom:1,floor});
    this.showVisit();
    const fx=({黄鹤楼:'bells',东湖:'birds',古琴台:'qin',随州编钟:'bell',龙舟会:'drum',汉剧院:'opera',高铁站:'train',汉绣坊:'loom',陆羽故园:'tea',神农架:'birds',长江:'water'})[b.name];
    if(fx)playObject(fx,{level:.533});else play('tap');
    clearTimeout(this.tipTimer);this.tip.hidden=true;
    if(k===16||k===34)this.hint('点两排编钟，试试不同的音高',2680);
    else if(k===27)this.hint('点琴弦，听一听',2280);
    else if(b.type==='festival')this.hint('试着点画面左、中、右三处',2280);
  }
  showVisit(){
    const id=this.settings.index,b=this.route[id],e=hallFor(b.name),lot=this.s.land[id];
    const story=storyFor(b.name);
    const tag=lot?'租金 '+rent(this.s,id):b.type==='place'?'地价 '+b.price:'';
    this.info.innerHTML=`<div class="place-heading"><small>${titleFor(b)}${tag?'　'+tag:''}</small><b>${b.name}</b></div>
      <div class="place-actions">
        ${hudBtn('prev','上一站','back')}
        <button data-world="detail">地点详情</button>
        ${story?`<button data-world="stories" data-id="${story.index}">${icon('mic')}听原声</button>`:''}
        ${e==null?'':`<button class="inspect" data-action="gallery" data-value="${e}">${icon('cube')}动手玩</button>`}
        ${canUpgrade(this.s,id)?`<button data-action="upgrade" data-value="${id}">升级 ${cost(this.s,id)}</button>`:''}
        ${hudBtn('next','下一站','next')}
      </div>
      ${hudBtn('home','退出近览','close')}`;
    this.info.hidden=false;
  }
  keyboard(e){
    if(this.paused||e.altKey||e.ctrlKey||e.metaKey||e.target.closest('input,textarea,select'))return;
    if(e.code==='Escape'){
      if(this.activity?.overlay){this.activity.menu(null);e.preventDefault();return;}
      if(this.settings.mode!=='follow')this.mode('home');
      else if(document.body.classList.contains('wide-world'))this.mode('wide');
      else return;
      e.preventDefault();return;
    }
    if(this.special){this.keyExtra(e);return;}
    if(e.target!==this.canvas)return;
    switch(e.key){
      case 'ArrowRight':this.rotate(-.143,0);break;
      case 'ArrowLeft':this.rotate(.143,0);break;
      case 'ArrowUp':this.rotate(0,.109);break;
      case 'ArrowDown':this.rotate(0,-.109);break;
      case '+':case '=':this.zoom(.832);break;
      case '-':this.zoom(1.21);break;
      case 'Home':this.mode('home');break;
      case 'Enter':this.settings.mode==='visit'?this.mode('detail'):this.visit(current(this.s).pos);break;
      default:return;
    }
    e.preventDefault();
  }
  mode(op,index){
    this.ensure();
    switch(op){
      case 'plus':this.zoom(.825);break;
      case 'minus':this.zoom(1.217);break;
      case 'home':this.exitExtra();this.fly(follow());this.canvas.focus({preventScroll:true});break;
      case 'map':this.exitExtra();this.fly(this.settings.mode==='map'?follow():wide(),.698);break;
      case 'sun':{
        const next=(followTime(this.s,this.prefs)+1)%3;
        this.api.light(next);this.hint(skyLabels[next]+' · 再点一哈换光线');
        this.renderControls();this.invalidate();break;
      }
      case 'wide':document.body.classList.toggle('wide-world');this.renderControls();this.invalidate();break;
      case 'detail':this.api.open('plot',this.settings.index);break;
      case 'prev':case 'next':if(this.settings.mode==='visit')this.visit(mod(this.settings.index+(op==='next'?1:-1),this.route.length));break;
      case 'voices':this.api.open('soundtrip','intro');break;
      default:return this.extraAction(op,index);
    }
    return true;
  }
  exitExtra(){
    this.extraMoving=false;
    if(!this.activity)return;
    this.clearInput();
    this.activity.dispose();this.activity=null;
    clearTimeout(this.tipTimer);this.tip.hidden=true;
    this.river=null;
    this.panel.replaceChildren();
    document.body.classList.remove('city-trip');
    this.api.sightseeing(false);
  }
  startExtra(kind,index,wait=false){
    if(kind==='fly'&&!hasNarratives)return false;
    this.exitExtra();
    this.clearInput();
    this.api.sightseeing(true);
    this.tip.hidden=true;
    document.body.classList.add('city-trip');
    this.activity=kind==='river'?new RiverRun(this):new VoiceWalk(this,index,wait);
    this.invalidate();return true;
  }
  extraAction(op,index){
    if(op==='river')return this.startExtra('river');
    if(op==='stories'||op==='standby')return this.startExtra('fly',index,op==='standby');
    return this.activity?.action(op,index);
  }
  stepExtra(t,dt){this.activity?.step(t,dt);}
  dragExtra(x,y,dx,dy){this.activity?.drag(x,y,dx,dy);}
  pickExtra(x,y,ray){this.activity?.pick?.(x,y,ray);}
  keyExtra(e){this.activity?.key(e);}
}

