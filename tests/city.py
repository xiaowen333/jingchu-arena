"""Browser integration tests for the 3D game and the oral history learning edition."""
import base64,json,os,sys,shutil
from pathlib import Path
from browser import local_server,sync_playwright,DATA_KEY,SETTINGS_KEY,PROJECT
from spoken import spy

MEDIA=r"""
(function(){
  const play=HTMLMediaElement.prototype.play;
  window.readers=[];
  window.samples=[];
  window.peakMedia=0;
  HTMLMediaElement.prototype.play=function(...args) {
    if(!readers.includes(this))readers.push(this);
    samples.push(this.src);
    const result=play.apply(this,args);
    window.peakMedia=Math.max(peakMedia,readers.filter(a=>!a.paused).length);
    return result;
  };
  // Count the sample pitch of Foley as well as the encoded speech in spy().
  window.rates=[];
  const begin=AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start=function(...args){
    if(args.length===3)rates.push(this.playbackRate.value);
    return begin.apply(this,args);
  };
  // Deterministically exercise the shared, CPU-rendered mesh on headless machines.
  const orig=HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext=function(t,...args){
    if(t.startsWith('webgl'))return null;
    return orig.call(this,t,...args);
  };
})();"""

def state(p):
    return p.evaluate('k=>JSON.parse(localStorage[k])',DATA_KEY)
def pref(p,name):
    return p.evaluate('([k,n])=>JSON.parse(localStorage[k])[n]',[SETTINGS_KEY,name])
def click(p,sel):
    p.locator(sel+':visible').first.click()
def action(p,name,value=None):
    root='dialog[open] ' if p.locator('dialog[open]').count() else ''
    click(p,root+'button[data-action="'+name+'"]'+(f'[data-value="{value}"]' if value is not None else ''))
def world(p,name,index=None):
    click(p,'button[data-world="'+name+'"]'+(f'[data-id="{index}"]' if index is not None else ''))
def key(p,name):
    p.keyboard.press(name)
def box(p,sel):
    return p.locator(sel).first.bounding_box()
def move(p,b,x,y):
    p.mouse.move(b['x']+x*b['width'],b['y']+y*b['height'])
def poke(p,b,x,y):
    move(p,b,x,y);p.mouse.down();p.mouse.up()
def drag(p,b,x,y,tox,toy):
    move(p,b,x,y);p.mouse.down();move(p,b,tox,toy);p.mouse.up()
def status(p,name):
    p.wait_for_selector('.board[data-view="'+name+'"]')
def active(p):
    return p.evaluate("readers.filter(a=>!a.paused).length")
def waitAudio(p,name):
    p.wait_for_function("""id=>{
      const native=window.collection??=JSON.parse(document.getElementById('narratives').textContent);
      const src=native.stories.find(a=>a.id===id).audio;
      return readers.some(a=>a.src===src&&!a.paused&&a.readyState>=2&&a.currentTime>0);
    }""",arg=name)
