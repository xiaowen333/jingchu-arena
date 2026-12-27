"""Read the rendered dice and trace the visible token independently of game state.

Use isolated Chromium, Playwright and Pillow. The separate tests in browser.py
exercise the real-time scheduler, audio and reduced motion. Here a manual
timer queue allows all visible positions to be sampled even on slow machines.
"""
from io import BytesIO
import os
import shutil
from PIL import Image
from browser import local_server, sync_playwright, DATA_KEY
from spoken import spy


def read_face(png):
    # Sample the nine possible pip centres on the actual displayed ivory tile.
    # A red or dark jade centre denotes ink. An ivory centre is empty.
    im = Image.open(BytesIO(png)).convert("RGB")
    def filled(x, y):
        rgb = im.getpixel((round(im.width*x/60),round(im.height*y/60)))
        return rgb[1] < 145 and rgb[2] < 150
    return sum(filled(x, y) for x in (14,30,46) for y in (14,30,46))


def seeds():
    # Deterministic fixtures for each ordered result, never set the roll itself.
    examples = {}
    for seed in range(4000):
        x=(1664525*seed+1013904223) % 2**32
        y=(1664525*x+1013904223) % 2**32
        pair=(x*6//2**32+1,y*6//2**32+1)
        examples.setdefault(pair,seed)
        if len(examples)==36: break
    assert len(examples)==36
    return examples


def check_pixels(browser,url):
    page=browser.new_page()
    page.set_default_timeout(6500)
    page.add_init_script("if(!localStorage['jingchu.settings'])localStorage['jingchu.settings']=JSON.stringify({world:false,voices:'guide'})")
    page.add_init_script(spy())
    page.add_init_script("""(()=>{
      let key=5000,now=0;
      const timers=new Map();
      window.setTimeout=(f,t,...a)=>{timers.set(++key,[now+t,()=>f(...a)]);return key};
      window.clearTimeout=i=>timers.delete(i);
      window.nextTick=()=>{
        // Timer deadlines, not creation order: a long audio timeout can
        // already be pending when a short walking step is scheduled.
        const [i,[due,fn]]=[...timers].sort((a,b)=>a[1][0]-b[1][0])[0];
        now=due;timers.delete(i);
        fn();
      };
    })()""")
    page.goto(url)
    base=page.evaluate("k=>JSON.parse(localStorage[k])",DATA_KEY)
    examples=seeds()
    tests=[('normal',(n,),examples[n,1]) for n in range(1,7)]
    tests+=[('fixed',(n,),examples[7-n,1]) for n in range(1,7)]
    tests+=[('double',pair,seed) for pair,seed in sorted(examples.items())]
    for size in (44,28):
        for index,(mode,dice,seed) in enumerate(tests):
            width,height=[(1366,768),(390,844),(568,320),(320,568)][index%4]
            page.set_viewport_size(dict(width=width,height=height))
            start=(index*13-1)%size
            base['seed']=seed
            base['land']=[None]*size
            base['players'][0]['pos']=start
            page.evaluate("([k,s])=>localStorage[k]=JSON.stringify(s)",[DATA_KEY,base])
            page.reload()
            page.evaluate("""([mode,value])=>{
              const click=(action,n)=>document.querySelector('[data-action="'+action+'"]'+(n===undefined?'':'[data-value="'+n+'"]')).click();
              if(mode==='normal')click('roll');
              else if(mode==='fixed'){click('item',0);click('target',value)}
              else{click('item',2);click('double')}
              document.querySelectorAll('.die-wrap').forEach(d=>d.getAnimations().forEach(a=>a.finish()));
            }""",[mode,dice[0]])
            def pixels():
                faces=page.locator('#turn .dice .die-face')
                return tuple(read_face(f.screenshot()) for f in faces.all())
            visible=pixels()
            assert visible==dice,(size,index,mode,visible,dice)
            distance=sum(visible)
            page.wait_for_function('dubEvents.length>0')
            spoken=page.evaluate('dubEvents.map(t=>t.id)')
            assert spoken==['roll'+str(distance)],(size,mode,visible,spoken)
            assert page.locator('.advance').inner_text().strip()==f'前进 {distance} 格'
            assert page.locator('.destination').get_attribute('data-value')==str((start+distance)%size)
            paths=page.evaluate("""n=>{
              const position=()=>{
                const token=document.querySelector('.token.leading');
                token.getAnimations().forEach(a=>a.finish());
                const r=token.getBoundingClientRect();
                const x=r.x+r.width/2,y=r.y+r.height/2;
                return [...document.querySelectorAll('.cell')].findIndex(tile=>{
                  const box=tile.getBoundingClientRect();
                  return x>=box.left&&x<=box.right&&y>=box.top&&y<=box.bottom;
                });
              };
              const trace=[position()];
              document.querySelector('.advance').click();
              if(position()!==trace[0]) throw Error('Moved on confirmation');
              for(let i=1;i<=n;i++){
                window.nextTick();
                trace.push(position());
              }
              return trace;
            }""",distance)
            assert paths==[(start+i)%size for i in range(distance+1)],(dice,paths)
            assert pixels()==visible
            assert f'已走 {distance} / {distance} 格' in page.locator('.step-count').inner_text()
            if index+1 in (12,24,36,48):
                print(f'{size} stops, {index+1}/48 rendered-pip, spoken total and token checks passed',flush=True)
    page.close()


if __name__=='__main__':
    executable=os.getenv('CHROMIUM_PATH') or shutil.which('chromium') or shutil.which('google-chrome')
    with local_server() as url,sync_playwright() as runner:
        browser=runner.chromium.launch(executable_path=executable)
        try: check_pixels(browser,url)
        finally: browser.close()

