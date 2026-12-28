"""End-to-end checks for the expanded route, artwork, festival play and old matches."""
from copy import deepcopy
import os
from pathlib import Path

def culture(browser,url,key):
    p=browser.new_page(viewport={'width':390,'height':844})
    p.set_default_timeout(6500)
    # The single-file build carries its entire audio archive on every reload.
    p.set_default_navigation_timeout(40000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    legacy=os.environ.get('JINGCHU_LEGACY')
    def state():
        return p.evaluate('k=>JSON.parse(localStorage[k])',key)
    def load(s):
        p.evaluate('([k,v])=>localStorage[k]=JSON.stringify(v)',[key,s])
        p.reload()
    def control(action,v=None):
        sel=f'button[data-action="{action}"]'+('' if v is None else f'[data-value="{v}"]')
        return p.locator(('dialog[open] ' if p.locator('dialog[open]').count() else '')+sel).first
    def click(action,v=None):
        control(action,v).click()
    def check_fit():
        problems=p.locator('dialog[open] .dialog-body').evaluate('''body=>{
          const r=body.getBoundingClientRect();
          const out=[...body.querySelectorAll("button")].filter(e=>{
            const b=e.getBoundingClientRect();
            return b.width && (b.left<r.left-1 || b.right>r.right+1 || e.scrollWidth>e.clientWidth+3);
          }).map(e=>e.getAttribute('data-action')+' '+e.textContent);
          if(body.scrollWidth>body.clientWidth+2)out.push([body.clientWidth,body.scrollWidth]);
          return out;
        }''')
        assert not problems,(p.viewport_size,problems)
    def snap(name):
        if os.getenv('JINGCHU_SHOTS'):
            folder=Path(os.environ['JINGCHU_SHOTS'])
            folder.mkdir(parents=True,exist_ok=True)
            p.screenshot(path=folder/(name+'.png'))
    p.goto(url)
    clean=state()
    assert clean['limit']==50 and len(clean['land'])==44
    # Create a real old save if the previous standalone file is available.
    # Otherwise the same public v2 schema is used without the old executable.
    if legacy:
        p.route(url,lambda route:route.fulfill(path=Path(legacy),content_type='text/html; charset=utf-8'))
        p.reload()
        old=p.evaluate("JSON.parse(localStorage['jingchu.save.2'])")
        assert old['version']==2
        p.unroute(url)
    else:
        old=deepcopy(clean)
        old['version']=2
        old['land']=[None]*28
        del old['stamp']
        for q in old['players']:del q['stamps']
    old['players'][0]['pos']=17
    old['players'][0]['cash']=1900
    old['land'][20]={'owner':0,'level':2}
    old.update(limit=20,round=6)
    p.evaluate("""([k,s])=>{
      localStorage.removeItem(k);
      localStorage['jingchu.save.2']=JSON.stringify(s);
      localStorage['jingchu.settings']=JSON.stringify({world:false,speed:4,skipBots:true,reduce:true});
    }""",[key,old])
    p.reload()
    before=state()
    assert before['version']==3 and len(before['land'])==44
    assert before['land'][32]=={'owner':0,'level':2}
    assert before['players'][0]['cash']==1900 and before['players'][0]['pos']==28
    assert p.locator('.cell.active .spot-name').inner_text()=='武当山'
    assert p.evaluate("JSON.parse(localStorage['jingchu.save.2'])")==old
    assert p.locator('#scenery').get_attribute('data-scene')=='2'
    click('item',0);click('target',1)
    click('settings');click('extend',100)
    assert state()['limit']==100
    click('close')
    assert state()['phase']=='dice' and state()['dice']==[1]
    assert p.locator('.destination').get_attribute('data-value')=='29'
    p.reload()
    assert state()['dice']==[1] and state()['steps']==1
    click('advance')
    p.locator('.kind-festival').wait_for()
    assert state()['players'][0]['stamps']==[13]
    assert state()['players'][0]['cash']==1960
    click('demo')
    p.locator('.music-key.sounding').first.wait_for()
    click('note',state()['offer']['sequence'][0])
    assert state()['offer']['cursor']==1
    p.reload()
    assert state()['offer']['cursor']==1 and state()['players'][0]['cash']==1960
    for note in state()['offer']['sequence'][1:]: click('note',note)
    control('roll').wait_for()
    assert state()['players'][0]['cash']>=2280
    assert any('演出圆满' in e['text'] for e in state()['logs'])
    assert p.locator('#map-tools [data-action=album] b').inner_text()=='1/16'
    click('album')
    assert p.locator('.print.lit').count()==1
    click('close')
    print('Old board -> expanded route -> 100 rounds -> queued die -> festival save/resume OK',flush=True)
    load(clean)
    for i in (1,2,3,0):
        click('scenes');click('scene',i)
        assert p.locator('#scenery').get_attribute('data-scene')==str(i)
        snap(f'scene-{i}')
    click('scenes');click('scene','auto')
    assert state()==clean
    for i,(w,h) in enumerate([(320,568),(568,320),(390,844),(1280,800)]):
        p.set_viewport_size(dict(width=w,height=h))
        click('album')
        assert p.locator('.print').count()==16
        check_fit()
        click('entry',12+i);check_fit();click('practice',12+i);check_fit()
        assert p.locator('.music-key').count()==(5 if i==2 else 3)
        labels=p.locator('.phrase span').all_inner_texts()
        for letter in labels:
            p.locator('.music-key').get_by_text(letter,exact=True).click()
        assert '四拍全对' in p.locator('.music-header').inner_text()
        click('repeat',12+i)
        assert p.locator('.phrase .sung').count()==0
        click('close')
        assert state()==clean
    for pos,art,scene in [(18,12,1),(23,15,2),(29,13,2),(37,14,3)]:
        s=deepcopy(clean)
        s['players'][0]['pos']=pos-1
        s['players'][0]['name']='荆楚旅人伙伴'
        s['players'][1]['bot']=False
        s.update(phase='ready',limit=100,round=100)
        p.set_viewport_size(dict(width=320,height=568))
        load(s)
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        click('item',0);click('target',1);click('advance')
        p.locator('.kind-festival').wait_for()
        assert state()['stamp']['id']==art
        assert p.locator('#scenery').get_attribute('data-scene')==str(scene)
        check_fit();snap(f'festival-{pos}')
        p.set_viewport_size(dict(width=568,height=320))
        check_fit();snap(f'festival-wide-{pos}')
        click('choose','skip')
        control('roll').wait_for()
        assert state()['players'][0]['cash']==5140
    click('setup');click('size',28);click('length',80);click('launch')
    assert state()['limit']==80 and len(state()['land'])==28
    assert p.locator('.cell').count()==28
    click('album');click('entry',0)
    assert p.locator('dialog [data-action=plot]').count()==0
    click('close')
    click('setup');click('size',44);click('length',100);click('launch')
    assert len(state()['land'])==44 and state()['limit']==100
    assert not errors,errors
    p.close()
    print('Scenes, all four practice modes, album, stamp awards, mobile play and map switching OK',flush=True)

