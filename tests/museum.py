"""Browser checks for all five interactive objects, study, sound and recovery.

Real Web Audio buffers are decoded. A controlled device reader records input
text and cancellations, independent of the operating system's installed voices.
No test writes voice recordings or talks to an external speech service.
"""
from io import BytesIO
import json
import os
from pathlib import Path
import shutil
from PIL import Image,ImageChops,ImageStat
from spoken import spy
from browser import local_server, sync_playwright, DATA_KEY,SETTINGS_KEY

ROOT=Path(__file__).resolve().parents[1]
CUTS=json.loads((ROOT/'assets/textures.json').read_text())
AMBIENCE=json.loads((ROOT/'assets/scenes.json').read_text())
BROWSER_SCRIPT=r"""
window.cues=[];window.readings=[];window.cancels=0;
const start=AudioBufferSourceNode.prototype.start;
AudioBufferSourceNode.prototype.start=function(...args){
  let sample=this.buffer,offset=args[1]||0,length=args[2]||this.loopEnd-this.loopStart;
  let power=0;
  if(sample){
    let pcm=sample.getChannelData(0);
    const a=Math.floor(offset*sample.sampleRate),b=Math.ceil((offset+length)*sample.sampleRate);
    for(let i=a;i<b;i+=8)power+=pcm[i]**2;
  }
  window.cues.push({offset,length,loop:this.loop,power,rate:this.playbackRate.value,duration:sample?.duration});
  return start.apply(this,args);
};
const voices=[
 {name:"普通话测试",voiceURI:"local:m",lang:"zh-CN",default:true,localService:true},
 {name:"湖北武汉测试",voiceURI:"local:w",lang:"zh-CN",localService:true},
 {name:"Remote",voiceURI:"remote",lang:"zh-CN",localService:false}
];
Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{
 getVoices(){return voices},cancel(){cancels++},addEventListener(){},
 speak(u){window.readings.push({text:u.text,rate:u.rate,voice:u.voice.voiceURI,volume:u.volume});window.lastRead=u}
}});
Object.defineProperty(window,'SpeechSynthesisUtterance',{configurable:true,value:class{constructor(text){this.text=text}}});
"""
FALLBACK=r"""
const realContext=HTMLCanvasElement.prototype.getContext;
HTMLCanvasElement.prototype.getContext=function(type,...args){
  if(type==='webgl2')return null;
  return realContext.call(this,type,...args);
};
"""
def doc(browser,url,soft=False,reader=True):
    page=browser.new_page(viewport=dict(width=390 if soft else 1280,height=844 if soft else 800),has_touch=soft)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('request',lambda r:errors.append('unexpected network request') if not r.url.startswith((url,'blob:','data:')) else None)
    if reader:
        page.add_init_script(BROWSER_SCRIPT)
        page.add_init_script(spy())
    # Test the classic map and the explicit AI guide independently of the 3D journey.
    page.add_init_script("if(!localStorage['jingchu.settings'])localStorage['jingchu.settings']=JSON.stringify({world:false,voices:'guide'})")
    if soft:page.add_init_script(FALLBACK)
    page.set_default_timeout(15000)
    page.goto(url)
    page.evaluate('document.fonts.ready')
    return page,errors

def ctl(p,action,val=None):
    el='button[data-action="'+action+'"]'+('' if val is None else '[data-value="'+str(val)+'"]')
    if p.locator('dialog[open]').count():el='dialog[open] '+el
    return p.locator(el).first
def click(p,action,val=None):
    ctl(p,action,val).click()
def game(p):
    return p.evaluate('k=>JSON.parse(localStorage[k])',DATA_KEY)
def prefs(p):
    return p.evaluate('k=>JSON.parse(localStorage[k])',SETTINGS_KEY)
