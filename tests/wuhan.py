"""End-to-end checks of embedded Wuhan speech without installed system voices."""
import json
import os
import shutil
import subprocess
from pathlib import Path
from museum import game, ctl, click, local_server, sync_playwright, FALLBACK
from spoken import spy

ROOT=Path(__file__).resolve().parents[1]
EXPORT="""
import {cueGroups} from './src/guide.js';
import {QUIZ} from './src/data.js';
console.log(JSON.stringify([cueGroups.map(([,list])=>list.map(c=>[c.id,c.text])),QUIZ]))
"""
GROUPS,QUIZ=json.loads(subprocess.check_output(['node','--input-type=module','-e',EXPORT],cwd=ROOT))

def latest(p,name):
    p.wait_for_function("k=>dubEvents.at(-1)?.id===k",arg=name)
    event=p.evaluate('dubEvents.at(-1)')
    assert .008<event['power']<.043 and .15<event['peak']<1,event
    return event

def install(browser,url):
    p=browser.new_page(viewport={'width':390,'height':844},has_touch=True)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('request',lambda r:errors.append('Unexpected request') if not r.url.startswith((url,'data:','blob:')) else None)
    p.add_init_script("if(!localStorage['jingchu.settings'])localStorage['jingchu.settings']=JSON.stringify({world:false,voices:'guide'})")
    p.add_init_script(FALLBACK)
    p.add_init_script(spy())
    p.add_init_script("Object.defineProperty(window,'speechSynthesis',{value:null,configurable:true})")
    p.set_default_timeout(6500)
    p.goto(url+'#listen')
    p.context.set_offline(True)
    return p,errors

def all_lines(browser,url):
    p,errors=install(browser,url)
    unchanged=game(p)
    click(p,'back')
    click(p,'sound')
    click(p,'ambient')
    click(p,'voicebook')
    p.locator('[data-phase=idle]').wait_for()
    for num,group in enumerate(GROUPS):
        p.locator('[data-voice=tab][data-n="'+str(num)+'"]').click()
        p.set_viewport_size(dict(zip(('width','height'),[(390,844),(568,320),(320,568),(720,1280),(360,690),(1366,768)][num])))
        for index,(key,text) in enumerate(group):
            p.locator('[data-line]').select_option(str(index))
            assert text in p.locator('.cue-script').inner_text()
            assert p.locator('.dialog-body').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
            p.locator('[data-voice=sample]').click()
            e=latest(p,key)
            assert .36<e['duration']<18 and e['offset']==0,e
        print('Decoded and matched',len(group),'offline clips in group',num,flush=True)
    click(p,'close')
    assert len(p.evaluate('dubEvents'))==sum(map(len,GROUPS))==107
    assert p.evaluate('peakSpeakers')==1 and not errors and unchanged==game(p),errors
    p.close()

