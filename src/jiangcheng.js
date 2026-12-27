// Architecture and landscape of the miniature river towns. Measurements are game units.
import {sin,cos,PI,max,min,abs,tau,clip,tint,lerp,randomSource,build,point} from './sculpt.js';
// Triangulated outlines of 楼鹤黄 from the bundled Ma Shan Zheng (OFL).
import plaque from './plaque.json' with {type:'json'};
import * as crafts from './crafts.js';
import {LINES} from './data.js';
const lacquer=0xaa3625, red=0xde3e19, vermilion=0xed4e2e, wood=0x723529, ink=0x233640,
 ivory=0xffedbc, jade=0x157b73, dark=0x195359, gold=0xf2a636, sun=0xffd766, blue=0x277b87,
 tile=0x3b6974,stone=0xb8b6a0,lit=0x1ffbd53,lamp=0x1fff0a9,torch=0x1ff6637;
export const RX=17.4,RZ=13.6, top=1;
const both=[-1,1];
const shade=[0x467e5d,0x6b9946,0x65a550,0x78a948,0x287762,0x879e44];
const pink=[0xffafad,0xf48f9b,0xffcac4,0xffdcd1,0xe98992];
const maple=[0xf48131,0xe45e33,0xe2ab2a,0xfcc54b,0xf8bd4d];
const pick=(m,p)=>p[Math.floor(m.seed()*p.length)];
export function siteAt(i,count) {
  const a=i*tau/count;
  // Outward-facing shopfronts. The camera follows the tangent round the bends.
  const x=-sin(a)*RX,z=cos(a)*RZ,yaw=Math.atan2(-sin(a)*RZ,cos(a)*RX);
  const w=Math.hypot(cos(a)*RX,sin(a)*RZ)*tau/count;
  const pointAt=(u,v,y)=>point(x+u*cos(yaw)+v*sin(yaw),y,z+v*cos(yaw)-u*sin(yaw));
  return {a,x,z,w,yaw,pointAt,pos:point(x,top,z),landmark:pointAt(0,-3.12,1.73)};
}
function lantern(m,x,y,z,r){
  m.beam(wood,[x,y+r,z],[x,y+r*1.8,z],r*.08);
  m.ball(torch,x,y,z,r,.99*r,r,7,4);
  m.post(gold,x,y+.86*r,z,r*.58,r*.26,6);
  m.post(gold,x,y-.86*r,z,r*.58,r*.26,6);
  m.post(red,x,y-r*1.47,z,r*.18,r,5);
}
function tree(m,x,y,z,s,kind){
  const colors=kind===1?pink:kind===2?maple:shade;
  const r=m.seed,lean=(r()-.5)*s*.33;
  m.beam(0x624635,[x,y,z],[x+lean,y+s*.7,z],s*.068,s*.036);
  if(kind===3){
    for(let i=0;i<3;i++)m.post([0x226056,0x277965,0x3a9669][i],x+lean,y+s*(.45+i*.22),z,s*(.32-i*.065),s*.64,7,0);
    return;
  }
  const n=m.far?4:s>.95?10:6;
  for(let i=0;i<n;i++){
    const a=i*2.39996,ring=(i===n-1?0:.18+r()*.2)*s;
    const u=x+lean+sin(a)*ring,v=z+cos(a)*ring,h=y+(.66+r()*.18+(i===n-1?.2:0))*s;
    const rad=(.21+r()*.145)*s;
    if(i%2===0&&s>.68)m.beam(0x785338,[x+lean*.53,y+s*.38,z],[u,h,v],.03*s,.013*s,4);
    const base=pick(m,colors);
    m.ball(0x2000000+base,u,h,v,rad,rad*(.71+r()*.411),rad,m.far?5:7,m.far?3:5,.35);
    if(s>.843&&!m.far)for(let j=0;j<3;j++) {
      const a=r()*tau,U=u+sin(a)*rad*.76,V=v+cos(a)*rad*.76;
      m.ball(0x2000000+pick(m,colors),U,h+rad*(r()-.26),V,rad*.548,rad*.469,rad*.53,5,3,.388);
    }
  }
}
function pine(m,x,y,z,s){
  m.beam(wood,[x,y,z],[x-.17*s,y+s*.57,z],.068*s,.042*s);
  m.beam(wood,[x-.17*s,y+s*.57,z],[x+.1*s,y+s,z],.042*s,.021*s,5);
  for(let i=0;i<5;i++){
    const u=sin(1.1+i*2.31)*(.5-i*.055),v=cos(i*2.31)*.29,h=.43+i*.144;
    m.beam(wood,[x-.08*s,y+s*(h-.14),z],[x+u*s,y+s*h,z+v*s],.043*s,.012*s,4);
    for(let j=0;j<3;j++)m.ball([0x155545,0x157058,0x529045][j],x+(u+j*.064)*s,y+s*(h+j*.05),z+v*s,s*(.31-.036*j),s*.133,s*.239,7,4,.24);
  }
}
function bush(m,x,y,z,r,c){
  m.ball(0x2000000+(c||pick(m,shade)),x,y,z,r,r*.77,r,7,4,.45);
  if(r>.381)for(let j=0;j<3;j++)m.ball(0x2000000+(c||pick(m,shade)),x+sin(j*2.116)*r*.74,y+.155*r,z+cos(j*2.116)*r*.65,r*.569,r*.46,r*.573,5,4,.39);
}
function rock(m,x,y,z,w,h,d,c=0x758679){
  const r=m.seed;
  const l=7,verts=[];
  for(let k=0;k<l;k++){
    const a=k*tau/l;
    verts.push([sin(a)*w*(.76+r()*.39),cos(a)*d*(.76+r()*.39)]);
  }
  let prev;
  const skew=(r()-.5)*.56;
  for(let j=0;j<3;j++){
    const next=verts.map(([u,v])=>[
      x+(1-j*.21)*u+w*skew*j*.5,y+h*([-.22,.50,.97][j]+r()*.105),z+v*(1-j*.195)]);
    if(prev) for(let i=0;i<l;i++){
      const k=(i+1)%l;
      m.face(tint(c,(j===1?.66:.81)+m.seed()*.18),prev[i],prev[k],next[k],next[i]);
    }
    prev=next;
  }
  for(let i=0;i<l;i++)m.face(tint(c,1.04+r()*.08),prev[i],prev[(i+1)%l],[x+skew*w,y+h*1.1,z]);
}
function stairs(m,x,y,z,w,h,n,depth,c=0xe3d3aa){
  for(let i=0;i<n;i++)m.box(c,x,y-(i+.5)*h/n,z+depth/n*i,w,h/n,depth/n*(n-i)*2+.016,true);
}
// Traditional eaves. Hip ridges and the curve of the corner rafters are
// surfaces, so they keep their silhouettes when viewed from the river.
function hip(m,x,y,z,w,d,h,c=tile,brow=gold,top=.53,ornate=false) {
  m.at(x,y,z,0,1,()=>{
    for(let i=0;i<4;i++)m.at(0,0,0,i*PI/2,1,()=>{
      const U=(i%2?d:w)*.5,V=(i%2?w:d)*.5;
      const at=(t,v,add=0)=>{
        const b=lerp(top,1,v);
        return [t*U*b,h*(1-v)**1.55+h*(.049+.32*t**4)*v*v+add,V*b];
      };
      const n=ornate?10:6;
      for(let j=0;j<n;j++){
        const t=-1+j*2/n,u=t+2/n;
        for(let k=0;k<3;k++){
          const a=k/3,b=(k+1)/3;
          m.face(tint(c,.91+k*.05),at(t,a),at(t,b),at(u,b),at(u,a));
          if(ornate)m.beam(tint(c,1.16),at(t,a,.009),at(t,b,.009),.012,.013,4);
        }
        m.face(dark,at(t,1,-.075),at(u,1,-.075),at(u,1),at(t,1));
        m.beam(brow,at(t,1),at(u,1),.021,.021,4);
      }
      const q=at(1,1);
      m.beam(brow,at(1,0),at(1,.54),.024);
      m.beam(brow,at(1,.54),q,.024);
      m.beam(brow,q,[q[0]*1.07,q[1]+h*.21,q[2]*1.06],.028,.012);
    });
    if(top>.02)m.box(c,0,h-.02,0,w*top,.055,d*top,true);
  });
}
export function craneTower(m){
  // Eight sides, five visible levels, double eaves at the crown.
  const redpost=0xba3924;
  for(let i=0;i<3;i++)m.post([0xb49972,0xe4d4ae,0xffecc5][i],0,.06+i*.09,0,1.74-i*.066,.106,8,1.72-i*.066,PI/8);
  for(let i=0;i<4;i++)m.at(0,.26,0,i*PI/2,1,()=>stairs(m,0,0,1.45,.77,.33,5,.36));
  for(let floor=0;floor<5;floor++){
    const r=1.075-floor*.067,W=r+.395,high=floor===4;
    m.at(0,.29+floor*.845,0,0,1,()=>{
      for(const [h,dr,c,thick]of [[.04,.23,wood,.115],[.097,.24,gold,.027],[.31,-.03,0x631e19,.45],[.523,.021,redpost,.083],[.6,.137,jade,.09],[.677,.23,wood,.064],[.718,.29,dark,.053]])
        m.post(c,0,h,0,(r+dr)/cos(PI/8),thick,8,(r+dr)/cos(PI/8),PI/8);
      for(let i=0;i<8;i++)m.at(0,0,0,i*PI/4,1,()=>{
        const span=r*Math.tan(PI/8),rail=span+.082;
        m.box(lit,0,.327,r-.025,span*1.56,.307,.018);
        for(let j=-2;j<=2;j++)m.box(redpost,j*.31*span,.334,r,.025,.381,.023);
        m.box(wood,0,.413,r+.01,1.78*span,.026,.04);
        m.post(redpost,span,.359,r,.052,.53,7);
        for(const j of [-.74,0,.74]){
          m.box(gold,j*span,.55,r+.052,.095,.043,.129);
          m.box(0x297675,j*span,.603,r+.125,.152,.052,.172);
          m.box(redpost,j*span,.65,r+.17,.207,.034,.212);
        }
        const col=floor?redpost:ivory;
        for(let j=-2;j<=1;j++)m.box(col,j*rail/2,.2,r+.215,.036,.223,.036);
        for(const h of [.168,.28])m.box(col,0,h,r+.215,rail*2,.029,.042);
        if(high&&i%2===0) {
          m.box(gold,0,.416,r+.231,.742,.287,.059);
          m.box(0x123637,0,.416,r+.265,.711,.259,.017);
          for(let letter=0;letter<3;letter++){
            const {coords,indices}=plaque[letter],base=m.xyz.length/3;
            for(let j=0;j<coords.length;j+=2)m.vertex((letter-1)*.221+coords[j]*.000238,.416+coords[j+1]*.000238,r+.279,0,0,1,0x1ffdc6b);
            for(const index of indices)m.ix.push(base+index);
          }
        }
        const at=(t,v,dy=0)=>{
          const u=lerp(high?.024:r*.833,W,v);
          return [t*u*Math.tan(PI/8),.738+dy+(high?.83:.382)*(1-v)**1.76+(.015+.181*t**4)*v**3,u];
        };
        for(let j=0;j<8;j++){
          const a=j/4-1,b=a+.25;
          for(let k=0;k<4;k++) {
            const v=k*.25,q=v+.25;
            m.face(k===3?0xfaa323:0xe98b19,at(a,v),at(a,q),at(b,q),at(b,v));
            m.beam(j?0xffbc3b:sun,at(a,v,.009),at(a,q,.009),j?.011:.029,j?.012:.031,4);
          }
          m.face(wood,at(a,1,-.061),at(b,1,-.061),at(b,1),at(a,1));
          m.beam(gold,at(a,1,-.006),at(b,1,-.006),.023,.023,5);
        }
        const [u,v,l]=at(1,1);
        m.beam(gold,[u,v,l],[u*1.12,v+.126,l*1.12],.038,.004);
        lantern(m,u,v-.179,l,.068);
      });
    });
  }
  m.post(gold,0,5.39,0,.076,.635,9,.004);
  for(let i=0;i<3;i++)m.ball(i%2?sun:gold,0,5.28+i*.154,0,.119-i*.025,.088,.119-i*.025);
}
function house(m,w=1.44,d=1.12,f=1,roof=tile,walls=0xffeac9,trim=wood,shop=false){
  const h=.685;
  m.slab(0xa79576,0,.06,0,w+.15,.18,d+.14,.09);
  for(let k=0;k<f;k++){
    const y=k*h+.12;
    m.box(walls,0,y+h*.5,0,w,h,d,true);
    m.box(trim,0,y+h-.043,0,w+.075,.077,d+.073,true);
    for(let side=0;side<4;side++)m.at(0,y,0,side*PI/2,1,()=>{
      const U=side%2?d:w,V=(side%2?w:d)*.5;
      const n=U>1.25?3:2;
      for(let j=0;j<n;j++){
        const x=U*((j+.5)/n-.5),door=k===0&&!side&&j===1;
        m.box(trim,x,door?.292:.367,V+.012,U/n*.73,door?.567:.337,.027);
        m.box(door?0x442c22:lit,x,door?.28:.371,V+.03,U/n*.59,door?.51:.255,.011);
        if(!side||shop)m.box(trim,x,.37,V+.043,.027,.29,.024);
      }
    });
    if(k)hip(m,0,y-.09,0,w+.44,d+.44,.17,roof,shop?gold:dark,.67);
  }
  hip(m,0,.1+f*h,0,w+.49,d+.49,.5,roof,shop?gold:ink,.075,shop);
  if(shop){
    for(const i of both) {
      m.post(lacquer,i*(w*.5-.12),.45,d*.5+.134,.051,.8,7);
      lantern(m,i*w*.36,.65,d*.5+.29,.116);
    }
    m.box(0x26332f,0,.72,d*.5+.135,w*.56,.206,.046);
    for(const j of [-1,0,1])m.box(sun,j*w*.145,.73,d*.5+.16,.076,.084,.008);
  }
}
function violetGate(m,c=0x148983){
  for(const i of [-1.08,-.61,.61,1.08]){
    const h=abs(i)>.8?1.16:1.57;
    m.post(0xcfb995,i,.166,0,.112,.332,8);
    m.post(lacquer,i,h/2,0,.061,h,9);
    m.post(gold,i,h-.15,0,.085,.1,8);
    if(h<1.2)hip(m,i*.8,h,0,.74,.68,.24,c,gold);
  }
  m.box(wood,0,1.336,0,1.37,.281,.18);m.box(gold,0,1.335,.096,.88,.211,.04);
  m.box(dark,0,1.335,.123,.828,.17,.02);
  hip(m,0,1.55,0,1.84,.847,.393,c,gold,.12,true);
  for(const i of both)lantern(m,.754*i,1.29,.23,.125);
}
function bellSet(m){
  for(let k=0;k<2;k++){
    const h=.67+k*.659;
    m.box(wood,0,h,0,1.86,.128,.13);
    m.box(gold,0,h+.064,0,1.89,.032,.16);
    for(let i=-2;i<=2;i++){
      const x=i*.315;
      m.beam(gold,[x,h-.031,0],[x,h-.171,0],.022);
      m.post(0xba7324,x,h-.30,0,.144,.32,8,.096);
      m.post(sun,x,h-.44,0,.151,.045,8);
      m.post(jade,x,h-.203,0,.115,.034,8);
    }
  }
  for(const i of both){
    m.post(lacquer,.864*i,.748,0,.063,1.496,8);
    m.ball(gold,.864*i,1.504,0,.098);
    m.box(wood,i*.864,.073,0,.31,.147,.494);
  }
}

