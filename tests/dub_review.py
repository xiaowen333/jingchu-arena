"""Build with npm run report. Verify the offline listening page and five tables."""
import csv,shutil,os
from pathlib import Path
import browser as host
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
FOLDER=ROOT/'.var/voice-report'
def verify_tables():
    def table(name):
        with (FOLDER/(name+'.csv')).open(encoding='utf-8-sig',newline='') as f:
            return list(csv.DictReader(f))
    all_items,deck,found,left,long=map(table,['配音进度','逐题核对','已找回选项','待录台词','题干与讲解'])
    assert len(all_items)==300 and len(deck)==57
    assert len(found)==28 and len(left)==221 and len(long)==78
    assert sum(int(v['8.1 缺句']) for v in deck)==249
    assert sum(not int(v['8.2 缺句']) for v in all_items)==243
    assert len({x['题号'] for x in found})==17
    assert len([x for x in found if x['讲述人']])==4
    assert len({x['录音编号'] for x in left+found})==249
    assert [x for x in left if x['内容'] in ('题干','讲解')]==long
    assert len([x for x in deck if x['原声摘录']])==16
    assert all(int(v['8.2 缺句'])+int(v['本次找回'])==int(v['8.1 缺句']) for v in all_items)

def review(browser):
    requests=[];errors=[]
    p=browser.new_page(viewport=dict(width=1320,height=920))
    p.on('request',lambda r:requests.append(r.url) if r.url.startswith('http') else None)
    p.on('pageerror',lambda err:errors.append(str(err)))
    p.add_init_script("""window.heard=[];window.stopCount=0;
      const play=AudioBufferSourceNode.prototype.start,stop=AudioBufferSourceNode.prototype.stop;
      AudioBufferSourceNode.prototype.start=function(t,from,len){
        const data=this.buffer.getChannelData(0),sr=this.buffer.sampleRate;
        let power=0;
        for(let k=Math.floor(from*sr);k<Math.floor((from+len)*sr);k+=5)power+=data[k]*data[k];
        window.heard.push({len,from,power,duration:this.buffer.duration});
        return play.call(this,t,from,len);
      };
      AudioBufferSourceNode.prototype.stop=function(...args){stopCount++;return stop.apply(this,args);};""")
    host.HTML=FOLDER/'武汉话实听.html'
    with host.local_server() as url:p.goto(url)
    requests.clear()
    p.context.set_offline(True)
    def fits():
        return p.evaluate("""()=>document.documentElement.scrollWidth<=innerWidth&&
          [...document.querySelectorAll('li,.actor,nav,article,.cap,header,.actions,.jump')].every(e=>e.scrollWidth<=e.clientWidth+1)""")
    def shot(name):
        if os.getenv('JINGCHU_SHOTS'):
            p.screenshot(path=str(Path(os.environ['JINGCHU_SHOTS'])/('review-'+name+'.png')))
    assert p.locator('option').count()==16 and p.locator('select').input_value()=='239'
    p.locator('article .play').click()
    p.wait_for_function("heard.length===1")
    assert p.evaluate("Math.abs(heard[0].len-12.811)<.002")
    assert fits()
    shot('wide')
    p.locator('#compare').click()
    assert p.locator('option').count()==17 and p.locator('select').input_value()=='105'
    assert p.evaluate('stopCount===1')
    for w,h in [(390,844),(320,700),(667,337),(1080,700)]:
        p.set_viewport_size(dict(width=w,height=h))
        assert fits(),w
        shot(str(w))
    p.set_viewport_size(dict(width=390,height=844))
    p.locator('[data-tab="2"]').click()
    assert p.locator('option').count()==57
    p.locator('[data-skip="-1"]').click()
    assert p.locator('select').input_value()=='286'
    p.locator('[data-skip="1"]').click()
    assert p.locator('select').input_value()=='104'
    result=p.evaluate("""async()=>{
      const deck=JSON.parse(document.getElementById('data').textContent);
      const check=async()=>{
        for(let i=0;i<600;i++){
          if(document.querySelector('#error').textContent)throw Error('Error listening '+location.hash);
          if(heard.length>prev)return;
          await new Promise(r=>setTimeout(r,6));
        }
        throw Error('Playback timeout '+location.hash);
      };
      let prev=heard.length;
      for(const card of deck.cards){
        const s=document.querySelector('select');
        s.value=String(card.n);s.dispatchEvent(new Event('change',{bubbles:true}));
        if(document.documentElement.scrollWidth>innerWidth)throw Error('overflow '+card.n);
        if(document.querySelectorAll('li').length!==5)throw Error('Wrong cue count');
        const expected=[];
        if(card.quote)expected.push(card.quote);
        for(const item of card.slots)expected.push(...[item.actor,item.guide].filter(Boolean));
        const controls=document.querySelectorAll('.play');
        if(controls.length!==expected.length)throw Error('Wrong number of clips '+card.n);
        for(const [i,button] of [...controls].entries()){
          button.click();await check();
          const event=heard[prev++],want=expected[i];
          if(Math.abs(event.from-want.from)>.001||Math.abs(event.len-want.length)>.05||!(event.power>.001))
            throw Error('Bad audio '+card.n+' '+i);
          if(document.querySelectorAll('.play[aria-pressed=true]').length>1)throw Error('Overlap');
        }
      }
      return {clips:heard.length-1,files:Object.keys(deck.files).length};
    }""")
    assert result['clips']==82,result
    assert not requests and not errors,(requests,errors)
    p.close()
    print('Verified every playable cue and five reports offline',result,flush=True)
if __name__=='__main__':
    verify_tables()
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=shutil.which('chromium'),headless=True)
        try:review(b)
        finally:b.close()