def session(b,url,hash='#play',width=1280,height=820,reduce=False):
    p=b.new_page(viewport=dict(width=width,height=height),has_touch=width<600)
    p.set_default_timeout(12000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('request',lambda r:errors.append(r.url[:140])if not r.url.startswith((url,'blob:','data:'))else None)
    p.add_init_script(spy())
    p.add_init_script(MEDIA)
    if reduce:p.add_init_script("if(!localStorage['jingchu.settings'])localStorage['jingchu.settings']=JSON.stringify({reduce:true})")
    p.goto(url+hash)
    p.wait_for_selector('.city-view.loaded')
    p.evaluate("window.collection=JSON.parse(document.getElementById('narratives').textContent); true")
    return p,errors

def board(b,url):
    p,errors=session(b,url)
    clean=state(p)
    assert clean['initial']==5000 and all(q['cash']==5000 for q in clean['players'])
    assert len(clean['land'])==44 and clean['limit']==50 and len(clean['players'])==4
    assert p.locator('.city-chip').count()==44
    for _ in range(2):
        action(p,'world')
        assert not p.locator('.city-view,.city-chip').count()
        action(p,'world')
        p.wait_for_selector('.city-view.loaded')
        assert p.locator('.city-chip').count()==44
    c=box(p,'.city-view canvas')
    before=p.locator('#plot-1').get_attribute('style')
    drag(p,c,.44,.39,.56,.55)
    p.wait_for_function("a=>document.querySelector('#plot-1').getAttribute('style')!==a",arg=before)
    p.mouse.wheel(0,-278);p.wait_for_timeout(260)
    world(p,'minus');world(p,'plus');world(p,'home')
    for i in [1,2,0]:
        world(p,'sun')
        assert pref(p,'light')==i
    world(p,'map');status(p,'map')
    p.wait_for_timeout(980)
    assert p.locator('.cell.mapped').count()==44
    world(p,'wide');assert p.locator('body.wide-world').count()
    world(p,'wide');world(p,'home');p.wait_for_timeout(700)
    poke(p,c,.482,.635)
    p.wait_for_timeout(100)
    assert '5,000' in p.locator('.city-tip').inner_text(),p.locator('.city-tip').inner_text()
    click(p,'#plot-1');status(p,'visit')
    assert '黄鹤楼' in p.locator('.place-heading').inner_text()
    action(p,'start-study','stop-黄鹤楼')
    assert '本站一问' in p.locator('#dlg-title').inner_text()
    one=p.locator('dialog .question').inner_text()
    action(p,'answer-study',0);action(p,'again','stop-黄鹤楼')
    assert p.locator('dialog .question').inner_text()!=one
    action(p,'close')
    status(p,'visit');world(p,'detail')
    waitAudio(p,'simenkou')
    assert p.locator('[data-narration=simenkou]').count()
    click(p,'[data-narrate=source]')
    assert active(p)==0 and 'CC BY-NC-SA' in p.locator('.recorded-story section').inner_text()
    click(p,'[data-narrate=source]');click(p,'[data-narrate=toggle]')
    waitAudio(p,'simenkou');action(p,'close')
    assert active(p)==0
    click(p,'.place-actions [data-action=gallery]')
    waitAudio(p,'wuchang')
    action(p,'close');key(p,'Escape');status(p,'follow')
    assert not active(p) and state(p)==clean
    previous=p.evaluate("localStorage['jingchu.learning.1']")
    action(p,'item',0);action(p,'target',1)
    action(p,'advance')
    p.wait_for_selector('dialog.type-choice[open]')
    offer=state(p)['offer'];assert offer['kind']=='visit'
    assert offer['tale']=='simenkou'
    waitAudio(p,'simenkou')
    assert p.locator('.real-turn .question').inner_text()=='“屋里房子”租给别个开了个么店？'
    pick=offer['order'].index(0)
    assert p.locator('.real-turn .answer-option strong').nth(pick).inner_text()=='米铺'
    action(p,'choose',pick)
    assert state(p)['players'][0]['cash']==5080 and not active(p)
    assert state(p)['heard']==['simenkou']
    assert p.evaluate("JSON.parse(localStorage['jingchu.wuhan.1']).includes('simenkou')")
    assert p.evaluate("localStorage['jingchu.learning.1']")==previous
    assert p.locator('.recorded-story').count()==1
    action(p,'choose','ok')
    assert state(p)['offer']['kind']=='buy'
    action(p,'choose','buy')
    owned=state(p)['land'][1]
    assert owned['owner']==0 and owned['level']==1
    assert p.evaluate('peakMedia')<=1
    assert not errors,errors
    p.close()
    print('3D board, player, map, visit, practice, real speech and purchase OK',flush=True)

def models(b,url):
    p,errors=session(b,url,reduce=True)
    clean=state(p)
    click(p,'#plot-1')
    view=box(p,'.city-view canvas')
    def advance(n):
        for _ in range(n):
            p.locator('[data-world=next]').evaluate('a=>a.click()')
        p.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))')
    def checkPitch(places):
        for x,y in places:
            total=p.evaluate('rates.length')
            poke(p,view,x,y)
            p.wait_for_function('n=>rates.length>n',arg=total)
            assert not p.locator('dialog[open]').count()
        info=p.evaluate('n=>rates.slice(-n)',len(places))
        assert len(set(info))==len(info),(places,info)
    advance(8)
    assert p.locator('.place-heading b').inner_text()=='古琴台'
    checkPitch([(.492,.495),(.492,.565)])
    advance(27)
    assert p.locator('.place-heading b').inner_text()=='随州编钟'
    checkPitch([(.402,.451),(.50,.448),(.59,.449)])
    drag(p,view,.42,.315,.524,.36)
    p.wait_for_timeout(390)
    checkPitch([(.402,.451),(.50,.448),(.59,.449)])
    advance(8);assert p.locator('.place-heading b').inner_text()=='起点'
    assert state(p)==clean
    assert not errors,errors
    p.close()
    print('Playing instruments by ray-casting after orbiting OK',flush=True)


