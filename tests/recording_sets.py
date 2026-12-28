"""Exercise local recording and native replay through the actual player.
Use short test tones only. No host microphone or persistent user profile."""
from pathlib import Path
import io,math,wave,os,json,shutil,struct
from playwright.sync_api import sync_playwright
from arena import page,service,capture
from voicebook import sample,MIC
from browser import local_server

def sequence(n=3):
    output=io.BytesIO()
    with wave.open(output,'wb') as f:
        f.setnchannels(1); f.setsampwidth(2); f.setframerate(16000)
        f.writeframes(b'\x00\x00'*3200)
        for j in range(n):
            f.writeframes(b''.join(struct.pack('<h',int(8300*math.sin(i*math.pi*(310+j*170)/8000))) for i in range(8310)))
            f.writeframes(b'\x00\x00'*14300)
    return dict(name='three.wav',mimeType='audio/wav',buffer=output.getvalue())

def fits(p):
    return p.evaluate("""()=>{
      const body=document.querySelector('#modal .dialog-body')||document.body;
      return body.scrollWidth<=body.clientWidth+1 &&
       [...body.querySelectorAll('.tk-row,.tk-top,.tk-tabs,.hear-choices,.tk-edge,.tk-actions')].every(el=>el.scrollWidth<=el.clientWidth+1)
    }""")

def recorder(b,url,sheet=False):
    errors=[]
    p=page(b,errors,390,844)
    p.add_init_script(MIC)
    requests=[]
    p.on('request',lambda r:requests.append((r.method,r.url)) if r.method!='GET' else None)
    p.goto(url if sheet else url+'#studio/batch/225')
    p.locator('.tk[data-phase=idle]').wait_for()
    def press(name):p.locator('[data-take="'+name+'"]').first.click()
    def phase(name):p.locator('.tk[data-phase="'+name+'"]').wait_for()
    def inactive():
        p.wait_for_function("streams.every(s=>s.getTracks().every(t=>t.readyState==='ended'))")
    def choose(n):
        p.locator('[data-take-card]').select_option(str(n))
        assert p.locator('[data-take-card]').input_value()==str(n)
    def heard(i):
        btn=p.locator('[data-take=listen]').nth(i)
        btn.click()
        btn.filter(has_text='重听').wait_for()
    def up(file):
        p.locator('input[data-take-file]').set_input_files(file)
    whole=p.locator('[data-take-card] option')
    assert whole.count()==57
    assert '221' in p.locator('.tk-top').inner_text()
    if not sheet:
        assert p.locator('[data-take-card]').input_value()=='225'
        assert p.locator('.tk-lines label').count()==1
        assert '舅舅' in p.locator('.tk-lines').inner_text()
        press('back')
        assert '225' in p.locator('.record-gaps').inner_text()
        assert '选项二' in p.locator('.record-card [aria-pressed=true]').inner_text()
        p.locator('[data-voice=group]').click()
        phase('idle')
        assert p.locator('[data-take-card]').input_value()=='225'
    press('long')
    assert whole.count()==39 and '78' in p.locator('.tk-top').inner_text()
    choose(135)
    assert p.locator('[data-slot]').count()==2
    press('all')
    choose(127)
    assert p.locator('[data-slot]').count()==5
    for w,h in [(320,568),(390,844),(667,330),(1340,860)]:
        p.set_viewport_size(dict(width=w,height=h))
        assert fits(p),(w,'script')
        capture(p,('sheet-' if sheet else 'read-')+str(w))
    p.set_viewport_size(dict(width=390,height=844))
    assert p.evaluate('calls')==0
    choose(224)
    p.locator('[data-slot]').last.uncheck()
    assert p.locator('[data-take=start]').inner_text()=='开始录 2 句'
    p.locator('[data-slot]').last.check()
    p.evaluate('window.fault=true')
    press('start');phase('idle')
    assert '麦克风' in p.locator('.tk-status').inner_text()
    p.evaluate('window.fault=false;window.slow=true')
    press('start');phase('asking');press('abort');phase('idle')
    p.wait_for_timeout(950);inactive()
    p.evaluate('window.slow=false')
    press('start');phase('record')
    p.evaluate("window.dispatchEvent(new Event('pagehide'))")
    phase('idle');inactive()
    press('start');phase('record')
    p.wait_for_timeout(1500);press('end');phase('review');inactive()
    assert p.locator('[data-take=save]').is_disabled()
    press('discard')
    up(dict(name='invalid.wav',mimeType='audio/wav',buffer=b'not-a-real-wave'))
    phase('idle')
    assert '读不出来' in p.locator('.tk-status').inner_text()
    up(sample(.04));phase('idle')
    assert '太短' in p.locator('.tk-status').inner_text()
    up(sequence());phase('review')
    assert p.locator('[data-take=listen]').count()==3
    assert p.locator('[data-take=save]').is_disabled()
    for w,h in [(320,568),(390,844),(667,330),(1340,860)]:
        p.set_viewport_size(dict(width=w,height=h))
        assert fits(p),(w,'review')
        capture(p,('sheet-review-' if sheet else 'listen-')+str(w))
    p.set_viewport_size(dict(width=390,height=844))
    for i in range(3):heard(i)
    assert p.locator('[data-take=save]').is_enabled()
    p.locator('[data-split]').first.press('ArrowRight')
    assert p.locator('[data-take=save]').is_disabled()
    assert p.locator('[data-take=listen]').nth(2).inner_text()=='重听'
    heard(0);heard(1)
    press('save');phase('idle')
    assert '218' in p.locator('.tk-top').inner_text()
    assert '3 句' in p.locator('[data-take=pack]').inner_text()
    choose(224)
    assert p.locator('[data-slot]:checked').count()==0
    assert p.locator('[data-retake]').count()==3
    p.locator('[data-retake]').nth(1).check()
    assert '含 1 句重录' in p.locator('.tk-status').inner_text()
    up(sequence(1));phase('review')
    assert '替换 1 句' in p.locator('[data-take=save]').inner_text()
    heard(0)
    press('discard')
    assert '218' in p.locator('.tk-top').inner_text()
    assert p.locator('[data-take=start]').is_disabled()
    press('replay')
    p.reload()
    phase('idle')
    assert '218' in p.locator('.tk-top').inner_text()
    with p.expect_download() as download:press('pack')
    data=download.value.path().read_bytes()
    pack=json.loads(data)
    assert pack['format']=='jingchu.recordings.1' and pack['rate']==24000
    key=p.evaluate('Object.keys(localStorage).filter(k=>k.startsWith("jingchu.recordings."))')
    assert key==['jingchu.recordings.1'+('.sheet' if sheet else '')],key
    choose(224)
    p.locator('[data-retake]').last.check()
    up(sample(.66))
    phase('review')
    assert p.locator('[data-take=save]').is_disabled()
    heard(0);press('save');phase('idle')
    with p.expect_download() as save_again:press('pack')
    changed=json.loads(save_again.value.path().read_bytes())
    first,last=map(lambda a:dict(a['clips']),(pack,changed))
    assert first.keys()==last.keys() and [k for k in first if first[k]!=last[k]]==['card223_3']
    assert [v[0] for v in pack['clips']]==['card223_1','card223_2','card223_3']
    assert not requests and not errors,(requests,errors)
    if not sheet:
        choose(105)
        press('start');phase('record')
        p.locator('#modal [data-action=close]').click();inactive()
        p.goto(url+'#quiz/224')
        p.locator('#dlg-title').filter(has_text='224').wait_for()
        p.locator('#modal [data-action=listen]').filter(has_text='停止自录').wait_for()
    p.close()
    print('Local session, opt-in, errors, boundaries, manual review, IndexedDB, coverage and export OK',sheet,flush=True)
    return data

