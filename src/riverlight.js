import * as T from 'three';
import {point,clip} from './sculpt.js';

// Shaders work directly in display space. Colours are the enamel, stone and
// foliage swatches in the geometry, with a fourth channel for the lanterns.
const vertex=`
  attribute vec4 tint;
  varying vec3 pos,N;
  varying vec4 paint;
  void main(){
    vec4 v=modelMatrix*vec4(position,1.);
    pos=v.xyz;paint=tint;
    N=normalize(mat3(modelMatrix)*normal);
    gl_Position=projectionMatrix*viewMatrix*v;
  }
`;
const common=`
  uniform float sunDown;
  uniform float evening;
  uniform float time;
  uniform vec3 skyTop;
  uniform vec3 mist;
  uniform vec3 sun;
  uniform vec3 tintSun;
  float hash(vec2 c){
    vec3 p=fract(vec3(c.xyx)*.1031);
    p+=dot(p,p.yzx+33.33);
    return fract((p.x+p.y)*p.z);
  }
  float noise(vec2 uv){
    vec2 u=floor(uv),v=fract(uv);
    v=v*v*(3.-2.*v);
    return mix(mix(hash(u),hash(u+vec2(1,0)),v.x),mix(hash(u+vec2(0,1)),hash(u+vec2(1,1)),v.x),v.y);
  }
  vec3 gradient(vec3 d) {
    float a=pow(clamp(d.y*5.4,0.,1.),.7);
    return mix(mist,skyTop,a);
  }
`;
const shadows=`
  uniform mat4 shadowVP;
  uniform sampler2D shadowTex;
  uniform float shadowSize;
  float shade(vec3 p,float lambert){
    vec3 t=(shadowVP*vec4(p,1.)).xyz*.5+.5;
    if(max(abs(t.x-.5),abs(t.y-.5))>.494)return 1.;
    float slope=clamp(.53/(abs(lambert)+.065),.3,1.65);
    float d=t.z-slope/shadowSize;
    float hits=0.;
    #ifdef SIMPLE
      vec2 offset=vec2(.55,.45)/shadowSize;
      hits+=step(d,texture2D(shadowTex,t.xy+offset).x);
      hits+=step(d,texture2D(shadowTex,t.xy-offset).x);
      hits+=step(d,texture2D(shadowTex,t.xy+vec2(-offset.x,offset.y)).x);
      hits+=step(d,texture2D(shadowTex,t.xy+vec2(offset.x,-offset.y)).x);
      return hits*.25;
    #else
      for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
        hits+=step(d,texture2D(shadowTex,t.xy+vec2(float(x),float(y))/shadowSize).x);
      }
      return hits/9.;
    #endif
  }
`;
const fragment=common+shadows+`
  varying vec3 pos,N;
  varying vec4 paint;
  uniform float pass;
  uniform float cut;
  uniform vec3 eye;
  uniform float clearRadius;
  uniform vec3 actors[6];
  uniform sampler2D grain;
  void main(){
    if(pass>.5&&pos.y<-.016)discard;
    vec3 n=gl_FrontFacing?normalize(N):-normalize(N);
    bool leaves=paint.a>.2&&paint.a<.48;
    vec2 surface=pos.xz*vec2(.565,.406)+pos.yy*vec2(.223,.42);
    vec3 flake=texture2D(grain,surface).xyz;
    vec3 ray=eye-pos;
    float d=length(ray);
    vec3 v=ray/max(.001,d);
    if(cut>.5&&(viewMatrix*vec4(pos,1.)).z> -clearRadius)discard;
    float speckle=flake.z-.5;
    if(leaves){
      float limit=.139+.28*(1.-abs(dot(n,v)));
      if(flake.y<limit-.01)discard;
      n=normalize(n+vec3(flake.r-.5,flake.b-.44,flake.g-.5)*.87);
    }
    float lith=clamp(dot(n,sun),0.,1.);
    float light=shade(pos+.011*n,lith);
    float h=clamp(.5+.5*n.y,0.,1.);
    vec3 hemi=mix(vec3(.51,.412,.378),vec3(.783,.852,.94),h);
    vec3 direct=vec3(.48,.41,.295)*lith;
    vec3 day=paint.rgb*(hemi*.931+direct*light*tintSun);
    day*=mix(vec3(1.),vec3(1.007,.823,.791),evening);
    vec3 night=paint.rgb*vec3(.48,.634,.87)*(.5+.24*h+.25*light*lith);
    vec3 col=mix(day,night,sunDown);
    float metal=smoothstep(.25,.86,paint.r-paint.b);
    vec3 spec=normalize(sun+v);
    col+=pow(max(dot(n,spec),0.),39.)*light*(.066+.257*metal)*vec3(1.,.874,.64);
    col+=pow(1.-max(0.,abs(dot(n,v))),3.)*.047*h*mist;
    col*=.74+.26*smoothstep(-.12,.65,pos.y);
    if(leaves)col*=vec3(.6+flake.r*.554+flake.g*.238)+.14*speckle;
    else if(pos.y<1.02)col*=1.+.071*speckle;
    if(pos.y>=.996&&pos.y<1.032){
      for(int i=0;i<6;i++){
        vec3 a=actors[i];
        vec2 delta=(pos.xz-a.xz);
        float length2=dot(delta,delta);
        float strength=.396*exp(-length2*4.64)+.223*exp(-length2*1.487);
        col*=1.-strength*max(0.,1.-max(0.,a.y-1.)*.864);
      }
    }
    if(paint.a>.5)col=mix(col,paint.rgb*vec3(1.176,1.061,.879),.25+.73*max(sunDown,evening*.71));
    // Atmospheric scattering starts beyond the moving token. Aerial views
    // automatically lift the near edge of the fog volume.
    float a=max(0.,d-max(16.,eye.y*1.08));
    float fog=min(.985,1.-exp(-a*.024-a*a*.00041));
    if(cut>.5&&d>33.&&eye.y<19.) {
      col=mix(col,vec3(.197,.489,.51),.18);
      fog=min(.91,fog-.184*smoothstep(1.,9.,pos.y));
    }
    col=mix(col,mist,fog);
    #ifndef SIMPLE
      col+=.011*(hash(gl_FragCoord.xy)-.5);
    #endif
    gl_FragColor=vec4(col,1.);
  }
`;
const skyVertex=`
  varying vec3 dir;
  void main(){
    dir=position;
    gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
    gl_Position.z=gl_Position.w*.99997;
  }
`;
const skyFragment=common+`
  varying vec3 dir;
  void main(){
    vec3 d=normalize(dir),col=gradient(d);
    vec3 body=normalize(vec3(.54,.217,-1.));
    float disk=length(d-body);
    vec2 u=d.xz/(.25+max(d.y,-.18))+.003*time;
    float cloud=noise(3.*u)*.64+noise(u*7.6)*.26+noise(u*16.)*.1;
    col=mix(col,mix(vec3(1.,.97,.9),vec3(.256,.345,.499),sunDown),smoothstep(.514,.87,cloud)*.84);
    col+=exp(-4.*disk)*mix(vec3(.37,.205,.084),vec3(.125,.169,.22),sunDown);
    col=mix(col,mix(vec3(1.,1.,.81),vec3(.96,.994,1.),sunDown),1.-smoothstep(.051,.055,disk));
    float star=hash(floor(d.xz*580.));
    col+=sunDown*step(.999,star)*.72;
    gl_FragColor=vec4(col,1.);
  }
`;
const waterVertex=`
  varying vec3 pos;
  void main(){
    pos=position;
    gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
  }
`;
const waterFragment=common+shadows+`
  varying vec3 pos;
  uniform mat4 mirrorVP;
  uniform sampler2D mirrorTex;
  uniform vec3 eye;
  uniform vec3 ripple;
  uniform vec3 prow;
  uniform vec3 rudder;
  void main(){
    vec3 v=normalize(eye-pos);
    vec2 p=pos.xz;
    vec2 v1=p*vec2(1.47,5.86);
    float r=noise(v1+vec2(.166,-.55)*time);
    float k=noise(2.44*v1+vec2(-.249,.486)*time);
    float x=r*.66+k*.34;
    float fall=clamp(1.-v.y,0.,1.);
    float longWave=sin(p.x*.54+p.y*4.892+x*5.-time*1.5);
    vec2 offset=vec2(k-.5,x-.5+.11*longWave);
    vec4 projected=mirrorVP*vec4(pos,1.);
    vec2 tex=projected.xy/projected.w*.5+.5;
    vec3 light=texture2D(mirrorTex,clamp(tex+offset*vec2(.041,.093),.001,.999)).rgb;
    vec3 deep=mix(vec3(.064,.521,.527),vec3(.247,.752,.683),.57+.34*sin(.9*p.y+.667*p.x+r));
    deep=mix(deep,vec3(.086,.274,.367),sunDown);
    deep=mix(deep,vec3(.233,.418,.417),evening*.52);
    float shadow=shade(pos,.8);
    vec3 col=deep*(.828+.18*shadow)+.112*(x-.5);
    col=mix(col,light,.254+.521*pow(fall,1.32));
    float flare=smoothstep(.705,.838,x+.067*longWave);
    col+=vec3(.399,.424,.371)*flare*(.38+.62*shadow);
    vec3 n=normalize(vec3(offset.x*.169,1.,offset.y*.277));
    float glint=max(dot(reflect(-v,n),normalize(vec3(.44,.386,-1.))),0.);
    col+=tintSun*pow(glint,65.)*(.063+.545*flare);
    float radius=distance(p,ripple.xy);
    float speed=time-ripple.z;
    float pulse=smoothstep(.082,0.,abs(radius-speed*1.896))*.49;
    pulse+=smoothstep(.066,0.,abs(radius-speed*1.247))*.27;
    if(speed>0.&&speed<1.7)col+=pulse*(1.-speed/1.7);
    vec2 dir=p-prow.xz;
    float front=dot(dir,rudder.xz);
    float across=abs(dir.x*rudder.z-dir.y*rudder.x);
    float wake=abs(.121-.251*front-across+sin(front*9.+time)*.021);
    if(front<.08&&front>-4.)col+=vec3(1.)*smoothstep(.165,0.,wake)*(.1+.472*k)*smoothstep(-4.,-1.,front);
    gl_FragColor=vec4(col,1.);
  }
`;
function hex(n){return point((n>>16)/255,(n>>8&255)/255,(n&255)/255);}
export const skyColors=[ [0x49b2d6,0xe2f2ea],[0x905d8c,0xffcb85],[0x0c264a,0x485d79] ];
function microtexture(){
  const n=256,src=new Uint8Array(n*n*4);
  let seed=1527;
  function rnd(){seed=Math.imul(seed,1664525)+1013904223>>>0;return seed/4294967296;}
  for(let i=0;i<src.length;i+=4){src[i]=81;src[i+1]=17;src[i+2]=rnd()*255;src[i+3]=255;}
  for(let i=0;i<7200;i++){
    const x=rnd()*n|0,y=rnd()*n|0,r=rnd()*2.34+1.119,b=rnd()*135+92;
    for(let v=-4;v<=4;v++)for(let u=-4;u<=4;u++){
      if(u*u+v*v>=r*r)continue;
      const j=4*(((x+u)&255)+n*((y+v)&255));
      src[j]=b*(.82-v/r*.173);src[j+1]=192+52*v/r;
    }
  }
  const tex=new T.DataTexture(src,n,n,T.RGBAFormat);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.minFilter=T.LinearMipmapLinearFilter;
  tex.magFilter=T.LinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
  return tex;
}
const u=v=>({value:v});
export function lightRig(canvas,context,software,hd) {
  const engine=new T.WebGLRenderer({canvas,context,alpha:false,antialias:!software,powerPreference:'high-performance'});
  engine.autoClear=true;
  const mirror=new T.PerspectiveCamera();
  const sun=point(-.745,1,.47).normalize();
  const lamp=new T.OrthographicCamera(-24,24,24,-24,.2,91);
  lamp.position.copy(sun).multiplyScalar(43);lamp.lookAt(0,0,0);
  lamp.updateMatrixWorld();lamp.updateProjectionMatrix();
  const size=software?1152:2048;
  const shade=new T.WebGLRenderTarget(size,size,{minFilter:T.NearestFilter,magFilter:T.NearestFilter});
  shade.depthTexture=new T.DepthTexture(size,size,T.UnsignedIntType);
  const water=new T.WebGLRenderTarget(512,320);
  const depth=new T.MeshDepthMaterial({side:T.DoubleSide});
  const uniforms={
    grain:u(microtexture()),actors:u(Array.from({length:6},()=>point())),
    sunDown:u(0),evening:u(0),time:u(0),sun:u(sun),tintSun:u(point(1,1,1)),mist:u(hex(0xfff0ce)),skyTop:u(hex(0x409fcb)),
    shadowVP:u(new T.Matrix4().multiplyMatrices(lamp.projectionMatrix,lamp.matrixWorldInverse)),
    shadowTex:u(shade.depthTexture),shadowSize:u(size),
    mirrorVP:u(new T.Matrix4()),mirrorTex:u(water.texture),eye:u(point()),cut:u(0),pass:u(0),
    ripple:u(point(0,0,-10)),prow:u(point(0,-100,0)),rudder:u(point(1,0,0)),clearRadius:u(0)
  };
  const defines=software?{SIMPLE:1}:{};
  const make=(vertexShader,fragmentShader,more={})=>new T.ShaderMaterial({uniforms,defines,vertexShader,fragmentShader,side:T.DoubleSide,...more});
  const material=make(vertex,fragment), wave=make(waterVertex,waterFragment);
  const rim=make(vertex,fragment,{uniforms:{...uniforms,cut:u(1)}});
  const sky=make(skyVertex,skyFragment,{side:T.BackSide,depthWrite:false});
  const skybox=new T.Mesh(new T.BoxGeometry(2,2,2),sky);
  skybox.renderOrder=5;skybox.frustumCulled=false;
  const stream=new T.Mesh(new T.PlaneGeometry(156,156).rotateX(-Math.PI*.5),wave);
  stream.renderOrder=3;stream.frustumCulled=false;
  let resetShadow=true,lastReflect=-200,scale=1;
  const skyVecs=skyColors.map(([z,h])=>[hex(z),hex(h)]);
  const sunWarm=point(1.47,.855,.588),sunWhite=point(1,1,1);
  return {material,rim,software,canvas,
    add(scene){scene.add(skybox,stream);},
    shadow(){resetShadow=true;},
    resize(w,h,changing){
      scale=Math.min((window.devicePixelRatio||1)*(hd?1.27:1),hd?2.2:1.65,(changing?(hd?1910:1450):(hd?2690:2120))/Math.max(w,h));
      const width=Math.round(w*scale),height=Math.round(h*scale);
      if(width!==canvas.width||height!==canvas.height){
        engine.setSize(width,height,false);
        water.setSize(Math.round(w*Math.min(1,(software?363:794)/Math.max(w,h))),Math.round(h*Math.min(1,(software?363:794)/Math.max(w,h))));
        lastReflect=-200;
      }
    },
    render(scene,camera,state,changing){
      const {t,skyId,boat,ripple}=state;
      const [zen,haze]=skyVecs[skyId];
      for(let i=0;i<6;i++){
        const token=state.tokens[i];
        if(token?.base.visible)uniforms.actors.value[i].copy(token.base.position);
        else uniforms.actors.value[i].set(100,100,100);
      }
      uniforms.skyTop.value.copy(zen);uniforms.mist.value.copy(haze);
      uniforms.sunDown.value=skyId===2?1:0;uniforms.evening.value=skyId===1?1:0;
      uniforms.tintSun.value.copy(skyId===1?sunWarm:sunWhite);
      uniforms.ripple.value.set(...ripple);
      uniforms.time.value=t;
      uniforms.eye.value.copy(camera.position);
      uniforms.clearRadius.value=state.clipRadius;
      uniforms.prow.value.copy(boat.position);
      uniforms.rudder.value.set(Math.cos(boat.rotation.y),0,-Math.sin(boat.rotation.y));
      if(resetShadow){
        stream.visible=skybox.visible=false;scene.overrideMaterial=depth;
        const hidden=scene.children.filter(c=>c.visible&&(c.userData.moving||c.userData.noShadow));
        for(const h of hidden)h.visible=false;
        engine.setRenderTarget(shade);engine.render(scene,lamp);
        scene.overrideMaterial=null;skybox.visible=true;
        for(const h of hidden)h.visible=true;
        resetShadow=false;
      }
      const reflectGap=software?1.8:(changing||state.river)?.04:.32;
      if(state.cameraChange||t-lastReflect>reflectGap||lastReflect<0){
        stream.visible=false;
        uniforms.pass.value=1;
        mirror.copy(camera);
        mirror.position.y*=-1;
        mirror.up.set(0,-1,0);
        mirror.lookAt(state.aim.x,-state.aim.y,state.aim.z);
        mirror.updateMatrixWorld();
        uniforms.mirrorVP.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
        engine.setRenderTarget(water);engine.render(scene,mirror);
        uniforms.pass.value=0;stream.visible=true;lastReflect=t;
      }
      stream.visible=true;
      engine.setRenderTarget(null);engine.render(scene,camera);
    },
    dispose(){
      for(const v of [uniforms.grain.value,material,depth,rim,wave,sky,shade.depthTexture,shade,water,skybox.geometry,stream.geometry])v.dispose();
      engine.dispose();
    }
  };
}