export function dragonSkiff(m){
  m.post(red,0,.25,0,.2,.48);
  m.box(0xa7211d,0,.18,0,2.05,.234,.501);
  m.box(sun,0,.292,0,2.14,.045,.579);
  for(let s of both)m.beam(gold,[s*.945,.23,0],[s*1.2,.42,0],.138,.087,6);
  m.ball(0x2e9863,1.212,.507,0,.213,.164,.134);
  m.box(red,1.411,.456,0,.235,.114,.186);
  for(let s of both){
    m.ball(ivory,1.303,.559,.106*s,.046);m.ball(ink,1.312,.562,.133*s,.022);
    m.beam(gold,[1.204,.589,s*.066],[1.043,.817,s*.122],.045,.017,5);
  }
  m.post(lacquer,.731,.445,0,.16,.24,10);
  m.post(0xffeed1,.731,.576,0,.16,.043,10);
  for(let i=0;i<5;i++){
    const x=-.847+i*.31;
    m.ball(i%2?blue:red,x,.404,0,.122,.155,.121,6);
    m.ball(0xeaaf77,x,.588,0,.099,.098,.094,6);
    m.post(i%2?gold:red,x,.68,0,.131,.071,8,.061);
    for(let s of both)m.beam(wood,[x+.139,.472,s*.144],[x-.129,.008,s*.496],.02,.043,4);
  }
}
// Layered limestone: discontinuities and a few darker seams, moss on the
// shoulders and crooked pines on the top. Horizontal faces catch sunlight.
function crag(m,x,y,z,width,height,depth,sunlit=false,spire=false){
  const r=m.seed,cols=14,layers=spire?17:13;
  const sides=Array.from({length:cols},()=>.81+r()*.373);
  const base=sunlit?0xc5ab88:0x92a287;
  const xSkew=(r()-.5)*width*.527;
  const zSkew=(r()-.5)*depth*.388;
  let last;
  for(let j=0;j<=layers;j++){
    const h=j/layers;
    const s=((spire?.819:1)-h*(spire?.192:.552))*(1+.138*sin(j*1.946)+.103*cos(j*3.713));
    const ring=sides.map((fac,k)=>{
      const a=k/cols*tau,rough=fac*s*(.889+.161*r());
      return [x+width*sin(a)*rough+xSkew*h,y+height*(h+.012*(r()-.5)+.018*sin(a+.66*h)),z+depth*cos(a)*rough+zSkew*h];
    });
    if(last){
      const tintRock=.72+h*.26+(j%3===1?-.157:.073)+.129*r();
      for(let i=0;i<cols;i++){
        const f=(i+1)%cols;
        const c=tint(base,tintRock*(.936+.12*r()));
        m.face(c,last[i],last[f],ring[i]);
        m.face(tint(c,1.04),last[f],ring[f],ring[i]);
      }
    }
    last=ring;
    if((j%3===0&&j>2&&!spire)||j===layers){
      const a=Math.floor(r()*cols),[u,v,w]=ring[a];
      bush(m,u,v+.015,w,.101+width*.129,(j+a)%2?0x2a6646:0x648143);
      if(j<layers&&j%2===0)pine(m,u,v,w,.259+r()*.271);
    }
  }
  for(let i=0;i<cols;i++)m.face(i%2?0x809650:0x70914a,last[i],last[(i+1)%cols],[x+xSkew,y+height+.038,z+zSkew]);
  return [x+xSkew,y+height,z+zSkew];
}
function rockGarden(m,id){
  const wudang=id===12,forest=id===10,canyon=id===8;
  const peaks=canyon?[[-.707,2.433,.372,-.157],[.13,3.056,.156,.142],[.781,1.937,.331,-.218]]:
    wudang?[[-.579,1.526,.57,.118],[.013,2.788,.73,-.363],[.625,1.018,.527,.212]]:
    forest?[[-.565,1.556,.668,-.127],[.254,2.043,.746,-.328],[.61,.895,.411,.056]]:
    [[-.458,2.014,.664,-.124],[.382,2.633,.744,-.312],[.058,.83,.708,.29]];
  for(const [x,h,r,z]of peaks){
    const [u,v,w]=crag(m,x,-.055,z,r,h,.92*r,!forest,canyon&&x===.13);
    if(wudang&&h>2){
      m.at(u,v,w,.026,.514,()=>{
        m.slab(0xe5d9bd,0,.041,0,1.429,.152,1.341);
        house(m,1.136,1.021,1,gold,red,wood);
      });
    }else if(!canyon||x!==.13)pine(m,u,v-.063,w,.412+r*.182);
  }
  if(wudang){
    // A zigzag of granite steps leads up to the gilded hall.
    for(let j=0;j<25;j++){
      const a=j/24,x=-.153+.464*sin(a*6.719),v=.024+a*2.668,z=.683-a*.699;
      m.box(j%2?0xd8be8d:0xc5b18d,x,v,z,.231,.131,.292);
      if(j%3===0)m.post(red,x-.122,v+.107,z+.094,.023,.202,6);
    }
  }else if(forest){
    for(let i=0;i<6;i++)tree(m,-.773+i*.317,.014,.437,.659+.696*m.seed(),3);
  }else if(canyon){
    for(let i=0;i<5;i++)bush(m,(m.seed()-.5)*1.716,.066,.38,m.seed()*.18+.181);
  }
}
function wetland(m){
  for(let i=0;i<20;i++){
    const t=i/20*tau,x=.881*sin(t),z=.743*cos(t);
    if(abs(x)<.61&&z>0)continue;
    bush(m,x,.043,z,.136+m.seed()*.088,i%2?0x97a735:0x66983e);
    for(let j=0;j<4;j++){
      const p=x+.16*m.seed()-.06,q=z+.22*m.seed()-.121;
      const top=[p+.086,.239+.295*m.seed(),q+.069];
      m.beam(0x7e9140,[p,0,q],top,.014,.009,4);
      if(j%2===1)m.ball(0xf2d293,...top,.028,.081,.027,5,4,0,-.22);
    }
  }
  // A heron standing in reed beds.
  m.at(.139,.007,.04,.879,1,()=>{
    for(const s of both)m.beam(ink,[s*.081,.005,.02],[s*.064,.577,.006],.017);
    m.ball(ivory,.016,.575,-.039,.17,.177,.398,12);
    m.ball(0xfff4d9,.005,.598,-.153,.204,.133,.304,9);
    m.beam(ivory,[0,.593,.205],[0,.871,.048],.103,.066,8);
    m.beam(ivory,[0,.868,.048],[0,1.129,.189],.074,.048,8);
    m.ball(ivory,0,1.135,.248,.083,.084,.169);
    m.beam(gold,[0,1.136,.36],[0,1.139,.674],.041,.003,6);
    for(const s of both)m.ball(ink,.079*s,1.152,.284,.018);
  });
}
function walls(m,b){
  m.box(0xa49b84,0,.51,0,2.085,1.042,1.014,true);
  m.box(0x68655a,0,.962,0,2.201,.131,1.083,true);
  for(let i=-4;i<=4;i++)for(let s of both)m.box(0xbfb49a,i*.245,1.092,.462*s,.167,.184,.143);
  m.box(ink,0,.39,.511,.447,.646,.045);m.ball(ink,0,.695,.51,.222,.219,.043);
  m.at(0,1.024,0,0,.805,()=>house(m,1.48,.88,2,b.art===14?0x487157:tile,red,wood));
}
function clockHouse(m){
  m.box(0xb96442,0,.86,0,1.55,1.72,1.335);
  for(let i=0;i<4;i++)m.at(0,0,0,i*PI/2,1,()=>{
    const v=i%2?.802:.687;
    for(const j of [-2,-1,0,1,2]){
      m.box(ivory,.307*j,.83,v,.08,1.5,.111);
      if(j<2)for(const h of [.459,1.198])m.box(0x255362,.307*j+.152,h,v-.022,.163,.51,.063);
    }
  });
  for(const h of [.09,.84,1.64])m.box(0xf5e4bd,0,h,0,1.832,.122,1.574);
  m.box(0xe4ba91,0,2,0,.801,.926,.787);
  for(let i=0;i<4;i++)m.at(0,2.087,0,i*PI/2,1,()=>{
    m.ball(wood,0,0,.39,.261,.261,.033,14);
    m.ball(lamp,0,0,.423,.211,.212,.014,14);
    m.beam(ink,[-.11,.023,.45],[0,0,.45],.016);m.beam(ink,[0,0,.45],[.063,.144,.45],.016);
  });
  m.box(0xeecf9b,0,2.459,0,.946,.138,.979);
  m.ball(0x2f7776,0,2.586,0,.403,.501,.41,12);
  m.beam(wood,[0,2.97,0],[0,3.382,0],.026,.007);
}
export function train(m){
  m.slab(0xe5eeee,0,.21,0,2.72,.381,.51,.162,.065);
  for(const s of both){
    m.ball(0xd6e3e6,1.29*s,.186,0,.377,.165,.249,9);
    m.ball(ink,1.34*s,.278,0,.209,.129,.205,8);
    m.box(0x2c6eb6,0,.135,s*.251,2.65,.075,.023);
    for(let j=-5;j<=5;j++)m.box(0x1a4559,j*.204,.268,s*.257,.149,.105,.013);
    for(let j of both)m.ball(lamp,s*1.614,.166,j*.119,.035);
  }
}
function drawLandmark(m,b){
  const k=b.art;
  if(b.type==='start')return;
  if(b.type==='luck'||b.type==='gift'){
    m.post(gold,0,.097,0,.694,.213,8,.728,PI/8);
    m.ball(b.type==='luck'?red:0xdd6652,0,.76,0,.652,.655,.579,12,7);
    m.post(gold,0,1.168,0,.336,.226,10,.289);
    m.post(red,0,1.382,0,.286,.236,8,.459);
    m.ball(gold,0,.772,.52,.28,.259,.083);m.box(wood,0,.772,.602,.118,.122,.022);
    return;
  }
  if(b.type==='rail'){
    m.box(blue,0,.579,-.47,1.81,1.144,.6);
    for(let i=-3;i<=3;i++)m.box(0xbee5de,i*.256,.658,-.16,.047,1.215,.217);
    for(const i of both)m.beam(0xeee8d4,[0,1.192,0],[i,1.346,.04],.094,.167,5);
    m.at(0,.126,.388,0,.66,()=>train(m));return;
  }
  if(b.type==='quiz')return b.name==='小龙虾'?crafts.crayfish(m):crafts.hotDryNoodles(m);
  if(b.type==='festival'){
    if(b.festival===0)return m.at(0,0,0,-.25,.86,()=>dragonSkiff(m));
    if(b.festival===1)return crafts.phoenix(m);
    if(b.festival===3)return crafts.dance(m);
  }
  switch(k){
    case 0:m.at(0,.037,-.46,-.18,1.06,()=>craneTower(m));break;
    case 11:wetland(m);break;
    case 1:
      for(let i=0;i<7;i++){
        const x=[-.119,.17,.567,-.68,-.477,.498,.139][i],z=[.422,-.135,.181,.178,.067,-.572,-.39][i];
        m.post(0x448857,x,.014,z,.21,.062,9);
        if(i&1)continue;
        m.beam(0x297050,[x,.02,z],[x,.37,z],.022);
        for(let j=0;j<5;j++)m.ball(0xff96ac,x+sin(j*tau/5)*.117,.402,z+cos(j*tau/5)*.117,.104,.181,.098,6,4,0,-sin(j*tau/5)*.61);
        m.ball(sun,x,.479,z,.1);
      }
      m.at(-.157,.012,-.551,0,.622,()=>violetGate(m));break;
    case 2:clockHouse(m);break;
    case 3:
      m.box(0xc6ae88,0,.62,0,1.826,1.24,1.111);
      for(let s of both){
        for(let j=-3;j<=3;j++)m.box(0x3a4942,j*.24,.744,s*.555,.123,.799,.026);
        m.box(0xd0be99,s*.818,.911,.206,.43,1.605,.858);
        hip(m,s*.818,1.701,.204,.682,1.158,.51,0x287767,gold);
      }
      hip(m,0,1.255,0,1.98,1.47,.598,0x348972,0xe6cc97,.39,true);break;
    case 4:
      rock(m,0,0,-.24,.955,1.81,.577,0xc77949);
      for(let j=0;j<3;j++)m.at(.289*j-.68,.042,.409,.6,1,()=>{
        m.beam(wood,[0,0,0],[0,1.37,0],.023);
        m.face(red,[0,1.266,0],[.394,1.07,0],[0,.724,0]);
      });break;
    case 5:case 14:walls(m,b);break;
    case 6:
      m.box(0x9aada3,0,.627,0,1.969,1.359,.667);
      for(let i=-3;i<=3;i++){
        m.box(0xd5dacb,i*.311,.811,.395,.104,1.59,.297);
        if(i!==3)m.beam(0x91dfee,[i*.311+.142,1.23,.313],[i*.311+.142,.091,.929],.119,.131,6);
      }
      m.box(0xf5eed7,0,1.506,-.049,2.055,.259,.359);break;
    case 8:case 10:case 12:case 17:rockGarden(m,k);break;
    case 9:
      rock(m,0,-.02,-.27,1.121,1.82,.9);
      m.ball(0x1a343a,0,.32,.397,.628,.919,.269);
      for(let j=-2;j<=2;j++)m.post(0x92a795,j*.232,.19,.782,.123,.468-m.seed()*.38,6,0);
      break;
    case 13:
      for(let i=-1;i<=1;i++){
        const [x,y,z]=crag(m,.573*i,0,-.328-.206*i,.372,.688-.147*i,.384);
        pine(m,x,y,z,.362);
      }
      m.at(.044,.023,.401,.076,.249,()=>junk(m));break;
    case 16:case 34:bellSet(m);break;
    case 18:case 28:violetGate(m,k===28?tile:red);break;
    case 19:
      for(const i of both)m.beam(wood,[.609*i,.026,0],[0,1.969,0],.079,.071,4);
      m.box(ink,0,1.606,0,1.082,.121,.39);
      for(let j=0;j<10;j++){
        const a=j*tau/10,b=a+tau/10;
        m.beam(red,[sin(a)*.47,1.8+cos(a)*.47,.27],[sin(b)*.47,1.8+cos(b)*.47,.27],.041);
        m.beam(ink,[0,1.8,.27],[sin(a)*.47,1.8+cos(a)*.47,.27],.016);
      }
      break;
    case 20:crafts.embroidery(m);break;
    case 21:crafts.papercut(m);break;
    case 22:crafts.lacquerVessel(m);break;
    case 23:crafts.loom(m);break;
    case 24:case 26:crafts.opera(m,k===24);break;
    case 25:crafts.puppet(m);break;
    case 27:crafts.qin(m);break;
    case 29:crafts.tea(m);break;
    case 30:crafts.bamboo(m);break;
    case 31:
      m.ball(gold,0,1,0,.819,.819,.115,20,10);
      m.ball(0x428477,0,1,.046,.717,.716,.112,19,9);
      for(let j=0;j<9;j++)m.ball(gold,.573*sin(j*tau/9),1+.573*cos(j*tau/9),.157,.077);
      m.ball(gold,0,1,.148,.198);m.box(wood,0,.149,0,1.16,.278,.48);break;
    case 7:
      for(const side of both){
        rock(m,.67*side,0,-.34,.46,1.697+.387*side,.51,0x718879);
        pine(m,.67*side,1.578+.387*side,-.34,.511);
      }
      m.post(0x338781,0,.057,.235,.84,.115,10);
      m.at(.031,.086,.346,.05,.36,()=>junk(m));
      break;
    case 15:
      m.at(-.278,.028,.034,-.26,.788,()=>house(m,1.759,1.1,1,0x9c643e,ivory,wood));
      pine(m,.681,.009,-.417,1.509);break;
  }
}


