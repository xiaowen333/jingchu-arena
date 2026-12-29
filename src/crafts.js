// Small sculptures in the museum gardens. The thread, strings, ropes and
// wood joints are modelled so their silhouette changes as visitors orbit.
import {sin,cos,PI,tau,abs} from './sculpt.js';
const lacquer=0x982518,red=0xe3311e,pink=0xfa5570,wood=0x73412a,ink=0x192a34,
  ivory=0xffeed0,jade=0x158074,gold=0xf6b441,lemon=0xffdc7b,blue=0x235674,
  silk=0x1ffdf94,lit=0x1ffb448,verm=0x1f34a2c;
const both=[-1,1];

function curve(m,c,points,r,segments=6){
  for(let i=1;i<points.length;i++)m.beam(c,points[i-1],points[i],r,r,segments);
}
function ring(m,c,x,y,z,r,t,n=28){
  let last;
  for(let i=0;i<=n;i++){
    const p=[x+sin(i*tau/n)*r,y+cos(i*tau/n)*r,z];
    if(last)m.beam(c,last,p,t,t,7);
    last=p;
  }
}
function stand(m,w=1.8,d=1.08){
  m.slab(wood,0,.09,0,w,.149,d,.078);
  m.slab(gold,0,.164,0,w+.01,.063,d+.012,.079,.02);
  m.slab(lacquer,0,.21,0,w-.09,.068,d-.084,.075,.022);
}
function petal(m,x,y,z,c,r,angle){
  m.ball(c,x,y,z,r*.473,r,.033,8,4,0,angle);
}
export function embroidery(m) {
  stand(m);
  for(const i of both){
    m.box(wood,.739*i,.689,-.056,.074,.948,.183);
    m.ball(gold,.74*i,1.204,-.056,.08);
  }
  ring(m,wood,0,1.158,0,.844,.078,32);
  ring(m,gold,0,1.158,.041,.843,.047,32);
  m.ball(ivory,0,1.158,0,.824,.824,.04,32,8);
  curve(m,jade,[[-.476,.542,.065],[-.37,.866,.067],[.045,1.088,.07],[.167,1.352,.076]],.023);
  for(const [x,y,a] of [[-.503,.959,.55],[-.227,.695,-.82],[-.198,1.29,.735],[.128,.94,-1.31],[.528,1.168,-.741]])petal(m,x,y,.075,jade,.178,a);
  for(const [x,y,r]of [[.161,1.347,.322],[-.413,1.449,.157]]){
    for(let i=0;i<8;i++){
      const a=i*PI/4;
      petal(m,x+r*sin(a)*.663,y+r*cos(a)*.663,.102,i%2?pink:0xdf213e,r*.624,-a);
    }
    for(let i=0;i<5;i++)petal(m,x+r*sin(i*tau/5)*.261,y+r*cos(i*tau/5)*.261,.138,0xff9c98,r*.394,-i*tau/5);
    m.ball(gold,x,y,.17,.317*r,.317*r,.052);
  }
  m.beam(0xd0dadf,[.188,.744,.28],[.784,1.462,.423],.022,.009);
  curve(m,red,[[.188,.744,.28],[.277,.651,.28],[.561,.541,.421],[.67,.459,.4]],.017);
  for(const i of both){
    m.post(ivory,i*.667,.467,.36,.126,.419,10);
    m.post(i===1?red:jade,i*.667,.467,.36,.147,.307,12);
  }
}
export function papercut(m) {
  stand(m,2);
  for(let s=0;s<4;s++)m.at(0,1.222,0,0,1,()=>{
    const a=s*PI/2;
    const place=(u,v,z)=>[u*cos(a)-v*sin(a),u*sin(a)+v*cos(a),z];
    m.beam(wood,place(-.917,.917,0),place(.917,.917,0),.062,.062,8);
    m.beam(gold,place(-.849,.849,.031),place(.849,.849,.031),.022,.022,6);
    for(const side of both)
      m.beam(red,place(.459*side,.857,.041),place(.857*side,.459,.043),.025);
    m.ball(red,...place(.618,.625,.036),.173,.173,.026,10);
    m.ball(ivory,...place(.618,.625,.077),.069,.069,.03,10);
  });
  // A backlit paper lantern with a pierced, eightfold blossom.
  m.box(silk,0,1.222,-.042,1.805,1.805,.033);
  ring(m,red,0,1.222,.048,.803,.047,32);
  for(let i=0;i<8;i++){
    const a=i*PI/4,x=sin(a),y=cos(a);
    m.ball(red,x*.464,1.222+y*.464,.081,.138,.319,.021,10,6,0,-a);
    m.ball(ivory,x*.512,1.222+y*.512,.107,.064,.146,.013,8,4,0,-a);
    const b=a+PI/8;
    m.ball(red,sin(b)*.692,1.222+cos(b)*.692,.074,.057,.103,.028,6,4,0,-b);
  }
  m.ball(red,0,1.222,.145,.244,.244,.056,14);
  for(let j=0;j<5;j++)m.ball(ivory,.134*sin(j*tau/5),1.222+.134*cos(j*tau/5),.204,.046);
  for(const i of both){
    m.box(gold,.926*i,2.136,0,.173,.173,.174);
    m.beam(red,[1.052*i,2.126,0],[1.052*i,1.494,0],.029);
    m.ball(gold,1.052*i,1.54,0,.092);
    m.post(red,1.052*i,1.373,0,.116,.289,8,.067);
  }
}
export function lacquerVessel(m) {
  stand(m);
  for(const [y,r,t,h,c]of [[.33,.483,.503,.17,ink],[.463,.512,.748,.103,red],
    [.717,.732,.825,.475,ink],[.969,.825,.832,.058,gold],[1.072,.823,.788,.153,red],
    [1.24,.817,.543,.234,ink],[1.364,.527,.25,.057,red],[1.424,.229,.214,.093,ink]]){
    m.post(c,0,y,0,r,h,24,t);
  }
  m.ball(gold,0,1.54,0,.18,.11,.18);
  for(let i=0;i<24;i++){
    const a=i*tau/24;
    m.at(sin(a)*.79,.727,cos(a)*.79,a,1,()=>{
      m.ball(i%2?gold:red,0,0,.01,.082,.142,.043,7,4,0,.829*(i%2?1:-1));
      m.ball(i%2?red:lemon,0,.432,-.032,.084,.042,.049,6);
    });
  }
  for(const s of both)ring(m,red,s*.846,.84,0,.165,.054,14);
}
export function loom(m){
  stand(m);
  const z=y=>.567-(y-.336)*.505;
  for(const s of both){
    m.beam(wood,[.762*s,.226,.441],[.762*s,1.991,-.339],.087,.084,6);
    m.beam(wood,[.762*s,.196,-.446],[.762*s,1.367,-.106],.068,.073,6);
    m.ball(gold,.762*s,1.985,-.34,.115);
  }
  for(const y of [.401,1.54,1.922])m.beam(wood,[-.911,y,z(y)-.086],[.911,y,z(y)-.086],.088,.088,10);
  for(let i=-9;i<=9;i++){
    m.beam(i%2?ivory:lemon,[i*.067,1.483,z(1.483)],[i*.067,1.953,z(1.953)],.013,.013,4);
  }
  const colors=[ink,red,gold,ivory,jade,red,blue];
  for(let i=-6;i<=6;i++)for(let j=0;j<12;j++){
    const d=abs(i)+abs(5.5-j);
    const y=.395+j*.094;
    m.face(j===0||j===11?red:colors[Math.floor(d)%7],
      [i*.101-.051,y,z(y)],[i*.101+.051,y,z(y)],[i*.101+.051,y+.095,z(y+.095)],[i*.101-.051,y+.095,z(y+.095)]);
    if(!j)m.beam(i%2?red:gold,[i*.099,y,z(y)],[i*.101,.169,z(y)+.009],.031,.026);
  }
}
export function qin(m){
  stand(m,2.12);
  for(const x of [-.696,.696]){
    m.box(wood,x,.463,0,.158,.44,.812);
    m.box(gold,x,.482,0,.192,.067,.833);
  }
  m.slab(0x47231d,0,.698,0,2.24,.169,1.067,.092);
  // Sloping soundboard, silk strings, two bridges and thirteen hui.
  const z=x=>.019-.89*x;
  const y=x=>.916+.538*x;
  const v=(a,b,d=0)=>[a,y(b)-d,z(b)-d*.54];
  const ends=[[-1.081,.34],[-.93,.32],[-.82,.362],[-.728,.279],[-.639,.34],[.487,.37],[.556,.289],[.719,.33],[.833,.395],[1.082,.393]];
  for(let i=1;i<ends.length;i++){
    const [x,a]=ends[i-1],[u,b]=ends[i];
    m.face(0x43211b,v(x,-a),v(u,-b),v(u,b),v(x,a));
    for(const s of both)m.beam(lacquer,v(x,a*s),v(u,b*s),.042,.042,7);
  }
  for(let i=0;i<7;i++){
    const c=i*.087-.257;
    m.beam(lemon,v(-.948,c,-.063),v(.958,c,-.063),.009,.009,5);
  }
  for(let j=-6;j<=6;j++)m.ball(ivory,...v(j*.14,.327,-.074),.022);
  for(let s of both)m.beam(ink,v(s*.954,-.358),v(s*.954,.383),.062,.061,5);
}
export function tea(m){
  stand(m,2.14,1.42);
  m.post(jade,0,.413,0,.415,.355,16,.563);
  m.ball(0x286d64,0,.822,-.096,.673,.524,.577,20,10);
  ring(m,0x245343,-.667,.866,-.114,.346,.087,19);
  m.beam(jade,[.379,.724,-.081],[.81,.936,-.064],.25,.135,12);
  m.beam(jade,[.808,.931,-.064],[1.001,1.306,-.051],.14,.11,12);
  m.post(gold,1.007,1.322,-.051,.133,.044,12);
  m.post(gold,0,1.22,-.096,.445,.078,18);
  m.post(jade,0,1.345,-.096,.482,.169,18,.261);
  m.ball(gold,0,1.479,-.096,.12,.082,.119);
  for(let i=0;i<6;i++)petal(m,.156*sin(i*PI/3),.891+.156*cos(i*PI/3),.472,ivory,.127,-i*PI/3);
  m.ball(gold,0,.891,.501,.072);
  for(const s of both){
    m.post(ivory,s*.733,.373,.521,.15,.27,15,.243);
    m.post(gold,s*.733,.514,.521,.248,.027,15);
    m.post(0xa06627,s*.733,.53,.521,.19,.01,15);
  }
}
export function bamboo(m){
  stand(m);
  const reed=(x,z,h)=>{
    m.post(0xe2ab4f,x,.255+h/2,z,.097,h,9);
    for(let i=0;i<7;i++){
      const y=.59+i*.151;
      m.box(wood,x,y,z+.095,.021,.081,.015);
      m.box(ink,x,y+.009,z+.095,.053,.019,.018);
      if(i%2)m.box(wood,x+.01,y-.024,z+.096,.053,.018,.019);
    }
    for(const y of [.52,.83,1.591]){
      m.post(lacquer,x,y,z,.107,.045,9);
    }
  };
  for(let i=-4;i<=4;i++)reed(i*.181,.098-.419*cos(i*.379),1.567+.112*cos(i*.371));
  for(let i=0;i<8;i++)reed(.212*sin(tau*i/8)-.674,.269+.212*cos(tau*i/8),1.554);
}


