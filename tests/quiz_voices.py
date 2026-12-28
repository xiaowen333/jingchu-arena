"""Check the actual HTML and service audio assets using unmodified game controls."""
import json,os,shutil
from playwright.sync_api import sync_playwright
from arena import page,service,capture
from browser import local_server
from voicebook import sample

def check_welcome(browser,url):
    # Pause during the longest introductory caption before checking the
    # actual hit targets. The welcome story may stay paused indefinitely.
    from city import MEDIA,action
    for mode in ('play','flat'):
        errors=[]
        p=page(browser,errors,568,320)
        p.add_init_script(MEDIA)
        p.goto(url+'#'+mode)
        for size in (28,44):
            action(p,'setup');action(p,'size',size);action(p,'launch')
            p.locator('.welcome-story.is-playing[data-narration=wuchang]').wait_for()
            p.wait_for_function("readers.length&&readers.at(-1).readyState>=2&&readers.at(-1).currentTime>0")
            p.evaluate("readers.at(-1).currentTime=4.4")
            strip=p.locator('.welcome-story')
            strip.locator('.story-inset p').filter(has_text='文化氛围').wait_for()
            strip.locator('[data-narrate=toggle]').click()
            assert '文化氛围' in strip.locator('.story-inset p').inner_text()
            for w,h in [(568,320),(667,375),(860,390),(1280,720),(390,844),(320,568),(820,1180),(1024,768)]:
                p.set_viewport_size(dict(width=w,height=h))
                p.wait_for_timeout(110)
                issue=strip.evaluate("""strip=>{
                  const blocked=[...document.querySelectorAll('#map-tools button,.city-fun button,.city-controls button,#turn button,.cell:not(.mapped)')].filter(el=>{
                    const r=el.getBoundingClientRect()
                    return r.width && r.height && strip.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
                  }).map(el=>el.dataset.action||el.dataset.world)
                  if(strip.scrollWidth>strip.clientWidth+1||strip.scrollHeight>strip.clientHeight+2)
                    blocked.push([strip.clientWidth,strip.clientHeight,strip.scrollWidth,strip.scrollHeight])
                  return blocked
                }""")
                if issue or w in (320,568):capture(p,f'welcome-{mode}-{size}-{w}')
                assert not issue,(mode,size,w,issue)
            action(p,'school')
            assert not strip.count()
            action(p,'close')
            p.set_viewport_size(dict(width=568,height=320))
        assert not errors,errors
        p.close()
    print('Intro at its longest caption leaves map, quiz, camera and dice controls accessible',flush=True)


def check_own_voice(browser,url):
    # Two local test tones stand in for user recordings. A real saved
    # question should switch to AI options, then back to the saved answer.
    errors=[]
    p=page(browser,errors,320,568)
    p.goto(url+'#play')
    p.locator('[data-action=speech]:visible').first.click()
    p.locator('#modal [data-action=voicebook]').first.click()
    for tab in (7,9):
        p.locator('[data-phase=idle]').wait_for()
        p.locator(f'[data-voice=tab][data-n="{tab}"]').click()
        p.locator('[data-line]').select_option('201')
        p.locator('input[data-audio]').set_input_files(sample(1.9))
        p.locator('[data-phase=preview]').wait_for()
        p.locator('[data-voice=commit]').click()
    p.locator('[data-phase=idle]').wait_for()
    p.locator('dialog [data-action=close]').click()
    p.reload()
    p.locator('[data-action=speech]:visible').first.click()
    p.locator('[data-voice-state]').filter(has_text='2 句').wait_for()
    p.locator('dialog [data-action=close]').click()
    p.goto(url+'#quiz/202')
    btn=p.locator('dialog [data-action=listen]')
    btn.filter(has_text='停止自录').wait_for()
    assert not p.evaluate("dubEvents.some(e=>e.id==='c201')")
    btn.filter(has_text='停止 AI').wait_for()
    p.wait_for_function("dubEvents.some(e=>e.id==='c201'&&e.slot===0)")
    assert p.locator('.study-category').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    p.locator('.answer-option').filter(has_text='铫子').click()
    btn.filter(has_text='停止自录').wait_for()
    assert not p.evaluate("dubEvents.some(e=>e.id==='native-clay')")
    p.locator('.speaker-quote [data-action=quote]').click()
    p.wait_for_function("dubEvents.at(-1)?.id==='native-clay'")
    # On a direct refresh the screen is rebuilt before any user gesture.
    # The saved answer should still be the source named by the replay button.
    p.evaluate("""()=>{
      const key='jingchu.settings';
      localStorage[key]=JSON.stringify({...JSON.parse(localStorage[key]||'{}'),dub:false});
    }""")
    p.reload()
    btn.filter(has_text='自录 读题').wait_for(timeout=4200)
    p.locator('.answer-option').filter(has_text='铫子').click()
    btn.filter(has_text='停止自录').wait_for(timeout=4200)
    assert btn.get_attribute('data-base')=='自录 讲解'
    assert not p.evaluate("dubEvents.some(e=>e.id==='native-clay')")
    p.locator('.speaker-quote [data-action=quote]').click()
    p.wait_for_function("dubEvents.at(-1)?.id==='native-clay'")
    assert not errors and p.evaluate('peakSpeakers')==1,errors
    p.close()
    print('Own stem, AI options, own explanation and deliberate native replay OK',flush=True)