def choices(b,url,offline=False):
    errors=[]
    p=page(b,errors,390,844)
    p.goto(url+'#quiz/105')
    if offline:p.context.set_offline(True)
    p.locator('.answer-option').first.wait_for()
    order=p.locator('.answer-option strong').all_text_contents()
    p.locator('#modal [data-action=listen]').click()
    p.wait_for_function("dubEvents.filter(e=>e.id==='c254').length>=3")
    data=p.evaluate("dubEvents.filter(e=>e.id==='c254').slice(-3)")
    times=json.loads((Path(__file__).resolve().parents[1]/'assets/quiz/times.json').read_text())['c254']
    assert all(i==e['slot'] and abs(e['offset']-times[1+['汉口','武昌','汉阳'].index(order[i])][0])<.002 for i,e in enumerate(data)),(data,order)
    for n,label,origin in [(105,'汉口','native-grandma'),(225,'爷爷','native-grandma'),(226,'楼上','trip1'),(253,'念','native-fiction'),(104,'黄盖','c259'),(251,'1957 年','c174'),(252,'在水边边走边吟咏','c173'),(132,'赤壁','c98'),(136,'赫哲族','c263')]:
        if n!=105:p.goto(url+'#quiz/'+str(n))
        p.locator('#dlg-title').filter(has_text=str(n)).wait_for()
        assert not p.locator('.hear-choices').count()
        p.locator('.answer-option').first.click()
        button=p.locator('[data-action=hear-word]').filter(has_text=label)
        button.wait_for()
        p.wait_for_timeout(220)
        for w,h in [(320,568),(667,330),(390,844)]:
            p.set_viewport_size(dict(width=w,height=h))
            assert fits(p),(n,w)
        capture(p,'words-'+str(n))
        button.click()
        p.wait_for_function('id=>dubEvents.at(-1)?.id===id && dubEvents.at(-1)?.length<2.0',arg=origin)
        ev=p.evaluate('dubEvents.at(-1)')
        assert .19<ev['length']<2 and ev['offset']+ev['length']<=ev['duration']+.01,ev
        p.wait_for_function("!document.querySelector('.hear-choices [aria-pressed=true]')")
        if n==104:
            expand=p.locator('.more-reading summary')
            expand.click()
            assert '第 260 题' in p.locator('.more-reading').inner_text()
            p.locator('[data-action=hear-related]').click()
            p.wait_for_function("dubEvents.at(-1)?.id==='c259' && dubEvents.at(-1).length>3")
            cue=json.loads((Path(__file__).resolve().parents[1]/'assets/quiz/times.json').read_text())['c259'][4]
            ev=p.evaluate('dubEvents.at(-1)')
            assert abs(ev['offset']-cue[0])<.002 and abs(ev['length']-cue[1])<.002,ev
            assert fits(p)
            p.wait_for_timeout(180)
            capture(p,'related-104')
            expand.click()
            p.wait_for_function("dubEvents.at(-1)?.aborted")
    assert not errors and p.evaluate("peakSpeakers")<=1,(errors,p.evaluate('dubEvents'))
    p.close()
    print('Shuffled word bank, no hints, single-voice playback, source and clipping OK',offline,flush=True)

if __name__=='__main__':
    with service() as url,sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=shutil.which('chromium'),headless=True)
        try:
            recorder(b,url)
            choices(b,url)
            with local_server() as address:choices(b,address,True)
        finally:b.close()