def stories(b,url):
    p,errors=session(b,url,'#wuhan',390,844)
    status(p,'fly')
    data=json.loads((PROJECT/'study/phonemica/long/stories.json').read_text())
    base=state(p)
    assert not active(p) and p.locator('.side').get_attribute('inert') is not None
    assert p.evaluate('collection.stories.length')==17
    world(p,'speak')
    waitAudio(p,'wuchang')
    action(p,'muted')
    assert not active(p) and '解除静音' in p.locator('[data-world=speak]').inner_text()
    world(p,'speak');waitAudio(p,'wuchang')
    assert not pref(p,'muted') and p.locator('#tools [data-action=muted]').get_attribute('aria-pressed')=='false'
    world(p,'speak');assert not active(p)
    action(p,'muted');action(p,'muted')
    assert '解除静音' not in p.locator('[data-world=speak]').inner_text()
    world(p,'source')
    assert 'CC BY-NC-SA' in p.locator('.walk-credit').inner_text()
    assert p.locator('.walk-credit a').first.get_attribute('href')==data['sources']['F']['url']
    world(p,'sentence',1);waitAudio(p,'wuchang')
    assert p.evaluate('readers.at(-1).currentTime')>=data['stories'][0]['captions'][1][0]-.05
    world(p,'speak')
    slider=p.locator('.walk-seek input')
    line=data['stories'][0]['captions'][2]
    slider.fill(str(round(line[0]+.05,2)))
    assert p.locator('.walk-line').inner_text()==line[1]
    assert not active(p)
    world(p,'continuous')
    world(p,'speak');waitAudio(p,'wuchang')
    p.evaluate('()=>{const a=readers.at(-1);a.currentTime=a.duration-.14}')
    waitAudio(p,'simenkou');world(p,'continuous')
    world(p,'hear-quiz')
    world(p,'response',(data['stories'][1]['quiz']['answer']+1)%3)
    assert p.locator('.walk-overlay .miss').count()==1
    world(p,'retry');waitAudio(p,'simenkou')
    for i,card in enumerate(data['stories']):
        world(p,'catalog')
        assert not active(p)
        world(p,'select-story',i)
        waitAudio(p,card['id'])
        assert p.locator('.walk-head h2').inner_text()==card['title']
        assert p.locator('.city-experience').get_attribute('data-tale')==card['id']
        src=p.evaluate("readers.at(-1).src")
        assert base64.b64decode(src.split(',')[1])==(PROJECT/'study/phonemica/long'/(card['id']+'.mp3')).read_bytes()
        assert p.evaluate("a=>Math.abs(a-readers.at(-1).duration)<.18",card['seconds'])
        world(p,'speak')
        for t,line in card['captions']:
            slider.fill(str(round(t+.034,2)))
            assert p.locator('.walk-line').inner_text()==line,(card['id'],t,line)
        world(p,'hear-quiz');world(p,'response',card['quiz']['answer'])
        assert p.locator('.walk-overlay .right').count()==1
        assert card['id'] in p.evaluate("JSON.parse(localStorage['jingchu.wuhan.1'])")
        world(p,'dismiss')
        if i%4==0:print('Heard and verified',i+1,'of 17',flush=True)
    assert p.evaluate("JSON.parse(localStorage['jingchu.wuhan.1']).length")==17
    assert p.evaluate('peakMedia')==1 and p.evaluate('dubEvents.length')==0
    world(p,'speak')
    action(p,'settings')
    assert not active(p)
    action(p,'close')
    world(p,'home')
    status(p,'follow')
    assert not active(p) and state(p)==base
    assert p.locator('.side').get_attribute('inert') is None
    assert not errors,errors
    p.close()
    print('17 real MP3 decoder inputs, all captions, sources, stamps, seek, continuous play and mute OK',flush=True)


