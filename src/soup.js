// A model of the family 吊子 described in Ben's recording. The curve of
// the ceramic wall is continuous through the rolled lip and down the inside.
import {Group} from 'three';
import {tau,sin,cos,PI,clip} from './sculpt.js';
export const tableX=-5.82,tableZ=3.03;
const glaze=0x412b23,black=0x2c2420,inside=0x402f27,ash=0x171b1b,
  toffee=0x9f6639,bamboo=0xe8bb67,wood=0x8d482b,honey=0xffcd78,
  ivory=0xfdeed1,ink=0x255b86,green=0x55732b;
const sides=[-1,1];
// Revolve the profile and interpolate normals only among neighbouring
// rounded parts. Sharp horizontal lips catch a thin band of light.
function turn(m,profile,n=44){
  let prior;
  for(let i=0;i<profile.length;i++){
    const [r,y,color]=profile[i],a=profile[i-1]||profile[i],b=profile[i+1]||profile[i];
    const u=b[1]-a[1],v=a[0]-b[0],mag=Math.hypot(u,v)||1;
    const start=m.xyz.length/3;
    for(let j=0;j<n;j++){
      const t=tau*j/n;
      m.vertex(r*sin(t),y,r*cos(t),u*sin(t)/mag,v/mag,u*cos(t)/mag,color);
      const k=(j+1)%n;
      if(i)m.ix.push(prior+j,prior+k,start+j,start+j,prior+k,start+k);
    }
    prior=start;
  }
}
function band(m,r,y,w,c){
  turn(m,[[r,y-w,c],[r+w,y,c],[r,y+w,c]]);
}
function arch(m,c,x,y,z,w,h,r){
  const at=i=>[x+w*cos(i*PI/20),y+h*sin(i*PI/20),z];
  for(let i=0;i<20;i++){
    m.beam(c,at(i),at(i+1),r,r,9);
    m.ball(c,...at(i),r,r,r,7,4);
  }
}
function slice(m,r){
  // Slices of lotus root, with a central pore and a ring of large holes.
  m.post(0xb57853,0,0,0,r,.08,21);
  m.post(0xffe0ad,0,.042,0,r*.95,.013,21);
  m.post(0xf1ba83,0,.051,0,r*.757,.006,21);
  for(let j=0;j<8;j++){
    const a=j*tau/7,b=j===7?0:r*.573;
    m.post(0x975335,sin(a)*b,.057,cos(a)*b,r*.153,.006,8);
    m.post(0x6c392c,sin(a)*b,.063,cos(a)*b,r*.119,.004,8);
  }
}
function bowl(m){
  turn(m,[[.152,.012,ink],[.153,.081,ivory],[.24,.134,ivory],[.287,.187,ink],
    [.346,.281,ivory],[.355,.32,ivory],[.351,.346,ink],[.339,.363,ivory],[.325,.35,ivory],[.299,.262,ivory],[.184,.132,0xcfbc96]]);
  band(m,.333,.26,.012,ink);
  m.post(0xd6a76a,0,.289,0,.317,.012,31);
  m.at(.094,.298,.067,.1,.74,()=>slice(m,.188));
  m.ball(0x995338,-.125,.298,-.087,.103,.061,.116);
  m.beam(ivory,[-.256,.315,-.148],[.025,.333,-.078],.034,.047,7);
  for(let j=0;j<6;j++)m.post(green,sin(j*3.2)*.18,.312,.185*cos(j),.018,.011,9);
}
function table(m){
  // An open-sided riverside verandah, with wooden planks and railings.
  for(let i=-5;i<=5;i++){
    m.box(i%2?0x74381f:0x864425,i*.572,.114,0,.562,.177,4.812,true);
  }
  for(let i=-3;i<=3;i++){
    const x=i*.985;
    m.post(wood,x,.675,-2.217,.082,1.314,9);
    m.post(bamboo,x,1.334,-2.217,.121,.098,9,.079);
    m.post(0xb4582b,x,1.425,-2.217,.104,.093,8,.016);
  }
  for(const y of [.417,.992,1.194])m.box(wood,0,y,-2.226,6.233,.112,.174);
  m.box(toffee,0,1.255,-2.226,6.235,.058,.179);
  for(let i=-6;i<=5;i++){
    const x=(i+.5)*.49;
    m.box(0xa95b35,x,.726,-2.218,.067,.613,.075);
    for(const s of sides)m.beam(wood,[x,.691,-2.216],[x+s*.245,.958,-2.216],.024);
  }
  for(const i of sides)for(const j of sides)m.post(wood,i*1.583,.429,j*.916,.109,.968,10);
  m.slab(0x6a331d,0,.884,0,4.341,.172,2.863,.143,.061);
  m.slab(0xd19249,0,.939,0,4.363,.044,2.886,.148,.013);
  m.slab(0x764021,0,.99,0,4.337,.053,2.863,.13,.017);
  for(let j=-4;j<=4;j++){
    const z=j*.313;
    m.slab([0xae6333,0xb56b3b,0xb56733,0xc07a42][Math.abs(j)%4],0,1.028,z,4.278,.031,.307,.045,.008);
    for(let i=0;i<7;i++){
      const x=m.seed()*3.363-1.749;
      m.beam(0x9d572f,[x,1.044,z+(m.seed()-.5)*.244],[x+.214+m.seed()*.175,1.044,z+.05],.002,.006,3);
    }
  }
  // Woven trivet and a soft contact shadow beneath the pot.
  m.post(0x693520,0,1.053,0,.842,.012,31);
  m.post(0x91633a,0,1.083,0,.795,.071,31);
  for(let j=0;j<7;j++)band(m,.562+.036*j,1.113,.021,j%2?toffee:bamboo);
  m.post(0x532719,0,1.122,0,.593,.019,31);
  m.at(-1.208,1.05,.437,.194,1,()=>{
    m.slab(0x3d592e,0,.031,0,1.032,.058,1.12,.081);
    m.slab(0xf0c176,0,.097,0,.984,.084,1.043,.119);
    m.ball(0xb98351,.029,.267,-.252,.403,.148,.178,17,8);
    for(let i=0;i<3;i++)m.at(-.265+i*.155,.182+i*.051,.189,.178*i,1,()=>slice(m,.207));
    for(let i=0;i<2;i++)m.at(.244+i*.01,.195+i*.086,.043,.145*i,1,()=>slice(m,.176));
  });
  m.at(1.176,1.047,.44,0,1.16,()=>{
    m.post(0x7f4425,0,.011,0,.203,.009,17);
    bowl(m);
  });
  for(let i=0;i<2;i++)m.beam(wood,[.486+i*.113,1.068,.889],[1.782,1.078,1.078+i*.071],.017,.031,8);
  // Green onion leaves and a length of lotus root.
  for(let i=0;i<6;i++){
    const n=i*.067;
    m.beam(i%2?0x93ad3f:green,[-1.86,1.142+n*.276,-.499+n],[-.873,1.113,-.792+n],.041,.025,7);
    m.beam(ivory,[-.873,1.113,-.792+n],[-.638,1.113,-.793+n],.025,.044,7);
  }
  m.at(0,1.13,0,0,1,()=>{
    turn(m,[[.436,0,ash],[.486,.059,glaze],[.516,.189,black],[.633,.502,glaze],
      [.665,.684,glaze],[.651,.803,black],[.631,.906,0x634733],[.59,1.043,0x3f3028],
      [.556,1.092,0x634737],[.558,1.177,black],[.607,1.21,glaze],[.635,1.264,0x87674d],
      [.623,1.303,0x906541],[.589,1.317,0x694931],[.53,1.299,glaze],[.509,1.25,ash],[.482,1.102,inside]],55);
    for(const s of sides){
      m.ball(glaze,s*.566,1.107,0,.119,.116,.156);
      m.at(.54*s,1.068,0,PI/2,1,()=>{
        // Hand-built clay handle, on each side of the shoulder.
        for(let j=0;j<17;j++){
          const p=t=>[.165*cos(t),.041+.069*sin(t),s*(.062+.278*sin(t))];
          const a=j*PI/17,b=(j+1)*PI/17;
          m.beam(glaze,p(a),p(b),.066,.066,9);
          m.ball(glaze,...p(b),.063);
        }
      });
    }
    for(const [y,r]of [[.123,.506],[.244,.545],[.773,.663],[.868,.651],[.967,.619],[1.137,.562]])band(m,r,y,.011,0x73513b);
    m.post(0xbd7740,0,1.181,0,.51,.013,45);
  });
}
function broth(m){
  m.post(0xd99a57,0,2.32,0,.513,.016,39);
  for(const [x,z,r]of [[-.121,.194,.18],[.24,-.083,.164],[-.165,-.217,.143]])m.at(x,2.326,z,.17,1,()=>slice(m,r));
  for(const [x,z]of [[.201,.235],[-.36,-.049],[.036,-.298]]){
    m.at(x,2.342,z,x*6,1,()=>{
      m.ball(0xb96845,0,0,0,.119,.063,.123,8,4,.15);
      m.beam(ivory,[-.12,.027,-.016],[.128,.05,.008],.042,.031,7);
      m.ball(0xc87b59,.02,.048,.014,.089,.061,.077,8,5,.121);
    });
  }
  for(let i=0;i<25;i++){
    const a=i*2.41,r=.437*m.seed();
    m.post(i%2?green:honey,r*sin(a),2.353,r*cos(a),.02,.017,7);
  }
}
function cover(m){
  m.post(ash,0,.006,0,.61,.065,48,.629,0,true);
  turn(m,[[.662,.025,black],[.66,.068,glaze],[.571,.121,0x785342],[.279,.186,glaze],[.129,.192,black],[.017,.192,black]]);
  band(m,.659,.042,.016,0x70503a);
  band(m,.423,.161,.014,toffee);
  arch(m,glaze,0,.166,0,.156,.138,.049);
}
export function cook(scene,make){
  const pan=new Group();
  pan.position.set(tableX,0,tableZ);pan.userData.noShadow=true;
  scene.add(pan);
  make(table,false,pan);
  const brothMesh=make(broth,false,pan),lid=make(cover,true,pan);
  const bubbles=Array.from({length:19},()=>make(m=>m.ball(0x1ffdf96,0,0,0,.018,.017,.018,6),true,pan));
  return {pan,update(state,t){
    pan.visible=!!state;
    if(!state)return;
    brothMesh.visible=state.recipe!=='kitchen';
    const a=state.amount,tilt=sin(a*PI);
    const slide=clip(a*1.353),rest=clip((a-.715)/.285);
    lid.position.set(1.315*slide,2.454+.39*tilt-1.365*rest,-.569*slide);
    lid.rotation.set(-.145*tilt,.254*a,-.299*tilt);
    for(let i=0;i<bubbles.length;i++){
      const b=bubbles[i],s=(t*(1.21+(i%3)*.166)+i*.438)%1;
      const angle=i*2.367;
      b.visible=a>.18;
      b.position.set((.321+.144*cos(i))*sin(angle),2.342+.049*sin(s*PI)+.015*s,(.284+.146*sin(i))*cos(angle));
      b.scale.setScalar(.24+sin(s*PI)*.928);
    }
  }};
}