function stage(m,c){
  stand(m,2.04,1.28);
  for(const i of both){
    m.post(lacquer,.907*i,1.089,-.31,.067,1.79);
    m.post(gold,.907*i,1.813,-.31,.092,.111);
    m.ball(gold,.907*i,1.966,-.31,.089);
    m.ball(c,i*.815,1.411,-.248,.119,.541,.117,10,5,0,-.103*i);
    m.ball(red,i*.825,.628,-.248,.124,.42,.119,8,5,0,.134*i);
    m.post(gold,.794*i,.994,-.254,.129,.069);
  }
  m.box(wood,0,1.9,-.319,2.043,.175,.188);
  m.box(gold,0,1.937,-.208,2.039,.045,.065);
  for(let i=-3;i<=3;i++)m.ball(c,.239*i,1.813,-.25,.202,.176-(i%2)*.035,.136,10,6);
}
export function puppet(m){
  stage(m,red);
  m.box(silk,0,1.109,-.37,1.777,1.708,.052);
  for(const s of both)m.at(.335*s,.292,-.17,0,1,()=>{
    const trim=s===1?lacquer:darkGreen;
    const headX=s*.038;
    m.face(trim,[-.227,0,0],[.228,.022,0],[.117,.766,0],[-.138,.741,0]);
    m.ball(0xdb622c,headX,.887,0,.117,.16,.04,8,5);
    m.face(ink,[headX,.984,.017],[headX-.189*s,.888,.017],[headX,.799,.017]);
    m.ball(gold,headX-.063*s,.924,.044,.027);
    m.ball(ink,headX,1.031,.036,.179,.057,.041);
    m.post(trim,headX,1.117,.033,.131,.174,8,.048);
    m.ball(gold,headX,1.216,.032,.042);
    m.beam(ink,[0,.671,.068],[-.219*s,.496,.076],.079,.051);
    m.beam(trim,[-.219*s,.496,.076],[-.277*s,.781,.088],.051,.054);
    m.ball(gold,-.219*s,.496,.12,.037);
    m.beam(ink,[-.277*s,.787,.088],[.177*s,-.095,.106],.013);
    m.beam(ink,[0,.541,.084],[.42*s,-.12,.096],.013);
    for(let i=0;i<4;i++)m.ball(gold,.038*sin(i*1.48),.159+i*.112,.063,.033);
  });
}
const darkGreen=0x174941;
export function opera(m,han){
  stage(m,han?lacquer:0x9f2a48);
  m.box(han?darkGreen:0x325271,0,1.034,-.389,1.799,1.605,.048);
  const face=han?0xb52214:0xffe5d3;
  const tint=han?jade:0x3686b1;
  m.ball(tint,0,.426,.122,.671,.209,.419,12);
  m.ball(ink,0,.965,.052,.51,.551,.437,16,10);
  m.ball(face,0,.912,.224,.437,.489,.4,16,10);
  for(const s of both){
    m.ball(han?ivory:0xff9497,.206*s,.941,.561,.152,.18,.046,9,5,0,-.513*s);
    m.ball(ink,.177*s,.923,.606,.118,.044,.026,10,5,0,.261*s);
    m.ball(ivory,.193*s,.923,.631,.024,.024,.014);
    m.ball(ink,.194*s,1.065,.6,.172,.029,.031,8,4,0,.422*s);
    m.ball(han?ink:0xee989d,.25*s,.781,.526,.109,.096,.03,8,5,0,.482*s);
    m.ball(tint,.443*s,1.209,.298,.146,.212,.165);
    for(let j=0;j<5;j++)m.ball(j%2?lemon:ivory,.473*s,1.135-j*.138,.353,.061);
    m.post(red,.479*s,.48,.356,.084,.216,8,.066);
  }
  m.ball(han?ink:red,0,.682,.587,han?.147:.089,.043,.026);
  m.ball(ink,0,1.36,.267,.522,.23,.339,14,9);
  for(let i=-3;i<=3;i++){
    const a=i*.348,x=.427*sin(a),y=1.19+.445*cos(a);
    m.ball(gold,x,y,.517,.134,.132,.074);
    m.ball(i%2?tint:han?red:pink,x,y,.585,.103,.103,.063);
    m.ball(ivory,x,y,.643,.039);
  }
  m.ball(0x4bbec6,0,1.235,.6,.059,.093,.043);
  if(han)for(const s of both){
    const points=[];
    for(let j=0;j<=12;j++){
      const a=j/12;
      points.push([s*(.282+.744*a),1.467+1.851*a-1.636*a*a,.27-.19*a]);
    }
    curve(m,ink,points,.027);
    m.ball(red,s*1.036,1.674,.081,.081);
  }
}
export function dance(m){
  stand(m,2.19,1.566);
  for(let i=0;i<6;i++){
    const a=(i+.5)*tau/6;
    m.at(.836*sin(a),.264,.631*cos(a),a+PI-.264,1,()=>{
      const c=i%2?blue:red;
      for(const s of both){
        m.beam(ink,[s*.118,0,.037],[s*.082,.324,0],.059,.081);
        m.box(ink,s*.129,.026,.067,.126,.078,.223);
        m.beam(c,[s*.132,.538,0],[s*.311,.343+s*.168,.127],.086,.094);
        m.ball(0xf4b778,s*.328,.33+s*.176,.161,.058);
      }
      m.post(c,0,.452,0,.197,.403,9,.135);
      m.post(lemon,0,.381,0,.178,.058,9);
      m.ball(0xefab7c,0,.783,0,.148,.181,.14);
      m.post(ink,0,.907,0,.184,.13,9,.145);
      m.post(i%2?red:blue,0,.874,0,.197,.044,9);
    });
  }
  for(const s of both)m.beam(wood,[s*.253,.24,0],[-s*.309,.882,0],.049);
  m.post(red,0,1.158,0,.362,.556,14);
  for(const y of [.921,1.414])m.post(gold,0,y,0,.378,.064,14);
  m.post(ivory,0,1.465,0,.35,.044,14);
}
export function phoenix(m){
  stand(m);
  m.post(lacquer,0,.861,0,.056,1.272);
  for(let i=-3;i<=3;i++){
    petal(m,i*.125,.66+.044*abs(i),.051,i%2?verm:lit,.484,-.222*i);
    m.ball(jade,i*.188,.393+.041*abs(i),.107,.065,.106,.073,8,4,0,.277*i);
  }
  for(const s of both){
    for(let i=0;i<6;i++){
      const x=.347+i*.098,y=1.069+i*.162;
      m.ball(i%2?verm:lit,s*x,y,.044,.443-i*.009,.093,.115,10,5,0,s*(.195+i*.138));
      m.ball(i%2?gold:verm,s*(.251+i*.066),1.236+i*.092,.148,.273,.074,.065,9,5,0,s*.791);
    }
    curve(m,gold,[[.087*s,1.148,.239],[.547*s,1.566,.245],[.931*s,2.111,.177]],.019);
  }
  m.ball(verm,0,1.27,.212,.263,.399,.213,14);
  m.ball(lit,-.071,1.621,.213,.181,.444,.159,11,6,0,.254);
  m.ball(verm,-.187,1.976,.214,.193,.212,.184);
  m.beam(gold,[-.278,1.963,.25],[-.592,1.847,.236],.107,.011);
  m.ball(ink,-.238,2.012,.383,.051);
  for(const i of [-1,0,1])petal(m,-.071+i*.103,2.207,.185,lit,.195,-.716-i*.261);
}
export function crayfish(m){
  m.post(ink,0,.228,0,.647,.388,18,.942);
  m.post(lacquer,0,.384,0,.913,.107,18,.939);
  m.post(gold,0,.44,0,.939,.054,18);
  for(let i=0;i<30;i++){
    const a=i*tau/30;
    m.ball(i%2?0x62a735:0xe05219,.714*sin(a),.447,.714*cos(a),.153,.111,.112);
  }
  for(let j=0;j<6;j++)m.ball(j%2?red:0xfe6831,0,.535+j*.073,.611-.144*j,.203+j*.02,.168,.126,10,5);
  m.ball(red,0,1.022,-.171,.353,.375,.283,14,8);
  for(const s of both){
    m.ball(ink,s*.189,1.228,.036,.088);
    m.ball(ivory,s*.211,1.259,.106,.026);
    m.beam(lacquer,[s*.109,1.282,0],[s*.458,1.894,-.226],.017,.011);
    m.ball(red,s*.463,.927,-.212,.284,.122,.153,10,5,0,s*.54);
    m.ball(0xf2481a,s*.715,1.223,-.157,.216,.326,.187,10,5,0,-s*.411);
    for(const j of both)
      m.ball(red,s*(.765+.151*j),1.512,-.155,.092,.207,.116,10,5,0,-s*j*.183);
    for(let i=0;i<3;i++)curve(m,red,[[s*.198,.772,.066+i*.124],[s*(.724-.067*i),.791,.073+i*.158],[s*(.772-.112*i),.581,.099+i*.211]],.04);
  }
}


