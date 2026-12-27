// Depth-buffered fallback for embedded browsers with no WebGL, and the
// low latency path during drags if the browser only has a software GPU.
import * as T from 'three';
import {clip,point,min,max} from './sculpt.js';
import {shadowsFor,field,skyTexture,riverSurface} from './daylight.js';
import {skyColors} from './riverlight.js';
const pack=(r,g,b)=>0xff000000|(r>255?255:r)|((g>255?255:g)<<8)|((b>255?255:b)<<16);
const rPart=c=>c>>16&255,gPart=c=>c>>8&255,bPart=c=>c&255;
function shades(g,geometryMatrix,sky,test){
  const {normal,tint}=g.attributes,n=normal.array,c=tint.array,count=tint.count,e=geometryMatrix;
  const P=g.attributes.position.array;
  const color=new Uint8ClampedArray(count*4);
  const k=1/Math.hypot(e[0],e[1],e[2]);
  const x=(-.745*e[0]+e[1]+.47*e[2])*k*.75,y=(-.745*e[4]+e[5]+.47*e[6])*k*.75,z=(-.745*e[8]+e[9]+.47*e[10])*k*.75;
  const day=sky===0,night=sky===2;
  for(let j=0,i=0;j<color.length;j+=4,i+=3){
    const h=.5+.5*(n[i]*e[1]+n[i+1]*e[5]+n[i+2]*e[9])*k;
    const sun=Math.max(0,n[i]*x+n[i+1]*y+n[i+2]*z);
    const lit=test?test(P[i],P[i+1],P[i+2]):1;
    const glowing=c[j+3]===255;
    let a=.48+.25*h+.467*sun,b=.394+.426*h+.394*sun,d=.368+.489*h+.292*sun;
    if(!day){
      if(night){const light=.502+.24*h+.281*sun;a=.546*light;b=.696*light;d=.963*light;}
      else{a*=1.122;b*=.821;d*=.767;}
    }
    if(lit<1){a*=.622+.378*lit;b*=.708+.292*lit;d*=.79+.21*lit;}
    if(glowing){a=1.13;b=1.02;d=.91;}
    color[j]=c[j]*a;color[j+1]=c[j+1]*b;color[j+2]=c[j+2]*d;
  }
  return color;
}
export function softRig(canvas,hd=false) {
  const ctx=canvas.getContext('2d',{alpha:false,desynchronized:true});
  let lights;
  const texture=field();
  const vp=new T.Matrix4(),mvp=new T.Matrix4(),frustum=new T.Frustum(),colors=new WeakMap();
  const rim=new T.MeshBasicMaterial(),material=new T.MeshBasicMaterial();
  let W=0,H=0,pixels,depth,data,points=new Float32Array(300),cache,cacheZ;
  let skyId,cut,red,green,blue,fog0,still=false,background=false,previous='';
  function triangles(g,matrix,C,crop,active){
    const coords=g.attributes.position.array,ids=g.index.array,E=matrix.elements;
    if(points.length<coords.length)points=new Float32Array(coords.length+300);
    const xy=points,X=W*.5,Y=H*.5;
    for(let i=0;i<coords.length;i+=3){
      const a=coords[i],b=coords[i+1],c=coords[i+2];
      const z=E[3]*a+E[7]*b+E[11]*c+E[15];
      if(z<crop){xy[i+2]=0;continue;}
      const iz=1/z;
      xy[i]=X*(1+(E[0]*a+E[4]*b+E[8]*c+E[12])*iz);
      xy[i+1]=Y*(1-(E[1]*a+E[5]*b+E[9]*c+E[13])*iz);
      xy[i+2]=iz;
    }
    const dep=depth,out=pixels,inks=g.attributes.tint.array;
    for(let j=0;j<ids.length;j+=3){
      const a=ids[j]*3,b=ids[j+1]*3,c=ids[j+2]*3;
      const z0=xy[a+2],z1=xy[b+2],z2=xy[c+2];
      if(z0*z1*z2===0)continue;
      const x0=xy[a],x1=xy[b],x2=xy[c],y0=xy[a+1],y1=xy[b+1],y2=xy[c+1];
      const loX=Math.max(0,Math.ceil(Math.min(x0,x1,x2))),hiX=Math.min(W-1,Math.floor(Math.max(x0,x1,x2)));
      const loY=Math.max(0,Math.ceil(Math.min(y0,y1,y2))),hiY=Math.min(H-1,Math.floor(Math.max(y0,y1,y2)));
      if(hiX<loX||hiY<loY)continue;
      const den=(y1-y2)*(x0-x2)+(x2-x1)*(y0-y2);
      if(Math.abs(den)<.098)continue;
      const u1=(y1-y2)/den,u2=(x2-x1)/den,v1=(y2-y0)/den,v2=(x0-x2)/den;
      const A=ids[j]*4,B=ids[j+1]*4,D=ids[j+2]*4;
      const dist=Math.max(0,3/(z0+z1+z2)-fog0);
      const fog=Math.min(.866,dist*(.024+dist*.000038));
      const f=(1-fog)/3;
      const cr=(C[A]+C[B]+C[D])*f+red*fog,cg=(C[A+1]+C[B+1]+C[D+1])*f+green*fog,cb=(C[A+2]+C[B+2]+C[D+2])*f+blue*fog;
      const solid=pack(cr,cg,cb);
      const detailed=active||still&&Math.abs(den)>14&&fog<.49;
      const grain=detailed&&inks[A+3]===88;
      for(let y=loY;y<=hiY;y++){
        let u=(loX-x2)*u1+(y-y2)*u2,v=(loX-x2)*v1+(y-y2)*v2;
        for(let x=loX,k=y*W+loX;x<=hiX;x++,u+=u1,v+=v1,k++){
          if(u<-.0001||v<-.0001||u+v>1.0001)continue;
          const z=z2+u*(z0-z2)+v*(z1-z2);
          if(dep[k]>=z)continue;
          dep[k]=z;
          if(!detailed)out[k]=solid;
          else {
            const p=1-u-v;
            const q=(1-fog)*(grain?.69+texture[((x*4)&511)|((y*4&511)<<9)]*.0023:1);
            out[k]=pack((C[A]*u+C[B]*v+C[D]*p)*q+red*fog,(C[A+1]*u+C[B+1]*v+C[D+1]*p)*q+green*fog,(C[A+2]*u+C[B+2]*v+C[D+2]*p)*q+blue*fog);
          }
        }
      }
    }
  }
  function drawStaticOrActors(scene,camera,actors){
    function renderObject(mesh,moving=false){
      if(!mesh.visible)return;
      const active=moving||!!mesh.userData.moving;
      const geo=mesh.geometry;
      if(geo&&actors===active&&frustum.intersectsObject(mesh)){
        if(!active) {
          if(!colors.has(geo)||colors.get(geo).id!==skyId)colors.set(geo,{id:skyId,c:shades(geo,mesh.matrixWorld.elements,skyId,mesh.material!==rim&&mesh.position.lengthSq()===0?lights:null)});
        }
        const palette=active?shades(geo,mesh.matrixWorld.elements,skyId):colors.get(geo).c;
        mvp.multiplyMatrices(vp,mesh.matrixWorld);
        triangles(geo,mvp,palette,mesh.material===rim?Math.max(.1,cut):.079,active);
      }
      for(let i=0;i<mesh.children.length;i++)renderObject(mesh.children[i],active);
    }
    renderObject(scene);
  }
  function sky(camera,time){
    const [zen,shade]=skyColors[skyId];
    red=rPart(shade);green=gPart(shade);blue=bPart(shade);
    const angle=camera.matrixWorld.elements;
    const p=camera.projectionMatrix.elements[5];
    const u=camera.position.y;
    for(let row=0;row<H;row++){
      const ray=(1-row*2/H)/p*angle[5]-angle[9];
      const x=clip(ray*5);
      const pos=row*W;
      const color=pack(red+(rPart(zen)-red)*x,green+(gPart(zen)-green)*x,blue+(bPart(zen)-blue)*x);
      pixels.fill(color,pos,pos+W);
      depth.fill(ray<0?-ray/u:0,pos,pos+W);
      if(ray<-.014&&-u/ray<49){
        const dim=clip((-u/ray-22)/27);
        const sea=skyId===2?[23,67,99]:skyId===1?[56,127,133]:[41,159,157];
        pixels.fill(pack(sea[0]*(1-dim)+red*dim,sea[1]*(1-dim)+green*dim,sea[2]*(1-dim)+blue*dim),pos,pos+W);
      }else if(ray>0)skyTexture(pixels,W,row,H,color,camera.rotation.y,x,skyId===2);
    }
  }
  function shoreline(camera){
    const sy=camera.matrixWorld.elements,range=camera.projectionMatrix.elements[5],height=camera.position.y;
    // Use the visible bank above a water fragment to approximate its reflection.
    for(let x=0;x<W;x++){
      let edge=-1;
      for(let y=0,i=x;y<H;y++,i+=W){
        const ray=(1-y*2/H)/range*sy[5]-sy[9];if(ray>=0)continue;
        const z=-ray/height;
        if(depth[i]>z+.000009){edge=y;continue;}
        if(edge<0||y-edge>H*.19)continue;
        const row=Math.max(0,edge-(y-edge)+(((x*77>>5)+y*5339)%7-3));
        const bounce=pixels[x+row*W],amount=.478*(1-(y-edge)/(.191*H)),v=pixels[i];
        const f=1-amount;
        pixels[i]=pack((v&255)*f+(bounce&255)*amount,(v>>8&255)*f+(bounce>>8&255)*amount,(v>>16&255)*f+(bounce>>16&255)*amount);
      }
    }
  }
  function shadows(camera,tokens){
    const p=point(),origin=point();
    for(const t of tokens){
      if(!t.base.visible)continue;
      origin.copy(t.base.position);
      const rise=origin.y-1;
      origin.y=1.012;
      const z=camera.matrixWorldInverse.elements;
      const dist=-(z[2]*origin.x+z[6]*origin.y+z[10]*origin.z+z[14]);if(dist<=.4)continue;
      p.copy(origin).project(camera);
      const x0=0|(.5+p.x*.5)*W,y0=0|(.5-p.y*.5)*H;
      const size=Math.min(W*.29,camera.projectionMatrix.elements[5]*.426*H/dist);
      const v=size*Math.max(.185,Math.min(1,(camera.position.y-1)/dist));
      for(let y=max(0,Math.floor(y0-v));y<min(H,y0+v);y++){
        for(let x=max(0,Math.floor(x0-size));x<min(W,x0+size);x++){
          const k=1-((x-x0)/size)**2-((y-y0)/v)**2;
          if(k<=0)continue;
          const a=y*W+x;
          const f=1-.491*k*k*(1-.73*rise),c=pixels[a];
          pixels[a]=pack((c&255)*f,(c>>8&255)*f,(c>>16&255)*(f*.8+.2));
        }
      }
    }
  }
  return {canvas,material,rim,software:true,add(){},resize(w,h,changing,cinema){
    const fac=Math.min(window.devicePixelRatio*(hd?1.67:1.25),(changing?(cinema?775:684):hd?1984:1480)/Math.max(w,h));
    const a=Math.max(2,Math.round(w*fac)),b=Math.max(2,Math.round(h*fac));
    if(W===a&&H===b)return;
    W=canvas.width=a;H=canvas.height=b;data=ctx.createImageData(W,H);
    depth=new Float32Array(W*H);pixels=new Uint32Array(data.data.buffer);
    cache=new Uint32Array(pixels.length);cacheZ=new Float32Array(cache.length);background=false;
  },shadow(){background=false;lights=null;},
  render(scene,camera,state,changing){
    if(!W)return;
    camera.updateMatrixWorld();
    scene.updateMatrixWorld();
    still=!changing;
    if(!lights)lights=shadowsFor(scene,rim);
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(vp);
    fog0=max(16,camera.position.y*1.08);
    skyId=state.skyId;cut=state.clipRadius;
    const id=vp.elements.join('/')+':'+skyId+':'+(state.soup?.recipe||'');
    if(background&&previous===id){
      pixels.set(cache);depth.set(cacheZ);
    }else{
      sky(camera,state.t);drawStaticOrActors(scene,camera,false);
      if(!changing)shoreline(camera);
      cache.set(pixels);cacheZ.set(depth);previous=id;background=true;
    }
    riverSurface(pixels,depth,W,H,camera,state);
    shadows(camera,state.tokens);drawStaticOrActors(scene,camera,true);
    ctx.putImageData(data,0,0);
  },dispose(){material.dispose();rim.dispose();}};
}