export function bridge(m){
  // Red through-truss over masonry caissons, with two observation towers.
  const step=3.13;
  for(let j=0;j<=4;j++){
    const x=j*step;
    m.slab(0x7c8a7e,x,.165,0,.68,.427,1.551,.28);
    m.slab(0xe2c8a0,x,.793,0,.464,1.127,1.359,.166);
    m.box(0xb4ac90,x,1.391,0,.656,.135,1.418);
    if(j!==4)for(let s of both){
      const z=.607*s;
      for(let a=0;a<5;a++){
        const u=x+a*step/5,v=u+step/5;
        m.beam(0xcd392a,[u,1.5,z],[v,2.156,z],.043,.043,5);
        m.beam(lacquer,[u,2.156,z],[v,1.5,z],.041,.041,5);
        m.box(0xe34827,u,1.846,z,.054,.674,.085);
        m.box(ivory,u+.082,2.379,z,.023,.267,.031);
      }
    }
    if(j===0||j===4)for(let s of both){
      const z=.694*s;
      m.box(0xe4b77e,x,2.249,z,.692,1.824,.508);
      for(const i of both)for(const k of both)m.box(ivory,x+.324*i,2.377,z+.224*k,.078,1.896,.076);
      for(let i=0;i<4;i++)m.at(x,0,z,i*PI/2,1,()=>{
        for(let k of both)m.box(ink,k*.084,2.994,i%2?.352:.261,.105,.279,.024);
      });
      m.box(ivory,x,3.21,z,.851,.132,.721);
      hip(m,x,3.289,z,.894,.796,.235,dark,ink,.32);
    }
  }
  for(let h of [1.489,2.178]){
    m.box(0x59483b,step*2,h,0,step*4+.56,.123,1.221);
    for(let s of both)m.box(0xbf3526,step*2,h,s*.618,step*4+.42,.162,.091);
  }
  for(let s of both)m.box(ivory,step*2,2.491,.607*s,step*4,.031,.042);
}
export function junk(m){
  // The sail curves around a mast and bows downwind between the bamboo battens.
  m.box(0x692e1d,0,.183,0,2.38,.27,.691);
  for(const s of both){
    m.beam(wood,[s*1.087,.145,0],[s*1.58,.437,0],.22,.116,6);
    m.box(gold,0,.274,s*.348,2.4,.041,.024);
    for(let k=0;k<6;k++)m.box(0xd2572e,-.91+.35*k,.129,s*.345,.17,.096,.023);
  }
  m.box(0xb16532,0,.342,0,2.487,.066,.782);
  m.box(0xda8146,-.563,.5,0,.927,.376,.598);
  for(let s of both)for(let j=0;j<3;j++)m.box(lit,-.843+j*.279,.506,.301*s,.173,.184,.025);
  hip(m,-.563,.661,0,1.157,.808,.209,0x305258,wood);
  for(const [x,y,scale]of [[.384,.65,1],[-.748,.933,.638]])m.at(x,y,0,.25,scale,()=>{
    m.beam(wood,[0,-.52,0],[0,2.119,0],.059,.023,7);
    m.face(red,[0,2.095,0],[0,1.89,0],[-.61,2.028,.019]);
    const pos=(u,v)=>[(u-.667)*(1.067-v*.232)+sin(v*PI)*.164,v*(1.476+.422*u)+.116*(u-.42)**2,.277*sin(u*PI)+.083*v];
    for(let k=0;k<6;k++)for(let j=0;j<5;j++){
      const u=j/5,v=k/6;
      m.face([0xe53920,0xf55425,0xeb441a][j%3],pos(u,v),pos(u+.2,v),pos(u+.2,v+1/6),pos(u,v+1/6));
      m.beam(wood,pos(u,v),pos(u+.2,v),.014,.014,4);
      if(k===5)m.beam(wood,pos(u,1),pos(u+.2,1),.015,.014,4);
    }
  });
  for(let s of both)m.beam(0xfffde6,[-.82,.023,s*.27],[-2.019,.017,s*.681],.028,.002,4);
}
const SX=-1.019,SZ=8.087,angle=.323;
export const railPoint=d=>point(SX+d*cos(angle),1.569,SZ-d*sin(angle));
export const bridgeAngle=angle;
export function metropolis(m){
  const r=m.seed;
  m.at(SX,0,SZ,angle,1,()=>bridge(m));
  for(let j=0;j<76;j++){
    const x=21.2*r()-11.58,z=-4.84+r()*2.681;
    if((x/11)**2+(z/6)**2>1.14)continue;
    const w=r()*.556+.22,h=r()**2*2.34+.693,d=r()*.41+.336;
    m.box(pick(m,[0x8eaaae,0x6f969f,0x7aadb5,0xb4bfac,0xabaa91]),x,h/2,z,w,h,d,true);
    for(let i=.25;i<h-.19;i+=.272)m.box(0x576f7a,x,i,z+d*.5,w*.91,.109,.021,true);
    if(r()>.64)m.box(0x99b2b2,x,h+.081,z,w*.68,.181,d*.79);
  }
  for(let i=0;i<12;i++)rock(m,i*1.526-8.2,-.139,-4.19+r()-.5,2.59,.63,2.28,0x488360);
  for(let i=0;i<30;i++)bush(m,i*.582-8.5,.392,-2.768+r(),.4+r()*.395);
  m.at(5.541,.29,-4.47,.31,1,()=>{
    m.post(0x6caaac,0,2.996,0,.683,6.024,8,.407,PI/8);
    for(let i=0;i<8;i++)m.at(0,0,0,i*PI/4,1,()=>m.beam(ivory,[0,.572,.625],[0,6.192,.37],.033));
    m.post(0xbbd4c9,0,6.123,0,.438,.279,8,.376);
  });
  m.at(.24,.374,-3.324,0,1,()=>{
    m.post(0xeee1bf,0,1.91,0,.242,3.82,10,.098);
    m.post(red,0,3.98,0,.441,.291,10,.542);
    m.post(ink,0,4.169,0,.536,.121,10,.563);
    m.post(ivory,0,4.327,0,.576,.179,10,.318);
    m.post(0xffdfbc,0,5.1,0,.087,1.794,7,.031);
    for(let i=0;i<4;i++)m.post(red,0,4.672+i*.303,0,.079-i*.011,.16,7);
  });
}
function street(m,b,s,season){
  const {x,z,yaw,w,a}=s;
  const face=b.type==='place'?parseInt(LINES[b.line].color.slice(1),16):
    ({start:0xd24023,festival:0xdb5241,luck:0xffb327,rail:0x147c9d,quiz:0xe97c27,gift:0xd84b63})[b.type]||gold;
  m.at(x,0,z,yaw,1,()=>{
    const r=m.seed,wide=w*.989;
    // Cut individual stones to a trapezoid, to follow even the tight turns.
    const factor=(RZ*RX)/Math.hypot(cos(a)*RX,sin(a)*RZ)**3;
    const paver=(y,h,span,ratio,c,edge,t=0)=>{
      const ring=(dy,dn,shrink)=>{
        const u=wide*ratio*.5-shrink,v=span*.5-shrink;
        return [[-u,t+v-dn],[-u+dn,t+v],[u-dn,t+v],[u,t+v-dn],
          [u,t-v+dn],[u-dn,t-v],[-u+dn,t-v],[-u,t-v+dn]].map(([q,l])=>[q*(1+factor*l),y+dy,l]);
      };
      const L=ring(-h,.096,0),H=ring(-edge,.096,0),V=ring(0,.096,edge);
      for(let i=0;i<8;i++){
        const j=(i+1)%8;
        m.face(tint(c,.8),L[i],L[j],H[j],H[i]);if(edge)m.face(tint(c,1.09),H[i],H[j],V[j],V[i]);
      }
      m.disc(c,V);
    };
    paver(.415,.694,2.87,1.032,0x536858,.05);
    paver(.602,.231,2.74,1.014,0xbfa581,.023);
    paver(.679,.081,2.639,1.015,0x765731,.014);
    paver(.817,.152,2.54,1,face,.021);
    paver(.86,.061,2.563,1,0xf8c261,.012);
    paver(top,.174,2.52,.994,b.type==='start'?0xdc3f27:b.type==='place'?0xf7dfaf:b.type==='rail'?0xa4ded5:0xffce76,.044);
    m.box(face,0,1.009,.972,w*.771,.017,.136,true);
    for(let k of both) {
      m.box(0xe6b14e,0,1.009,k*1.126,w*(k===1?.94:.768),.015,.037,true);
      for(let j of both){
        const U=(w*.398)*j;
        m.beam(b.type==='start'?ivory:0xce8c3a,[U,.999,.27*k],[U-.192,1.013,.061*k],.033,.049,4);
      }
    }
    // Irregular banks with small breaks; no numerical heightfield is shipped.
    if(b.type!=='start'){
      const depth=b.art===0?3.01:1.987;
      rock(m,0,-.076,-2.376,w*.839,.864,depth,b.art===0?0x9ca473:0x809561);
      const pond=[1,7,11,13,32].includes(b.art);
      m.post(0x88a654,0,.771+.001*(b.id%2),-2.75,b.art===0?1.996:w*.527,.216,10,b.art===0?1.877:w*.495);
      if(pond)m.post(0x309c97,0,.881,-2.818,w*.45,.018,16,w*.443);
      const courtyard=b.art!==0&&b.art!==3;
      for(let j=0;j<5;j++){
        const u=r()-.5;
        if(courtyard)bush(m,(u*.52+Math.sign(u)*.237)*w,.709,-1.999+r()*.337,.163+r()*.161);
        else bush(m,u*w,.697,-1.91+r()*.447,.257+r()*.33);
      }
      // Adjacent inward-facing lots become closer together on each bend.
      const spacing=w*(1-2.943*factor);
      const k=b.art===0?1:min(spacing*.407,1.13);
      s.scale=k;
      m.at(0,.878,b.art===0?-3.742:-2.943,0,k,()=>drawLandmark(m,b));
      // Keep the front of each exhibit clear at eye level. The old row of
      // flowering trees hid the lower shopfronts when looking down the street.
      if(!courtyard)tree(m,-w*.382,.649,b.art===0?-2.65:-3.33,1.011+r()*.369,season===2?2:1);
      else if(r()>.406)tree(m,-w*.387,.646,-3.932,.787+r()*.452,season===2?2:1);
      if(b.art!==0&&b.art!==2)tree(m,w*.391,.624,-3.766,.713+r()*.543,b.art===10||b.art===12?3:0);
      if(b.art===0||b.art===3)stairs(m,0,.941,-1.741,.714,.267,4,.31);
      if(b.art===0){
        for(let j=0;j<10;j++)bush(m,(r()-.5)*3.771,.749,-4.722+r()*1.222,.466+r()*.486);
        pine(m,1.388,.718,-3.13,1.489);
      }
    }else{
      for(let side of both) {
        m.post(gold,side*.979,.846,-1.322,.103,1.153,8);
        m.post(lacquer,side*.979,1.582,-1.322,.044,1.485,8);
        m.ball(gold,side*.979,2.356,-1.322,.089);
        m.beam(wood,[side*.991,2.211,-1.322],[side*1.392,2.211,-1.322],.049);
        lantern(m,side*1.281,1.94,-1.322,.154);
      }
      for(let j=0;j<3;j++)m.box(0xb8753e,0,.324-j*.076,-1.691-j*.286,1.598,.14,.273);
    }
    for(let j=0;j<5;j++){
      const q=((r()+j)/5-.5)*w*1.16;
      rock(m,q,-.148,1.707+r()*.495,.597,.553+r()*.322,.711,0x819069);
      bush(m,q,.535,1.57+r()*.743,.344+r()*.355);
      for(let k=0;k<6;k++) {
        const X=q+.42*r()-.32,Z=2.13+r()*.745;
        const a=[X,.39+r()*.511,Z+.13];
        m.face(pick(m,shade),[X-.091,.097,Z],[X+.091,.14,Z],a);
        if(r()>.47)m.ball(pick(m,[0xffc738,0xf8e67b,0xff888a,0xffe9c7]),...a,.047,.075,.048,5,3);
      }
    }
    if(b.id%2&&r()>.16)tree(m,w*.442,.345,2.517,0.567+r()*.566,season===2?2:b.id%4===1?1:0);
    if(b.id%3===1){
      m.post(0xd8be87,w*.479,.86,1.379,.124,.897,6);
      m.post(wood,w*.479,1.35,1.379,.151,.083,8);
      m.ball(lit,w*.479,1.483,1.379,.104,.171,.104,6);
      m.post(dark,w*.479,1.661,1.379,.174,.177,8,.016);
    }
  });
}
export function landscape(route,season){
  const sites=route.map(b=>siteAt(b.id,route.length));
  const sections=route.map((b,i)=>build(m=>street(m,b,sites[i],season),16310+i*419));
  return {sites,sections};
}
export function outlands(m){
  m.far=true;
  const r=m.seed;
  for(let i=0;i<52;i++){
    const a=i*tau/52;
    const x=27.64*sin(a),z=24.73*cos(a);
    m.at(x,0,z,a,1,()=>{
      const hill=max(.53,1.157+.94*sin(a*4)+.679*cos(9*a)+r()*1.437);
      rock(m,0,-.2,1.747,3.776,hill,3.821,0x539064);
      rock(m,0,-.1,-.6,1.759,hill*.466,2.414,0x648365);
      tree(m,0,.66*hill,-1.263,1.591+r()*1.117,0);
      tree(m,1,.452*hill,-1.46,1.435+r(),i%4===0?1:3);
      if(i%4===0)m.at(-1.09,hill*.41,-1.746,PI,.817,()=>{m.box(ivory,0,.366,0,1.11,.781,.92);m.post(tile,0,.954,0,1.11,.391,4,.351,PI/4);});
    });
  }
  // Several overlapping ridgelines, lower at the river gap.
  for(let k=0;k<3;k++){
    let start,prev;
    const n=336;
    for(let i=0;i<=n;i++){
      const a=tau*i/n;
      const u=35.4+8.1*k+2.4*cos(9*a+k)+sin(a*3)*3;
      const ridge=sin(7*a+k*5)+sin(a*13-k)*.618+sin(27*a)*.374+sin(78*a)*.216;
      const h=3.24+k*2.74+1.64*ridge*(1+k*.347)+r()*.541;
      const line=[];
      for(let j=0;j<=5;j++){
        const z=j/5,R=u-9*(1-z)**1.722+r()*.629+sin(18*a+k+j*.41);
        line.push([sin(a)*R,lerp(-1,h,z)+(j===5?0:r()*.513),cos(a)*R]);
      }
      if(!i)start=line;
      if(i===n)for(let j=0;j<=5;j++)line[j]=start[j];
      if(prev) for(let j=0;j<5;j++){
        m.face(tint([0x457f74,0x398184,0x4a8490][k],.967+r()*.063),line[j],prev[j],prev[j+1],line[j+1]);
      }
      prev=line;
    }
  }
}


