import * as T from 'three';
import {PI,tau,sin,cos,min,max,point,clip,lerp,build} from './sculpt.js';
import {RX,RZ,landscape,metropolis,outlands,siteAt,flags,tokenStand,
  hoop,junk,railPoint,train,bridgeAngle,heron,wings,skiff,top,riverLantern,bridgeLight,sweep,foam} from './jiangcheng.js';
import {mascot} from './crafts.js';
import {wildlife} from './porpoise.js';
import {cook} from './soup.js';
import {dicePair} from './toss.js';
import {gates} from './course.js';
import {CHARACTERS,boardFor} from './data.js';
const paint=i=>parseInt(CHARACTERS[i].color.slice(1),16);
const ease=t=>t*t*(3-2*t);
export const mod=(a,n)=>(a%n+n)%n;
export const angleLerp=(a,b,v)=>a+(mod(b-a+PI,tau)-PI)*v;
export function createCity(r){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.089,188);
  const geometries=new Set();
  const make=(shape,moving=true,group=scene,mat=r.material)=>{
    const mesh=new T.Mesh(shape.isBufferGeometry?shape:build(shape),mat);
    geometries.add(mesh.geometry);
    mesh.userData.moving=moving;group.add(mesh);return mesh;
  };
  const riverbank=make(outlands,false,scene,r.rim);
  const city=make(metropolis,false);
  const scenery=new T.Group();scene.add(scenery);
  const lotFlags=new T.Group();scene.add(lotFlags);
  const trainMesh=make(train);trainMesh.scale.setScalar(.74);
  const ferry=make(junk);ferry.scale.setScalar(.773);
  const canoe=make(skiff);canoe.scale.setScalar(.672);canoe.visible=false;
  const found=make(riverLantern);found.visible=false;
  const dolphin=wildlife(make);
  const drift=make(foam,true,canoe);
  const rowers=[-1,1].map(s=>{
    const p=make(m=>sweep(m,s),true,canoe);
    p.position.set(.492,.5,.263*s);return p;
  });
  const souvenirs=gates.map((gate,i)=>{
    const lamp=make(bridgeLight);lamp.visible=false;
    lamp.position.copy(railPoint(1.161+i*2.517));
    lamp.position.y=2.287;lamp.position.z+=.654;
    return lamp;
  });
  let pilot,kitchen;
  const birds=[0,1,2].map((i)=>{
    const body=make(heron),right=make(wings,true,body),left=make(wings,true,body);
    left.scale.x=-1;body.scale.setScalar(.568-i*.044);
    return {body,left,right};
  });
  const tokens=CHARACTERS.map((_,id)=>{
    const base=new T.Group();scene.add(base);base.userData.moving=true;
    const body=make(m=>mascot(m,id),true,base);body.position.y=.137;
    const stand=make(m=>tokenStand(m,paint(id)),true,base);
    const halo=make(m=>hoop(m,0x1ffde58,.546,.052),true,base);
    halo.position.y=.064;
    return {base,body,stand,halo,id};
  });
  const mark=make(m=>hoop(m,0x1ffda47,.87,.046));
  const halo=make(m=>hoop(m,0x1fff9a6,.726,.032));
  const glints=make(m=>{for(let i=0;i<22;i++){
    const a=i*2.3999;
    m.ball(i%3===0?0x1ffffde:0x1ffbf37,sin(a)*(.788+m.seed()*.477),m.seed()*1.522,cos(a)*(.788+m.seed()*.477),m.seed()*.044+.02);
  }});
  const steps=Array.from({length:12},()=>make(m=>{
    m.post(0xd34e24,0,.057,0,.332,.071,20,.337);
    m.post(0x1ffe075,0,.102,0,.343,.045,20,.328);
  }));
  // A short ring at the actual point where the player tapped an instrument.
  const echo=make(m=>hoop(m,0x1ffe693,.309,.022));
  echo.visible=false;echo.userData.struck=-10;
  const throwDice=dicePair(make,scene);
  r.add(scene);
  halo.visible=false;
  let layout,route,season,plots=[],s,lastLand='',lastGame;
  let leap,buildAt,clipRadius=10;
  const aim=point(),focus=point(),dir=point();
  let startTime=0,rewardAt=-20;
  function clear(group){
    for(const obj of group.children){
      obj.geometry.dispose();
      geometries.delete(obj.geometry);
    }
    group.clear();
  }
  function sync(game,index,trip,from,duration,now){
    s=game;
    const map=boardFor(s);
    if(map!==route||season!==index){
      clear(scenery);season=index;route=map;
      layout=landscape(route,index);plots=layout.sections.map((g,i)=>{
        const p=make(g,false,scenery);p.userData.id=i;return p;
      });
      lastLand='';r.shadow();
    }
    const hash=s.land.map(l=>l?paint(s.players[l.owner].character)+'-'+l.level:'').join(',');
    if(lastLand!==hash){
      const prev=lastLand.split(',');
      clear(lotFlags);
      s.land.forEach((l,i)=>{
        if(!l)return;
        const f=make(m=>flags(m,paint(s.players[l.owner].character),l.level),false,lotFlags);
        const b=layout.sites[i];f.position.set(b.x,0,b.z);f.rotation.y=b.yaw;
        f.userData.id=i;
        if(lastGame===s&&lastLand&&prev[i]!==paint(s.players[l.owner].character)+'-'+l.level){
          buildAt=b;rewardAt=now;
        }
      });
      lastLand=hash;r.shadow();
    }
    lastGame=s;
    const active=s.players[s.turn];
    if(from!==null&&duration>0)leap={from,who:s.turn,to:active.pos,start:now,duration};
    else if(leap&&(leap.who!==s.turn||leap.to!==active.pos||s.phase==='ready'))leap=null;
    mark.visible=!!trip?.total&&trip.done<trip.total;
    if(mark.visible)mark.position.copy(layout.sites[trip.to].pos).y+=.076;
    steps.forEach((o,i)=>{
      o.visible=!!trip?.total&&i<trip.total&&i>=trip.done;
      if(o.visible)o.position.copy(layout.sites[(trip.from+i+1)%route.length].pos);
    });
    for(const token of tokens){
      const player=s.players.find(p=>p.character===token.id);
      token.base.visible=!!player&&!player.out;
      if(!token.base.visible)continue;
      const others=s.players.filter(p=>!p.out&&p.pos===player.pos)
        .sort((a,b)=>Number(b===active)-Number(a===active));
      token.index=others.indexOf(player);token.count=others.length;
      token.isCurrent=active===player;token.halo.visible=token.isCurrent;
      token.cell=player.pos;
    }
  }
  function guideProgress(now){
    if(!leap)return s.players[s.turn].pos;
    const t=clip((now-leap.start)/leap.duration);
    return t>=1?leap.to:leap.from+ease(t);
  }
  function setCamera(v,w,h,now){
    const narrow=clip((1.1-w/h)/.61);
    camera.aspect=w/h;
    let heading=v.yaw,height=v.pitch,distance=v.distance;
    let fov=41.75+narrow*7;
    clipRadius=8;
    if(v.mode==='map'){
      height=clip(height,.644,1.541);
      const shift=clip((camera.aspect-.68)*2);
      // Leave enough room under the near bank for the dice receipt.
      aim.set(1.323*shift*sin(heading),.252,1.323*shift*cos(heading));
      distance=max(h<421?55.9:49.8,60.7/camera.aspect)*v.zoom;
      fov=46;clipRadius=0;
    }else if(v.mode==='fly'){
      aim.set(v.x,v.y,v.z);fov=v.fov||39;clipRadius=7;
    }else if(v.mode==='river'){
      aim.set(v.x,v.y??.624,v.z);fov=v.fov||52;
      clipRadius=0;
    }else{
      const idx=v.mode==='follow'?guideProgress(now):v.index;
      const site=siteAt(idx,route.length);
      if(v.mode==='visit'){
        const exhibit=route[idx],scale=layout.sites[idx].scale||1;
        aim.copy(site.landmark);aim.y=.878+(v.floor-.878)*scale;
        if(exhibit.art===0)aim.set(site.landmark.x,3.282,site.landmark.z-.94);
        else if(exhibit.type==='start'){
          aim.set(site.x,1.792,site.z-.114);distance=5.893;
        }else distance*=scale;
        distance*=v.zoom;
      }else{
        const k=clip((v.zoom-.467)/.533)*clip(1-Math.abs(v.yaw)*.312)*clip(1.24-v.pitch);
        aim.copy(site.pointAt(v.offset||0,(-1.88-narrow*.32)*k,1.478+(1.412+narrow*.33)*k));
        distance=(16.863+1.45*narrow)*v.zoom;
      }
      heading+=site.yaw;
    }
    if(v.mode!=='map')clipRadius=distance+.331;
    if(v.aim)aim.copy(v.aim);
    if(v.dist)distance=v.dist;
    if(v.heading!==undefined)heading=v.heading;
    if(v.tilt!==undefined)height=v.tilt;
    if(v.angle!==undefined)fov=v.angle;
    focus.set(sin(heading)*cos(height),sin(height),cos(heading)*cos(height));
    camera.position.copy(aim).addScaledVector(focus,distance);
    camera.near=max(.065,distance*.004);
    camera.far=max(181,distance+120);
    camera.fov=fov;
    camera.lookAt(aim);camera.updateProjectionMatrix();camera.updateMatrixWorld();
    return {heading,height,distance,fov,aim:aim.clone()};
  }
  function animate(t,now,river,lights){
    const play=river?.playing;
    dolphin.update(river);
    const d=mod(1.267*t+4.629,18.5)-2.87;
    trainMesh.position.copy(railPoint(d));
    trainMesh.rotation.y=bridgeAngle;trainMesh.visible=d>1.475&&d<11.161;
    const a=.067*t+1.432;
    ferry.position.set(4.872*sin(a)+.868,.031+.014*sin(1.361*t),2.312+2.472*cos(a));
    ferry.rotation.set(.024*sin(1.1*t),Math.atan2(2.472*sin(a),4.872*cos(a)),.013*cos(1.31*t),'YXZ');
    canoe.visible=!!play;ferry.visible=!play;
    found.visible=halo.visible=!!play&&river.leg<gates.length&&!river.moored;
    for(let i=0;i<souvenirs.length;i++)souvenirs[i].visible=!!((lights||0)&(1<<i));
    if(play){
      if(!pilot||pilot.userData.owner!==river.who){
        if(pilot){canoe.remove(pilot);geometries.delete(pilot.geometry);pilot.geometry.dispose();}
        pilot=make(m=>mascot(m,river.who),true,canoe);
        pilot.userData.owner=river.who;
        pilot.position.set(.573,.315,0);
        pilot.rotation.y=1.57;pilot.scale.setScalar(.519);
      }
      const v=clip(river.speed*.43);
      const stroke=t*6;
      pilot.rotation.x=.13*v*sin(stroke+.35);
      rowers.forEach((o,i)=>{
        o.rotation.y=(i?-1:1)*(.152+sin(stroke)*.674)*v;
        o.rotation.x=(i?-1:1)*(.144+.239*cos(stroke))*v;
      });
      drift.visible=v>.069;
      drift.position.set(-.343,-.143+.029*cos(stroke),0);
      drift.scale.x=.581+.63*v;
      if(found.visible){
        const g=gates[river.leg];
        found.position.set(g.x,.05+.055*sin(2.11*t),g.z);
        found.rotation.y=t*.323;found.rotation.z=sin(2.318*t)*.035;
        halo.position.set(g.x,.04,g.z);halo.scale.setScalar(.846+.125*sin(3.659*t));
      }
      canoe.position.set(river.x,.072+.036*sin(t*2.642),river.z);
      canoe.rotation.set(.032*sin(t*1.243)-river.bank,river.heading,.032*cos(t*2.16),'YXZ');
    }
    for(let i=0;i<birds.length;i++){
      const {body,left,right}=birds[i];
      const s=.113*t+.512-.113*i;
      body.position.set(7.568*sin(s)-.817,.372*sin(t*.669+i)+5.715-.434*i,6.311*cos(s)-1.15*i);
      body.rotation.y=s+PI/2;body.rotation.z=-.082*sin(s);
      left.rotation.z=right.rotation.z=.565*sin(3.96*t+i*.9)+.047;
    }
    for(const token of tokens){
      if(!token.base.visible)continue;
      const {base,body,halo:light,cell,count,index,isCurrent}=token;
      const jump=isCurrent&&leap?clip((now-leap.start)/leap.duration):1;
      const pt=jump<1?siteAt(leap.from+ease(jump),route.length):layout.sites[cell];
      const size=count===1?1:count===2?.878:count===3?(index===0?.875:.68):count===4?(index===0?.837:.607):count===5?(index===0?.72:.56):(index===0?.68:.53);
      let ox=0,oz=0;
      if(count===2)ox=(index-.5)*1.044;
      else if(count===3){ox=[0,-.765,.765][index];oz=index===0?.362:-.218;}
      else if(count===4){ox=[-.275,-.962,.414,.97][index];oz=[.379,-.228,-.041,-.473][index];}
      else if(count===5){ox=[0,-.86,.86,-.56,.56][index];oz=[.48,.24,.24,-.52,-.52][index];}
      else if(count===6){ox=[0,-.9,.9,-.84,0,.84][index];oz=[.5,.34,.34,-.44,-.56,-.44][index];}
      else if(count>6){
        const a=index*tau/count;
        ox=sin(a)*.86;oz=cos(a)*.52;
      }
      const x=ox*min(1,pt.w/2.38),z=oz;
      const y=top+.016+sin(jump*PI)*.688;
      base.position.copy(pt.pointAt(x*jump,z*jump,y));
      const look=Math.atan2(camera.position.x-base.position.x,camera.position.z-base.position.z);
      const turn=sin(PI*jump)*.79;
      base.rotation.y=angleLerp(look+.065*sin(t*1.86+token.id),pt.yaw-PI/2,turn);
      base.rotation.z=-.108*sin(jump*tau);
      base.scale.setScalar(lerp(.969,size,ease(jump)));
      const hello=clip((now-(token.hello??-10))/.714),lift=sin(hello*PI);
      body.position.y=.137+.018*(1+sin(t*2.7+token.id))+.459*lift*lift;
      body.rotation.z=.264*lift*sin(hello*tau);
      body.rotation.y=.401*lift*cos(hello*tau);
      body.scale.y=1+.015*cos(t*2.66+token.id)+.096*sin(jump*tau)-.137*lift*cos(hello*tau);
      light.scale.setScalar(1+.034*sin(4*t));
    }
    const elapsed=(now-echo.userData.struck)/.362;
    echo.visible=elapsed>=0&&elapsed<1;
    if(echo.visible){
      echo.scale.setScalar((.31+.769*elapsed)*echo.userData.size);
      echo.quaternion.copy(camera.quaternion);echo.rotateX(PI/2);
    }
    glints.visible=!!buildAt&&now-rewardAt<1.07;
    if(glints.visible){
      const a=clip((now-rewardAt)/1.07);
      glints.position.copy(buildAt.pos);glints.position.y+=2.176*sin(PI*a);
      glints.rotation.y=2.95*a;glints.scale.setScalar(.37+sin(a*PI));
    }
    mark.scale.setScalar(.947+.049*sin(6*t));
  }
  function draw(state,moving){
    const {now,t,skyId,river}=state;
    animate(t,now,river,state.lights);
    if(state.soup&&!kitchen)kitchen=cook(scene,make);
    kitchen?.update(state.soup,t);
    throwDice(camera,state.toss,now);
    r.render(scene,camera,{...state,aim,clipRadius,tokens,boat:river?.playing?canoe:ferry},moving);
  }
  function project(p,w,h,target=point()){
    target.copy(p).project(camera);
    const ok=target.z>0&&target.z<1;
    target.x=(target.x+1)*w*.5;target.y=(1-target.y)*h*.5;target.z=ok?1:0;
    return target;
  }
  function dispose(){
    for(const g of geometries)g.dispose();
    geometries.clear();r.dispose();
  }
  return {camera,scene,aim,setCamera,draw,project,sync,dispose,guideProgress,
    get pot(){return kitchen?.pan;},get sites(){return layout.sites;},get plots(){return plots;},
    halo,found,souvenirs,mark,tokens,echo,dolphin,riverbank,city,canoe,ferry,trainMesh,birds,r};
}