def screen(p,name=None):
    canvas=p.locator('.show-canvas canvas')
    png=canvas.screenshot()
    if name and os.getenv('JINGCHU_SHOTS'):
        dest=Path(os.environ['JINGCHU_SHOTS'])
        dest.mkdir(parents=True,exist_ok=True)
        p.screenshot(path=dest/(name+'.png'))
    im=Image.open(BytesIO(png)).convert('RGB').resize((212,156))
    # Verify a prominent warm-toned object is visible on the green stage.
    rgb=im.get_flattened_data() if hasattr(im,'get_flattened_data') else im.getdata()
    assert sum(1 for r,g,b in rgb if r>113 and r>g*1.09 and r>b*1.4)>145,name
    return im
def different(im,other,tag):
    d=ImageStat.Stat(ImageChops.difference(im,other)).mean
    assert max(d)>1.35,(d,tag)

def play_objects(browser,url,soft):
    p,errors=doc(browser,url,soft)
    original=game(p)
    if not soft:
        click(p,'settings');click(p,'hd');click(p,'close')
    click(p,'gallery')
    host=p.locator('.show-canvas')
    assert host.get_attribute('data-renderer')==('canvas' if soft else 'webgl2')
    if not soft:p.context.set_offline(True)
    def operate(i):
        p.locator(f'[data-ex="{i}"]').click()
    def count(name):
        return p.evaluate('t=>cues.filter(v=>Math.abs(v.offset-t)<.0001&&!v.loop&&v.power>.0001).length',CUTS[name][0])
    def select(n):
        click(p,'exhibit',n)
        assert ctl(p,'exhibit',n).get_attribute('aria-pressed')=='true'
        assert p.locator('canvas').count()==1
    def wait(name,n):
        p.wait_for_function('([t,n])=>cues.filter(x=>Math.abs(x.offset-t)<.0001&&!x.loop&&x.power>.0001).length>n',arg=[CUTS[name][0],n])
    p.wait_for_function("cues.some(c=>c.loop&&c.power>0)")
    assert '黄鹤楼' in p.locator('#spoken').inner_text()
    p.wait_for_function("dubEvents.some(c=>c.id==='tower'&&c.power>.008)")
    first=screen(p,'museum-tower')
    count0=count('bells')
    operate(0);wait('bells',count0);p.wait_for_timeout(1040)
    assert '合拢' in p.locator('[data-ex="0"]').inner_text()
    second=screen(p,'museum-open')
    different(first,second,'expand')
    operate(1);p.wait_for_timeout(615)
    different(second,screen(p,'museum-lit'),'lights')
    ctl(p,'exhibit',1).scroll_into_view_if_needed()
    select(1)
    first=screen(p,'museum-chimes')
    canvas=p.locator('canvas')
    rect=canvas.bounding_box()
    cx=rect['x']+rect['width']*.5;cy=rect['y']+rect['height']*.59
    if soft:p.touchscreen.tap(cx,cy)
    else:p.mouse.click(cx,cy)
    wait('bell',0)
    picked=p.locator('.stage-hint').inner_text().split('号')[0].strip()
    assert picked.isdigit() and 1<=int(picked)<=12,picked
    operate(1);wait('bell',1)
    assert '侧鼓' in p.locator('.stage-hint').inner_text()
    assert p.locator('.stage-hint').inner_text().startswith(picked+' 号')
    rates=p.evaluate("t=>cues.filter(x=>Math.abs(x.offset-t)<.0001).map(c=>c.rate)",CUTS['bell'][0])
    assert abs(rates[1]/rates[0]-1.2)<.002,rates
    operate(2);wait('bell',3)
    p.mouse.move(cx,cy);p.mouse.down();p.mouse.move(cx+70,cy+16,steps=4);p.mouse.up()
    p.wait_for_timeout(360)
    different(first,screen(p),'rotate')
    operate('home');operate('closer');p.wait_for_timeout(200)
    different(first,screen(p),'zoom')
    operate('spin')
    assert p.locator('[data-ex=spin]').get_attribute('aria-pressed')=='true'
    operate('home')
    assert p.locator('[data-ex=spin]').get_attribute('aria-pressed')=='false'
    select(2)
    initial=screen(p,'museum-lacquer')
    n=count('wood');operate(0);wait('wood',n);p.wait_for_timeout(1040)
    different(initial,screen(p,'museum-lid'),'lid')
    operate(1)
    assert '云气纹' in p.locator('.stage-hint').inner_text()
    select(3);initial=screen(p,'museum-sword')
    n=count('steel');operate(0);wait('steel',n);p.wait_for_timeout(1000)
    different(initial,screen(p,'museum-sheathed'),'sheath')
    operate(0);operate(1)
    assert '绿松石' in p.locator('.stage-hint').inner_text()
    operate(2);p.wait_for_timeout(1110)
    different(initial,screen(p,'museum-hilt'),'pommel')
    select(4);screen(p,'museum-boat')
    n=count('drum');operate(0);wait('drum',n);wait('water',0)
    operate(2);operate(1);wait('drum',n+2)
    assert '停止' in p.locator('[data-ex="1"]').inner_text()
    click(p,'start-study','boat')
    assert p.locator('canvas').count()==0
    before=count('drum');p.wait_for_timeout(1100);assert count('drum')==before
    assert '秭归龙舟' in p.locator('#dlg-title').inner_text()
    assert '展品观察题' in p.locator('.study-category').inner_text()
    assert '龙舟前头敲鼓的' in p.locator('.question').inner_text()
    assert '给桨手统一节奏' in p.locator('.choices').inner_text()
    click(p,'back');assert '秭归龙舟' in p.locator('.exhibit-info h3').inner_text()
    click(p,'close')
    assert original==game(p)
    assert not errors,errors
    p.close()
    print('All five interactive models, gestures, lighting, sampled notes, stroke sounds and cleanup OK', 'CPU' if soft else 'WebGL',flush=True)