def soup(b,url):
    p,errors=session(b,url,'#wuhan/clay',390,844)
    status(p,'fly')
    initial=state(p)
    assert p.locator('.city-experience').get_attribute('data-tale')=='clay'
    assert not active(p)
    world(p,'speak');waitAudio(p,'clay')
    world(p,'speak')
    slider=p.locator('.walk-seek input')
    slider.fill('10.12')
    p.wait_for_selector('[data-world=lid][aria-pressed=true]')
    p.wait_for_function("document.querySelector('.steam').style.opacity==='1'")
    assert p.locator('.steam path[d]').count()==3
    p.wait_for_timeout(590)
    poke(p,box(p,'.city-view'),.49,.49)
    p.wait_for_selector('[data-world=lid][aria-pressed=false]')
    slider.fill('11')
    p.wait_for_function("document.querySelector('.steam').style.opacity==='0'")
    world(p,'lid')
    slider.fill('13.7')
    p.wait_for_function("document.querySelector('.steam').style.opacity==='1'")
    assert p.locator('.walk-lid').inner_text()=='盖回去'
    world(p,'later');waitAudio(p,'kitchen')
    assert p.locator('.walk-lid').get_attribute('aria-pressed')=='false'
    world(p,'home');status(p,'follow')
    assert not active(p) and state(p)==initial
    assert not errors,errors
    p.close()
    print('Wuhan pot deep link, timed animation, touch picking, lid override, subtitles and next story OK',flush=True)


