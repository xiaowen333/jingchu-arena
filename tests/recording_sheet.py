"""Test the handout on an isolated local origin, then import it into the game."""
from pathlib import Path
import shutil
from playwright.sync_api import sync_playwright
from arena import page,service
import browser
from recording_sets import recorder

def test_handout(b):
    old=browser.HTML
    browser.HTML=Path(__file__).resolve().parents[1]/'.var/recording-sheet.html'
    try:
        with browser.local_server() as url:
            data=recorder(b,url,True)
            errors=[]
            p=page(b,errors,1260,840)
            requests=[]
            p.on('request',lambda req:requests.append(req.url) if req.url.startswith('http') else None)
            p.goto(url+'#226')
            p.context.set_offline(True)
            p.locator('.tk').wait_for()
            assert p.locator('[data-take-card]').input_value()=='226'
            p.locator('summary').click()
            audios=p.locator('audio')
            assert audios.count()==3
            for i in range(3):
                audios.nth(i).evaluate('e=>e.play()')
                p.wait_for_function("i=>document.querySelectorAll('audio')[i].currentTime>.1",arg=i)
                assert p.evaluate("[...document.querySelectorAll('audio')].filter(e=>!e.paused).length")==1
                assert 13<audios.nth(i).evaluate('e=>e.duration')<16
            assert len(requests)==1 and not errors,(errors,requests)
            p.close()
    finally:browser.HTML=old
    with service() as base:
        p=page(b,errors,390,844)
        p.goto(base+'#studio')
        p.locator('[data-voice=import]:enabled').wait_for()
        p.locator('[data-pack]').set_input_files(dict(name='real-test-pack.json',mimeType='application/json',buffer=data))
        p.locator('[data-phase=replace]').wait_for()
        assert '导入 3 句' in p.locator('.studio-status').inner_text()
        p.locator('[data-voice=commit]').click()
        p.locator('[data-phase=idle]').wait_for()
        assert '218' in p.locator('.record-gaps').inner_text()
        p.goto(base+'#quiz/list')
        p.reload()
        p.locator('[data-index-filter=full]').click()
        assert '244' in p.locator('.q-count').inner_text()
        p.locator('[data-index-filter=missing]').click()
        assert '56' in p.locator('.q-count').inner_text()
        assert not errors,errors
        p.close()
    print('Offline credited samples and transfer from the handout to fresh game storage OK',flush=True)

if __name__=='__main__':
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=shutil.which('chromium'),headless=True)
        try:test_handout(b)
        finally:b.close()