def check_voice(browser,url,mode='mix',silent=False,offline=False):
    errors=[]
    p=page(browser,errors,390,844)
    where='file' if offline else mode+('muted' if silent else '')
    events=[]
    p.on('request',lambda req:events.append(req.url) if req.url.startswith('http') and req.url.split('?')[0].endswith('.mp3') else None)
    options={'voices':mode,'muted':silent,'ambient':False,'sound':False,'guide':True,'readQuiz':True}
    p.add_init_script('localStorage["jingchu.settings"]='+json.dumps(json.dumps(options))+';')
    p.add_init_script("Object.defineProperty(window,'speechSynthesis',{get:()=>{throw Error('No system speech here')}})")
    p.goto(url+'#quiz',timeout=40000)
    if offline:p.context.set_offline(True)
    p.wait_for_timeout(380)
    capture(p,'local-'+where)
    p.locator('[data-action=start-study][data-value=locals]').click()
    assert '煨藕汤' in p.locator('.view-study .question').inner_text()
    assert not p.locator('.speaker-quote').count()
    if mode=='mix' and not silent:
        p.wait_for_function("dubEvents.some(e=>e.id==='c201')")
    p.locator('.answer-option').filter(has_text='铫子').click()
    panel=p.locator('[data-quote="201"]')
    panel.wait_for()
    assert '湖北人煨汤的器皿' in panel.inner_text()
    assert 'Ben' in panel.inner_text()
    if mode!='guide' and not silent:
        p.wait_for_function("dubEvents.some(e=>e.id==='native-clay')")
        hit=p.evaluate("dubEvents.find(e=>e.id==='native-clay')")
        assert hit['offset']==0 and abs(hit['length']-16.695)<.005
        assert panel.locator('button[data-action=quote]').get_attribute('aria-pressed')=='true'
        assert panel.locator('button[data-action=quote]').inner_text()=='停止原声'
        if mode=='only':assert all(e['id'].startswith('native-') for e in p.evaluate('dubEvents'))
    elif mode=='guide' and not silent:
        p.wait_for_function("dubEvents.some(e=>e.id==='c201'&&e.offset>0)")
        assert all(e['id']!='native-clay' for e in p.evaluate('dubEvents'))
    else:
        assert panel.locator('button').is_disabled()
        assert not p.evaluate('dubEvents')
    if mode=='mix' and not silent:
        for w,h in [(390,844),(320,568),(667,330),(1180,768)]:
            p.set_viewport_size({'width':w,'height':h})
            p.wait_for_timeout(240)
            for selector in ['.dialog-body','.speaker-quote','.view-study .study-category']:
                assert p.locator(selector).evaluate('e=>e.clientWidth+1>=e.scrollWidth'),(selector,w)
            capture(p,'listener-%s-%s'%(where,w))
        panel.locator('summary').click()
        assert panel.locator('details a').first.get_attribute('href').startswith('https://phonemica.net/')
        assert 'CC BY-NC-SA' in panel.inner_text()
        panel.locator('summary').click()
        panel.locator('[data-action=quote]').click()
        assert p.evaluate("dubEvents.find(e=>e.id==='native-clay').aborted")
        p.locator('dialog [data-action=listen]').click()
        p.wait_for_function("dubEvents.at(-1)?.id==='c201'&&dubEvents.at(-1).offset>0")
        panel.locator('[data-action=quote]').click()
        p.wait_for_function("dubEvents.at(-1)?.id==='native-clay'")
        assert p.evaluate("dubEvents.at(-2).aborted")
    p.locator('[data-action=next-study]').click()
    assert not p.locator('.speaker-quote').count()
    if mode!='guide' and not silent:assert p.evaluate("dubEvents.filter(e=>e.id==='native-clay').at(-1).aborted")
    if mode=='only' or silent:assert p.evaluate("!dubEvents.some(e=>/^(c|phrase)[0-9]+$/.test(e.id))")
    if offline:assert not events
    if not offline and mode=='mix' and not silent:
        assert len([u for u in events if '/assets/oral-story-clay.mp3' in u])==1,events
    assert not errors and p.evaluate('peakSpeakers')<=1,(errors,p.evaluate('dubEvents'))
    p.close()
    print('Voice, source, transcript, controls, interruption OK',where,flush=True)

