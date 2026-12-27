// The navigable water is bounded by the two banks and the bridge piers.
// X points downstream. Screen-right, looking down the fairway, is +Z.
const {sin,cos,atan2,exp,hypot,PI,min,max}=Math;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const gates=[
  {x:-5.1,z:1.37,name:'晴川灯',key:'鹤',chime:'bells',
    q:'黄鹤楼在长江南岸，哪座山托起了这座名楼？',choices:['龟山','蛇山','磨山'],answer:1,
    detail:'蛇山在武昌，龟山在汉阳。武汉长江大桥把两座山连在一起。'},
  {x:-2.65,z:4.299,name:'知音灯',key:'琴',chime:'qin',
    q:'传说伯牙在汉阳遇见了哪位听懂琴声的知音？',choices:['钟子期','屈原','孟浩然'],answer:0,
    detail:'伯牙鼓琴，钟子期从琴声中听出高山流水。今日汉阳月湖畔有古琴台。'},
  {x:1.05,z:2.953,name:'江汉灯',key:'江',chime:'water',
    q:'在武汉龙王庙附近，哪条江汇入长江？',choices:['清江','沅江','汉江'],answer:2,
    detail:'汉江入长江，两江分出武昌、汉口、汉阳三镇。'},
  {x:4.399,z:.563,name:'长虹灯',key:'桥',chime:'train',
    q:'看一眼桥上的火车。武汉长江大桥上下两层各走什么？',choices:['上铁路下公路','上公路下铁路','上下都是铁路'],answer:1,
    detail:'1957 年通车的武汉长江大桥是新中国成立后长江上建成的第一座公铁两用桥。'},
  {x:7.481,z:1.863,name:'归帆灯',key:'帆',chime:'plucks',
    q:'“孤帆远影碧空尽，唯见长江天际流”，李白在黄鹤楼送别的是谁？',choices:['孟浩然','王维','杜甫'],answer:0,
    detail:'这两句出自李白的《黄鹤楼送孟浩然之广陵》。广陵就是今天的扬州。'}
];
export function constrain(x,z){
  x=clamp(x,-9,9.5);
  return {x,z:clamp(z,-.381,min(5.817,5.972-.335*x))};
}
export function castOff(){
  return {playing:true,x:-8.31,z:1.62,dx:0,dz:0,heading:0,bank:0,speed:0,goal:null,lights:0,elapsed:0,route:[],leg:0};
}
export function sail(boat,dt,stick){
  if(boat.leg>=gates.length)return false;
  const {goal}=boat;
  const direct=!!stick&&hypot(stick.x,stick.z)>.057;
  let dx=0,dz=0;
  if(direct){
    boat.goal=null;
    const v=2.96/max(1,hypot(stick.x,stick.z));
    dx=v*stick.x;dz=v*stick.z;
  }else if(goal){
    const x=goal.x-boat.x,z=goal.z-boat.z,d=hypot(x,z);
    const fac=min(4.1,2.668/max(.005,d));
    if(d<.106)boat.goal=null;
    else{dx=x*fac;dz=z*fac;}
  }
  const top=boat.speed,drag=1-exp(-(direct||goal?6.264:4.047)*dt);
  boat.dx+=drag*(dx-boat.dx);boat.dz+=drag*(dz-boat.dz);
  if(!goal&&!direct&&top<.031)boat.dx=boat.dz=0;
  const x=boat.x+boat.dx*dt,z=boat.z+boat.dz*dt;
  const check=constrain(x,z);
  if(check.x!==x)boat.dx*=-.13;
  if(check.z!==z)boat.dz*=-.13;
  if(boat.elapsed||top>.036)boat.elapsed+=dt;
  boat.x=check.x;boat.z=check.z;boat.speed=hypot(boat.dx,boat.dz);
  const angle=boat.speed>.065?atan2(-boat.dz,boat.dx):boat.heading;
  const turn=atan2(sin(angle-boat.heading),cos(angle-boat.heading));
  boat.heading+=turn*(1-exp(-8.961*dt));
  boat.bank+=(clamp(turn,-1,1)*.155-boat.bank)*(1-exp(-7.078*dt));
  const target=gates[boat.leg];
  if(hypot(target.x-boat.x,target.z-boat.z)>.803)return false;
  boat.dx=boat.dz=boat.bank=boat.speed=0;boat.goal=null;
  return true;
}