def learning_and_sound(browser,url):
    p,errors=doc(browser,url,soft=True)
    original=game(p)
    click(p,'speech')
    assert '武汉' in p.locator('[data-voice-state]').inner_text()
    # Fake Mandarin, Wuhan-labelled and remote readers are all ignored.
    assert not p.locator('#device-reader,[data-action=local]').count()
    assert ctl(p,'dub').get_attribute('aria-checked')=='true'
    click(p,'dub');click(p,'audition','welcome')
    assert '来咧' in p.locator('#spoken').inner_text() and p.evaluate('readings.length')==0
    click(p,'dub');click(p,'volume',0.37);click(p,'audition','welcome')
    p.wait_for_function("dubEvents.at(-1)?.id==='welcome'")
    click(p,'audition','welcome')
    assert p.evaluate("dubEvents.at(-1).aborted")
    click(p,'muted')
    click(p,'audition','miss')
    assert p.evaluate('dubEvents.length')==1
    click(p,'muted')
    click(p,'back')
    assert prefs(p)['readQuiz'] and prefs(p)['local'] and prefs(p)['volume']==.37
    for i in [1,2,3,0]:
        click(p,'scenes');click(p,'scene',i)
        p.wait_for_function('t=>cues.filter(c=>c.loop).at(-1)?.offset===t',arg=AMBIENCE[i][0])
    assert game(p)==original
    click(p,'school')
    assert p.locator('.theme-grid button').count()==8
    assert ctl(p,'start-study','review').is_disabled()
    click(p,'start-study','voiced')
    for i in range(5):
        title=p.locator('.question').inner_text()
        assert title and p.locator('.study-category').count()==1
        options=p.locator('.answer-option strong').all_inner_texts()
        assert len(set(options))==3
        p.wait_for_function("dubEvents.at(-1)?.id.startsWith('c') && dubEvents.at(-1).offset===0")
        source=p.evaluate("dubEvents.at(-1).id")
        assert ctl(p,'listen').get_attribute('aria-pressed')=='true'
        click(p,'listen')
        assert ctl(p,'listen').get_attribute('aria-pressed')=='false'
        before=p.evaluate('dubEvents.length')
        click(p,'listen')
        p.wait_for_function("n=>dubEvents.length>n",arg=before)
        assert p.evaluate("dubEvents.at(-1).id")==source
        before=p.evaluate('dubEvents.length')
        click(p,'answer-study',i%3)
        assert p.locator('.explain').count()==1
        assert p.locator('.answer-option.hit').count()==1
        assert p.locator('.answer-option:disabled').count()==3
        p.wait_for_function("n=>dubEvents.length>n",arg=before)
        fact=p.evaluate("dubEvents.at(-1)")
        assert fact['offset']>0 and fact['id']==source
        assert ctl(p,'listen').get_attribute('aria-pressed')=='true'
        assert p.locator('.explain p').inner_text()
        click(p,'listen')
        assert p.evaluate('readings.length')==0
        click(p,'next-study')
    assert p.locator('.study-summary>div').count()==5
    assert game(p)==original
    click(p,'close')
    book=p.evaluate('JSON.parse(localStorage["jingchu.learning.1"])')
    assert sum(1 for n in book if n)==5
    p.reload();click(p,'school')
    assert int(p.locator('.study-title button strong').inner_text())==sum(1 for k in book if k==-1)
    click(p,'close')
    click(p,'speech');click(p,'guide')
    assert not prefs(p)['guide'] and not prefs(p)['readQuiz']
    click(p,'guide');click(p,'back')
    click(p,'plot',1);click(p,'target',1)
    p.wait_for_function("dubEvents.at(-1)?.id==='roll1'")
    click(p,'advance')
    p.locator('.kind-visit').wait_for()
    p.wait_for_function("dubEvents.at(-1)?.id==='stop0'")
    saved=game(p)
    assert saved['offer']['kind']=='visit'
    assert p.locator('p.question').inner_text()
    assert p.locator('[data-action=listen],[data-action=voicebook]').count()>=1
    click(p,'gallery',0)
    p.wait_for_function("dubEvents.at(-1)?.id==='tower'")
    assert '黄鹤楼' in p.locator('#spoken').inner_text()
    click(p,'back');assert game(p)==saved
    p.reload();assert game(p)==saved
    pos=saved['offer']['order'].index(0)
    click(p,'choose',pos)
    after=game(p)
    assert after['offer']['kind']=='story' and after['players'][0]['cash']==5080
    assert p.evaluate('readings.length')==0
    p.reload()
    assert game(p)==after
    click(p,'choose','ok');click(p,'choose','buy')
    assert game(p)['players'][0]['cash']==4680
    assert not errors,errors
    p.close()
    print('Recorded-only speech, mute, replay, questions and facts, offline progress, local question, save and reward OK',flush=True)