export function mascot(m,id){
  const fur=[0xf99339,0x66bde4,0xfff4df,0xe3a866][id],
    coat=[0xe6422a,0x175cb4,0x178e68,0x8c45b6][id],
    tail=[0xc65c29,0x3a8cba,0xfffdea,0xb6733c][id];
  const milk=0xfff8e4,eye=0x271e22;
  // Feet, round-collared robe, knotted golden clasp.
  m.ball(coat,0,.381,0,.314,.356,.246,14,9);
  m.post(gold,0,.218,0,.307,.058,16,.307);
  m.ball(milk,0,.534,.067,.259,.165,.202,12,6);
  for(const s of both){
    m.ball(eye,s*.154,.126,.076,.149,.112,.163,10);
    m.ball(coat,s*.286,.406,0,.129,.219,.158,10,7,0,s*.41);
    m.ball(fur,s*.353,.253,.05,.113,.131,.106,9);
  }
  for(let i=0;i<2;i++)m.ball(gold,0,.34+i*.122,.249,.051,.055,.036);
  if(id===0) {
    for(const i of both){
      for(const [c,a,d] of [[0xcb6c2c,.198,.129],[0xffc2ad,.14,.179]]){
        const x=i*.319;
        m.face(c,[x-a,1.052,d],[x+a,1.052,d],[x+i*a*.421,1.52-(a<.15?.092:0),d]);
      }
      m.beam(fur,[i*.318,1.08,0],[i*.419,1.492,.11],.206,.035,8);
      m.ball(fur,i*.414,1.462,.115,.054);
    }
    m.beam(fur,[0,.31,-.218],[.52,.48,-.444],.128,.133,10);
    m.beam(tail,[.52,.48,-.444],[.578,.747,-.418],.133,.129,9);
    m.ball(milk,.568,.766,-.417,.137,.187,.128);
  }
  if(id===1){
    m.beam(tail,[0,1.1,-.207],[.197,1.508,-.32],.204,.009,10);
    for(const i of both)m.ball(fur,.22*i,.239,-.48,.246,.076,.168,10,6,0,i*.264);
  }
  if(id===2)for(const i of both){
    m.ball(fur,.235*i,1.36,0,.147,.443,.135,12,8,0,-i*.276);
    m.ball(0xffb0a3,.243*i,1.38,.087,.087,.343,.072,10,8,0,-i*.276);
  }
  if(id===3)for(const i of both){
    m.ball(fur,.45*i,1.184,0,.204,.133,.131,10,6,0,i*.346);
    m.ball(0xd67f64,.456*i,1.174,.071,.152,.082,.082,10,6,0,i*.346);
    const q=[.292*i,1.432,-.083];
    m.beam(wood,[i*.216,1.18,-.066],q,.065,.058,9);
    for(const p of [[.281*i,1.612,-.135],[.443*i,1.542,-.052]]){
      m.beam(wood,q,p,.063,.05,9);m.ball(wood,...p,.051);
    }
  }
  m.ball(fur,0,.935,0,.509,.465,.445,24,15);
  m.ball(milk,0,.801,.124,.485,.329,.379,20,11);
  m.ball(fur,0,1.022,.101,.484,.364,.36,20,11);
  for(const i of both){
    m.ball(eye,i*.194,.943,.423,.069,.093,.058,14,10);
    m.ball(0x1ffffff,i*.194-.014,.98,.473,.024,.026,.019,9);
    m.ball(0xff9786,i*.303,.826,.394,.074,.041,.034,9);
    if(id===0)for(let j=0;j<2;j++)m.beam(tail,[i*.35,.728+j*.072,.402],[i*.581,.715+j*.12,.37],.011,.005);
    if(id===3)for(let k=0;k<3;k++)m.ball(ivory,i*(.067+k*.068),1.264-k*.054,.299+k*.017,.039);
    if(id===1)m.ball(milk,0,.781,.415,.274,.125,.164,12);
    m.beam(wood,[0,.75,.523],[i*.092,.774,.516],.014,.017,7);
  }
  if(id!==1)m.ball(0x77312f,0,.842,.496,.05,.041,.033,12);
  if(id===0)for(let i=-1;i<=1;i++)m.ball(tail,i*.108,1.267,.346,.032,.096,.021,9,6,0,i*.19);
  if(id===2){
    for(let i=0;i<5;i++)m.ball(0xff7a7d,-.369+.087*sin(i*tau/5),1.292+.087*cos(i*tau/5),.208,.066);
    m.ball(sun,-.369,1.292,.25,.057);
  }
}
export function flags(m,c,level){
  const r=.88;
  for(const s of both)m.box(c,0,1.022,s*1.056,1.593,.053,.146);
  m.post(wood,r,1.661,-.909,.035,1.424,6);
  m.ball(gold,r,2.41,-.909,.085);
  m.box(c,r-.329,2.061,-.91,.667,.528,.049);
  m.box(gold,r-.329,1.814,-.91,.677,.035,.069);
  for(let j=0;j<level;j++)m.box(lamp,r-.332+(j-(level-1)*.5)*.163,2.067,-.871,.105,.162,.074);
  if(level>1)for(let s=0;s<level-1;s++)m.at((s-.53)*.825,1.042,-1.32,0,.346,()=>house(m,1.637,1.03,1,c));
}
export function tokenStand(m,c,active=false){
  m.post(0x92552c,0,.056,0,.501,.094,24,.486);
  m.post(active?lamp:gold,0,.098,0,.51,.056,24,.484);
  m.post(c,0,.132,0,.461,.043,24,.441);
}
export function hoop(m,c,r=.572,thick=.041){
  for(let j=0;j<40;j++){
    const t=j*PI/20,u=t+PI/20;
    m.beam(c,[r*sin(t),0,r*cos(t)],[r*sin(u),0,r*cos(u)],thick,thick,5);
  }
}
export function heron(m){
  m.ball(ivory,0,0,0,.111,.088,.341);
  m.beam(ink,[0,.015,.199],[0,.108,.636],.048,.025,7);
  m.ball(ivory,0,.113,.686,.058,.058,.116);
  m.ball(red,0,.156,.702,.034);
  m.beam(wood,[0,.118,.773],[0,.094,.97],.023,.002);
  for(let i of both)m.beam(ink,[.053*i,0,-.226],[.083*i,-.046,-.682],.014,.01);
}
export function wings(m){
  m.face(0xfffcde,[0,0,-.179],[.538,.161,-.136],[.541,.216,.206],[0,0,.14]);
  for(let j=0;j<6;j++){
    const z=-.19+j*.061;
    m.face(j>2?0xfffee6:ink,[.441,.159,z],[.81+.057*j,.051,-.359+(.098*j)],[.841+.057*j,.066,-.255+(.098*j)],[.441,.19,z+.08]);
  }
}
export function skiff(m){
  for(const s of both){
    m.box(0xb33416,.033,.143,s*.323,2.204,.232,.103);
    m.box(gold,.055,.272,s*.323,2.275,.044,.121);
    m.beam(wood,[1.069,.136,.307*s],[1.652,.23,0],.116,.076,6);
    m.beam(wood,[-1.069,.136,.307*s],[-1.496,.167,0],.116,.076,6);
  }
  m.box(wood,0,.091,0,2.202,.135,.667);
  m.box(0xbb793a,0,.166,0,2.218,.037,.629);
  m.box(0xa55121,-.532,.268,0,.623,.186,.592);
  for(const x of [-.97,-.129])for(let s of both)m.beam(wood,[x,.173,.278*s],[x,.86,.278*s],.029);
  hip(m,-.551,.849,0,1.22,.99,.22,jade,gold,.248,true);
  lantern(m,.047,.574,.327,.117);lantern(m,.047,.574,-.327,.117);
  m.box(wood,.551,.279,0,.21,.217,.51);
}


