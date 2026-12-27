"""Exercise the optional, fully local Wuhan oral history listening room.
Build with npm run build:study, or set NO_ORAL_PACK=1 for the ordinary edition.
"""
import base64
import json
import os
from pathlib import Path
import shutil
from museum import click,doc,game,local_server,sync_playwright

ROOT=Path(__file__).resolve().parents[1]
FOLDER=ROOT/'study'/'phonemica'
INIT="""
window.sounds=[];
const actualPlay=HTMLMediaElement.prototype.play;
HTMLMediaElement.prototype.play=function(){
  sounds.push(this);
  if(window.failNative)return Promise.reject(Error('Test load failure'));
  return actualPlay.call(this);
};
"""
def seeded(b,url):
    p,errors=doc(b,url,soft=True)
    start=game(p)
    p.add_init_script(INIT)
    p.goto(url+'?v=6.0#voices')
    p.set_default_timeout(12000)
    p.context.set_offline(True)
    return p,errors,start

def reference_links(b,url):
    p,errors,before=seeded(b,url)
    assert p.locator('script#phonemica').count()==0
    assert p.locator('.oral-history[open] a').count()==2
    for el in p.locator('.oral-history a').all():
        assert el.get_attribute('href').startswith('https://phonemica.net/x/')
        assert el.get_attribute('target')=='_blank' and 'noreferrer' in el.get_attribute('rel')
    assert not p.evaluate('sounds.length||dubEvents.length')
    click(p,'audition','welcome')
    p.wait_for_function("dubEvents.at(-1)?.id==='welcome'")
    assert not errors and game(p)==before
    p.close()
    print('Original edition has only source links, no bundled archival recordings or remote requests',flush=True)

