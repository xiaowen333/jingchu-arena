// A small indexed mesh builder. The same geometry drives WebGL, software
// projection and picking. Local +Z faces the visitor, and +Y is up.
import * as T from 'three';
export const {sin,cos,PI,sqrt,abs,max,min,pow}=Math, tau=2*PI;
export const clip=(n,a=0,b=1)=>max(a,min(b,n));
export const lerp=(a,b,t)=>a+(b-a)*t;
export const point=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export function randomSource(seed=74131){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
export function tint(c,t) {
  return min(255,(c>>16)*t)<<16|min(255,(c>>8&255)*t)<<8|min(255,(c&255)*t);
}
const P=new T.Vector3(),Q=new T.Vector3(),R=new T.Vector3();
const radials=new Map();
function radial(n){
  if(!radials.has(n))radials.set(n,Array.from({length:n},(_,i)=>[sin(i*tau/n),cos(i*tau/n)]));
  return radials.get(n);
}
export class Clay {
  constructor(seed) {
    this.xyz=[];this.nrm=[];this.rgb=[];this.ix=[];
    this.seed=randomSource(seed);this.local=[0,0,0,1,0,1];
  }
  // Only uniform scale and yaw are needed for the static architecture.
  at(x,y,z,a,k,draw){
    const old=this.local,[tx,ty,tz,u,v,s]=old,c=cos(a),d=sin(a);
    this.local=[tx+s*(x*u+z*v),ty+y*s,tz+s*(z*u-x*v),u*c-v*d,u*d+v*c,s*k];
    draw(this);
    this.local=old;
    return this;
  }
  vertex(x,y,z,nx,ny,nz,c,ao=1){
    const [tx,ty,tz,u,v,s]=this.local;
    this.xyz.push(tx+s*(x*u+z*v),ty+s*y,tz+s*(z*u-x*v));
    this.nrm.push(nx*u+nz*v,ny,nz*u-nx*v);
    this.rgb.push(min(255,(c>>16&255)*ao),min(255,(c>>8&255)*ao),min(255,(c&255)*ao),c>=0x2000000?88:c>0xffffff?255:0);
    return this.xyz.length/3-1;
  }
  face(c,a,b,d,e=null,shade=1){
    P.fromArray(a);Q.fromArray(b).sub(P);R.fromArray(d).sub(P);Q.cross(R).normalize();
    const {x,y,z}=Q;
    const i=this.vertex(...a,x,y,z,c,shade);
    this.vertex(...b,x,y,z,c,shade);this.vertex(...d,x,y,z,c,shade);
    this.ix.push(i,i+1,i+2);
    if(e){this.vertex(...e,x,y,z,c,shade);this.ix.push(i,i+2,i+3);}
  }
  box(c,x,y,z,w,h,d,open=false){
    const l=x-w/2,r=x+w/2,t=y+h/2,b=y-h/2,f=z+d/2,n=z-d/2;
    const A=[l,b,f],B=[r,b,f],C=[r,t,f],D=[l,t,f],E=[r,b,n],F=[l,b,n],G=[l,t,n],H=[r,t,n];
    this.face(c,A,B,C,D);this.face(c,B,E,H,C);this.face(c,E,F,G,H);this.face(c,F,A,D,G);
    this.face(c,D,C,H,G);
    if(!open)this.face(c,F,E,B,A,.84);
  }
  // Rotated polygonal frusta. Angle pi/n gives a flat front instead of an edge.
  post(c,x,y,z,r,h,n=10,rt=r,a=0,bottom=false){
    const arr=radial(n),top=[],base=[],s=sin(a),d=cos(a);
    for(let j=0;j<n;j++){
      const [u,v]=arr[j],i=u*d+s*v,k=v*d-s*u;
      base.push([x+i*r,y-h*.5,z+k*r]);top.push([x+i*rt,y+h*.5,z+k*rt]);
    }
    for(let j=0;j<n;j++){
      const l=(j+1)%n;
      this.face(c,base[j],base[l],top[l],rt>0?top[j]:null);
    }
    if(rt)this.disc(c,top);
    if(bottom)this.disc(c,base.reverse(),.82);
  }
  disc(c,ring,shade=1){
    const a=ring[0],up=(ring[1][0]-a[0])*(ring[2][2]-a[2])-(ring[1][2]-a[2])*(ring[2][0]-a[0])<0?1:-1;
    const start=this.xyz.length/3;
    for(const p of ring)this.vertex(...p,0,up,0,c,shade);
    for(let j=2;j<ring.length;j++)this.ix.push(start,start+j-1,start+j);
  }
  // A snapped-corner tile with a continuously lit bevel.
  slab(c,x,y,z,w,h,d,r=.12,bev=.035){
    const ring=(m,height)=>[[-1,1],[1,1],[1,-1],[-1,-1]].flatMap(([p,q])=>{
      const si=[x+(w*.5-r-m*.4)*p,height,z+(d*.5-m)*q];
      const sj=[x+(w*.5-m)*p,height,z+(d*.5-r-m*.4)*q];
      return p===q?[si,sj]:[sj,si];
    });
    const low=ring(0,y-h/2),mid=ring(0,y+h/2-bev),up=ring(bev,y+h/2);
    for(let j=0;j<8;j++){
      const l=(j+1)%8;
      this.face(c,low[j],low[l],mid[l],mid[j],.92);
      if(bev)this.face(c,mid[j],mid[l],up[l],up[j],1.07);
    }
    this.disc(c,up);
  }
  beam(c,a,b,w,r=w,n=5) {
    P.set(...a);Q.set(...b).sub(P).normalize();
    const A=abs(Q.y)<.93?R.set(0,1,0):R.set(1,0,0);
    A.cross(Q).normalize();
    const B=P.crossVectors(Q,A);
    const start=this.xyz.length/3,points=radial(n);
    for(let j=0;j<n;j++){
      const [u,v]=points[j],nx=A.x*v+B.x*u,ny=A.y*v+B.y*u,nz=A.z*v+B.z*u;
      this.vertex(a[0]+w*nx,a[1]+w*ny,a[2]+w*nz,nx,ny,nz,c);
      this.vertex(b[0]+r*nx,b[1]+r*ny,b[2]+r*nz,nx,ny,nz,c);
      const i=start+2*j,k=start+(2*(j+1))%(2*n);
      this.ix.push(i,k,k+1,i,k+1,i+1);
    }
  }
  ball(c,x,y,z,w,h=w,d=w,n=8,rows=Math.max(4,n>>1),rough=0,tilt=0) {
    const arr=radial(n),ct=cos(tilt),st=sin(tilt),start=this.xyz.length/3;
    for(let v=0;v<=rows;v++){
      const a=v*PI/rows,l=-cos(a),m=sin(a);
      for(let i=0;i<n;i++){
        let [u,j]=arr[i];u*=m;j*=m;
        const scale=rough&&v>0&&v<rows?1+rough*(this.seed()-.5):1;
        const k=1/sqrt((u/w)**2+(l/h)**2+(j/d)**2);
        this.vertex(x+(w*u*ct-l*h*st)*scale,y+(u*w*st+l*h*ct)*scale,z+j*d*scale,
          (u*ct/w-l*st/h)*k,(u*st/w+l*ct/h)*k,j/d*k,c,(.944+.056*l)*scale);
        if(v===rows)continue;
        const p=start+v*n+i,q=start+v*n+(i+1)%n;
        if(v!==0)this.ix.push(p,q,p+n);
        if(v!==rows-1)this.ix.push(q,q+n,p+n);
      }
    }
  }
  geometry(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(this.nrm,3));
    g.setAttribute('tint',new T.Uint8BufferAttribute(this.rgb,4,true));
    g.setIndex(this.ix);g.computeBoundingSphere();
    this.xyz=this.rgb=this.ix=this.nrm=null;
    return g;
  }
}
export function build(draw,seed){
  const m=new Clay(seed);draw(m);
  return m.geometry();
}