export function hotDryNoodles(m){
  m.post(blue,0,.077,0,.392,.148,26,.405);
  m.post(ivory,0,.403,0,.395,.549,26,.821);
  m.post(blue,0,.602,0,.768,.069,26,.809);
  m.post(blue,0,.498,0,.699,.037,26,.731);
  m.post(ivory,0,.678,0,.828,.074,26);
  m.post(0xb96221,0,.714,0,.774,.021,26);
  const pasta=[0xf5bd46,0xffd866,0xf29a30,0xffd785];
  const r=m.seed;
  // Wind individual strands round the bowl, with a small bundle picked up.
  for(let k=0;k<7;k++){
    const points=[],a=k*2.4;
    for(let j=0;j<=35;j++){
      const d=j*PI/14+a,f=.374+.153*cos(d*3+a);
      points.push([f*sin(d)+.186*sin(a),.817+.046*cos(a+d*2)+k*.006,f*cos(d)+.189*cos(a)]);
    }
    curve(m,pasta[k%4],points,.048,5);
  }
  for(let i=0;i<7;i++){
    const x=(i-3)*.049,points=[];
    for(let j=0;j<=18;j++){
      const a=j/18;
      points.push([.107+x+.081*sin(a*PI*2+i*.61)*(1-a),.841+.756*a,.043+.031*cos(a*7+i)]);
    }
    curve(m,pasta[i%4],points,.028,6);
  }
  for(let j=0;j<2;j++)m.beam(wood,[-.124,1.612-j*.025,.082-j*.163],[.937,1.997-j*.33,.139-j*.118],.025,.044,8);
  for(let j=0;j<41;j++){
    const t=j*2.388,rad=.244+r()*.403;
    m.at(sin(t)*rad,.911+.013*r(),cos(t)*rad,t*.615,1,()=>{
      if(j%3===0)m.post(j%2?0x277d33:0x80ad2b,0,0,0,.049,.041,7);
      else m.box([0x978031,0xbb4b13,0xa87625,red,0x42832a][j%5],0,0,0,.078,.049,.083);
    });
  }
}