def replay(browser,url):
    p,errors=install(browser,url)
    original=game(p)
    def trip(v):p.locator('[data-trip="'+str(v)+'"]').click()
    assert p.evaluate('dubEvents.length===0')
    trip('toggle');latest(p,'trip0')
    p.wait_for_selector('.trip-text .current')
    p.wait_for_timeout(540)
    trip('toggle')
    assert '继续听游' in p.locator('[data-trip=toggle]').inner_text()
    trip('toggle')
    p.wait_for_function('dubEvents.length===2')
    assert .3<latest(p,'trip0')['offset']<4
    for i in range(9):
        trip(i)
        p.wait_for_function('n=>dubEvents.length===n',arg=i+3)
        e=latest(p,'trip'+str(i))
        assert e['offset']==0
        p.wait_for_selector('.trip-text .current')
        assert p.locator('.trip-text b').inner_text()=='“'+GROUPS[4][i][1]+'”'
    click(p,'gallery',1);latest(p,'chime')
    for i,(key,text) in enumerate(GROUPS[3]):
        click(p,'exhibit',i)
        latest(p,key)
        assert text in p.locator('#spoken').inner_text()
        assert ctl(p,'listen').get_attribute('aria-pressed')=='true'
    click(p,'close')
    click(p,'plot',1);assert ctl(p,'listen').inner_text()=='听报站'
    click(p,'listen');latest(p,'stop0')
    click(p,'close')
    click(p,'speech');click(p,'start-study',7)
    for _ in range(5):
        phrase=ctl(p,'phrase')
        index=int(phrase.get_attribute('data-value'))
        event='phrase'+str(index)
        latest(p,event)
        assert p.locator('.question').inner_text()==QUIZ[index][0]
        assert not p.locator('.meaning').count()
        click(p,'phrase');assert phrase.get_attribute('aria-pressed')=='false'
        count=p.evaluate('dubEvents.length')
        click(p,'phrase');p.wait_for_function('n=>dubEvents.length>n',arg=count)
        latest(p,event)
        slot=p.locator('.answer-option strong').all_inner_texts().index(QUIZ[index][1])
        click(p,'answer-study',slot)
        p.wait_for_function("()=>dubEvents.at(-1).id.startsWith('good')")
        assert '普通话' in p.locator('.meaning').inner_text()
        click(p,'next-study')
    latest(p,'cheer')
    click(p,'close')
    assert game(p)==original and p.evaluate('peakSpeakers')==1 and not errors,errors
    p.close()
    print('Real resume offsets, 9 timed stories, 5 gallery narrations, place fallback and phrase quiz OK',flush=True)


def interruption(browser,url):
    p,errors=install(browser,url)
    click(p,'back')
    p.evaluate('window.delayed=490')
    click(p,'audition','welcome')
    click(p,'audition','welcome')
    p.wait_for_timeout(620)
    assert p.evaluate('dubEvents.length===0')
    click(p,'audition','good')
    click(p,'muted')
    p.wait_for_timeout(620)
    click(p,'audition','miss')
    assert p.evaluate('dubEvents.length===0')
    click(p,'muted')
    p.evaluate('window.delayed=0')
    click(p,'audition','welcome');latest(p,'welcome')
    click(p,'local','false');click(p,'audition','welcome')
    assert '欢迎' in p.locator('#spoken').inner_text() and p.evaluate('dubEvents.length')==1
    click(p,'local','true');click(p,'guide')
    click(p,'close')
    click(p,'gallery')
    p.wait_for_timeout(220)
    assert p.evaluate('dubEvents.length')==1
    click(p,'listen');latest(p,'tower')
    click(p,'close')
    click(p,'speech');click(p,'guide')
    p.evaluate('window.failSpeech=true')
    click(p,'audition','miss')
    p.wait_for_function("()=>document.querySelector('[data-value=miss]').getAttribute('aria-pressed')==='false'")
    assert dict(GROUPS[0])['miss'] in p.locator('#spoken').inner_text()
    p.evaluate('window.failSpeech=false')
    click(p,'audition','miss');latest(p,'miss')
    assert not errors and p.evaluate('peakSpeakers')==1,errors
    p.close()
    print('No late playback after stop, mute or reader change. Manual speech, failure fallback and recovery OK',flush=True)

def fast_roll(browser,url):
    p,errors=install(browser,url)
    click(p,'close')
    click(p,'settings');click(p,'speed',4);click(p,'reduce');click(p,'autoMove');click(p,'close')
    click(p,'plot',1);click(p,'target',1)
    latest(p,'roll1')
    p.wait_for_selector('.kind-visit')
    arrival=latest(p,'stop0')
    first=p.evaluate('dubEvents[0]')
    assert not first.get('aborted') and arrival['t']-first['t']>=first['duration']-.025,(first,arrival)
    assert game(p)['players'][0]['pos']==1
    assert not errors and p.evaluate('peakSpeakers')==1,errors
    p.close()
    print('4x auto-move: the one-step roll finishes before the arrival cue',flush=True)

if __name__=='__main__':
    executable=os.getenv('CHROMIUM_PATH') or shutil.which('chromium') or shutil.which('google-chrome')
    with local_server() as url,sync_playwright() as runner:
        browser=runner.chromium.launch(executable_path=executable,headless=True)
        try:
            for check in [replay,interruption,fast_roll,all_lines]:check(browser,url)
        finally:browser.close()
