"""Exercise the optional voice controls with a synthetic *tone*.
No microphone is requested from the host and no spoken samples are stored.
The browser context and all of its IndexedDB contents are disposable.
"""
from io import BytesIO
import json
import math
import os
from pathlib import Path
import shutil
import struct
import wave
from museum import doc,click,ctl,game,local_server,sync_playwright
MIC=r"""
window.calls=0;window.streams=[];
Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async function(opts){
  window.calls+=1;if(opts.video||!opts.audio)throw Error('Unexpected media request');
  if(window.fault)throw new DOMException('Rejected','NotAllowedError');
  let ctx=new AudioContext(),sine=ctx.createOscillator(),dest=ctx.createMediaStreamDestination();
  sine.frequency.value=460;sine.connect(dest);sine.start();
  window.streams.push(dest.stream);
  if(window.slow)await new Promise(res=>setTimeout(res,850));
  return dest.stream;
}});
"""
def sample(seconds=1.8,hz=320):
    data=BytesIO()
    with wave.open(data,'wb') as f:
        f.setnchannels(1);f.setsampwidth(2);f.setframerate(16000)
        f.writeframes(b''.join(struct.pack('<h',int(7200*math.sin(i*math.pi*hz/8000))) for i in range(int(seconds*16000))))
    return {'name':'test.wav','mimeType':'audio/wav','buffer':data.getvalue()}