// Six sculpted Hubei cultural board tokens (+Z faces the visitor, +Y is up).
function figurineBody(m,coat,sash,sleeve,hand,boot){
  m.ball(coat,0,.375,0,.312,.352,.248,14,9);
  m.post(sash,0,.218,0,.306,.058,16,.306);
  for(const s of both){
    m.ball(boot,s*.152,.112,.072,.142,.105,.156,10);
    m.ball(sleeve,s*.286,.404,0,.128,.215,.156,10,7,0,s*.41);
    m.ball(hand,s*.352,.252,.052,.11,.126,.104,9);
  }
}
function figurineEyes(m,x,y,z,blush=0xff968a){
  for(const s of both){
    m.ball(0x221a22,s*x,y,z,.066,.086,.054,12,8);
    m.ball(0x1ffffff,s*x-.014,y+.032,z+.046,.022,.025,.018,8);
    m.ball(blush,s*(x+.105),y-.105,z-.025,.072,.04,.032,8);
  }
}
export function mascot(m,id=0){
  const kind=((id%6)+6)%6;
  if(kind===0){
    // 0: 黄鹤仔 (黄鹤楼祥鹤) — auspicious white crane, crimson crown, golden beak & cloud collar
    const cream=0xfffcf2,slate=0x28303b,crimson=0xdd2e24;
    figurineBody(m,0xce4435,gold,0xce4435,cream,slate);
    m.ball(gold,0,.385,.252,.052,.052,.034,10);
    for(let i=0;i<8;i++){
      const a=i*tau/8;
      m.ball(gold,sin(a)*.252,.545,cos(a)*.215,.088,.055,.072,8,5);
    }
    for(const s of both){
      m.ball(cream,s*.31,.45,-.12,.145,.26,.14,10,6,0,-s*.34);
      m.ball(slate,s*.35,.32,-.2,.105,.185,.095,8,5,0,-s*.45);
      m.ball(cream,s*.42,.88,.02,.12,.085,.09,8,5,0,-s*.25);
    }
    for(let i=-1;i<=1;i++)m.ball(i?slate:cream,i*.11,.36,-.32,.11,.085,.17,8,5,0,i*.25);
    m.ball(cream,0,.95,0,.46,.43,.42,20,13);
    m.ball(crimson,0,1.35,.04,.245,.12,.225,14,8);
    curve(m,gold,[[0,1.36,-.08],[.03,1.53,-.18],[.09,1.64,-.1]],.036,6);
    m.ball(lemon,.09,1.64,-.1,.045);
    m.beam(gold,[0,.845,.36],[0,.795,.685],.108,.016,10);
    m.beam(0xd98016,[0,.81,.38],[0,.78,.58],.065,.012,8);
    figurineEyes(m,.185,.97,.385,0xff9a8a);
    return;
  }
  if(kind===1){
    // 1: 豚小江 (长江微笑江豚) — smooth finless melon forehead, Yangtze smile, flippers & tail flukes
    const bodyBlue=0x62a3d4,deepBlue=0x2b75b3,belly=0xe4f4ff;
    figurineBody(m,deepBlue,0x8cd0f4,0x3c8ac4,bodyBlue,0x1d4d78);
    m.ball(belly,0,.535,.065,.265,.14,.205,12,6);
    for(const s of both){
      m.ball(0x3f84bb,s*.34,.38,.08,.175,.09,.12,10,6,0,s*.48);
      m.ball(bodyBlue,s*.22,.24,-.47,.255,.076,.172,10,6,0,s*.27);
    }
    m.beam(0x468bc2,[0,.29,-.18],[0,.26,-.45],.135,.075,10);
    m.ball(bodyBlue,0,.95,0,.495,.465,.46,22,14);
    m.ball(0x98cef2,-.08,1.22,.22,.22,.13,.19,12,7,0,.22);
    m.ball(belly,0,.785,.155,.465,.305,.365,18,10);
    m.ball(belly,0,.78,.41,.255,.118,.152,12,7);
    for(const s of both){
      m.beam(0x1b3e5e,[0,.745,.518],[s*.11,.764,.504],.016,.016,6);
      m.beam(0x1b3e5e,[s*.11,.764,.504],[s*.205,.808,.455],.016,.013,6);
    }
    figurineEyes(m,.198,.948,.422,0xff9ab2);
    return;
  }
  if(kind===2){
    // 2: 莲藕娃 (洪湖粉藕仙) — scalloped lotus-leaf hat, pink lotus flower & lotus-root chest medallion
    const leaf=0x268e66,deepLeaf=0x165a40,skin=0xffecd6,lotus=0xf05f8d,softPink=0xffa0bd;
    figurineBody(m,0x258663,softPink,0x258663,skin,deepLeaf);
    m.ball(0xf8e5c8,0,.405,.258,.115,.088,.038,14,8);
    for(let i=0;i<6;i++){
      const a=i*tau/6;
      m.ball(0x945d2c,i?sin(a)*.055:0,.405+(i?cos(a)*.038:0),.29,.016);
    }
    m.ball(skin,0,.905,0,.445,.405,.395,20,12);
    for(const s of both)m.ball(ink,s*.34,1.06,.16,.13,.11,.13,8,5);
    // Broad scalloped emerald lotus-leaf hat + radiating ribs
    m.post(deepLeaf,0,1.22,0,.60,.075,18,.52);
    m.ball(leaf,0,1.275,0,.64,.135,.62,20,10);
    for(let i=0;i<10;i++){
      const a=i*tau/10;
      m.ball(i%2?leaf:0x2ea073,sin(a)*.56,1.245,cos(a)*.54,.145,.065,.145,8,5);
      if(i%2===0)m.beam(0x76dbab,[0,1.39,0],[sin(a)*.54,1.28,cos(a)*.52],.018,.01,5);
    }
    // Blooming pink lotus flower on top of the hat
    for(let i=0;i<6;i++){
      const a=i*tau/6;
      m.ball(lotus,sin(a)*.175,1.45,cos(a)*.175,.105,.155,.072,8,5,0,-sin(a)*.55);
    }
    for(let i=0;i<5;i++){
      const a=i*tau/5+.3;
      m.ball(softPink,sin(a)*.095,1.525,cos(a)*.095,.075,.135,.06,8,5);
    }
    m.ball(lemon,0,1.535,0,.078,.065,.078,10,6);
    for(const s of both)m.beam(0x853b34,[0,.745,.395],[s*.078,.768,.382],.014,.014,6);
    figurineEyes(m,.175,.905,.365,0xff82a5);
    return;
  }
  if(kind===3){
    // 3: 楚凤儿 (荆州火凤使) — Chu black-gold lacquer wings, rose-vermilion phoenix & sweeping triple crest
    const rose=0xb83b68,obsidian=0x221b24,faceCream=0xfff2de;
    figurineBody(m,obsidian,gold,obsidian,faceCream,0x16111a);
    for(const s of both){
      m.beam(red,[0,.32,.25],[s*.18,.53,.21],.048,.045,6);
      m.beam(gold,[0,.29,.265],[s*.2,.51,.225],.02,.02,5);
      // Flaring black-and-gold Chu lacquerware wings
      for(let i=0;i<3;i++){
        m.ball(i===1?red:obsidian,s*(.36+i*.11),.52+i*.12,-.16-.04*i,.18,.075,.09,8,5,0,s*(.35+i*.22));
        m.ball(gold,s*(.38+i*.1),.55+i*.11,-.12-.04*i,.12,.032,.045,7,4,0,s*(.35+i*.22));
      }
    }
    // Tiered phoenix tail plumes behind
    for(let i=-1;i<=1;i++){
      curve(m,i===0?verm:rose,[[i*.08,.32,-.22],[i*.18,.56,-.48],[i*.24,.92,-.54]],.052,6);
      m.ball(gold,i*.24,.94,-.54,.062,.092,.048,8,5);
    }
    m.ball(rose,0,.935,0,.46,.425,.42,20,13);
    m.ball(faceCream,0,.88,.12,.385,.325,.35,16,10);
    m.ball(lit,0,1.12,.395,.058,.085,.038,8,5);
    // Sweeping triple fire-phoenix crest
    curve(m,verm,[[0,1.26,.04],[0,1.52,-.04],[0,1.69,-.16]],.068,7);
    m.ball(lit,0,1.68,-.16,.075,.11,.06,8,5);
    for(const s of both){
      curve(m,rose,[[s*.09,1.24,.02],[s*.26,1.46,-.08],[s*.38,1.58,-.18]],.055,6);
      m.ball(gold,s*.38,1.58,-.18,.058,.082,.048,8,5);
    }
    m.beam(gold,[0,.835,.375],[0,.79,.635],.092,.015,9);
    figurineEyes(m,.18,.94,.388,0xff8ea4);
    return;
  }
  if(kind===4){
    // 4: 编钟童 (随州楚乐官) — royal Chu purple robe, Zenghouyi bronze chime-bell cap & mallet
    const purple=0x7d52b0,bronze=0xc28c34,patina=0x2a9480,skin=0xffe8cc;
    figurineBody(m,purple,gold,purple,skin,0x3b215e);
    for(const s of both){
      m.beam(gold,[0,.35,.255],[s*.18,.53,.215],.028,.026,6);
      // Hanging purple & gold ear-guard tassels
      m.beam(purple,[s*.44,1.06,0],[s*.48,.72,.04],.055,.042,6);
      m.ball(gold,s*.48,.68,.04,.058);
    }
    m.ball(bronze,0,.35,.268,.058,.065,.04,10);
    // Tiny chime-bell mallet in right hand
    m.beam(wood,[.36,.24,.08],[.44,.52,.22],.024,.022,6);
    m.ball(gold,.44,.54,.23,.068,.052,.052,9);
    m.ball(skin,0,.89,0,.435,.395,.395,20,12);
    // Zenghouyi bronze chime-bell cap (曾侯乙编钟)
    m.post(patina,0,1.195,0,.515,.085,16,.495);
    m.post(gold,0,1.235,0,.502,.024,16,.495);
    m.post(bronze,0,1.38,0,.485,.28,12,.305);
    m.post(gold,0,1.545,0,.17,.055,12,.17);
    m.post(0xa67224,0,1.625,0,.085,.14,10,.082);
    m.ball(gold,0,1.695,0,.065);
    // Raised bronze bosses (枚) around the chime-bell
    for(let row=0;row<2;row++){
      const y=1.315+row*.09,rad=.445-row*.055;
      for(let j=0;j<8;j++){
        const a=(j+.5)*tau/8;
        if(abs(sin(a))<.28&&cos(a)>0)continue;
        m.ball(lemon,sin(a)*rad,y,cos(a)*rad,.032);
      }
    }
    m.ball(0xd94e4c,0,.74,.382,.088,.048,.034,10,6);
    figurineEyes(m,.175,.90,.37,0xff949e);
    return;
  }
  // 5: 神农猴 (神农架金丝猴) — fluffy golden-orange mane, sky-blue face, forest cloak & curled golden tail
  const mane=0xeb8f1e,sunFur=0xf9bc46,skyFace=0x9bd7f5,muzzle=0xfff2d6;
  figurineBody(m,0x2a7d52,sunFur,0xc47818,0xf2a532,0x5c3010);
  for(const s of both){
    m.beam(sunFur,[0,.38,.25],[s*.2,.53,.205],.03,.026,6);
    // Round golden-orange monkey ears with peach inner hollows
    m.ball(mane,s*.485,.975,-.02,.15,.15,.095,10,6);
    m.ball(0xffd0a6,s*.485,.975,.055,.088,.088,.045,8,5);
    // Fluffy golden cheek tufts
    m.ball(sunFur,s*.445,.80,.06,.165,.12,.12,9,6,0,s*.25);
  }
  // Curled golden monkey tail behind
  curve(m,mane,[[0,.28,-.22],[.26,.40,-.45],[.38,.74,-.46],[.22,1.02,-.36],[.08,.96,-.32]],.068,7);
  m.ball(sunFur,.08,.96,-.32,.075);
  // Fluffy golden-orange head & spiky crown tuft
  m.ball(mane,0,.945,0,.49,.45,.43,22,14);
  for(const [dx,dy,dz,rx,ry] of [[0,1.42,.02,.13,.16],[-.16,1.36,.04,.11,.13],[.16,1.36,.04,.11,.13]])
    m.ball(sunFur,dx,dy,dz,rx,ry,.11,9,6);
  // Iconic Shennongjia sky-blue face mask + warm cream muzzle + cute snub nose
  m.ball(skyFace,0,.945,.15,.385,.33,.325,18,11);
  m.ball(muzzle,0,.785,.325,.248,.148,.182,14,8);
  m.ball(0xcf744e,0,.855,.488,.058,.042,.038,10,6);
  for(const s of both)m.beam(0x5e3118,[0,.748,.502],[s*.095,.775,.488],.015,.015,6);
  figurineEyes(m,.175,.965,.412,0xff96a4);
}


