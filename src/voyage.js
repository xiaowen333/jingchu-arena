import * as T from 'three';
import {gates,castOff,sail,constrain} from './course.js';
import {point,PI,clip,lerp} from './sculpt.js';
import {icon} from './art.js';
import {current} from './game.js';
import {hasNarratives} from './stories.js';
import {play,playObject,unlock} from './sound.js';
const key='jingchu.lights.1';
export let lights=0;
try{const value=Number(localStorage.getItem(key));if(Number.isInteger(value)&&value>=0&&value<32)lights=value;}catch{}
const routes=[[0,1,2],[2,0,1],[1,2,0]];
const sea=new T.Plane(point(0,1,0),0);
const pressed=(keys,first,second)=>keys.has(first)||keys.has(second)?1:0;
const control=(id,text,sym,show=true)=>`<button data-world="${id}" aria-label="${text}" title="${text}">${icon(sym)}${show?'<span>'+text+'</span>':''}</button>`;
export class RiverRun{
  constructor(board){
    this.board=board;this.view=board.panel;
    this.q=sel=>this.view.querySelector(sel);
    this.who=current(board.s).character;this.fromSky=board.prefs.light;
    this.sky=typeof this.fromSky==='number'?this.fromSky:1;
    this.high=false;
    this.run=0;this.off=false;
    this.restart();
  }
  restart(){
    this.boat=this.board.river={...castOff(),who:this.who};
    this.run++;this.correct=0;this.won=0;
    this.selected=null;this.moving=false;this.distance=0;
    this.clock=0;this.splash=0;
    this.view.innerHTML=`<div class="river-shade"></div>
      <div class="experience-header">
        ${control('home','返回棋盘','back')}
        <div class="walk-tags">
          ${control('survey','俯瞰','map')}
          ${control('lighttime','切换光线','sun',false)}
          ${control('wide','切换沉浸视角','expand',false)}
        </div>
      </div>
      <div class="river-sign"><div><h2>江上寻灯</h2>
        <b class="river-count"></b></div><div class="river-trail">${gates.map(g=>`<span>${g.key}</span>`).join('')}</div>
      </div>
      <button class="beacon" data-world="guide"></button>
      <div class="river-touch">
        <div class="pilot-stick" role="group" aria-label="拖动摇杆，向上前进、向下后退、向左右转向" title="也可用方向键或 WASD 掌舵">
          <span></span><i></i>
        </div>
        <div class="river-steps">
          <p>点江面或拖摇杆掌舵<span>，也可按方向键</span></p>
          ${control('pilot','驶向江灯','boat')}
        </div>
      </div>
      <div class="walk-overlay river-quiz" hidden></div>`;
    this.stick=this.q('.pilot-stick');this.knob=this.stick.querySelector('i');
    this.pin=this.q('.beacon');this.auto=this.q('[data-world=pilot]');
    this.sign=this.q('.river-count');this.card=this.q('.river-quiz');
    this.stick.onpointerdown=e=>{
      if(e.button!==0)return;
      e.preventDefault();this.stick.setPointerCapture(e.pointerId);this.pressed=e.pointerId;
      unlock();this.steer(e);
    };
    this.stick.onpointermove=e=>{if(e.pointerId===this.pressed)this.steer(e);};
    this.stick.onpointerup=this.stick.onlostpointercapture=this.stick.onpointercancel=e=>{if(e.pointerId===this.pressed)this.neutral();};
    this.board.canvas.focus({preventScroll:true});
    this.updateMeter();this.board.fly(this.camera(),.785);
  }
  steer(e){
    const box=this.stick.getBoundingClientRect(),r=box.width*.5;
    this.inputs={x:-(e.clientY-box.top-r)/(r*.67),z:(e.clientX-box.left-r)/(r*.67)};
    if(this.boat.goal){this.boat.goal=null;this.updateMeter();}
    this.board.invalidate(.16);
  }
  neutral(){
    this.pressed=null;this.inputs=null;this.knob.style.translate='';
  }
  pause(){
    this.neutral();this.board.keys.clear();
    this.boat.goal=null;
    this.boat.dx=this.boat.dz=this.boat.speed=this.boat.bank=0;
    this.updateMeter();
  }
  dispose(){
    this.pause();this.off=true;
    delete this.view.dataset.lights;delete this.view.dataset.boat;delete this.view.dataset.progress;
    delete this.view.dataset.stage;
  }
  get goal(){return gates[this.boat.leg];}
  updateMeter(){
    const {leg,goal,moored}=this.boat;
    this.view.dataset.progress=leg;
    this.view.dataset.stage=leg===gates.length?'complete':moored?'question':'helm';
    this.view.dataset.lights=lights;
    this.sign.textContent=`${leg} / ${gates.length}`;
    this.view.querySelectorAll('.river-sign .river-trail span').forEach((e,i)=>{
      e.className=i<leg?(this.won&1<<i?'collected':'miss'):i===leg?'lit':'';
    });
    this.auto.setAttribute('aria-pressed',String(!!goal));
    this.auto.querySelector('span').textContent=goal?'停船':'驶向江灯';
    const survey=this.q('[data-world=survey]');
    survey.setAttribute('aria-pressed',String(this.high));
    survey.querySelector('span').textContent=this.high?'跟船':'俯瞰';
    survey.setAttribute('aria-label',this.high?'跟船':'俯瞰');
    this.q('[data-world=lighttime]').innerHTML=icon(['sun','sunset','moon'][this.sky]);
    this.pin.hidden=!!moored;
  }
  camera(){
    const v=this.boat,g=this.goal,width=this.board.w||this.board.host.clientWidth,h=this.board.h||this.board.host.clientHeight;
    const slim=clip(1.497-width/h);
    // Heading stays downstream on screen. This also keeps touch steering stable
    // when turning across the camera or reversing to a missed lantern.
    const look=g?clip((g.z-v.z)*.273,-.88,.88):0;
    const x=this.high?v.x+.66:v.x+1.055;
    const z=v.z+look;
    return {mode:'river',x,y:this.high?.22:.599,z,yaw:-PI/2,pitch:this.high?1.159:.291+.073*slim,sky:this.sky,
      distance:this.high?9.84+slim*3.93:4.921+slim*.89,
      fov:this.high?52:48+8*slim};
  }
  label(){
    const g=this.goal;
    if(!g||this.boat.moored)return;
    const {city,w,h}=this.board;
    const p=city.project(point(g.x,1.33,g.z),w,h);
    const off=!p.z||p.x<17||p.x>w-17||p.y<.162*h||p.y>.772*h;
    const along=g.x-this.boat.x,across=g.z-this.boat.z;
    const offset=off?(Math.abs(across)>Math.abs(along)?across>0?' →':' ←':along<0?' ↓':' ↑'):'';
    let x=clip(p.x,Math.min(w*.34,73),w-Math.min(w*.34,73)),y=clip(p.y,.254*h,.711*h);
    if(!p.z){x=w*(across<0?.38:.63);y=h*.688;}
    const txt=g.name+offset;
    if(this.pin.textContent!==txt)this.pin.textContent=txt;
    this.pin.style.left=x.toFixed(1)+'px';this.pin.style.top=y.toFixed(1)+'px';
    this.pin.classList.toggle('away',off);
  }
  step(t,dt){
    const b=this.boat;
    if(b.moored){
      this.board.extraMoving=false;
      return;
    }
    const k=this.board.keys;
    const stick=this.inputs||{x:pressed(k,'ArrowUp','KeyW')-pressed(k,'ArrowDown','KeyS'),z:pressed(k,'ArrowRight','KeyD')-pressed(k,'ArrowLeft','KeyA')};
    const len=Math.hypot(stick.x,stick.z),scale=28/Math.max(1,len);
    if(len||this.moving)this.knob.style.translate=`${stick.z*scale}% ${-stick.x*scale}%`;
    const before=b.goal;
    const landed=sail(b,dt,stick);
    this.moving=!!len;
    if(b.goal!==before)this.updateMeter();
    this.clock+=dt;
    b.slimRiver=this.board.w<this.board.h;
    if(!this.board.prefs.reduce)b.wildTime=this.clock;
    else delete b.wildTime;
    if(this.clock>this.splash&&b.speed>1){
      playObject('water',{rate:.9+Math.sin(this.clock*5)*.08,level:.17});
      this.splash=this.clock+1.34;
    }
    this.view.dataset.boat=b.x.toFixed(2)+','+b.z.toFixed(2);
    if(landed){
      b.moored=true;this.pause();
      playObject(this.goal.chime,{level:.795});
      this.showQuestion();
    }
    const target=this.camera(),v=this.board.settings;
    const ease=1-Math.exp(-dt*6.464);
    v.x=lerp(v.x,target.x,ease);v.z=lerp(v.z,target.z,ease);
    if(Math.abs(v.x-target.x)+Math.abs(v.z-target.z)<.003){v.x=target.x;v.z=target.z;}
    this.board.extraMoving=!!(v.x!==target.x||v.z!==target.z||b.goal||len||b.speed);
  }
  setModal(visible){
    for(const el of this.view.children)if(el!==this.card)el.inert=visible;
    this.board.tip.hidden=true;
  }
  showQuestion(){
    const g=this.goal,b=this.boat,done=this.selected!==null;
    const good=this.selected===g.answer;
    this.card.hidden=false;
    this.setModal(true);
    const order=routes[(this.run-1)%routes.length];
    this.card.innerHTML=`<section role="dialog" aria-label="${g.name}谜题">
      <header><h3>${g.name}</h3><div class="river-badge">${g.key}</div></header>
      <p>第 ${b.leg+1} 盏 · 答对点亮桥灯</p><h4>${g.q}</h4>
      <div class="walk-answers">${order.map(i=>`<button data-world="lamp-answer" data-id="${i}" class="${done?(i===g.answer?'right':i===this.selected?'miss':''):''}" ${done?'disabled':''}>${g.choices[i]}</button>`).join('')}</div>
      ${done?`<div class="river-explanation" role="status"><b>${good?'答对了，桥灯亮啦！':'原来是“'+g.choices[g.answer]+'”'}</b><p>${g.detail}</p></div>
        <div class="walk-actions">${good?'':control('again-lamp','再答一次','restart')}${control('later',b.leg===4?'查看成果':'继续航行','next')}</div>`:''}
    </section>`;
    this.card.querySelector('button:not(:disabled)')?.focus({preventScroll:true});
    this.updateMeter();this.board.invalidate();
  }
  result(){
    const count=this.boat.lights;
    this.card.hidden=false;
    this.card.innerHTML=`<section role="dialog" aria-label="江上寻灯成果">
      <header><h3>${count===5?'五灯齐明':'平安靠岸'}</h3>${icon('trophy')}</header>
      <p>本次点亮 ${count} / 5 盏 · 一次答对 ${this.correct} 题</p>
      <div class="river-trail">${gates.map((g,i)=>`<span class="${lights&1<<i?'collected':''}">${g.key}</span>`).join('')}</div>
      <p>${lights===31?'五盏桥灯都亮了，回棋盘看看江城夜色吧。':'答对的灯会留在大桥上。下次还能点亮剩下的灯。'}</p>
      <div class="walk-actions">${control('retry-river','再航一趟','restart')}${control('home','返回棋盘','home')}</div>
      ${hasNarratives?control('stories','听武汉人讲武汉','mic'):''}
    </section>`;
    this.updateMeter();this.card.querySelector('button')?.focus({preventScroll:true});
  }
  action(op,index){
    const b=this.boat;
    if(op==='retry-river'){this.restart();return true;}
    if(op==='survey'){this.high=!this.high;this.updateMeter();this.board.fly(this.camera());return true;}
    if(op==='lighttime'){this.sky=(this.sky+1)%3;this.board.settings.sky=this.sky;this.updateMeter();this.board.invalidate();return true;}
    if(!this.goal)return false;
    if(op==='pilot'||op==='guide'){
      if(b.moored)return true;
      if(op==='pilot'&&b.goal){
        b.goal=null;b.dx=b.dz=b.speed=0;
      }else{
        this.board.keys.clear();this.neutral();
        b.goal=this.goal;
        playObject('water',{level:.38});
      }
      this.updateMeter();this.board.invalidate();
      return true;
    }
    if(op==='lamp-answer'&&b.moored&&this.selected===null){
      this.selected=Number(index);
      const good=this.selected===this.goal.answer;
      if(good){
        if(!b.route[b.leg])this.correct++;
        b.lights++;this.won|=1<<b.leg;lights|=1<<b.leg;
        try{localStorage.setItem(key,lights);}catch{}
        playObject('plucks',{rate:1.07,level:.79});
      }else play('expense');
      b.route[b.leg]=true;this.showQuestion();return true;
    }
    if(op==='again-lamp'&&b.moored&&this.selected!==this.goal.answer){
      this.selected=null;this.showQuestion();return true;
    }
    if(op==='later'&&b.moored&&this.selected!==null){
      b.leg++;this.selected=null;
      if(!this.goal){play('win');this.result();return true;}
      this.card.hidden=true;this.card.replaceChildren();this.setModal(false);
      this.board.canvas.focus({preventScroll:true});
      b.moored=false;this.updateMeter();this.board.invalidate();return true;
    }
    return false;
  }
  setCourse(dest){
    const b=this.boat;
    if(!dest||b.moored)return;
    b.goal=constrain(dest.x,dest.z);
    this.board.ripple=[b.goal.x,b.goal.z,this.board.clock];
    this.updateMeter();this.board.invalidate(.13);
  }
  drag(x,y){
    const {w,h,city}=this.board;
    const ray=new T.Raycaster();
    ray.setFromCamera({x:x/w*2-1,y:1-y/h*2},city.camera);
    const dest=ray.ray.intersectPlane(sea,point());
    this.setCourse(dest);
  }
  pick(x,y,ray){
    if(this.boat.moored)return;
    const {city}=this.board;
    const animal=city.dolphin.animal;
    if(animal.visible){
      const p=city.project(animal.position,this.board.w,this.board.h);
      if(ray.intersectObject(animal,true).length||p.z&&Math.hypot(p.x-x,p.y-y)<31){
        playObject('water',{rate:1.33,level:.33});
        this.board.hint('长江江豚 · 圆脑袋，背上没有背鳍',3120);
        const {x,z}=animal.position;
        this.board.ripple=[x,z,this.board.clock];this.board.invalidate(.27);
        return;
      }
    }
    if(ray.intersectObject(city.found)[0])this.action('guide');
    else this.setCourse(ray.ray.intersectPlane(sea,point()));
    playObject('water',{rate:1.055,level:.33});
  }
  key(e){
    if(this.boat.moored)return;
    if(e.code==='Space'){
      if(e.target.closest('button'))return;
      e.preventDefault();if(!e.repeat)this.action('pilot');return;
    }
    if(!/^(Key[ASDW]|Arrow(Up|Left|Down|Right))$/.test(e.code))return;
    e.preventDefault();unlock();this.board.keys.add(e.code);this.board.invalidate(.32);
  }
}