def studio_test(browser,url):
    p,errors=doc(browser,url,soft=True)
    p.add_init_script(MIC)
    p.reload()
    original=game(p)
    def control(btn):return p.locator('[data-voice="'+btn+'"]')
    def use(btn):control(btn).click()
    def tab(num):p.locator('[data-voice=tab][data-n="'+str(num)+'"]').click()
    def line(num):p.locator('[data-line]').select_option(str(num))
    def status():return p.locator('.studio-status').inner_text()
    def action_phase(name):p.locator('[data-phase="'+name+'"]').wait_for()
    def load(sample):
        p.locator('input[data-audio]').set_input_files(sample)
    def capture(tag):
        if os.getenv('JINGCHU_SHOTS'):
            dest=Path(os.environ['JINGCHU_SHOTS']);dest.mkdir(parents=True,exist_ok=True)
            p.wait_for_timeout(280)
            p.locator('dialog[open]').screenshot(path=dest/('studio-'+tag+'.png'))
    def tones():
        return p.evaluate('cues.filter(c=>!c.loop&&c.duration<3).length')
    def silent_tracks():
        assert p.evaluate("streams.every(s=>s.getAudioTracks().every(t=>t.readyState==='ended'))")
    click(p,'speech');capture('speech');click(p,'voicebook');action_phase('idle')
    assert p.evaluate('calls')==0
    assert '来咧' in p.locator('.cue-script').inner_text()
    capture('first')
    for i,count in enumerate([17,12,32,5,9,32,12,300,900,300]):
        tab(i)
        assert p.locator('[data-line] option').count()==count
        use('prev');assert p.locator('[data-line]').input_value()==str(count-1)
        use('next');assert p.locator('[data-line]').input_value()=='0'
    tab(3);line(1);assert '一钟双音' in p.locator('.cue-script').inner_text()
    gap_total=221 if p.locator('#narratives').count() else 223
    assert str(gap_total) in p.locator('.record-gaps').inner_text()
    p.locator('.record-gaps button').click()
    assert p.locator('.record-card button').count()==5
    assert '待录' in p.locator('.record-card button[aria-pressed=true]').inner_text()
    for i in [0,2,3,1,4]:
        p.locator('.record-card button').nth(i).click()
        assert p.locator('.record-card button').nth(i).get_attribute('aria-pressed')=='true'
    for w,h in [(320,568),(390,844),(568,320),(667,375),(1366,768)]:
        p.set_viewport_size(dict(width=w,height=h))
        assert p.locator('.dialog-body').evaluate('e=>e.clientWidth+1>=e.scrollWidth')
        capture(str(w))
    p.set_viewport_size(dict(width=390,height=844))
    tab(0)
    p.evaluate('window.fault=true')
    use('record');action_phase('idle')
    assert '麦克风' in status()
    p.evaluate('window.fault=false')
    use('record');action_phase('recording')
    p.wait_for_timeout(890)
    use('stop');action_phase('preview');silent_tracks()
    assert p.evaluate('calls')==2
    assert p.evaluate("localStorage.getItem('jingchu.recordings.1')===null")
    capture('preview')
    use('play')
    assert tones()==1
    use('cancel');action_phase('idle')
    assert control('play').count()==0
    load(sample(.1));action_phase('idle');assert '短' in status(),status()
    load(sample(19));action_phase('idle');assert '18' in status()
    load(sample(1,0));action_phase('idle');assert '没听清' in status()
    load(sample());action_phase('preview');use('commit');action_phase('idle')
    assert '已保存' in status(),status()
    assert '1 句' in p.locator('.pack-controls').inner_text()
    tab(1)
    load(sample(.98));action_phase('preview');use('commit');action_phase('idle')
    assert '2 句' in p.locator('.pack-controls').inner_text()
    tab(2)
    load(sample(.88));action_phase('preview');use('commit');action_phase('idle')
    assert '3 句' in p.locator('.pack-controls').inner_text()
    with p.expect_download() as done:use('export')
    content=done.value.path().read_bytes()
    assert len(json.loads(content)['clips'])==3
    capture('saved')
    use('remove');use('cancel');assert '3 句' in p.locator('.pack-controls').inner_text()
    use('remove');use('commit');action_phase('idle')
    assert '2 句' in p.locator('.pack-controls').inner_text()
    def pack(contents):
        p.locator('input[data-pack]').set_input_files({'name':'pack.json','mimeType':'application/json','buffer':contents})
    pack(b'{"format":"wrong"}');action_phase('idle')
    assert '没有改变' in status()
    pack(content);action_phase('replace')
    assert '2 句会替换' in status()
    use('cancel');action_phase('idle')
    assert '2 句' in p.locator('.pack-controls').inner_text()
    pack(content);action_phase('replace');use('commit');action_phase('idle')
    assert '3 句' in p.locator('.pack-controls').inner_text()
    click(p,'back')
    assert '3 句' in p.locator('[data-voice-state]').inner_text()
    click(p,'close');assert game(p)==original
    p.reload();click(p,'speech')
    ctl(p,'personal').wait_for()
    click(p,'sound');click(p,'ambient')
    click(p,'audition','welcome')
    assert tones()==1 and p.evaluate('readings.length')==0
    click(p,'personal');click(p,'audition','welcome')
    p.wait_for_function("dubEvents.some(c=>c.id==='welcome'&&c.power>.008)")
    assert tones()==2 and p.evaluate('readings.length')==0
    click(p,'personal');click(p,'muted');click(p,'audition','welcome')
    assert tones()==2 and p.evaluate('readings.length')==0
    click(p,'muted')
    if ctl(p,'readQuiz').get_attribute('aria-checked')=='true':click(p,'readQuiz')
    click(p,'voicebook');action_phase('idle')
    assert p.evaluate('calls')==0
    p.evaluate('window.slow=true')
    use('record');action_phase('request');click(p,'back');p.wait_for_timeout(950);silent_tracks()
    p.evaluate('window.slow=false')
    click(p,'voicebook');use('record');action_phase('recording');click(p,'close');silent_tracks()
    assert game(p)==original
    click(p,'plot',1);click(p,'target',1)
    assert tones()==3
    click(p,'advance');p.locator('.kind-visit').wait_for()
    assert tones()==4 and '黄鹤楼' in p.locator('#spoken').inner_text()
    # No recording or voice content in a regular game save.
    assert all(w not in json.dumps(game(p)) for w in ['clips','recordings','webm','audio/','base64'])
    assert not errors,errors
    p.close()
    print('Local clip capture, consent boundaries, review, import, safeguards, persistence, playback, deletion and track release OK',flush=True)
if __name__=='__main__':
    with local_server() as url, sync_playwright() as runner:
        executable=os.getenv('CHROMIUM_PATH') or shutil.which('chromium') or shutil.which('google-chrome')
        browser=runner.chromium.launch(executable_path=executable,headless=True)
        try: studio_test(browser,url)
        finally: browser.close()

