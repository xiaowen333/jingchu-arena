// Yangtze finless porpoise. Short rounded head, small flippers, horizontal
// flukes, no beak and no tall dorsal fin. The tail follows a separate joint.
import {sin,cos,PI,tau,clip,point} from './sculpt.js';

function body(m){
  const ash=0x536e7f;
  const rows=[[-.617,.045,.079],[-.492,.087,.113],[-.275,.127,.181],
    [-.048,.172,.206],[.19,.186,.208],[.304,.156,.172],[.386,.12,.12],[.441,.088,.081],[.462,.044,.044],[.469,.002,.004]];
  const top=([x])=>.042-.173*x*x;
  let prior;
  for(const section of rows){
    const [x,w,h]=section;
    const start=m.xyz.length/3;
    for(let j=0;j<20;j++){
      const a=j*tau/20,v=cos(a);
      const col=v<-.36?0xd7e0da:v<-.07?0xa0b6b8:v>.471?ash:0x8099a2;
      const nx=x>.192?(x-.192)*2.93:x<-.15?-.175:0;
      const normal=point(nx,v,sin(a)).normalize();
      m.vertex(x,top(section)+v*h,w*sin(a),normal.x,normal.y,normal.z,col);
      const k=(j+1)%20;
      if(prior!==undefined)m.ix.push(prior+j,prior+k,start+j,start+j,prior+k,start+k);
    }
    prior=start;
  }
  m.ball(0xcbd6cf,.367,-.041,0,.096,.044,.105,12);
  m.ball(0x334452,.21,.244,0,.026,.009,.028);
  for(const s of [-1,1]){
    m.ball(0x1a2a31,.308,.028,s*.156,.019,.023,.013,9);
    m.ball(0xfafad9,.315,.038,s*.166,.006);
    m.beam(0x283637,[.353,-.022,s*.136],[.437,-.042,s*.071],.006,.005);
    m.beam(0x283637,[.437,-.042,s*.071],[.46,-.042,0],.005);
    m.beam(ash,[.121,-.072,s*.12],[-.029,-.132,s*.292],.06,.036,8);
    m.beam(ash,[-.029,-.132,s*.292],[-.114,-.15,s*.313],.036,.005,8);
  }
}
function flukes(m){
  m.ball(0x6a8493,-.054,.007,0,.211,.071,.053,11,6,0,.123);
  for(const s of [-1,1])m.at(-.231,.008,0,s*.444,1,()=>{
    m.ball(0x708896,0,0,s*.111,.067,.023,.163,12,6);
  });
}
export function wildlife(make){
  const animal=make(body),tail=make(flukes,true,animal);
  tail.position.set(-.56,-.015,0);animal.visible=false;
  const splash=make(m=>{
    for(let i=0;i<43;i++){
      const a=tau*i/43;
      m.beam(0x1a5ebdf,[cos(a)*.467,0,sin(a)*.277],[cos(a+.131)*.461,0,sin(a+.131)*.273],.013,.003,4);
    }
  });
  splash.visible=false;
  // Pick a place in the water alongside the route at the start of each
  // pass. Its position then stays in world space as the boat travels on.
  let previous,episode,x,z,sign;
  return {animal,update(boat){
    const t=boat?.wildTime;
    if(!boat||t===undefined||boat.moored){
      animal.visible=splash.visible=false;return;
    }
    const pass=Math.floor(t/8.68),a=t-pass*8.68;
    if(boat!==previous||pass!==episode){
      previous=boat;episode=pass;
      const bank=boat.z<2.78?1:-1;
      x=clip(boat.x+1.681,-7.78,8.66);
      z=clip(boat.z+bank*(boat.slimRiver ? .864 : 1.146),.491,4.91-.159*x);
      sign=(pass%2?1:-1)*bank;
    }
    // A shallow arc and a second breath at the surface. All underwater
    // geometry is clipped by the same plane as the hull.
    const u=a/4.66,pitch=.328*cos(u*PI*3);
    const height=-.349+.457*sin(u*PI)+.176*sin(u*PI*3);
    animal.visible=u<1&&height>-.282;
    splash.visible=u<1&&height>-.217;
    if(!animal.visible)return;
    animal.position.set(x+(u-.5)*.874,height,z+sign*(u-.5)*(boat.slimRiver ? .914 : 1.52));
    animal.rotation.set(-.047,-sign*1.049,pitch,'YXZ');
    tail.rotation.z=-.349*cos(u*PI*8);
    splash.position.copy(animal.position);splash.position.y=.026;
    splash.rotation.y=animal.rotation.y;
    splash.scale.setScalar(.822+.197*sin(t*6.671)+height*.437);
  }};
}

