"""End-to-end tests for the standalone game. Run from the project via npm run test:ui."""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from functools import partial
from contextlib import contextmanager
from playwright.sync_api import sync_playwright
from culture import culture
import json
import os
import shutil

PROJECT = Path(__file__).resolve().parents[1]
HTML = Path(os.getenv('GAME_HTML',PROJECT / 'public' / 'index.html'))
DATA_KEY = 'jingchu.save.3'
SETTINGS_KEY = 'jingchu.settings'
SHOTS = os.getenv('JINGCHU_SHOTS')

class SilentServer(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

@contextmanager
def local_server():
    if os.getenv('GAME_URL'):
        yield os.getenv('GAME_URL')
        return
    handler = partial(SilentServer, directory=HTML.parent)
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
        worker = Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            yield 'http://127.0.0.1:' + str(server.server_port) + '/' + ('' if HTML.name=='index.html' else HTML.name)
        finally:
            server.shutdown()
            worker.join()

def play(page,url):
    page.set_default_timeout(6500)
    page.set_default_navigation_timeout(40000)
    errors,external=[],[]
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request',lambda r: external.append(r.url[:120]) if not r.url.startswith((url,'data:','blob:')) else None)
    page.goto(url)
    # Keep checking every square and the full economic game on the classic map.
    page.locator(".city-view.loaded").wait_for()
    page.locator("#tools [data-action=world]").click()
    def click(name,v=None):
        selector=f'[data-action="{name}"]'+('' if v is None else f'[data-value="{v}"]')
        if page.locator('dialog[open]').count(): selector='dialog '+selector
        page.locator(selector).first.click()
    def state():
        return page.evaluate('k=>JSON.parse(localStorage.getItem(k))',DATA_KEY)
    def load(data):
        page.evaluate('([key,s])=>localStorage.setItem(key,JSON.stringify(s))',[DATA_KEY,data])
        page.reload()
    def snap(name):
        if not SHOTS: return
        folder=Path(SHOTS)
        folder.mkdir(parents=True,exist_ok=True)
        page.screenshot(path=folder/(name+'.png'))
    def title(text):
        page.locator('dialog[open] #dlg-title').get_by_text(text,exact=True).wait_for()
    def roll_ready():
        page.locator('button[data-action=roll]').wait_for()
    def check_dialog():
        errors=page.locator('dialog[open] .dialog-body').evaluate('''d=>{
            const rect=d.getBoundingClientRect();
            const overflowing=[...d.querySelectorAll('button:not([hidden]),input:not([hidden])')].filter(e=>{
              const r=e.getBoundingClientRect();
              return r.right>rect.right+1 || (r.width && r.left<rect.left-1);
            }).map(e=>e.textContent);
            if(d.scrollWidth>d.clientWidth+2)overflowing.push([d.scrollWidth,d.clientWidth]);
            return overflowing;
        }''')
        assert not errors,errors

    assert page.locator('.cell').count()==44
    assert page.locator('.cell.place').count()==32
    assert page.locator('.player').count()==4
    assert page.locator('.start .token').count()==4
    assert state()['players'][0]['cash']==5000
    # Enable speedy deterministic checks using only the visible settings.
    click('settings');title('游戏设置')
    click('speed',4);click('reduce');click('skipBots');click('sound');click('autoMove')
    # Test the original economic path with optional travel prompts disabled.
    click('tourMode',0)
    click('speech');click('guide');click('ambient')
    # This scenario checks the standard economic path, including the text
    # quiz stops. The listening path is exercised separately in city.py.
    if page.locator('#narratives').count():
        assert page.locator('[data-action=voices][data-value=mix]').get_attribute('aria-pressed')=='true'
        click('voices','guide')
    click('back')
    expected=dict(world=False,light='auto',voices='guide',speed=4,sound=False,reduce=True,skipBots=True,autoMove=True,scene='auto',
                  tourMode=0,hd=False,muted=False,guide=False,caption=True,local=True,dub=True,
                  readQuiz=False,volume=.72,ambient=False,personal=True)
    assert page.evaluate('k=>JSON.parse(localStorage.getItem(k))',SETTINGS_KEY)==expected
    click('close')
    # Wide screens, landscape, tablets, phones. Verify a contiguous 44-step route,
    # no overlapping squares, and that all seat controls fit in the dialog.
    for w,h in [(320,568),(360,720),(390,844),(430,932),(540,720),(600,960),
                (568,320),(667,375),(844,390),(932,430),(601,900),(720,1280),(768,1024),(820,1180),(853,393),(960,590),
                (980,770),(1024,768),(1152,720),(1280,800),(1366,768),(1440,900),
                (1600,900),(1920,1080),(2500,1200)]:
        page.set_viewport_size(dict(width=w,height=h))
        issues=page.evaluate('''()=>{
          const issues=[];
          if(document.documentElement.scrollWidth>innerWidth+1)issues.push('page scrolls sideways');
          const points=[...document.querySelectorAll('.cell')].map(c=>{
             const a=c.getBoundingClientRect();
             const n=c.querySelector('.spot-name,.special-name');
             if(n&&n.offsetWidth>a.width+1)issues.push(n.textContent+' overflows');
             return {x:a.left+a.width/2,y:a.top+a.height/2,width:a.width,height:a.height}
          });
          const addresses=new Set(points.map(p=>p.x+','+p.y));
          if(addresses.size!==44)issues.push('overlap');
          points.forEach((p,i)=>{
            const q=points[(i+1)%points.length], dist=Math.abs(p.x-q.x)/p.width+Math.abs(p.y-q.y)/p.height;
            if(dist<.98 || dist>1.2)issues.push('route '+i+' -> '+dist);
          });
          for(const el of document.querySelectorAll('.player,.tool,.card,.roll')){
            let box=el.getBoundingClientRect();
            if(box.width<10 || box.height<10 || box.right>innerWidth+1 || box.left<0)issues.push(el.textContent)
          }
          const top=document.querySelector('.top');
          if(top.scrollWidth>top.offsetWidth+1)issues.push('tools overflow');
          return issues;
        }''')
        assert not issues,(w,h,issues)
        if w in {320,390,568,601,1024,1440}:
            for action in ['settings','setup','rules','rank','log','items','album','atlas','scenes']:
                click(action);check_dialog();click('close')
            for action,val in [('player',0),('plot',6),('plot',8),('item',0),('item',1),('item',2)]:
                click(action,val);check_dialog();click('close')
        if w in {390,768,844,1440}:
            page.evaluate('scrollTo(0,0)')
            snap(f'board-{w}')
    print('Layout and navigation OK across 25 viewports',flush=True)

    page.set_viewport_size(dict(width=1366,height=768))
    click('item',0);title('如意骰')
    assert page.locator('.route-choice').count()==6
    click('target',1);title('买下来啵？')
    saved=state()
    assert saved['players'][0]['items'][0]==0
    assert saved['players'][0]['pos']==1
    page.reload();title('买下来啵？')
    assert state()==saved
    page.keyboard.press('Escape')
    click('choice')
    click('choose','buy')
    roll_ready()
    assert state()['round']==2
    assert state()['land'][1]==dict(owner=0,level=1)
    snap('upgrade-entry')
    # The voice entry should stay usable when a property can be upgraded.
    for w,h in [(320,568),(390,844),(568,320),(667,375),(844,390),(601,900),(768,1024),(1366,768)]:
        page.set_viewport_size(dict(width=w,height=h))
        assert page.evaluate("""()=>{
            const rects=['.roll','.manage','.guide-pick','.scene-pick'].map(s=>document.querySelector(s).getBoundingClientRect());
            return rects.every((a,i)=>a.width&&rects.slice(i+1).every(b=>
              Math.min(a.right,b.right)<=Math.max(a.left,b.left)+1 || Math.min(a.bottom,b.bottom)<=Math.max(a.top,b.top)+1));
        }"""),(w,h)
    click('player',0)
    click('plot',1)
    assert page.locator('[data-action=upgrade]').count()==1
    click('close')
    click('manage');title('升级地盘');check_dialog()
    snap('upgrade-options')
    click('upgrade',1)
    assert state()['land'][1]['level']==2
    click('plot',1)
    assert page.locator('[data-action=upgrade]').count()==0
    click('close')
    click('item',2)
    click('double')
    assert len(state()['dice'])==2 or state()['phase']!='dice'
    page.wait_for_function('''k=>{const s=JSON.parse(localStorage.getItem(k)); return s.phase==="choose"||s.phase==="ready"||s.phase==="end"}''',arg=DATA_KEY)
    assert state()['players'][0]['items'][2]==0
    if page.locator('dialog[open]').count(): click('close')
    print('Selected die, double dice, resume and upgrade OK',flush=True)
    click('setup')
    click('seats',2);click('length',12);click('bot',1)
    click('avatar',0);click('assign',3)
    page.locator('[data-seat="0"]').fill('武汉伢')
    page.locator('[data-seat="1"]').fill('小青')
    click('launch')
    a=state()
    assert [p['name'] for p in a['players']]==['武汉伢','小青']
    assert [p['character'] for p in a['players']]==[3,1]
    assert not any(p['bot'] for p in a['players'])
    assert a['limit']==12
    snap('hotseat')
    click('plot',1);click('target',1);title('买下来啵？');click('choose','buy')
    roll_ready()
    assert state()['turn']==1
    click('item',0);click('target',1);title('来交租咧');check_dialog()
    snap('rent')
    click('choose','use');roll_ready()
    assert state()['turn']==1 and state()['round']==2
    assert state()['players'][1]['items'][1]==0
    assert state()['players'][1]['cash']==5000
    # Test the user's own save-file round trip, including rejecting invalid data.
    saved=state()
    click('settings')
    with page.expect_download() as downloaded: click('export')
    file=downloaded.value.path()
    assert json.loads(file.read_text())==saved
    page.locator('#file').set_input_files(dict(name='wrong.json',mimeType='application/json',buffer=b'{"bad":1}'))
    title('存档提示')
    assert state()==saved
    click('back')
    page.locator('#file').set_input_files(file)
    title('读取存档')
    click('load');roll_ready()
    assert state()==saved
    print('Hotseat, switching characters, rent waiver and save import/export OK',flush=True)
    # Save fixtures use the public on-disk format. Exercise every decision at narrow width.
    page.set_viewport_size(dict(width=320,height=640))
    for pos,label,button in [(4,'荆楚机遇','ok'),(8,'搭乘高铁','skip'),(11,'答题赢金币',0),
                             (22,'锦囊铺',1),(39,'答题赢金币',1),(6,'买下来啵？','skip')]:
        v=json.loads(json.dumps(a))
        v.update(phase='land',seed=87)
        v['players'][0]['pos']=pos
        load(v);title(label);check_dialog();snap(f'action-{pos}')
        page.set_viewport_size(dict(width=568,height=320))
        check_dialog()
        assert page.locator('.dialog-body').evaluate('e=>e.scrollHeight<e.clientHeight+2'),pos
        click('choose',button)
        if pos in (11,39):
            page.locator('.feature .reward').wait_for();check_dialog();click('choose','ok')
        if pos!=4:roll_ready()
        page.set_viewport_size(dict(width=320,height=640))
    page.set_viewport_size(dict(width=390,height=844))
    v=json.loads(json.dumps(a))
    v['players'][0]['pos']=34;v['phase']='land'
    load(v);title('搭乘高铁');dest=state()['offer']['options'][0]
    click('choose',dest);title('买下来啵？')
    assert state()['players'][0]['pos']==dest and state()['players'][0]['cash']==4880+(60 if state().get('stamp') else 0)
    click('choose','buy');roll_ready()
    print('All special stops and rail settlement on mobile OK',flush=True)

    # A full session with 3 bots, played from the actual buttons, entirely offline
    # after page load. Force a fixed random stream only through a public save file.
    click('setup');click('seats',4);click('bot',1);click('length',20);click('launch')
    v=state()
    assert sum(q['bot'] for q in v['players'])==3
    v['seed']=20846
    load(v)
    page.context.set_offline(True)
    visits=set()
    for step in range(120):
        page.wait_for_function('''()=>document.querySelector('[data-action=roll],dialog[open].type-choice,dialog[open].type-result')''')
        data=state()
        if data['phase']=='done':
            title('本局结算');check_dialog();snap('result')
            break
        if data['phase']=='ready':
            if data['round']==1:page.keyboard.press('Space')
            else:click('roll')
        elif data['phase']=='choose':
            check_dialog()
            o=data['offer'];kind=o['kind'];visits.add(kind)
            if data['round']==10:snap('mid-game')
            select={'buy':'buy','rail':'skip','quiz':0,'answer':'ok','event':'ok','gift':1,'rent':'pay','festival':'skip'}[kind]
            click('choose',select)
        else:raise AssertionError(data['phase'])
    assert state()['phase']=='done'
    assert page.locator('.rank-row').count()==4
    page.context.set_offline(False)
    page.reload();title('本局结算')
    click('close');click('result');title('本局结算')
    click('setup');click('launch');roll_ready()
    assert state()['round']==1 and not any(state()['land'])
    assert not errors,errors
    assert not external,external
    print('Full 20-round offline play, restart and score OK. Prompt types',sorted(visits),flush=True)


def dice_playback(browser,url):
    """Observe real DOM updates and emitted footstep notes, independent of engine helpers."""
    page=browser.new_page(viewport={'width':1280,'height':800})
    page.set_default_timeout(7000)
    page.set_default_navigation_timeout(40000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.add_init_script("""(()=>{
      const original=AudioParam.prototype.setValueAtTime;
      let sounds=0;
      AudioParam.prototype.setValueAtTime=function(hz,...args) {
        if(hz===640 || hz===490) sounds++;
        return original.call(this,hz,...args);
      };
      window.framesSeen=[];
      window.addEventListener('load',()=>{
        const turn=document.getElementById('turn');
        function capture(){
          const s=JSON.parse(localStorage['jingchu.save.3']);
          if(!turn.querySelector('.journey')) return;
          const visible=e=>e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0;
          const token=document.querySelector('.active .token.leading').closest('.cell');
          const pips=[...turn.querySelectorAll('.settled .die-face')].map(
            d=>[...d.children].filter(visible).length);
          const path=[...document.querySelectorAll('.cell[data-step]')]
            .sort((a,b)=>a.dataset.step-b.dataset.step).map(b=>+b.dataset.value);
          window.framesSeen.push({pos:+token.dataset.value,pips,path,sounds,
            text:turn.innerText,phase:s.phase,steps:s.steps});
        }
        new MutationObserver(capture).observe(turn,{childList:true});
        capture();
      });
    })()""")
    page.goto(url)
    base=page.evaluate("JSON.parse(localStorage['jingchu.save.3'])")
    def load(seed,start,speed=2,reduce=False):
        base['seed']=seed
        base['players'][0]['pos']=start
        base['events']=[9]  # 江风送爽, a separate three-space move
        page.evaluate('''([s,p])=>{
          localStorage['jingchu.save.3']=JSON.stringify(s);
          localStorage['jingchu.settings']=JSON.stringify(p);
        }''',[base,dict(world=False,speed=speed,reduce=reduce)])
        page.reload()
    def click(action,value=None):
        selector=f'button[data-action="{action}"]'
        if value is not None: selector+=f'[data-value="{value}"]'
        page.locator(selector).first.click()
    def check(start,dice,bonus=0):
        total=sum(dice) or bonus
        if dice:
            preview=page.locator('.roll-preview')
            assert preview.locator('.die-face').evaluate_all("ds=>ds.map(d=>d.querySelectorAll('circle').length)")==dice
            assert preview.locator('[data-action=advance]').inner_text().strip()==f'前进 {total} 格'
            assert preview.get_attribute('data-to')==str((start+total)%44)
            assert page.locator('.cell.destination').get_attribute('data-value')==str((start+total)%44)
            assert page.locator('.cell[data-upcoming]').count()==total
            assert page.locator('.cell.active').get_attribute('data-value')==str(start)
            click('advance')
        page.locator('dialog[open] .trip-summary').wait_for()
        frames=page.evaluate('window.framesSeen')
        assert len(frames)==total+1,frames
        for i,frame in enumerate(frames):
            assert frame['sounds']==i+(4 if bonus else 0) and frame['pos']==(start+i)%44,frame
            assert frame['pips']==dice and frame['steps']==total-i,frame
            assert frame['path']==[(start+k)%44 for k in range(1,i+1)],frame
            assert f'已走 {i} / {total} 格' in frame['text'],frame
            result=f'{total}' if len(dice)<2 else f'{dice[0]} + {dice[1]} = {total}'
            assert (f'掷出 {result} 点' if dice else f'额外前进 {bonus} 格') in frame['text'],frame
            assert frame['phase']==('land' if i==total else 'walk')
        receipt=page.locator('.trip-summary')
        assert receipt.evaluate('el=>[...el.querySelectorAll(".die-face")].map(f=>f.childElementCount)')==dice
        assert f'{total} 格' in receipt.inner_text()
    for face,(seed,start) in enumerate([(1974,0),(0,2),(252,42),(686,0),(1113,11),(1547,40)],1):
        load(seed,start,2 if face!=6 else 4,face==5)
        click('roll')
        check(start,[face])
        if face==4:
            page.evaluate('window.framesSeen=[]')
            click('choose','ok')
            check(4,[],3)
    page.set_viewport_size(dict(width=390,height=844))
    for seed,start,pair in [(2016,0,[1,1]),(28,2,[2,5]),(1561,39,[6,6])]:
        load(seed,start,4)
        click('item',2);click('double')
        check(start,pair)
    load(0,5)
    click('item',0);click('target',3)
    check(5,[3])
    page.locator('dialog .route-choice').first.click()
    page.locator('.trip-summary',has_text='高铁直达').wait_for()
    assert page.evaluate('window.framesSeen.length')==4
    # Pause with a dialog in the middle of a walk, then refresh. The first
    # rendered frame must start exactly where the saved token was standing.
    load(1547,42,1)
    click('roll')
    page.keyboard.press('Space')
    page.wait_for_function('window.framesSeen.length>=3')
    click('rules')
    paused=page.evaluate("JSON.parse(localStorage['jingchu.save.3'])")
    assert paused['phase']=='walk' and 0<paused['steps']<6
    page.reload()
    page.locator('dialog[open] .trip-summary').wait_for()
    resumed=page.evaluate('window.framesSeen')
    assert resumed[0]['steps']==paused['steps'] and resumed[0]['pos']==paused['players'][0]['pos']
    assert [f['steps'] for f in resumed]==list(range(paused['steps'],-1,-1))
    assert resumed[-1]['path']==[43,0,1,2,3,4] and resumed[-1]['pips']==[6]
    assert page.evaluate("JSON.parse(localStorage['jingchu.save.3']).players[0].laps")==1
    assert not errors,errors
    page.close()
    print('Settled dice, step numbers, positions, footstep counts and special transfers OK',flush=True)


def standalone_smoke(browser):
    # Start with the raw document, no origin and no network. Some mobile file
    # viewers deny localStorage, which should not prevent a new game.
    context=browser.new_context(offline=True,viewport={'width':1280,'height':800})
    page=context.new_page()
    errors,requests=[],[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('request',lambda r:requests.append(r.url[:72]) if not r.url.startswith(('data:','blob:')) else None)
    page.set_default_timeout(6000)
    page.set_content(HTML.read_text(encoding='utf-8'),timeout=40000)
    page.evaluate('document.fonts.ready')
    assert page.locator('.cell').count()==44
    page.locator('.city-view.loaded').wait_for()
    page.locator('#tools [data-action=world]').click()
    assert page.locator('.scenery').evaluate('e=>getComputedStyle(e).backgroundImage.includes("data:image/webp")')
    page.locator('[data-action=roll]').click()
    page.locator('.roll-preview .die-face').wait_for()
    page.locator('[data-action=advance]').click()
    page.locator('dialog[open].type-choice').wait_for()
    assert page.locator('dialog #dlg-title').inner_text() in ['到站问一哈','听武汉人讲','荆楚机遇']
    assert not errors,errors
    assert not requests,requests
    context.close()
    print('Offline cold start, default sound, animation and normal die OK',flush=True)

if __name__=='__main__':
    executable=os.getenv('CHROMIUM_PATH') or shutil.which('chromium') or shutil.which('google-chrome')
    with local_server() as url, sync_playwright() as runner:
        browser=runner.chromium.launch(executable_path=executable,headless=True)
        try:
            page=browser.new_page(viewport={'width':1440,'height':900},accept_downloads=True)
            play(page,url)
            dice_playback(browser,url)
            culture(browser,url,DATA_KEY)
            standalone_smoke(browser)
        finally:
            browser.close()
