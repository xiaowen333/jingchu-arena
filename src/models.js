// Original interpretive miniatures. Dimensions are chosen for a tabletop.
// All moving parts have their own local pivots; details are batched per part.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const PI=Math.PI,TAU=PI*2, sin=Math.sin,cos=Math.cos, V=(...p)=>new T.Vector3(...p);
const gold=0xe9a83d, pale=0xffdf82, bronze=0x92692c, wood=0x5a241a, red=0xa9281b,
  dark=0x1a1416, jade=0x15756a, verdigris=0x398878, deep=0x103837, ink=0x112023;
const both=[-1,1];
let mats,shapes;
function finish(color,shine=36,specular=0x443727,extra={}) {
  return new T.MeshPhongMaterial({color,specular,shininess:shine,side:T.DoubleSide,...extra});
}
function paint(x) {
  if(x.isMaterial) return x;
  if(!mats.has(x)) mats.set(x,[gold,pale,bronze].includes(x)?finish(x,52,0xffdc8a):finish(x));
  return mats.get(x);
}
function group(p,x=0,y=0,z=0) {
  const g=new T.Group();
  if(p) p.add(g);
  g.position.set(x,y,z);
  return g;
}
function put(p,geo,m,x=0,y=0,z=0){
  const mesh=new T.Mesh(geo,paint(m));
  mesh.position.set(x,y,z);
  p.add(mesh);
  return mesh;
}
function shape(key,make){
  if(!shapes.has(key)) shapes.set(key,make());
  return shapes.get(key);
}
function box(p,m,x,y,z,w,h,d) {
  const v=put(p,shape('cube',()=>new T.BoxGeometry()),m,x,y,z);
  v.scale.set(w,h,d);
  return v;
}
function cyl(p,m,x,y,z,rt,rb,h,n=32) {
  const v=put(p,shape(['tube',n,rt/rb].join(),()=>new T.CylinderGeometry(rt/rb,1,1,n)),m,x,y,z);
  v.scale.set(rb,h,rb);
  return v;
}
function bead(p,m,x,y,z,w,h=w,d=w,n=12) {
  const v=put(p,shape('orb'+n,()=>new T.SphereGeometry(1,n,Math.max(4,n/2))),m,x,y,z);
  v.scale.set(w,h,d);
  return v;
}
function ring(p,m,x,y,z,r,t=.02,n=42) {
  const v=put(p,new T.TorusGeometry(r,t,7,n),m,x,y,z);
  v.rotation.x=PI/2;
  return v;
}
function beam(p,m,a,b,r,r2=r,n=8) {
  const A=V(...a),B=V(...b),mid=A.clone().lerp(B,.5),delta=B.clone().sub(A);
  const v=cyl(p,m,...mid.toArray(),r2,r,delta.length(),n);
  v.quaternion.setFromUnitVectors(V(0,1,0),delta.normalize());
  return v;
}
function arc(p,m,points,r=.022,n=16) {
  const path=new T.CatmullRomCurve3(points.map(q=>V(...q)));
  return put(p,new T.TubeGeometry(path,n,r,6,false),m);
}
function lathe(p,m,points,n=48){
  return put(p,new T.LatheGeometry(points.map(a=>new T.Vector2(...a)),n),m);
}
function surface(p,m,nu,nv,at,uv=(u,v)=>[u,v]) {
  const vertices=[],coords=[],idx=[];
  for(let j=0;j<=nv;j++) for(let i=0;i<=nu;i++) {
    const u=i/nu,v=j/nv;
    vertices.push(...at(u,v));
    coords.push(...uv(u,v));
    const a=j*(nu+1)+i,b=a+nu+1;
    if(i<nu && j<nv) idx.push(a,a+1,b,b,a+1,b+1);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(coords,2));
  g.setIndex(idx);g.computeVertexNormals();
  return put(p,g,m);
}
function print(w,h,draw,gloss=22){
  const c=document.createElement('canvas'); c.width=w;c.height=h;
  draw(c.getContext('2d'),w,h);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  return finish(0xffffff,gloss,0x392b17,{map});
}
// Merge only rigid parts and preserve moving pivots and picking groups.
function bake(root) {
  const byMaterial=new Map();
  const raw=new Set();
  function collect(node) {
    for(const o of [...node.children]) {
      if(o.userData.joint) {bake(o);continue;}
      if(o.isGroup) {collect(o);continue;}
      if(!o.isMesh) continue;
      o.updateWorldMatrix(true,false);
      const xform=root.matrixWorld.clone().invert().multiply(o.matrixWorld);
      const geom=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
      if(!byMaterial.has(o.material)) byMaterial.set(o.material,[]);
      byMaterial.get(o.material).push(geom.applyMatrix4(xform));
      raw.add(o.geometry);
      o.removeFromParent();
    }
  }
  collect(root);
  function prune(node) {
    for(const o of [...node.children]) if(o.isGroup&&!o.userData.joint) {
      prune(o); if(!o.children.length) node.remove(o);
    }
  }
  prune(root);
  for(const [m,geos] of byMaterial){
    const combined=geos.length===1?geos[0]:mergeGeometries(geos);
    if(geos.length>1) geos.forEach(g=>g.dispose());
    put(root,combined,m);
  }
  raw.forEach(g=>g.dispose());
  return root;
}
function pivot(...args){const o=group(...args);o.userData.joint=true;return o;}
function base(p,r,ratio=1) {
  const o=group(p); o.scale.z=ratio;
  cyl(o,ink,0,-.16,0,r*.988,r*.968,.16,80);
  cyl(o,0x155451,0,-.067,0,r,r,.102,80);
  cyl(o,deep,0,-.013,0,r*.978,r*.978,.03,80);
  for(const [f,y] of [[.994,-.099],[.982,-.018],[.87,.005],[.84,.005],[.97,-.21]])ring(o,gold,0,y,0,r*f,y>.001?.007:.014,76);
  for(let i=0;i<48;i++) {
    const g=group(o);g.rotation.y=TAU*i/48;
    const tile=box(g,i%4?bronze:pale,0,-.153,r*.981,.043,.043,.011);
    tile.rotation.z=PI/4;
  }
  return o;
}
const smooth=t=>t*t*(3-2*t);
function approach(x,target,duration,dt) {
  const y=x+Math.sign(target-x)*dt/duration;
  return target>x?Math.min(y,target):Math.max(y,target);
}
function texturePlaque() {
  return print(512,192,(c,w,h)=>{
    c.fillStyle='#112b2b';c.fillRect(0,0,w,h);
    c.strokeStyle=c.fillStyle='#ffcf6e';c.lineWidth=11;c.strokeRect(9,9,w-18,h-18);
    c.lineWidth=2;c.strokeRect(21,21,w-42,h-42);
    c.font='bold 134px Brush,serif';c.textAlign='center';c.textBaseline='middle';c.fillText('楼鹤黄',w/2,h/2+7);
  });
}
function tower(o) {
  base(o,1.86);
  const plaster=0xffdd99, post=0xb52e18,tile=0xda6521, teal=0x14645c;
  const light=finish(0xffce79,12,0x331700),plaque=texturePlaque();
  // Eight sloping roof panels per tier. The outer corners lift higher than
  // the centre of an eave. Separate curves form the ridges, tiles and tips.
  function roof(g,w,top) {
    const H=top?.685:.32,inner=top?.026:w*.55;
    const at=(u,v)=>{
      const t=2*u-1,r=inner+(w-inner)*v;
      const a=t*PI/8,R=r/cos(a);
      return [R*sin(a),H*(1-v)**(top?1.8:1.5)+v*v*(.025+.145*t**4),R*cos(a)];
    };
    for(let k=0;k<8;k++){
      const part=group(g);
      part.rotation.y=k*PI/4;
      surface(part,tile,12,5,at);
      const edge=(u,off=0)=>{const a=at(u,1);a[1]+=off;return a;};
      arc(part,wood,Array.from({length:9},(_,i)=>edge(i/8,-.032)),.037,12);
      arc(part,gold,Array.from({length:9},(_,i)=>edge(i/8)),.025,12);
      for(let i=0;i<10;i++){
        const u=i/10,pts=Array.from({length:6},(_,j)=>at(u,j/5));
        if(!i) {
          const [x,y,z]=pts[5];
          pts.push([x*1.05,y+.065,z*1.05],[x*1.07,y+.145,z*1.07]);
          bead(part,pale,x*1.07,y+.144,z*1.07,.032);
          beam(part,wood,[x,y-.015,z],[x,y-.14,z],.009);
          cyl(part,gold,x,y-.168,z,.024,.044,.06,7);
          bead(part,pale,x,y-.219,z,.013,.027,.013,6);
        }
        arc(part,i?0xf58928:gold,pts,i?.009:.027,i?5:10);
      }
    }
  }
  const floors=[];
  cyl(o,0xbc8a58,0,.055,0,1.4,1.49,.11,8).rotation.y=PI/8;
  cyl(o,plaster,0,.14,0,1.37,1.4,.07,8).rotation.y=PI/8;
  for(let i=0;i<4;i++) {
    const stairs=group(o); stairs.rotation.y=i*PI/2;
    for(let j=0;j<3;j++) box(stairs,0xe0ac70,0,.025+j*.05,1.44-j*.105,.68,.057,.17);
  }
  for(let n=0;n<5;n++){
    const g=pivot(o,0,.18+.71*n,0),r=.858-n*.045, w=r+.25,top=n===4;
    floors.push(g);
    const floor=(m,y,margin,h)=>cyl(g,m,0,y,0,(r+margin)/cos(PI/8),(r+margin)/cos(PI/8),h,8).rotation.y=PI/8;
    floor(wood,.03,.21,.083);floor(gold,.07,.222,.024);floor(red,.105,.179,.055);
    floor(teal,.47,.089,.074);floor(gold,.515,.146,.036);floor(wood,.552,.192,.042);
    floor(teal,.592,.246,.045);
    for(let i=0;i<8;i++){
      const face=group(g);face.rotation.y=i*PI/4;
      const span=r*Math.tan(PI/8),reach=(r+.178)*Math.tan(PI/8);
      box(face,wood,0,.285,r-.013,2*span,.38,.046);
      box(face,light,0,.282,r+.014,1.72*span,.28,.014);
      for(let j=-2;j<=2;j++) box(face,post,j*span*.296,.285,r+.027,.02,.318,.024);
      box(face,red,0,.338,r+.032,span*1.9,.024,.02);
      cyl(face,post,span,.305,r,.048,.048,.47,8);
      for(const j of [-1,0,1]){
        const x=j*span*.71;
        box(face,gold,x,.45,r+.061,.052,.048,.095);
        box(face,teal,x,.486,r+.087,.095,.034,.139);
        box(face,post,x,.537,r+.115,.152,.033,.154);
      }
      for(let j=0;j<4;j++) {
        const x=(j/2-1)*reach;
        cyl(face,n?post:plaster,x,.156,r+.178,.017,.021,.168,6);
        if(!j) bead(face,pale,x,.258,r+.178,.026,.031,.026,6);
      }
      for(const y of [.162,.233]) box(face,n?post:plaster,0,y,r+.178,reach*2,.025,.028);
      if(i%2===0 && top){
        box(face,gold,0,.35,r+.09,.594,.246,.058);
        put(face,new T.PlaneGeometry(.585,.231),plaque,0,.35,r+.123);
      }
    }
    roof(group(g,0,.557,0),w+.135,top);
    if(top){
      for(let j=0;j<4;j++) bead(g,gold,0,1.26+j*.069,0,.111-j*.02,.05,.111-j*.02);
      cyl(g,pale,0,1.59,0,.006,.045,.35,12);
    }
  }
  let spread=0,lit=0,expand=false,lamp=false;
  return {
    view:{yaw:-.32,pitch:.215,height:6.26,width:4.48,focus:2.012},
    action(n,fx){
      if(n===0){expand=!expand;fx('bells',{rate:expand?.92:.78});}
      if(n===1){lamp=!lamp;fx('plucks',{rate:lamp?1.25:.9});}
    },
    labels:()=>[expand?'合拢楼层':'逐层展开',lamp?'熄灭灯火':'点亮灯火'],
    info:()=>expand?'从下往上数一数，主楼外观有五层。':lamp?'灯火透过朱红窗棂，把每层轮廓都照亮了。':'拖动楼身，找找屋檐上翘的八个角。',
    tick(dt){
      spread=approach(spread,+expand,.68,dt);lit=approach(lit,+lamp,.36,dt);
      const t=smooth(spread);floors.forEach((f,i)=>f.position.y=.18+i*(.71+t*.382));
      light.emissive.setRGB(lit*1.85,lit*.64,lit*.13);
      this.view.height=6.26+1.66*t;this.view.focus=2.012+.781*t;
      this.night=lit;
      return spread!==+expand || lit!==+lamp;
    }
  };
}
function chimes(o) {
  base(o,3.14,.47);
  const beamRed=0x992513, patina=0x276359, age=0xb38246;
  const bells=[],pitches=[261.63,293.66,329.63,392,440,523.25,587.33,659.25,784,880,1046.5,1174.7];
  const names=['宫','商','角','徵','羽'];
  let hit=-1,side=false,elapsed=4,sequence=0,delay=0,fxCall,ringTone='';
  const melody=[0,2,3,5,4,3,1,0];
  for(const s of both){
    const foot=group(o,2.378*s);
    box(foot,wood,0,.105,0,.53,.16,.89);
    box(foot,bronze,0,.214,0,.443,.08,.774);
    box(foot,deep,0,.297,0,.341,.101,.654);
    for(const t of both) {
      bead(foot,gold,0,.185,t*.352,.122,.114,.134);
      bead(foot,age,0,.243,t*.298,.114,.127,.116);
    }
    cyl(foot,patina,0,1.67,0,.105,.142,2.8,12);
    for(const y of [.376,.537,1.313,1.778,2.029,2.729,3.024]){
      cyl(foot,age,0,y,0,.148,.164,.12,12);
      for(const t of both) cyl(foot,pale,0,y+.059*t,0,.162,.164,.018,12);
    }
    for(const t of both){
      arc(foot,gold,[[0,.36,0],[.17*t,.46,0],[.14*t,.61,0],[0,.68,0]],.041);
      arc(foot,gold,[[0,1.25,0],[.22*t,1.43,0],[.24*t,1.565,0]],.038);
    }
    bead(foot,bronze,0,3.15,0,.142);
    bead(foot,gold,0,3.285,0,.078);
  }
  for(const y of [1.66,2.94]){
    const rack=group(o,0,y,0);
    box(rack,wood,0,0,0,5.325,.252,.245);
    for(const s of both){
      box(rack,beamRed,0,0,s*.128,5.15,.205,.017);
      for(const d of both)box(rack,gold,0,d*.111,s*.129,5.34,.024,.023);
      for(let i=-10;i<=10;i++){
        const x=i*.214;
        box(rack,i%2?age:gold,x,0,s*.143,.095,.095,.022).rotation.z=PI/4;
        box(rack,deep,x,0,s*.158,.052,.052,.012).rotation.z=PI/4;
      }
      for(const x of [2.63,2.415,1.95,1.183,.40]) box(rack,age,s*x,0,0,.067,.282,.314);
      const end=group(rack,s*2.602); end.rotation.y=s===1?0:PI;
      arc(end,patina,[[0,0,0],[.133,0,0],[.215,.1,0],[.183,.23,0],[.09,.27,0],[.06,.196,0]],.068);
      arc(end,gold,[[0,-.089,.038],[.186,-.054,.038],[.28,.097,.038],[.24,.24,.038],[.165,.312,.038]],.018);
      bead(end,gold,.085,.19,0,.059);
    }
  }
  // A biconvex cross-section rather than a round European bell. The central
  // waist and raised rows of studs are visible even at the smallest size.
  function bell(x,y,size,index){
    const b=pivot(o,x,y,0);b.userData.note=index;b.scale.setScalar(size);
    const metal=finish(0x8a713e,34,0xd0a55f);
    const R=(u,v)=>{
      const th=u*TAU, f=sin(th), c=cos(th);
      const w=.285+.088*v+.041*v**9;
      return [w*f,-.19-v*(.859+.116*f*f),w*.69*c*(1-.23*f*f)];
    };
    surface(b,metal,24,9,R);
    surface(b,patina,24,2,(u,v)=>{const a=R(u,0);return [a[0]*(1-v),-.19+.083*v,a[2]*(1-v)];});
    surface(b,dark,24,2,(u,v)=>{const a=R(u,1);return [a[0]*(1-v),a[1]+v*.16,a[2]*(1-v)];});
    for(const [v,d,m] of [[.003,.049,gold],[.084,.02,patina],[.415,.042,patina],[.465,.022,gold],[.768,.036,patina],[.842,.018,gold],[.921,.054,patina],[.977,.024,pale]]) {
      surface(b,m,24,1,(u,f)=>{const a=R(u,v+d*f);return [a[0]*1.019,a[1],a[2]*1.023];});
    }
    for(const s of both) {
      surface(b,gold,3,5,(u,v)=>{const a=R((s===1?0:.5)+.039*(u-.5),.09+v*.76);return [a[0],a[1],a[2]*1.032];});
      for(const t of both) for(const angle of [.294,.584,.87]) for(const depth of [.175,.31,.59]) {
        const [x1,y1,z1]=R(t*angle/TAU,depth);
        const pts=[x1,y1,s*z1];
        const pts2=[x1*1.149,y1,s*z1*1.228];
        beam(b,age,pts,pts2,.044,.025,7);
        bead(b,gold,...pts2,.024,.024,.024,6);
      }
      bead(b,bronze,0,-.911,s*.253,.055,.048,.019,9);
    }
    ring(b,bronze,0,-.054,0,.076,.031,20).rotation.x=0;
    cyl(b,gold,0,-.11,0,.072,.082,.112,10);
    cyl(b,bronze,0,.057,0,.037,.037,.115,10);
    bells.push({b,metal});
  }
  for(let i=0;i<5;i++) bell(-1.716+.897*i,1.47,1.056-i*.069,i);
  for(let i=0;i<7;i++) bell(-1.86+.643*i,2.74,.787-i*.047,5+i);
  const mallet=pivot(o);
  beam(mallet,red,[0,0,.08],[.48,-.45,.68],.036,.048);
  beam(mallet,gold,[.415,-.39,.59],[.471,-.44,.665],.053);
  beam(mallet,wood,[0,0,-.08],[0,0,.21],.085,.085,16);
  for(const z of [-.044,.15]) beam(mallet,gold,[0,0,z],[0,0,z+.024],.087,.087,16);
  function strike(i) {
    hit=i;elapsed=0;
    fxCall('bell',{rate:pitches[i]/495*(side?1.2:1),level:.84});
    const h=bells[i].b;
    mallet.position.copy(h.position);
    mallet.position.x+=side?.219*h.scale.x:0;
    mallet.position.y-=.896*h.scale.y;
    mallet.position.z=.256*h.scale.z+.113;
    ringTone=`${i+1} 号钟 · ${side?'侧鼓':'正鼓'} · ${names[i%5]}${side?'的另一音高':''}`;
  }
  return {
    view:{yaw:-.245,pitch:.17,height:4.9,width:7.83,focus:1.43},
    action(n,fx,note){
      fxCall=fx;sequence=0;
      if(n===1){side=!side;strike(hit<0?2:hit);}
      if(n===0)strike(note??((hit+1)%bells.length));
      if(n===2){side=false;sequence=1;delay=.42;strike(melody[0]);}
    },
    labels:()=>['敲下一钟',side?'换敲正鼓':'换敲侧鼓',sequence?'重新示范':'听一小段'],
    info:()=>hit<0?'点一口钟试试，再换个位置敲同一口钟。':ringTone+'　'+(sequence?'正在示范五声音阶旋律':'试试换个敲击位置。'),
    tick(dt,reduce){
      if(sequence) {
        delay-=dt;
        if(delay<=0) {strike(melody[sequence++]);delay=.42;if(sequence===melody.length) sequence=0;}
      }
      elapsed+=dt;
      mallet.visible=elapsed<.37;
      if(hit>=0) mallet.rotation.x=reduce?0:-.74*smooth(Math.min(1,elapsed/.36));
      bells.forEach(({b,metal},i)=>{
        const amount=i===hit?Math.exp(-elapsed*4.65):0;
        b.rotation.x=reduce?0:sin(elapsed*22)*amount*.135;
        metal.emissive.setRGB(amount*.51,amount*.23,amount*.02);
      });
      return !!sequence||elapsed<1.55;
    }
  };
}
function phoenix(c,w,h,variant) {
  const black='#210f13', vermilion='#e34022', golden='#ffc45e';
  c.fillStyle=black;c.fillRect(0,0,w,h);
  c.translate(w/2,h/2);c.scale(w/1000,h/1000);
  function circle(r,stroke,l=3) {c.strokeStyle=stroke;c.lineWidth=l;c.beginPath();c.arc(0,0,r,0,TAU);c.stroke();}
  function path(m,fill,stroke='',line=3){
    const p=new Path2D(m);
    if(fill){c.fillStyle=fill;c.fill(p);}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=line;c.stroke(p);}
  }
  c.lineCap=c.lineJoin='round';
  circle(475,vermilion,82);
  for(const r of [480,440,426,385])circle(r,golden,r===426?7:3);
  for(let i=0;i<50;i++) {
    c.save();c.rotate(i*TAU/50);
    path('M -23 -460 L0 -476 L23 -460 L0 -444 Z',black,golden,1.8);
    path('M -10 -460 L0 -468 L10 -460 L0 -452 Z',golden);
    c.restore();
  }
  for(let i=0;i<22;i++) {
    c.save(); c.rotate(i*TAU/22);
    path('M -56 -389 Q -24 -428 2 -413 C23 -393 -26 -389 -4 -405 M13 -409 L52 -415',null,vermilion,7);
    c.restore();
  }
  if(!variant) {
    // Two freely drawn facing phoenix motifs, turned about the central sun.
    for(let i=0;i<2;i++){
      c.save();c.rotate(i*PI+.27);
      path('M30 -30 C163 -13 239 -196 142 -233 C101 -250 65 -218 75 -192 Q101 -155 136 -194 C87 -179 107 -234 146 -213 C211 -177 119 -70 44 -70 C-157 -61 -300 -245 -135 -342 C-322 -273 -292 -94 -179 -42 Q-101 -3 30 -30Z',vermilion,golden,4);
      path('M90 -197 C56 -199 31 -184 30 -151 Q75 -175 113 -175',golden);
      path('M121 -233 Q55 -306 -28 -253 Q35 -271 97 -226 M150 -230 Q135 -341 1 -329 Q100 -300 135 -229',vermilion,golden);
      path('M68 -59 Q-135 -116 -59 -273 Q-210 -187 -129 -99 Q-66 -42 68 -59',vermilion,golden);
      path('M -54 -86 Q-140 -141 -88 -211 M-79 -84 Q-147 -126 -115 -184 M-130 -65 Q-252 -144 -163 -267',null,golden,4);
      path('M 161 -84 Q345 -164 176 -300 Q308 -243 286 -125 Q260 -50 122 -18 L76 -19 Q90 -38 161 -84',vermilion,golden);
      path('M 169 -44 C287 -45 376 -134 284 -205 C380 -162 373 -29 225 -24 C189 -23 173 -21 139 -7Z',vermilion,golden);
      c.fillStyle=black;c.beginPath();c.arc(98,-209,9,0,TAU);c.fill();c.fillStyle=golden;c.beginPath();c.arc(98,-209,4,0,TAU);c.fill();
      c.restore();
    }
  } else {
    for(let i=0;i<6;i++){
      c.save();c.rotate(i*PI/3);
      path('M 5 -28 Q 8 -161 105 -132 C 237 -85 201 -311 96 -324 Q-56 -360 -18 -203 C-82 -342 94 -414 199 -277 Q282 -139 175 -92 Q133 -75 91 -95 Q50 -115 5 -28Z',vermilion,golden,4);
      path('M 44 -182 C-18 -247 58 -315 116 -259 C174 -178 34 -147 49 -214 C58 -258 106 -225 83 -214',null,vermilion,18);
      path('M 44 -182 C-18 -247 58 -315 116 -259 C174 -178 34 -147 49 -214 C58 -258 106 -225 83 -214',null,golden,4);
      c.restore();
    }
  }
  circle(29,golden,7);circle(13,vermilion,21);
}
function textile(c,w,h){
  c.fillStyle='#200f18';c.fillRect(0,0,w,h);
  for(let i=0;i<24;i++){
    c.save();c.translate((i+.5)*w/24,h/2);c.scale(w/24/120,h/120);
    c.strokeStyle='#ec4122';c.lineWidth=14;c.stroke(new Path2D('M-60 0 L0 -48 L60 0 L0 48Z'));
    c.strokeStyle='#ffbf5e';c.lineWidth=3;c.stroke(new Path2D('M-60 0 L0 -48 L60 0 L0 48Z'));
    c.fillStyle='#fcb951';c.fill(new Path2D('M-20 0L0 -16L20 0L0 16Z'));c.restore();
  }
}
function lacquer(o) {
  base(o,2.01);
  const ebony=finish(0x2b0d11,95,0xa68467), cinnabar=finish(0xbf1f15,78,0x944e39);
  const trim=print(2048,128,textile,79), lid=pivot(o,0,1.02,0);
  lathe(o,ebony,[[0,.109],[1.21,.109],[1.28,.128],[1.33,.261],[1.39,.29],[1.46,.48],[1.48,.88],[1.458,.98],[1.423,1.024],[1.33,1.024],[1.32,.37],[0,.37]],84);
  cyl(o,cinnabar,0,.072,0,1.228,1.18,.145,84);
  lathe(o,cinnabar,[[0,.398],[1.164,.398],[1.28,.437],[1.323,.88],[1.337,1.027],[1.407,1.027]],84);
  surface(o,trim,96,1,(u,v)=>[1.49*sin(u*TAU),.504+v*.368,1.49*cos(u*TAU)]);
  for(const [r,y] of [[1.23,.114],[1.367,.327],[1.441,.422],[1.486,.5],[1.49,.877],[1.484,.94],[1.425,1.019]]) ring(o,y===.94||y===.422?red:gold,0,y,0,r,.016,84);
  lathe(lid,ebony,[[0,.022],[1.419,.022],[1.478,0],[1.509,.044],[1.507,.164],[1.449,.259],[1.35,.3],[0,.3]],96);
  for(const [r,y] of [[1.503,.048],[1.512,.121],[1.458,.246],[1.344,.301]]) ring(lid,y===.121?cinnabar:gold,0,y,0,r,.019,84);
  cyl(lid,cinnabar,0,.018,0,1.298,1.296,.026,80);
  const art=[false,true].map(v=>print(1024,1024,(c,w,h)=>phoenix(c,w,h,v),95));
  const designs=art.map((m,i)=>{
    const d=pivot(lid,0,.305,0);
    put(d,new T.CircleGeometry(1.34,96),m).rotation.x=-PI/2;
    d.visible=i===0;return d;
  });
  // Three small concentric inlays on the red inner base.
  for(const r of [.92,.847,.249])ring(o,gold,0,.408,0,r,.011,58);
  for(let i=0;i<12;i++){
    const g=group(o);g.rotation.y=i*PI/6;
    bead(g,gold,0,.407,.558,.079,.012,.23,10);
  }
  let open=false,slide=0,design=0,turn=0;
  return {
    view:{yaw:-.18,pitch:.79,height:4.62,width:4.64,focus:.6},
    action(n,fx){
      if(!n){open=!open;fx('wood',{rate:open?.96:1.19});}
      if(n===1){
        design=1-design;
        turn=1;
        designs.forEach((d,i)=>d.visible=design===i);
        fx('bells',{rate:1.3,level:.6});
      }
    },
    labels:()=>[open?'合上漆盒':'打开漆盒',design?'换回凤鸟纹':'换成云气纹'],
    info:()=>design?'云气纹一圈圈回旋。试着转动盒盖，找一找重复的纹样。':open?'内壁髹朱漆，外侧用黑地衬托红纹。':'看盒盖上相向的两只凤鸟，尾羽一直卷到圆边。',
    tick(dt){
      slide=approach(slide,+open,.74,dt);turn=approach(turn,0,.61,dt);
      const t=smooth(slide),lift=sin(PI*slide);
      lid.position.set(.53*t,1.02+1.24*t+.308*lift,-.959*t);
      lid.rotation.x=.785*t;lid.rotation.y=.36*lift+.59*smooth(turn);
      this.view.width=4.65+1.1*t;this.view.height=4.67+1.24*t;this.view.focus=.6+.82*t;
      return slide!==+open||turn>0;
    }
  };
}
function sword(o) {
  base(o,2.54,.48);
  const hilt=finish(0xb28b47,53,0xffcd84),inlay=finish(0x1487a5,82,0x90f3ff);
  const g=pivot(o,0,1.944),blade=pivot(g,0,-1.573), cover=pivot(blade);
  const pattern=print(384,1536,(c,w,h)=>{
    c.fillStyle='#bc9b52';c.fillRect(0,0,w,h);
    for(let y=0;y<h+70;y+=56)for(let x=(y%112===0?0:60);x<=w+60;x+=120){
      c.save();c.translate(x,y);
      c.fillStyle='#2b3731';c.fill(new Path2D('M0 -43 L43 0 L0 43 L-43 0Z'));
      c.strokeStyle='#bf9f5b';c.lineWidth=5;c.stroke(new Path2D('M0 -26 L25 0 L0 26 L-25 0Z'));
      c.restore();
    }
  },78);
  // Shallow median ridge with two embellished faces and untinted bevels.
  for(const s of both) for(const d of both){
    const point=(k,t)=>{
      const width=.325*(1-.32*t)*(1-t**9);
      return [s*k*width,4.138*t,d*.089*(1-k)*(1-t**6)];
    };
    surface(blade,pattern,3,20,(u,v)=>point(.03+u*.824,v),(u,v)=>[.5+s*u*.5,v]);
    surface(blade,pale,1,20,(u,v)=>point(.854+.146*u,v));
    surface(blade,hilt,1,20,(u,v)=>point(.03*u,v));
  }
  // The eight characters are transcribed into present-day Chinese in the
  // accompanying label, never presented as a copy of the bird-worm script.
  for(const s of both) {
    for(let i=0;i<4;i++) {
      const oLine=group(blade,.115*s,.235+i*.13,.065);
      oLine.rotation.y=.262*s;
      box(oLine,bronze,0,0,0,.109,.127,.008);
      for(const sign of both) arc(oLine,ink,[[.028*sign,.045,.008],[.012*sign,.002,.008],[.037*sign,-.037,.008]],.006,4);
      box(oLine,deep,0,.004,.011,.071,.009,.007);
    }
  }
  const guard=group(blade,0,-.084,0);
  box(guard,hilt,0,0,0,.85,.216,.303);
  for(const s of both) {
    box(guard,deep,0,0,s*.155,.769,.156,.022);
    for(let i=-3;i<=3;i++)box(guard,s===1?inlay:verdigris,i*.101,0,s*.175,.079,.093,.025).rotation.z=PI/4;
    for(const d of both)box(guard,gold,0,.091*d,s*.178,.894,.033,.032);
    box(guard,hilt,.438*s,0,0,.072,.264,.345).rotation.z=s*.115;
  }
  cyl(blade,0x6f502d,0,-.64,0,.115,.115,.965);
  for(let i=0;i<28;i++)ring(blade,i%4===0?bronze:0x3d2b1f,0,-.224-i*.0319,0,.118,.016,14);
  for(let i=1;i<=2;i++)cyl(blade,hilt,0,-.195-i*.293,0,.158,.158,.072);
  lathe(blade,hilt,[[.12,-1.052],[.144,-1.114],[.256,-1.203],[.257,-1.246],[0,-1.246]],56);
  for(let i=0;i<11;i++)ring(blade,i%2===0?pale:bronze,0,-1.252,0,.248-.0215*i,.0075,48);
  // An interpretive lacquer scabbard slides along the longitudinal axis.
  const sheath=finish(0x49201c,82,0xc08a4c);
  surface(cover,sheath,18,20,(u,v)=>[(.413-.084*v)*(1-.884*v**10)*cos(u*TAU),4.26*v,.169*sin(u*TAU)]);
  for(const v of [.013,.035,.257,.31,.76,.787,.935,.972]) {
    const trim=ring(cover,v===.035||v===.787?red:gold,0,v*4.26,0,(.413-.084*v)*(1-.884*v**10),.031,34);
    trim.scale.y=.17/trim.geometry.parameters.radius;
  }
  bead(cover,bronze,0,4.244,0,.091,.109,.172);
  for(let i=0;i<15;i++)box(cover,i%2===0?gold:red,0,.358+i*.239,.176,.144,.144,.022).rotation.z=PI/4;
  const stand=pivot(o);
  for(const s of both){
    box(stand,wood,s*.89,.13,0,.48,.15,.649);
    box(stand,gold,s*.89,.232,0,.39,.052,.52);
    const top=1.992+s*.86;
    cyl(stand,wood,s*.89,(top+.17)/2,-.21,.06,.083,top-.17,10);
    cyl(stand,gold,s*.89,top-.126,-.21,.072,.072,.106,10);
    beam(stand,bronze,[s*.89,top-.153,-.21],[s*.89,top-.153,.138],.043);
    beam(stand,gold,[s*.89,top-.16,.146],[s*.89+.053,top-.015,.146],.034);
  }
  let sheathed=false,flip=false,look=false,f=0,slide=0,t=0;
  return {
    view:{yaw:-.192,pitch:.207,height:5.33,width:5.68,focus:1.75},
    action(n,fx){
      if(n===0){sheathed=!sheathed;fx('steel',{rate:sheathed?.82:1.08});}
      if(n===1){flip=!flip;fx('bells',{rate:1.39,level:.42});}
      if(n===2){look=!look;fx('wood',{rate:1.38,level:.42});}
    },
    labels:()=>[sheathed?'拔剑出鞘':'收入剑鞘',flip?'翻回正面':'翻看背面',look?'回到全景':'细看剑首'],
    info:()=>look?'剑柄末端有十一道同心圆，转一转看反光的变化。':sheathed?'这是一只示意剑鞘。点「拔剑出鞘」看看剑身。':flip?'剑格两面有不同的嵌饰，背面是绿松石。':'转动剑身，找找菱形暗纹和剑格上的蓝色嵌饰。',
    tick(dt){
      slide=approach(slide,+sheathed,.86,dt); f=approach(f,+flip,.69,dt);t=approach(t,+look,.76,dt);
      const a=smooth(t);
      blade.rotation.y=PI*smooth(f);
      // Move the rotation centre to the pommel before zooming. Even after
      // orbiting the sword, its concentric inlays stay in the middle.
      blade.position.y=-1.573+2.821*a;
      cover.visible=slide>0;cover.position.y=4.766*(1-smooth(slide));
      stand.visible=a<.2;
      g.rotation.order='ZXY';
      g.rotation.z=-.81+.81*a;
      g.rotation.x=-(PI/2+.19)*a;
      this.view.height=5.33-4.17*a;this.view.width=5.68-4.26*a;
      this.view.focus=1.75+.194*a;
      return slide!==+sheathed || f!==+flip || t!==+look;
    }
  };
}
function boat(o) {
  const crimson=0xd82b1b, green=0x159260, yellow=0xffb628, ivory=0xffedba;
  const river=base(o,3.466,.51);cyl(river,0x19788b,0,.012,0,3.319,3.319,.021,84);
  const hull=pivot(o);
  // Left is the prow. The gunwales narrow and lift at the bow and stern.
  const section=(u,v,s)=>{
    const x=2*u-1,k=x*x;
    return [2.664*x,.069+.614*v+(.41+.26*v)*k*k,s*(.308+.187*v)*(.98-.853*k*k)];
  };
  for(const s of both) {
    surface(hull,red,36,6,(u,v)=>section(u,v,s));
    for(const [v,m,r] of [[.098,bronze,.046],[.211,yellow,.018],[.754,green,.054],[.866,crimson,.048],[.976,gold,.056]]) {
      arc(hull,m,Array.from({length:17},(_,i)=>section(i/16,v,s)),r,31);
    }
    for(let i=0;i<17;i++){
      const [x,y,z]=section((i+1)/18,.493,s);
      const g=group(hull,x,y,z);
      g.rotation.y=s*(x/2.66)**3*.53;
      g.rotation.z=.673*(x/2.66)**3;
      box(g,0xffb129,0,0,.018*s,.178,.178,.025).rotation.z=PI/4;
      box(g,green,0,0,.041*s,.097,.097,.022).rotation.z=PI/4;
    }
  }
  surface(hull,wood,32,1,(u,v)=>section(u,.821,2*v-1));
  for(let i=0;i<6;i++)box(hull,0xd78136,-1.353+i*.57,.664,0,.188,.071,.886);
  const head=group(hull,-2.365,1.38,0);
  arc(head,green,[[.424,-.652,0],[.131,-.302,0],[.05,.058,0],[.08,.19,0]],.24);
  bead(head,green,-.047,.215,0,.453,.384,.341,22);
  bead(head,crimson,-.442,.012,0,.482,.127,.247,18);
  bead(head,dark,-.474,.083,0,.445,.099,.22,18);
  bead(head,yellow,-.541,.256,0,.464,.166,.247,18);
  bead(head,green,-.811,.327,0,.164,.132,.249,16);
  for(let i=0;i<6;i++){
    bead(head,yellow,.16+i*.046,-.37+i*.14,0,.121,.14,.234,10).rotation.z=.321;
  }
  for(const s of both) {
    const t=group(head);
    for(let i=0;i<5;i++) {
      const g=group(t,.175,.072+.111*i,.21*s);
      g.rotation.z=-.46+i*.266;
      beam(g,i%2?yellow:crimson,[0,0,0],[.54,0,.162*s],.129,.007,9);
    }
    // Branching antlers, whiskers, pearl eyes and a curled moustache.
    arc(t,bronze,[[.037,.502,.155*s],[.167,.752,.178*s],[.361,.791,.208*s],[.534,.936,.22*s]],.05);
    beam(t,gold,[.276,.771,.198*s],[.235,1.005,.259*s],.071,.012);
    bead(t,pale,.543,.938,.22*s,.05);
    bead(t,crimson,-.228,.394,.262*s,.206,.168,.127,18);
    bead(t,ivory,-.247,.393,.314*s,.142,.131,.106,18);
    bead(t,ink,-.29,.408,.399*s,.071,.084,.037);
    bead(t,ivory,-.319,.446,.429*s,.026);
    arc(t,yellow,[[-.412,.489,.288*s],[-.295,.546,.356*s],[-.113,.605,.303*s],[.005,.708,.246*s]],.042);
    bead(t,ink,-.853,.427,.116*s,.069,.029,.057);
    for(const i of [0,1,2,3])cyl(t,ivory,-.761+.123*i,.119,.195*s,.054,.008,.146-i*.012,8);
    arc(t,gold,[[-.728,.241,.187*s],[-.679,.307,.431*s],[-.529,.21,.552*s],[-.371,-.048,.625*s],[-.078,-.055,.59*s]],.026);
    arc(t,crimson,[[-.79,.001,.083*s],[-.795,-.271,.121*s],[-.614,-.456,.098*s],[-.493,-.346,.096*s]],.048);
  }
  for(let k=-2;k<=2;k++){
    const t=group(hull,2.455,1.108,.083*k);
    t.rotation.y=-.14*k;
    arc(t,Math.abs(k)===2?crimson:k?gold:green,[[0,0,0],[.272,.28,0],[.348,.719-.075*Math.abs(k),0],[.576,.985-.112*Math.abs(k),0]],.085);
    beam(t,gold,[.543,.945-.11*Math.abs(k),0],[.877,1.142-.142*Math.abs(k),0],.105,.005);
  }
  for(const s of both) beam(hull,red,[-1.882,.622,s*.222],[-1.882,1.063,s*.222],.045);
  const drum=group(hull,-1.743,1.099,0);
  lathe(drum,crimson,[[.26,-.246],[.302,-.182],[.321,0],[.302,.18],[.271,.249]],32);
  cyl(drum,ivory,0,.252,0,.28,.28,.031);
  for(const y of [-.19,.191,.247])ring(drum,gold,0,y,0,.293,.023);
  for(let i=0;i<12;i++)bead(drum,gold,.32*sin(i*PI/6),.1,.32*cos(i*PI/6),.024,.024,.024,6);
  const stick=pivot(hull,-1.241,1.558,0);
  beam(stick,wood,[0,0,0],[-.469,-.117,0],.03);
  bead(stick,gold,-.469,-.117,0,.073);
  const paddles=[],waves=[];
  for(const s of both)for(let i=0;i<6;i++){
    const x=-1.41+i*.559;
    const p=pivot(hull,x,.766,.469*s);
    p.rotation.order='ZXY';
    beam(p,0xe3b368,[0,.481,0],[0,-.688,0],.029);
    box(p,crimson,0,-.869,0,.137,.476,.041);
    box(p,gold,0,-.697,0,.142,.056,.048);
    bead(p,yellow,0,-1.106,0,.069,.053,.023,8);
    paddles.push([p,s]);
    const wave=pivot(o,x,.04,1.104*s);
    ring(wave,0x9fe6d6,0,0,0,.24,.012,20).scale.y=.58;
    waves.push(wave);
  }
  let continuous=false,quick=false,phase=1,fxCall,splashed=false;
  function strike(){
    phase=0;splashed=false;
    fxCall('drum',{rate:quick?1.133:1,level:.78});
  }
  return {
    view:{yaw:.378,pitch:.391,height:5.04,width:8.39,focus:.884},
    action(n,fx){
      fxCall=fx;
      if(n===0){continuous=false;strike();}
      if(n===1){continuous=!continuous;if(continuous)strike();}
      if(n===2){quick=!quick;if(phase>=1)strike();}
    },
    labels:()=>['击鼓划桨',continuous?'停止竞渡':'连续竞渡',quick?'换成慢桨':'换成快桨'],
    info:()=>continuous?'看两侧船桨，鼓点一落，大家一起发力。':quick?'节奏加快了！再击一次鼓，看看水花。':'点一下龙舟击鼓，观察两边的桨怎么配合。',
    tick(dt,reduce){
      if(phase>=1&&continuous)strike();
      phase=Math.min(1,phase+dt*(quick?1.95:1.085));
      if(!splashed && phase>.155 && fxCall){splashed=true;fxCall('water',{rate:quick?1.41:1.161,level:.37});}
      const t=phase*TAU,v=reduce?.36:1;
      hull.position.x=.097*sin(t)*v;hull.position.y=.046*sin(2*t)*v;
      hull.rotation.z=.023*sin(t)*v;
      stick.rotation.z=-.74*Math.min(1,phase*3.92);
      for(const [p,s] of paddles){
        p.rotation.x=-s*(.79-.262*sin(t)*v);
        p.rotation.z=-.31*cos(t)*v;
      }
      for(const w of waves){
        w.visible=phase>.15 && phase<.79;
        w.scale.setScalar(.33+1.51*phase);
        w.position.y=.045+.01*sin(phase*PI);
      }
      return continuous||phase<1;
    }
  };
}

export function buildModel(id) {
  mats=new Map();shapes=new Map();
  const object=group();
  const model=[tower,chimes,lacquer,sword,boat][id](object);
  bake(object);
  mats.clear();shapes.clear();
  return {object,...model};
}
export function disposeModel(model) {
  const materials=new Set();
  model.object.traverse(o=>{if(o.isMesh){o.geometry.dispose();materials.add(o.material);}});
  materials.forEach(m=>{m.map?.dispose();m.dispose();});
  model.object.removeFromParent();
}