def no_device(browser,url):
    p,errors=doc(browser,url,soft=True,reader=False)
    p.evaluate("Object.defineProperty(window,'speechSynthesis',{value:null,configurable:true})")
    click(p,'speech');click(p,'audition','welcome')
    assert '来咧' in p.locator('#spoken').inner_text()
    click(p,'dub');click(p,'back');click(p,'school');click(p,'start-study',5)
    assert not ctl(p,'listen').count()
    assert p.locator('p.question').inner_text() and ctl(p,'voicebook').is_visible()
    click(p,'answer-study',1)
    assert p.locator('.explain').count()==1
    click(p,'close')
    assert not errors,errors
    p.close()
    print('Playable with no voice installed, caption fallback OK',flush=True)

def sound_questions(browser,url):
    p,errors=doc(browser,url,soft=True)
    p.set_viewport_size(dict(width=390,height=844))
    original=game(p)
    def screenshot(tag):
        if os.getenv('JINGCHU_SHOTS'):
            dest=Path(os.environ['JINGCHU_SHOTS'])
            dest.mkdir(exist_ok=True,parents=True)
            p.wait_for_timeout(250)
            p.screenshot(path=dest/(tag+'.png'))
    click(p,'school')
    assert p.locator('.hearing-entry[data-value="8"]').inner_text().endswith('0/10')
    screenshot('school')
    click(p,'start-study',8)
    seen=set()
    for group in range(2):
        for item in range(5):
            clue=ctl(p,'clue')
            q=int(clue.get_attribute('data-value'))
            assert 240<=q<250 and q not in seen,q
            seen.add(q)
            p.evaluate('window.cues=[]')
            clue.click()
            # The question itself is now a separate MP3. An in-flight
            # decode may have started after the counter was reset. Select
            # only sources whose exact interval belongs to the sound bank.
            clips=list(CUTS.values())
            samples='cues.filter(s=>!s.loop&&cuts.some(c=>s.offset===c[0]&&s.length===c[1]))'
            p.wait_for_function('cuts=>'+samples+'.some(s=>s.power>0)',arg=clips)
            assert clue.get_attribute('aria-pressed')=='true'
            audible=p.evaluate('cuts=>'+samples,clips)
            assert p.evaluate('dubEvents.every(e=>e.until||e.aborted)')
            assert all(s['power']>0 for s in audible)
            if q==241:assert len(audible)==2 and abs(audible[1]['rate']/audible[0]['rate']-1.2)<.003
            if q==242:assert len(audible)==4
            if q==249:assert len(audible)==2
            if not item:screenshot('listen-'+str(group))
            clue.click()
            assert clue.get_attribute('aria-pressed')=='false'
            click(p,'text-clue')
            assert p.locator('.clue-copy').is_visible()
            click(p,'answer-study',0)
            assert p.locator('.explain').is_visible()
            click(p,'next-study')
        if not group:click(p,'again',8)
    assert len(seen)==10
    click(p,'close');assert game(p)==original
    click(p,'muted')
    click(p,'school');click(p,'start-study',8)
    assert p.locator('.clue-copy').is_visible()
    assert ctl(p,'clue').is_disabled()
    click(p,'close')
    # The audio questions can also appear in a saved visit or at a food stall.
    for at,kind,q in [(1,'visit',248),(11,'quiz',240)]:
        saved=json.loads(json.dumps(original));saved['players'][0]['pos']=at
        saved.update(phase='choose',offer=dict(kind=kind,q=q,order=[2,0,1]))
        if kind=='visit':saved.update(tourSeen=[q])
        p.evaluate("([k,s])=>localStorage.setItem(k,JSON.stringify(s))",[DATA_KEY,saved])
        p.reload();p.locator('.kind-'+kind).wait_for()
        for w,h in [(320,568),(568,320),(1366,768)]:
            p.set_viewport_size(dict(width=w,height=h))
            assert p.locator('.dialog-body').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
            assert p.locator('.clue-copy').is_visible()
            screenshot('silent-'+kind+'-'+str(w))
        click(p,'choose',1)
        assert game(p)['offer']['right']
    assert not errors,errors
    p.close()
    print('All ten listening challenges, decoded sources and silent equivalents OK',flush=True)


