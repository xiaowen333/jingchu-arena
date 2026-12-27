// Static sunlight and moving water for the software renderer. The lighting
// map is in world coordinates and is rebuilt only for a change of scenery.
const {min,max,floor,ceil,abs}=Math;
const mapWidth=768,scale=mapWidth/45,center=mapWidth*.5;
export function shadowsFor(scene,skyMaterial){
  const map=new Float32Array(mapWidth**2);
  const xyOffset=(x,y)=>center+scale*(x+.745*y);
  const zyOffset=(z,y)=>center+scale*(z-.47*y);
  function cast(o){
    if(!o.visible||o.userData.moving||o.userData.noShadow||o.material===skyMaterial)return;
    const g=o.geometry;
    if(g){
      const e=o.matrixWorld.elements,P=g.attributes.position.array,L=g.index.array;
      const Q=new Float32Array(P.length);
      for(let i=0;i<P.length;i+=3){
        const a=P[i],b=P[i+1],c=P[i+2];
        const x=e[0]*a+e[4]*b+e[8]*c+e[12],y=e[1]*a+e[5]*b+e[9]*c+e[13],z=e[2]*a+e[6]*b+e[10]*c+e[14];
        Q[i]=xyOffset(x,y);Q[i+1]=zyOffset(z,y);Q[i+2]=y;
      }
      for(let i=0;i<L.length;i+=3){
        const a=L[i]*3,b=L[i+1]*3,c=L[i+2]*3;
        const x0=Q[a],x1=Q[b],x2=Q[c],y0=Q[a+1],y1=Q[b+1],y2=Q[c+1];
        const left=max(0,ceil(min(x0,x1,x2))),right=min(mapWidth-1,floor(max(x0,x1,x2)));
        const top=max(0,ceil(min(y0,y1,y2))),bottom=min(mapWidth-1,floor(max(y0,y1,y2)));
        if(right<left||top>bottom)continue;
        const den=(y1-y2)*(x0-x2)+(x2-x1)*(y0-y2);
        if(abs(den)<.033)continue;
        const u1=(y1-y2)/den,u2=(x2-x1)/den,v1=(y2-y0)/den,v2=(x0-x2)/den;
        const h=Q[c+2],d0=Q[a+2]-h,d1=Q[b+2]-h;
        for(let y=top;y<=bottom;y++){
          let u=(left-x2)*u1+(y-y2)*u2,v=(left-x2)*v1+(y-y2)*v2;
          for(let x=left,k=y*mapWidth+left;x<=right;x++,u+=u1,v+=v1,k++){
            if(u<-.001||v<-.001||u+v>1.001)continue;
            const value=h+d0*u+d1*v;
            if(map[k]<value)map[k]=value;
          }
        }
      }
    }
    for(const child of o.children)cast(child);
  }
  cast(scene);
  return (x,y,z)=>{
    const a=floor(xyOffset(x,y)),b=floor(zyOffset(z,y));
    if(a<0||a>=mapWidth-1||b<0||b>=mapWidth-1)return 1;
    const h=y+.078,i=b*mapWidth+a;
    return 1-((map[i]>h)+(map[i+1]>h)+(map[i+mapWidth]>h)+(map[i+mapWidth+1]>h))*.177;
  };
}
const tables={};
function noiseField(side,seed){
  const grid=new Uint8Array(side*side);
  for(let i=0;i<grid.length;i++){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    grid[i]=seed>>>24;
  }
  return (x,y)=>{
    const i=floor(x),j=floor(y),a=i%side,b=(i+1)%side,c=(j%side)*side,d=((j+1)%side)*side;
    const u=x-i,v=y-j;
    return (grid[c+a]*(1-u)+grid[c+b]*u)*(1-v)+(grid[d+a]*(1-u)+grid[d+b]*u)*v;
  };
}
// Precompute tileable bands of noise. Both the software and WebGL paths
// combine two waves travelling in different directions.
export function field(){
  if(tables.tile)return tables.tile;
  const tile=new Uint8Array(512*512),a=noiseField(39,41368),b=noiseField(91,9741),c=noiseField(8,823);
  for(let y=0;y<512;y++)for(let x=0;x<512;x++){
    const p=x/512,q=y/512;
    tile[x+y*512]=a(p*39,q*39)*.63+b(p*91,q*91)*.25+c(p*8,q*8)*.12;
  }
  return tables.tile=tile;
}
const rgb=(r,g,b)=>0xff000000|min(255,max(0,r))|(min(255,max(0,g))<<8)|(min(255,max(0,b))<<16);
export function skyTexture(pixels,W,row,H,k,angle,bright,night){
  const tile=field(),a=(row/H-.5),m=angle*120,base=row*W;
  for(let i=0;i<W;i++){
    const x=(i-W*.5)*98/H+m,y=291*a;
    const r=tile[((x*1.1&511)|((y*1.1&511)<<9))]*.7+tile[((x*4.2&511)|((y*4.2&511)<<9))]*.3;
    const mix=min(1,max(0,(r-121)*.017))*min(.64,bright*1.9);
    if(night&&r>164&&((Math.imul(row,73721)^Math.imul(i,76543))&511)===73){pixels[base+i]=0xffcffaff;continue;}
    if(mix>0)pixels[base+i]=rgb((k&255)+mix*(night?41:99),(k>>8&255)+mix*(night?39:62),(k>>16&255)+mix*(night?29:21));
  }
}
export function riverSurface(pixels,depth,W,H,camera,state){
  const tile=field(),m=camera.matrixWorld.elements;
  const invFov=1/camera.projectionMatrix.elements[5],height=camera.position.y;
  const {t,skyId:sky,boat,ripple}=state,age=t-ripple[2];
  const active=age>=0&&age<1.7;
  const hull=boat.position,rf=Math.cos(boat.rotation.y),rs=-Math.sin(boat.rotation.y);
  const waveA=t*4.51,waveB=t*7.76;
  const v=sky===2?.6:sky===1?.85:1;
  const speed=state.river?.playing?min(1,state.river.speed*.36):.79;
  for(let y=0;y<H;y++){
    const yr=(1-2*y/H)*invFov,ray=yr*m[5]-m[9];
    if(ray>=-.003)continue;
    const dis=-height/ray;
    if(dis>49)continue;
    const start=(dis*(yr*m[4]-m[8]))+m[12],end=dis*(yr*m[6]-m[10])+m[14];
    const sx=dis*2*invFov*m[0]/H,sz=dis*2*invFov*m[2]/H,limit=-ray/height+.000007;
    const turb=7*Math.sin(y*.134+t*1.91),widen=max(.096,1-dis*.011);
    let a=start-sx*(W*.5),b=end-sz*(W*.5);
    for(let x=0,i=y*W;x<W;x++,a+=sx,b+=sz,i++){
      if(depth[i]>limit)continue;
      const u=tile[((a*36+waveA)&511)|(((b*97-waveB)&511)<<9)];
      const w=tile[((a*131-waveB)&511)|(((b*264+waveA)&511)<<9)];
      const f=u*.657+w*.343-128;
      const gleam=max(0,f-36+turb);
      const surface=(.31*f+turb+min(154,gleam*gleam*.116))*v;
      let variation=surface;
      if(active){
        const d=Math.sqrt((a-ripple[0])**2+(b-ripple[1])**2);
        const k=min(abs(d-age*1.863),abs(d-age*1.331));
        variation+=max(0,1-10*k)*123*(1-age/1.7);
      }
      const dx=a-hull.x,dz=b-hull.z;
      if(dx*dx+dz*dz<11){
        const along=dx*rf+dz*rs,across=dx*rs-dz*rf;
        const mask=max(0,1-along*along*.64-across*across*6.31);
        variation-=mask*101;
        if(along<.49&&along>-3.1){
          const trail=abs(.36-along*.245-abs(across)+.00092*f);
          variation+=max(0,1-8*trail)*(1+along*.32)*(.61*w)*speed;
        }
      }
      const color=pixels[i],delta=variation*widen;
      pixels[i]=rgb((color&255)+delta,(color>>8&255)+delta,(color>>16&255)+delta*.85);
    }
  }
}