// On-water objects for the Jiangdeng route. These share the board lights,
// depth and water reflections with the rest of the town.
export function riverLantern(m){
  m.post(dark,0,.057,0,.305,.086,12,.35);
  m.post(lit,0,.111,0,.346,.037,12);
  for(let j=0;j<8;j++)m.at(0,0,0,j*PI/4,1,()=>{
    m.ball(j%2?0x1ff7939:0x1ffb638,0,.168,.268,.114,.232,.083,7,5,.652);
  });
  m.post(wood,0,.381,0,.047,.482,8);
  m.post(gold,0,.482,0,.209,.058,8);
  m.post(torch,0,.741,0,.232,.44,8,.232,PI/8);
  m.post(lamp,0,.741,0,.234,.228,8,.234,PI/8);
  for(let j=0;j<8;j++){
    const t=j*PI/4+PI/8;
    m.post(lacquer,.228*sin(t),.744,.228*cos(t),.017,.449,5);
  }
  m.post(gold,0,.983,0,.255,.069,8);
  m.post(jade,0,1.085,0,.334,.159,8,.052);
  m.ball(lit,0,1.211,0,.051,.111,.051);
}
export function bridgeLight(m){
  m.post(gold,0,.153,0,.033,.345);
  lantern(m,0,.487,0,.163);
  m.post(dark,0,.68,0,.213,.066,8,.096);
  m.ball(lit,0,.75,0,.052);
}
export function sweep(m,side){
  m.beam(wood,[0,.055,-side*.08],[0,-.469,side*.772],.033,.032,6);
  m.beam(gold,[0,-.259,side*.427],[0,-.294,side*.479],.048,.048,7);
  for(let i=1;i<=5;i++)m.box(i===5?gold:0xd89244,0,-.39-.043*i,side*(.645+.062*i),.177,.067,.094);
}
export function foam(m){
  for(const s of both)for(let i=0;i<25;i++){
    const f=.008+i*.071;
    const y=(i%7)*.2;
    const t=f+y*.1;
    const a=[-t-.024,m.seed()*.061,s*(.274+t*.32+y*.12)];
    const b=[a[0]-.072,a[1],a[2]+s*.038];
    m.beam(0x1d6fbef,a,b,.019*(.5+m.seed()),.006,4);
  }
}