def board_sounds(browser,url):
    p,errors=doc(browser,url,soft=True)
    original=game(p)
    p.goto(url+'?v=6.0#listen')
    assert p.locator('.trip-counter').is_visible()
    assert p.evaluate('cues.length')==0
    button=p.locator('[data-trip=toggle]')
    assert button.inner_text()=='开始听游'
    button.click()
    p.wait_for_function('cues.some(c=>!c.loop&&c.power>0)')
    click(p,'close')
    assert original==game(p)
    places=p.locator('.cell.place').evaluate_all('els=>els.map(e=>Number(e.dataset.value))')
    assert len(places)==32
    p.context.set_offline(True)
    direct=tours=0
    for n,i in enumerate(places):
        w,h=[(320,568),(390,844),(568,320),(1366,768)][n%4]
        p.set_viewport_size(dict(width=w,height=h))
        click(p,'plot',i)
        assert p.locator('.dialog-body').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
        p.evaluate('cues=[]')
        if ctl(p,'spot-sound').count():
            direct+=1
            click(p,'spot-sound')
            p.wait_for_function('cues.some(c=>!c.loop&&c.power>0)')
            assert ctl(p,'spot-sound').get_attribute('aria-pressed')=='true'
            click(p,'spot-sound')
            assert ctl(p,'spot-sound').get_attribute('aria-pressed')=='false'
        else:
            tours+=1
            idx=int(ctl(p,'soundtrip').get_attribute('data-value'))
            click(p,'soundtrip')
            p.wait_for_function('cues.some(c=>!c.loop&&c.power>0)')
            assert p.locator('[data-trip="'+str(idx)+'"]').get_attribute('aria-pressed')=='true'
        click(p,'close')
    assert (direct,tours)==(23,9)
    assert game(p)==original and not errors,errors
    p.close()
    print('Direct listening link starts silent, all 32 location previews play offline without changing the game',flush=True)