def study(b,url):
    p,errors,before=seeded(b,url)
    assert p.locator('.type-oral').is_visible()
    assert not p.evaluate('sounds.length||dubEvents.length')
    pack=p.evaluate("JSON.parse(document.querySelector('#phonemica').textContent)")
    cards=json.loads((FOLDER/'cards.json').read_text())
    assert len(cards)==len(pack)==6
    for card,row in zip(cards,pack):
        assert all(row[k]==v for k,v in card.items())
        assert row['audio'].startswith('data:audio/mpeg;base64,')
        assert base64.b64decode(row['audio'].split(',')[1])==(FOLDER/(card['id']+'.mp3')).read_bytes()
        assert len(row['starts'])==len(row['caption'][1])-1
        assert row['starts'][0]==row['focus'][0] and row['starts'][-1]<row['focus'][1]
        assert sorted(set(row['starts']))==row['starts']
        assert len(row['pitch'])==100 and sum(x is not None and 0<x<=100 for x in row['pitch'])>40
    def ctl(k):return p.locator(f'[data-oral="{k}"]')
    def track(i):p.locator(f'[data-track="{i}"]').click()
    def tap(k):ctl(k).click()
    def layout():
        assert p.locator('.dialog-body').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
        assert p.locator('.oral-controls').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    def stopped():
        p.wait_for_function("sounds.every(x=>x.paused)")
    for i,(w,h) in enumerate([(1340,855),(320,568),(568,320),(390,844),(667,375),(375,690)]):
        p.set_viewport_size(dict(width=w,height=h))
        c=pack[i]
        track(i)
        stopped()
        assert not p.locator('.oral-caption').is_visible()
        assert c['question']==p.locator('.oral-quiz h3').inner_text()
        layout()
        tap('full')
        p.wait_for_function("sounds.at(-1).currentTime>.13 && !sounds.at(-1).paused")
        current=p.evaluate('()=>{const e=sounds.at(-1);return [e.volume,e.duration,e.playbackRate,e.preservesPitch]}')
        assert abs(current[0]-.72)<.002 and abs(current[1]-c['seconds'])<.09 and current[2:]==[1,True],current
        if not i:
            tap('full')
            stopped()
            offset=p.evaluate('sounds.at(-1).currentTime')
            assert offset>.1
            tap('full')
            p.wait_for_function('t=>sounds.at(-1).currentTime>t',arg=offset+.06)
        tap('focus')
        p.wait_for_function("sounds.at(-1).playbackRate===.8&&sounds.at(-1).preservesPitch")
        p.wait_for_selector('.pitch-letters .now',state='visible')
        assert p.locator('.pitch-coach').is_visible()
        assert ''.join(p.locator('.pitch-letters span').all_text_contents())==c['caption'][1][:-1]
        begin,end=c['focus']
        assert p.evaluate('sounds.at(-1).currentTime')>=begin-.02
        assert p.evaluate("sounds.slice(0,-1).every(s=>s.paused)")
        stopped()
        until=p.evaluate('sounds.at(-1).currentTime')
        assert abs(until-end)<.23,(i,until,end)
        tap('caption')
        assert p.locator('.oral-caption').inner_text()=='“'+''.join(c['caption'])+'”'
        assert p.locator('.oral-info a').first.get_attribute('href').startswith('https://phonemica.net/x/')
        assert 'CC BY-NC-SA 4.0' in p.locator('.oral-info summary').inner_text()
        layout();tap('caption')
        pick=(c['answer']+int(i==1))%3
        p.locator(f'[data-pick="{pick}"]').click()
        layout()
        assert c['options'][c['answer']]==p.locator('.oral-options .right').inner_text()
        assert p.locator('[data-pick]:disabled').count()==3
        assert p.locator('.oral-note').inner_text().endswith(c['note'])
        tap('compare')
        p.wait_for_function("k=>dubEvents.at(-1)?.id===k&&!dubEvents.at(-1)?.aborted",arg=['phrase2','stop2','phrase225','phrase33','phrase33','phrase231'][i])
        assert p.evaluate("sounds.every(s=>s.paused)")
        tap('full')
        assert p.evaluate("dubEvents.at(-1)?.aborted")
        if i<5:tap('next')
        print('Verified original and 0.8x playback, measured tone trace and quiz',i+1,flush=True)
    assert '5 / 6' in p.locator('.oral-score').inner_text()
    tap('again')
    assert not p.locator('[data-pick]:disabled').count()
    p.evaluate('window.failNative=true')
    tap('full')
    p.locator('.oral-notice').wait_for()
    assert p.locator('.oral-caption').is_visible()
    p.evaluate('window.failNative=false')
    tap('full')
    p.wait_for_function('sounds.at(-1).currentTime>.15')
    n=p.evaluate("dubEvents.length")
    p.evaluate("location.hash='listen'")
    p.locator('[data-trip=toggle]').wait_for()
    stopped()
    assert p.evaluate('dubEvents.length')==n
    p.locator('[data-trip=toggle]').click()
    p.wait_for_function("dubEvents.at(-1)?.id==='trip0'")
    click(p,'oral')
    assert p.evaluate('dubEvents.at(-1)?.aborted')
    tap('focus')
    p.wait_for_selector('.pitch-letters .now')
    click(p,'back')
    stopped()
    assert p.locator('[data-trip=toggle]').get_attribute('aria-pressed')=='false'
    click(p,'back');click(p,'muted');click(p,'oral')
    assert p.locator('.oral-caption').is_visible() and not ctl('full').is_visible()
    count=p.evaluate('sounds.length')
    track(4)
    assert p.evaluate('sounds.length')==count
    click(p,'muted');tap('full')
    p.wait_for_function('!sounds.at(-1).paused')
    click(p,'close');stopped()
    click(p,'plot',3);click(p,'oral');tap('full');click(p,'back');stopped()
    assert p.locator('.type-plot').is_visible()
    click(p,'close');click(p,'school');click(p,'oral')
    assert game(p)==before and not errors,errors
    assert not p.evaluate("Object.keys(localStorage).some(k=>localStorage[k].includes('base64'))")
    p.close()
    print('Mute, source links, failure recovery, AI cancellation, deep links, study and game state OK',flush=True)

if __name__=='__main__':
    with local_server() as url,sync_playwright() as runner:
        browser=runner.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or shutil.which('chromium') or shutil.which('google-chrome'),headless=True)
        try:(reference_links if os.getenv('NO_ORAL_PACK') else study)(browser,url)
        finally:browser.close()