def check_index(browser,url,width=390,height=844,offline=False):
    errors=[]
    p=page(browser,errors,width,height)
    where=str(width)
    p.goto(url+'#quiz',timeout=40000)
    if offline:p.context.set_offline(True)
    p.wait_for_timeout(370)
    capture(p,'school-'+where)
    assert p.locator('.study-title').evaluate('e=>e.clientWidth+1>=e.scrollWidth')
    def tap(sel):p.locator(sel).first.click()
    tap('[data-action=catalog]')
    p.wait_for_timeout(320)
    capture(p,'catalog-'+where)
    for key,n in [('all',300),('full',243),('missing',57),('native',40)]:
        tap(f'[data-index-filter={key}]')
        assert str(n)+' 题' in p.locator('.q-count').inner_text()
        assert p.locator('.dialog-body').evaluate('e=>e.clientWidth+1>=e.scrollWidth')
    tap('[data-index-turn="1"]')
    search=p.locator('.q-search input')
    search.fill('第 ２０２ 题')
    assert p.locator('.q-index-row').count()==1
    tap('.q-index-row [data-action=pick-question]')
    p.wait_for_function("dubEvents.some(e=>e.id==='c201')")
    assert '202' in p.locator('#dlg-title').inner_text()
    assert not p.locator('.speaker-quote').count()
    p.locator('.answer-option').filter(has_text='铫子').click()
    p.wait_for_function("dubEvents.some(e=>e.id==='native-clay')")
    p.wait_for_timeout(360)
    capture(p,'opened-'+where)
    assert p.locator('.actions .primary').evaluate('e=>{let r=e.getBoundingClientRect(),p=e.closest(".dialog-body").getBoundingClientRect();return r.bottom<=p.bottom+1&&r.top>=p.top-1}')
    tap('.actions .soft')
    assert search.input_value()=='第 ２０２ 题'
    assert p.evaluate("dubEvents.at(-1).aborted")
    search.fill('不存在的关键词')
    tap('.q-reset')
    search.fill('240')
    assert '题干和讲解' in p.locator('.q-index-row').inner_text()
    tap('.q-index-row [data-action=voicebook]')
    p.locator('.record-card').wait_for()
    assert '240' in p.locator('.record-gaps').inner_text()
    assert p.locator('.record-card [aria-pressed=true]').get_attribute('title')=='选项一 · 待录'
    tap('#modal [data-action=back]')
    search.fill('104')
    search.press('Enter')
    assert p.locator('dialog [aria-label=我来配音]').is_visible()
    assert not p.locator('.read-aloud[data-action=listen]').count()
    assert not p.evaluate("dubEvents.some(e=>e.id==='c103')")
    if width==390:
        p.goto(url+'#quiz/240')
        p.locator('#dlg-title').filter(has_text='240').wait_for()
        assert p.locator('dialog [data-action=listen]').evaluate('e=>e.dataset.base||e.innerText')=='AI 读题'
        p.wait_for_function("dubEvents.some(e=>e.id==='c239')")
        p.locator('.answer-option').filter(has_text='不能').click()
        p.wait_for_function("dubEvents.at(-1)?.id==='native-distance'")
        p.wait_for_timeout(350)
        capture(p,'distance')
        p.wait_for_function("dubEvents.at(-1)?.id==='c239'&&dubEvents.at(-1).offset>0",timeout=21500)
        sequence=p.evaluate('dubEvents.slice(-3)')
        assert [s['id'] for s in sequence]==['c239','native-distance','c239']
        assert sequence[1]['length']==14.228
        assert sequence[2]['t']-sequence[1]['until']>.39
        assert p.locator('.speaker-quote [aria-pressed="true"]').count()==0
        assert p.locator('dialog [data-action=listen]').get_attribute('aria-pressed')=='true'
        assert p.locator('dialog [data-action=listen]').inner_text()=='停止 AI'
        tap('.actions .primary')
        assert '241' in p.locator('#dlg-title').inner_text()
        assert not p.locator('.speaker-quote').count()
        assert p.evaluate("dubEvents.filter(e=>e.id==='c239').at(-1).aborted")
    assert not errors and p.evaluate('peakSpeakers')<=1,(errors,p.evaluate('dubEvents'))
    p.close()
    print('Numbered lookup, gap, replay, answer and compact viewport verified',width,flush=True)


if __name__=='__main__':
    exe=os.getenv('CHROMIUM_PATH') or shutil.which('chromium') or shutil.which('google-chrome')
    with service() as url,sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=exe,headless=True)
        try:
            for w,h in [(390,844),(320,568),(667,330),(1180,768)]:check_index(b,url,w,h)
            check_welcome(b,url)
            check_own_voice(b,url)
            check_voice(b,url)
            check_voice(b,url,'only')
            check_voice(b,url,'guide')
            check_voice(b,url,silent=True)
            with local_server() as offline_url:check_voice(b,offline_url,offline=True)
        finally:b.close()
