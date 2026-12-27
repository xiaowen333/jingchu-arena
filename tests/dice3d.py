"""Examine the actual 3D die at rest and project every move in both journeys."""
import os,shutil,sys
from browser import local_server,sync_playwright,DATA_KEY
from dice_pixels import read_face,seeds
from spoken import spy
# Stabilize only the camera clock and timer queue. The game still rolls from
# its random seed, draws to a real canvas, and plays the actual MP3.
CONTROL="""(()=>{
 const old=HTMLCanvasElement.prototype.getContext;
 HTMLCanvasElement.prototype.getContext=function(type,...args){
   if(type.includes('webgl'))return null;return old.call(this,type,...args);
 };
 let fake,real=performance.now.bind(performance);
 let timers=new Map(),key=10;
 Object.defineProperty(performance,'now',{value:()=>fake??real()});
 window.takeControl=()=>{
   fake=real();
   window.setTimeout=(f,ms,...args)=>{timers.set(++key,[fake+ms,()=>f(...args)]);return key};
   window.clearTimeout=k=>timers.delete(k);
 };
 window.elapse=ms=>fake+=ms;
 window.runTick=()=>{
   let [k,[time,f]]=[...timers].sort((a,b)=>a[1][0]-b[1][0])[0];
   fake=Math.max(fake,time);timers.delete(k);f();
 };
})();"""
CAST="""([mode,value])=>{
  takeControl();
  const click=(action,v)=>document.querySelector('[data-action="'+action+'"]'+(v===undefined?'':'[data-value="'+v+'"]')).click();
  if(mode==='normal')click('roll');
  else if(mode==='fixed'){click('item',0);click('target',value)}
  else{click('item',2);click('double')}
  elapse(898);
}"""
# Inspect a three-by-three grid directly on the colored, visible front
# of each 3D die. No SVGs or data attributes are used to infer the count.
SAMPLE="""n=>{
 const canvas=document.querySelector('.city-view canvas');
 const {width:w,height:h}=canvas,ctx=canvas.getContext('2d');
 const a=Math.min(.166*h,.225*w);
 const out=[];
 for(let j=0;j<n;j++){
   let visible=0;
   const handed=j?-1:1;
   // Project the *centres* of the nine possible inlays. A regular 2-D
   // grid is inaccurate at the bottom outside corner of a tilted die.
   const fov=41.75+Math.max(0,Math.min(1,(1.1-w/h)/.61))*7;
   const f=898/1040-j*.049;
   const yaw=handed*.306*Math.sin(Math.PI*f),pitch=-.154*Math.sin(Math.PI*f);
   for(let row=-1;row<=1;row++)for(let col=-1;col<=1;col++){
     const u=col*16/60,v=-row*16/60;
     const dx=u*Math.cos(yaw)+.512*Math.sin(yaw),z=.512*Math.cos(yaw)-u*Math.sin(yaw);
     const dy=v*Math.cos(pitch)-z*Math.sin(pitch),dz=v*Math.sin(pitch)+z*Math.cos(pitch);
     const mag=1/(1-2*Math.tan(fov*Math.PI/360)*a/h*dz);
     const x=w*.5+mag*a*((n===2?-handed*.649:0)+dx);
     const y=h*.5+mag*(h*.084-a*dy);
     const [r,g,b]=ctx.getImageData(Math.round(x),Math.round(y),1,1).data;
     if(g<141&&b<156)visible++;
   }
   out.push(visible)
 }
 return out;
}"""
def run(browser,url):
    p=browser.new_page(viewport={'width':1200,'height':820})
    p.set_default_timeout(10000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.add_init_script(CONTROL)
    p.add_init_script(spy())
    p.goto(url+'#play')
    base=p.evaluate("k=>JSON.parse(localStorage[k])",DATA_KEY)
    combos=seeds()
    cases=[('normal',(n,),combos[n,1])for n in range(1,7)]
    cases+=[('fixed',(n,),combos[7-n,1]) for n in range(1,7)]
    cases+=[('double',pair,s) for pair,s in sorted(combos.items())]
    for count in (44,28):
        for j,(mode,dice,seed) in enumerate(cases):
            if 'quick' in sys.argv and j not in (0,5,10,12,19,35,47):continue
            w,h=[(1280,800),(390,844),(568,320),(320,568)][j%4]
            p.set_viewport_size({'width':w,'height':h})
            base.update(seed=seed,land=[None]*count)
            start=(j*13-1)%count;base['players'][0]['pos']=start
            p.evaluate("([key,data])=>localStorage[key]=JSON.stringify(data)",[DATA_KEY,base])
            p.reload()
            p.wait_for_selector('.city-view.loaded')
            p.evaluate(CAST,[mode,dice[0]])
            p.wait_for_selector('.city-view[data-cast]')
            pip3d=tuple(p.evaluate(SAMPLE,len(dice)))
            assert pip3d==dice,('3d',count,j,mode,dice,pip3d)
            pip2d=tuple(read_face(el.screenshot()) for el in p.locator('#turn .dice .die-face').all())
            assert pip3d==pip2d,('svg',count,j,pip2d,pip3d)
            p.wait_for_function("dubEvents.length")
            spoken=p.evaluate("dubEvents.map(t=>t.id)")
            assert spoken==['roll'+str(sum(dice))],(count,j,spoken)
            assert p.locator('.advance').inner_text().strip()==f'前进 {sum(dice)} 格'
            assert p.locator('.city-view').get_attribute('data-to')==str((start+sum(dice))%count)
            trace=p.evaluate("""async n=>{
              const frames=()=>new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(()=>res())));
              const pos=()=>{
                const host=document.querySelector('.city-view');
                const cell=document.querySelector('button.active.mapped');
                if(!cell||+cell.dataset.value!==+host.dataset.stop||host.dataset.moving!=='false')throw Error('Actor and label did not arrive together');
                return +host.dataset.stop;
              };
              const result=[pos()];
              document.querySelector('.advance').click();
              await frames();
              if(pos()!==result[0])throw Error('Unexpected leap');
              for(let i=1;i<=n;i++){
                runTick();elapse(204);
                await frames();result.push(pos());
              }
              return result;
            }""",sum(pip2d))
            assert trace==[(start+i)%count for i in range(sum(pip3d)+1)],(count,j,trace)
            assert not errors,errors
            if (j+1)%12==0 or 'quick' in sys.argv: print(f'3D · {count} stops · {j+1}/48 · pips, sound and actual landings OK',flush=True)
    p.close()
if __name__=='__main__':
    with local_server() as url,sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or shutil.which('chromium') or shutil.which('google-chrome'))
        try:run(b,url)
        finally:b.close()

