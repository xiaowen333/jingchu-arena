// Reduced-resolution Z-buffer for browsers that have disabled WebGL 2.
// It projects the same meshes and animated joints and still supports picking.
import {Matrix4,Vector3} from 'three';

export class RasterView {
  constructor(canvas) {
    this.domElement=canvas;
    this.ctx=canvas.getContext('2d',{alpha:true});
    this.images=new WeakMap();
    this.mvp=new Matrix4();
    this.vp=new Matrix4();
    this.light=new Vector3(-.4,.81,.49).normalize();
  }
  setSize(w,h,still=false) {
    // Supersample the resting frame, keeping manipulations light on phones.
    const scale=Math.min(still?2:1.18,(still?950:496)/Math.max(w,h));
    if(this.w===Math.round(w*scale)&&this.h===Math.round(h*scale))return;
    this.w=this.domElement.width=Math.max(1,Math.round(w*scale));
    this.h=this.domElement.height=Math.max(1,Math.round(h*scale));
    this.depth=new Float32Array(this.w*this.h);
    this.image=this.ctx.createImageData(this.w,this.h);
  }
  render(scene,camera,night=0){
    camera.updateMatrixWorld();
    scene.updateMatrixWorld();
    this.vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    this.depth.fill(Infinity);
    this.image.data.fill(0);
    const {w,h,depth}=this,out=this.image.data;
    const light=this.light,normal=new Vector3(),A=new Vector3(),B=new Vector3(),base=new Vector3();
    scene.traverseVisible(o=>{
      if(!o.isMesh) return;
      const {position,uv}=o.geometry.attributes;
      const coords=position.array, tex=uv.array;
      const m=o.material;
      const color=m.color.clone().add(m.emissive).convertLinearToSRGB();
      const cr=color.r,cg=color.g,cb=color.b;
      let map;
      if(m.map){
        if(!this.images.has(m.map)){
          const canvas=m.map.image;
          this.images.set(m.map,canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height));
        }
        map=this.images.get(m.map);
      }
      const E=this.mvp.multiplyMatrices(this.vp,o.matrixWorld).elements;
      const X=w*.5,Y=h*.5;
      for(let i=0,j=0;i<coords.length;i+=9,j+=6){
        const a=coords[i],b=coords[i+1],c=coords[i+2], d=coords[i+3],e=coords[i+4],f=coords[i+5], g=coords[i+6],k=coords[i+7],l=coords[i+8];
        const z0=E[3]*a+E[7]*b+E[11]*c+E[15];
        const z1=E[3]*d+E[7]*e+E[11]*f+E[15];
        const z2=E[3]*g+E[7]*k+E[11]*l+E[15];
        if(Math.min(z0,z1,z2)<.08) continue;
        const x0=X*(1+(E[0]*a+E[4]*b+E[8]*c+E[12])/z0);
        const y0=Y*(1-(E[1]*a+E[5]*b+E[9]*c+E[13])/z0);
        const x1=X*(1+(E[0]*d+E[4]*e+E[8]*f+E[12])/z1);
        const y1=Y*(1-(E[1]*d+E[5]*e+E[9]*f+E[13])/z1);
        const x2=X*(1+(E[0]*g+E[4]*k+E[8]*l+E[12])/z2);
        const y2=Y*(1-(E[1]*g+E[5]*k+E[9]*l+E[13])/z2);
        const lowX=Math.max(0,Math.ceil(Math.min(x0,x1,x2))),lowY=Math.max(0,Math.ceil(Math.min(y0,y1,y2)));
        const highX=Math.min(w-1,Math.floor(Math.max(x0,x1,x2))),highY=Math.min(h-1,Math.floor(Math.max(y0,y1,y2)));
        if(highX<lowX||highY<lowY) continue;
        const den=(y1-y2)*(x0-x2)+(x2-x1)*(y0-y2);
        if(Math.abs(den)<.012) continue;
        normal.crossVectors(A.set(d-a,e-b,f-c),B.set(g-a,k-b,l-c)).transformDirection(o.matrixWorld);
        if(den>0)normal.negate();
        base.copy(camera.position).normalize().add(light).normalize();
        const lambert=Math.max(0,normal.dot(light)),shine=Math.max(0,normal.dot(base))**29;
        const energy=(.66+lambert*.48+normal.y*.097)*(1-night*.54)+Math.max(m.emissive.r,m.emissive.g)*.555;
        const spec=(60+m.specular.r*57)*shine;
        const r=cr*energy,gr=cg*energy,bl=cb*energy;
        const inc1=(y1-y2)/den,inc2=(y2-y0)/den;
        for(let y=lowY;y<=highY;y++){
          let u=(lowX-x2)*inc1+(x2-x1)*(y-y2)/den;
          let v=(lowX-x2)*inc2+(x0-x2)*(y-y2)/den;
          for(let x=lowX;x<=highX;x++,u+=inc1,v+=inc2){
            const a3=1-u-v;
            if(u<-.00001||v<-.00001||a3<-.00001)continue;
            const at=y*w+x,px=at*4,dist=1/(u/z0+v/z1+a3/z2);
            if(depth[at]<=dist) continue;
            depth[at]=dist;
            let R=255,G=255,L=255;
            if(map) {
              const col=Math.min(map.width-1,Math.max(0,Math.floor(map.width*(tex[j]*u+tex[j+2]*v+tex[j+4]*a3))));
              const row=Math.min(map.height-1,Math.max(0,Math.floor(map.height*(1-tex[j+1]*u-tex[j+3]*v-tex[j+5]*a3))));
              const p=(row*map.width+col)*4;
              R=map.data[p];G=map.data[p+1];L=map.data[p+2];
            }
            out[px]=r*R+spec;out[px+1]=gr*G+spec*.89;out[px+2]=bl*L+spec*.71;out[px+3]=255;
          }
        }
      }
    });
    this.ctx.putImageData(this.image,0,0);
  }
}