def wildlife(b,url):
    p=b.new_page(viewport=dict(width=390,height=844))
    p.set_default_timeout(10000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.add_init_script(MEDIA)
    p.add_init_script("window.tide=0;Object.defineProperty(performance,'now',{value:()=>tide})")
    p.goto(url+'#river')
    p.wait_for_selector('.city-view.loaded')
    p.evaluate("async()=>{for(let k=0;k<17;k++){window.tide+=78;await new Promise(requestAnimationFrame)}}")
    start=state(p)
    progress=p.locator('.city-experience').get_attribute('data-boat')
    poke(p,box(p,'.city-view'),.817,.551)
    p.wait_for_selector('.city-tip:visible')
    assert '长江江豚' in p.locator('.city-tip').inner_text()
    assert state(p)==start and progress==p.locator('.city-experience').get_attribute('data-boat')
    assert not errors,errors
    p.close()
    print('Finless porpoise appears within thumb reach, tapping it leaves the boat on course',flush=True)

def listening(b,url):
    p,errors=session(b,url,'#play',390,844,True)
    data=json.loads((PROJECT/'study/phonemica/long/stories.json').read_text())
    base=state(p)
    def setup(i):
        base['players'][0]['pos']=i-1
        p.evaluate('([k,s])=>localStorage.setItem(k,JSON.stringify(s))',[DATA_KEY,base])
        p.reload()
        p.wait_for_selector('.city-view.loaded')
        action(p,'item',0);action(p,'target',1);action(p,'advance')
        p.wait_for_selector('.real-turn')
        return state(p)['offer']
    offer=setup(11)
    assert offer['kind']=='quiz' and offer['tale']=='clay'
    waitAudio(p,'clay')
    assert p.locator('.real-turn .question').inner_text()==data['stories'][7]['quiz']['q']
    p.reload()
    p.wait_for_selector('.real-turn')
    assert state(p)['offer']==offer
    if not active(p):click(p,'[data-narrate=toggle]')
    waitAudio(p,'clay')
    position=offer['order'].index(0)
    assert '高壶'==p.locator('.real-turn .answer-option strong').nth(position).inner_text()
    action(p,'choose',position)
    assert not active(p)
    after=state(p)
    assert after['players'][0]['cash']==5300
    assert after['heard']==['clay']
    assert data['stories'][7]['note'] in p.locator('.answer-story').inner_text()
    p.reload()
    p.wait_for_selector('.answer-story')
    assert state(p)==after
    action(p,'choose','ok')
    assert state(p)['players'][0]['cash']==5300
    action(p,'muted')
    p.set_viewport_size(dict(width=640,height=320))
    offer=setup(5)
    assert not active(p)
    assert offer['tale']=='wuchang' and '书店' in p.locator('.tale-player details[open]').inner_text()
    action(p,'choose','text')
    assert not active(p)
    assert 'tale' not in state(p)['offer'] and state(p)['offer']['q']==offer['q']
    action(p,'choose','skip')
    assert state(p)['offer']['kind']=='buy'
    assert not errors,errors
    p.close()
    print('Real hearing prompts during play, correct answers and rewards survive reload, silent transcript and text fallback OK',flush=True)

def river(b,url):
    p,errors=session(b,url,'#river',390,844)
    status(p,'river')
    initial=state(p)
    p.wait_for_timeout(910)
    def boat():
        return [float(i) for i in p.locator('.city-experience').get_attribute('data-boat').split(',')]
    old=boat()
    p.keyboard.down('d');p.wait_for_timeout(430);p.keyboard.up('d')
    p.wait_for_timeout(280)
    assert boat()[1]>old[1]+.09,(old,boat())
    old=boat()
    stick=box(p,'.pilot-stick')
    move(p,stick,.5,.5);p.mouse.down();move(p,stick,.5,.08)
    p.wait_for_timeout(390);p.mouse.up();p.wait_for_timeout(210)
    assert boat()[0]>old[0]+.08,(old,boat())
    world(p,'survey');world(p,'lighttime')
    assert p.locator('[data-world=survey]').get_attribute('aria-pressed')=='true'
    for i,correct in enumerate([1,0,2,1,0]):
        world(p,'pilot')
        p.wait_for_selector('[data-world=lamp-answer]:visible')
        assert p.locator('.city-experience').get_attribute('data-progress')==str(i)
        if not i:
            world(p,'lamp-answer',0)
            assert p.locator('.river-quiz .miss').count()==1
            world(p,'again-lamp')
        world(p,'lamp-answer',correct)
        assert '答对了' in p.locator('.river-explanation').inner_text()
        world(p,'later')
        assert p.evaluate("Number(localStorage['jingchu.lights.1'])")==2**(i+1)-1
        assert state(p)==initial
    p.wait_for_selector('.city-experience[data-stage=complete]')
    assert p.locator('.river-quiz .collected').count()==5
    assert '一次答对 4 题' in p.locator('.river-quiz').inner_text()
    world(p,'retry-river')
    assert p.locator('.city-experience').get_attribute('data-progress')=='0'
    world(p,'home');status(p,'follow')
    assert state(p)==initial
    world(p,'river')
    assert p.locator('.city-experience').get_attribute('data-lights')=='31'
    key(p,'Escape');status(p,'follow')
    assert not errors,errors
    p.close()
    print('Keyboard and joystick paddling, all five lanterns, retry, persistent lights and unchanged match OK',flush=True)

def preferences(b,url):
    p,errors=session(b,url,'#play',390,844)
    action(p,'speech');action(p,'voices','only')
    assert pref(p,'voices')=='only'
    action(p,'soundtrip')
    p.wait_for_selector('[data-trip=toggle][aria-pressed=true]')
    p.wait_for_timeout(670)
    assert '音效与字幕' in p.locator('.trip-counter').inner_text()
    action(p,'close')
    action(p,'setup');action(p,'purse',12000);action(p,'length',100);action(p,'launch')
    waitAudio(p,'wuchang')
    fresh=state(p)
    assert fresh['limit']==100 and fresh['initial']==12000
    assert all(q['cash']==12000 for q in fresh['players'])
    action(p,'gallery',0);waitAudio(p,'wuchang')
    action(p,'exhibit',1);p.wait_for_timeout(360)
    assert not active(p)
    action(p,'close')
    roll=box(p,'#turn .roll')
    move(p,roll,.5,.55);p.mouse.down();move(p,roll,.9,-1.5)
    p.wait_for_selector('.toss-guide:visible')
    p.mouse.up();p.wait_for_selector('.city-view[data-cast]')
    p.wait_for_timeout(490)
    assert not active(p)
    part=state(p)
    assert part['phase']=='dice' and part['players'][0]['pos']==0
    assert p.evaluate('dubEvents.length')==0
    p.wait_for_selector('.city-view[data-cast]',state='detached')
    world(p,'stories');status(p,'fly');waitAudio(p,'wuchang')
    world(p,'home');status(p,'follow')
    assert state(p)==part and not active(p)
    world(p,'river');status(p,'river')
    world(p,'home');status(p,'follow')
    assert state(p)==part and p.locator('.advance').count()==1
    p.goto(url+'#wuhan')
    status(p,'fly')
    assert not active(p)
    world(p,'speak');waitAudio(p,'wuchang')
    p.goto(url+'#river');status(p,'river')
    p.wait_for_timeout(360)
    assert not active(p) and state(p)==part
    p.goto(url+'#play');status(p,'follow')
    assert p.locator('.advance').count()==1 and state(p)==part
    action(p,'advance')
    p.wait_for_function("k=>JSON.parse(localStorage[k]).phase==='choose'",arg=DATA_KEY)
    assert state(p)['players'][0]['pos']==sum(part['dice'])
    assert p.evaluate('dubEvents.length')==0 and not errors,errors
    p.close()
    print('New game, 12,000 coins, native only, throwing by hand and suspended turn restored OK',flush=True)


def sizes(b,url):
    p,errors=session(b,url,reduce=True)
    windows=[(320,568),(360,720),(390,844),(430,932),(540,720),(600,960),
             (568,320),(667,375),(844,390),(932,430),(601,900),(720,1280),
             (768,1024),(820,1180),(853,393),(960,590),(980,770),(1024,768),
             (1152,720),(1280,800),(1366,768),(1440,900),(1600,900),(1920,1080),(2500,1200)]
    for w,h in windows:
        p.set_viewport_size(dict(width=w,height=h))
        p.evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))")
        result=p.evaluate("""()=>{
          const sel=s=>document.querySelector(s),box=s=>sel(s).getBoundingClientRect();
          const [a,r,t]=['.wordmark','.round','#tools'].map(box);
          const c=sel('#tools'),u=c.lastElementChild.getBoundingClientRect(),v=box('.city-view'),q=box('#turn .roll');
          if(a.right>r.left||r.right>t.left||c.scrollWidth>c.clientWidth+1||u.right>innerWidth+1||document.documentElement.scrollWidth>innerWidth+1)
            return 'toolbar';
          if(q.width<50||q.top<v.top-1||q.right>v.right+1||q.bottom>v.bottom+1||q.left<v.left-1)return 'roll';
          if(!sel('#plot-0').classList.contains('mapped'))return 'actor';
          for(const b of document.querySelectorAll('.city-controls button,.city-fun button,#map-tools button')){
            const rect=b.getBoundingClientRect();
            if(!rect.width||!rect.height)continue;
            const hit=document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2);
            if(rect.top<v.top-1||rect.left<v.left-1||rect.right>v.right+1||rect.bottom>v.bottom+1||hit&&!b.contains(hit))return [b.outerHTML.slice(0,120),hit?.outerHTML?.slice(0,130)];
          }
        }""")
        assert not result,(w,h,result)
    # The last button used to extend past the right edge when the round
    # counter reached its widest value on a narrow phone.
    p.set_viewport_size(dict(width=320,height=678))
    for cap in (100,200):
        last=state(p)
        last.update(round=cap,limit=cap)
        p.evaluate('([k,s])=>localStorage.setItem(k,JSON.stringify(s))',[DATA_KEY,last])
        p.reload()
        p.wait_for_selector('.city-view.loaded')
        p.evaluate('document.fonts.ready')
        assert p.locator('.top .counter').inner_text().count(str(cap))==2
        invite=p.locator('#tools .arena-tool')
        assert invite.is_visible() and invite.evaluate('e=>e.getBoundingClientRect().right<=innerWidth')
        assert p.locator('.top').evaluate('e=>e.clientWidth+1>=e.scrollWidth')
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    assert not errors,errors
    p.close()
    print('25 viewport sizes plus 100/100 and 200/200 on a 320px phone: toolbar, controls and roll button fit OK',flush=True)