def sound_tour(browser,url):
    p,errors=doc(browser,url,soft=True)
    original=game(p)
    click(p,'speech')
    click(p,'soundtrip')
    p.context.set_offline(True)
    def trip(key):return p.locator('[data-trip="'+str(key)+'"]')
    def capture(tag):
        if os.getenv('JINGCHU_SHOTS'):
            dest=Path(os.environ['JINGCHU_SHOTS'])
            dest.mkdir(exist_ok=True,parents=True)
            p.wait_for_timeout(260)
            p.locator('dialog[open]').screenshot(path=dest/('sound-'+str(tag)+'.png'))
    for i,(card,sound) in enumerate([(247,'oil'),(248,'bells'),(243,'qin'),(246,'opera'),
                                    (245,'tea'),(249,'wood'),(242,'drum'),(244,'loom'),(241,'bell')]):
        if i:trip(i).click()
        p.wait_for_function('t=>cues.some(c=>c.offset===t&&c.power>0)',arg=CUTS[sound][0])
        assert trip(i).get_attribute('aria-pressed')=='true'
        p.wait_for_function("k=>dubEvents.at(-1)?.id===k",arg='trip'+str(i))
        assert p.locator('.trip-text b').inner_text().strip('“”') and p.evaluate('readings.length')==0
        if i in [0,6,8]:capture(i)
        if i==4:
            for w,h in [(568,320),(320,568),(1366,768),(390,844)]:
                p.set_viewport_size(dict(width=w,height=h))
                assert p.locator('.dialog-body').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
                capture(w)
        click(p,'start-study',8)
        assert ctl(p,'clue').get_attribute('data-value')==str(card)
        assert '刚才的声音' in p.locator('.study-category').inner_text()
        click(p,'back')
        assert trip(i).get_attribute('aria-pressed')=='true'
        assert trip('toggle').get_attribute('aria-pressed')=='false'
    trip('next').click()
    assert trip(0).get_attribute('aria-pressed')=='true'
    trip('prev').click();trip('toggle').click()
    assert trip('toggle').get_attribute('aria-pressed')=='false'
    trip('toggle').click()
    assert trip('toggle').get_attribute('aria-pressed')=='true'
    click(p,'gallery',1)
    assert '曾侯乙' in p.locator('.exhibit-info h3').inner_text()
    click(p,'back');click(p,'close')
    assert game(p)==original and not errors,errors
    p.close()
    print('Nine-stop sound trip, narration text, scene-specific recordings, pause, exhibit and linked quizzes OK',flush=True)

if __name__=='__main__':
    executable=os.getenv('CHROMIUM_PATH') or shutil.which('chromium') or shutil.which('google-chrome')
    with local_server() as url, sync_playwright() as runner:
        browser=runner.chromium.launch(executable_path=executable,headless=True,
             args=['--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
        try:
            learning_and_sound(browser,url)
            no_device(browser,url)
            sound_questions(browser,url)
            sound_tour(browser,url)
            board_sounds(browser,url)
            for soft in [True,False]:
                play_objects(browser,url,soft)
        finally:
            browser.close()
