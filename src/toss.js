import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {pips} from './art.js';
import {clip,PI,build} from './sculpt.js';

// A tactile ivory die. The ornamental sides have no counts. The face uses
// exactly the same set of dots as the receipt, and never generates a number.
function shell(m){
  const rounded=new RoundedBoxGeometry(1,1,1,3,.142);
  const {position:p,normal:n}=rounded.attributes;
  for(let i=0;i<p.count;i++){
    m.vertex(p.getX(i),p.getY(i),p.getZ(i),n.getX(i),n.getY(i),n.getZ(i),0x1fff3d5,
      .836+.08*n.getY(i)+.096*n.getZ(i)+.046*n.getX(i));
    m.ix.push(i);
  }
  rounded.dispose();
  for(let j=1;j<=3;j++)m.at(0,0,0,PI*j/2,1,()=>{
    for(const s of [-1,1]){
      m.box(0xbf773e,.301*s,0,.503,.013,.631,.009);
      m.box(0xbf773e,0,.301*s,.503,.631,.013,.009);
    }
    // A folded river ribbon on the reverse and both cheeks.
    for(let q=-1;q<=1;q++){
      let prev;
      for(let k=0;k<=12;k++){
        const x=(k-6)*.037,y=.102*q+.059*Math.sin(13*x);
        const b=[x,y,.507];
        if(k)m.beam(q?0xd6933c:0xbb3822,prev,b,.016,.016,4);
        prev=b;
      }
    }
  });
  for(const s of [-1,1]){
    m.box(0xb67845,0,s*.502,0,.562,.01,.562);
    m.box(0xeff2d1,0,s*.509,0,.486,.011,.486);
  }
}
function spots(m,n){
  for(const p of pips[n]){
    const x=((p-1)%3-1)*16/60,y=(1-Math.floor((p-1)/3))*16/60,r=(n===1?10.8:5.75)/60;
    m.ball(0xd4a870,x,y,.502,r*1.063,r*1.063,.008,18,8);
    m.ball(n===1||n===4?0xd33318:0x12433f,x,y,.511,r,r,.013,18,8);
  }
}
const shapes=[];
let ivory;
export function dicePair(make,scene){
  const die=ivory??(ivory=build(shell));
  const actors=[0,1].map(()=>{
    const group=new T.Group();group.userData.moving=true;scene.add(group);
    make(die,true,group);group.visible=false;
    const faces=new Map();
    return {group,faces};
  });
  const step=(camera,toss,t)=>{
    const dt=toss?Math.max(0,(t-toss.time)/toss.duration):10;
    let bouncing=false;
    actors.forEach(({group,faces},i)=>{
      const number=toss?.values[i];
      const f=dt-i*.049;
      group.visible=!!number&&f>=0&&f<1;
      if(!group.visible)return;
      bouncing=true;
      if(!faces.has(number)){
        shapes[number]??=build(m=>spots(m,number));
        faces.set(number,make(shapes[number],true,group));
      }
      for(const [n,marks] of faces)marks.visible=n===number;
      const spin=Math.pow(1-clip(f/.574),1.18);
      const bounce=f<.537?.846*4*(f/.537)*(1-f/.537):f<.708?.136*Math.sin(PI*(f-.537)/.171):f<.782?.04*Math.sin(PI*(f-.708)/.074):0;
      const k=clip(f/.537),fall=clip((f-.884)/.116);
      const x=((i?1:-1)*.649*(toss.values.length===1?0:1)+toss.drift*spin*1.42);
      const y=-.321+.237*k+bounce*.489-fall*fall*.34;
      const distance=2.48+spin*.233;
      const height=2*Math.tan(camera.fov*PI/360)*distance;
      const size=Math.min(.166,.225*camera.aspect)*height;
      group.position.set(x*size,y*height,-distance);
      group.position.applyMatrix4(camera.matrixWorld);
      group.quaternion.copy(camera.quaternion);
      // Turn toward the eye at the end of the second contact.
      group.rotateX(-spin*Math.PI*2.529-.154*Math.sin(PI*f));
      group.rotateY((i?-1:1)*(spin*PI*1.659+.306*Math.sin(PI*f)));
      group.rotateZ((i?-1:1)*spin*.72);
      group.scale.setScalar(size*(1-fall*.87)*(.57+.43*clip(f/.16)));
    });
    return bouncing;
  };
  return step;
}