def match(b,url):
    p,errors=session(b,url,'#play',1024,768,True)
    saved=state(p)
    saved.update(seed=20846,limit=12)
    p.evaluate("""([key,data,settings])=>{
        localStorage[key]=JSON.stringify(data);
        localStorage[settings]=JSON.stringify({world:true,reduce:true,speed:4,skipBots:true,guide:false,ambient:false,tourMode:2});
    }""",[DATA_KEY,saved,SETTINGS_KEY])
    p.reload()
    p.wait_for_selector('.city-view.loaded')
    p.context.set_offline(True)
    choices=set()
    for turn in range(130):
        p.wait_for_selector('button[data-action=roll],button[data-action=advance],dialog[open].type-choice,dialog[open].type-result')
        game=state(p)
        if game['phase']=='done':break
        if game['phase']=='ready':
            assert game['turn']==0
            action(p,'roll')
        elif game['phase']=='dice':
            assert p.locator('.advance').inner_text().strip()=='前进 '+str(sum(game['dice']))+' 格'
            action(p,'advance')
        elif game['phase']=='choose':
            o=game['offer'];k=o['kind']
            choices.add(k)
            target={'visit':0,'story':'ok','buy':'buy','rail':'skip','quiz':0,'answer':'ok','event':'ok','gift':1,'rent':'pay','festival':'skip'}[k]
            action(p,'choose',target)
        else:raise AssertionError(game['phase'])
    assert state(p)['phase']=='done' and p.locator('.rank-row').count()==4
    assert {'visit','story','buy'}<=choices
    assert not errors,errors
    previous=state(p)
    p.context.set_offline(False)
    p.reload();p.wait_for_selector('dialog.type-result[open]')
    assert previous==state(p)
    action(p,'close');p.wait_for_selector('.city-view.loaded')
    action(p,'setup');action(p,'size',28);action(p,'launch')
    p.wait_for_selector('.city-view[data-tiles="28"]')
    assert p.locator('.city-chip').count()==28
    assert len(state(p)['land'])==28
    assert not errors,errors
    p.close()
    print('Completed and resumed an offline 3D match, visited',sorted(choices),'and switched routes OK',flush=True)

if __name__=='__main__':
    with local_server() as url,sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or shutil.which('chromium') or shutil.which('google-chrome'))
        try:
            for test in (board,models,stories,soup,listening,preferences,wildlife,river,sizes,match):
                if len(sys.argv)==1 or test.__name__ in sys.argv[1:]:test(b,url)
        finally:b.close()

