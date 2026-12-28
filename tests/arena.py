"""Run npm run test:online. Real HTTP, SQLite, two isolated pages and a stdio MCP player."""
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
from subprocess import Popen, PIPE
from tempfile import TemporaryDirectory
from contextlib import contextmanager
from playwright.sync_api import sync_playwright
from browser import DATA_KEY
from museum import FALLBACK
from spoken import spy

ROOT=Path(__file__).resolve().parents[1]
SHOTS=os.getenv("JINGCHU_SHOTS")

def capture(page,name):
    if SHOTS:
        out=Path(SHOTS)
        out.mkdir(exist_ok=True,parents=True)
        page.screenshot(path=out/(name+'.png'))

@contextmanager
def service():
    with TemporaryDirectory() as work:
        env=dict(os.environ,HOST='127.0.0.1',PORT='0',JINGCHU_DB=work+'/match.db')
        server=Popen(['node','scripts/serve.mjs'],cwd=ROOT,env=env,stdout=PIPE,text=True)
        try:
            line=server.stdout.readline().strip()
            assert 'listening on port' in line,line
            yield 'http://127.0.0.1:'+line.split()[-1]+'/'
        finally:
            server.terminate()
            server.wait(timeout=8)

@contextmanager
def agent(url):
    proc=Popen(['node','mcp/stdio.mjs'],cwd=ROOT,env=dict(os.environ,JINGCHU_URL=url),
               stdin=PIPE,stdout=PIPE,text=True)
    key=0
    try:
        def rpc(method,params):
            nonlocal key
            key+=1
            body={'id':key,'jsonrpc':'2.0','method':method,'params':params}
            proc.stdin.write(json.dumps(body)+'\n')
            proc.stdin.flush()
            frame=json.loads(proc.stdout.readline())
            assert frame['id']==key and 'result' in frame
            return frame['result']
        assert rpc('initialize',{'protocolVersion':'2025-11-25'})['protocolVersion']=='2025-11-25'
        tools=rpc('tools/list',{})['tools']
        assert len(tools)==7 and all('ticket' not in t['inputSchema']['properties'] for t in tools)
        def call(tool,error=False,**args):
            packet=rpc('tools/call',{'name':'arena_'+tool,'arguments':args})
            assert bool(packet.get('isError'))==error,(tool,packet.get('isError'))
            text=packet['content'][0]['text']
            assert not re.search(r'"(ticket|secret|seed|order)"',text)
            return json.loads(text)
        yield call
    finally:
        proc.stdin.close()
        proc.wait(8)

def page(browser,issues,width=1240,height=840):
    p=browser.new_page(viewport=dict(width=width,height=height),has_touch=width<=430)
    p.on('pageerror',lambda exc:issues.append(str(exc)))
    p.add_init_script(FALLBACK)
    p.add_init_script(spy())
    p.set_default_timeout(14000)
    return p

def lobby(p,button):
    p.locator(f'[data-lobby="{button}"]').first.click()

def enter(p,name):
    p.locator('input[name=name]').fill(name)
    p.locator('#enter-room .a-btn').click()
    code=p.locator('.arena-invite strong').inner_text()
    assert re.fullmatch('[A-HJ-KM-NP-Z2-9]{7}',code)
    assert p.url.endswith('#room/'+code)
    return code

def fixed(p,n,other):
    p.locator('[data-action=item][data-value="0"]').first.click()
    p.locator(f'[data-action=target][data-value="{n}"]').first.click()
    for player in (p,other):
        roll=player.locator(f'#turn .rolling[data-to="{n}"][data-distance="{n}"]')
        roll.wait_for()
        assert str(n)+' 点' in roll.inner_text()
    assert not other.locator('[data-action=advance]').count()
    p.locator('[data-action=advance]').click()

def purchase(p):
    p.locator('.answer-option').first.click()
    p.locator('.answer-story').wait_for()
    p.locator('#modal [data-action=choose][data-value=ok]').click()
    p.locator('#modal [data-action=choose][data-value=buy]').click()

def multiplayer(browser,url,ai):
    issues=[]
    a,b=page(browser,issues),page(browser,issues,390,844)
    a.goto(url+'#arena')
    keep=a.evaluate('k=>localStorage[k]',DATA_KEY)
    capture(a,'open')
    code=enter(a,'武昌拐子')
    assert a.locator('[data-lobby=start]').is_disabled()
    lobby(a,'scan')
    assert a.locator('.invite-text').get_attribute('href')==url+'#join/'+code
    assert a.locator('.arena-qr svg path').count()
    capture(a,'scan')
    if SHOTS:a.locator('.arena-qr').screenshot(path=Path(SHOTS)/'qr.png')
    lobby(a,'close')
    a.locator('details.arena-mcp summary').click()
    prompt=a.locator('#arena-prompt').input_value()
    assert code in prompt and 'arena_join' in prompt and 'ticket' not in prompt
    b.goto(url+'#join/'+code)
    assert b.locator('input[name=code]').input_value()==code
    assert enter(b,'江汉路')==code
    lobby(b,'ready')
    a.locator('[data-lobby=start]:enabled').wait_for()
    # Lose the connection just as the MCP player takes a seat.
    a.context.set_offline(True)
    join=ai('join',code=code,name='编钟AI')
    assert join['you']==2 and join['seats'][2]['agent']
    assert ai('join',code=code)['you']==2
    idle=ai('wait',code=code,revision=join['revision'],seconds=1)
    assert idle['timedOut']
    a.wait_for_selector('body.arena-offline')
    a.context.set_offline(False)
    a.wait_for_selector('body:not(.arena-offline) [data-lobby=start]:disabled')
    start=ai('control',code=code,revision=join['revision'],op='ready')
    assert not start['legal']
    a.locator('[data-lobby=start]:enabled').wait_for()
    assert 'MCP 玩家' in a.locator('.arena-roster').inner_text()
    capture(a,'three')
    lobby(a,'start')
    b.locator('.net-wait').wait_for()
    a.locator('[data-action=roll]').wait_for()
    assert not b.locator('[data-action=roll]').count()
    b.set_viewport_size(dict(width=320,height=670))
    assert b.locator('.top').evaluate('e=>e.clientWidth+1>=e.scrollWidth')
    capture(b,'online-320')
    b.set_viewport_size(dict(width=390,height=844))
    view=ai('view',code=code,board=True)
    assert view['game']['turn']==0 and not view['legal'] and len(view['board'])==44
    assert ai('play',True,code=code,revision=view['revision'],move='roll')['error']['code']=='TURN'
    capture(a,'match')
    fixed(a,1,b)
    a.wait_for_selector('.real-turn')
    q=a.locator('.real-turn .question').inner_text()
    assert '米铺' in a.locator('.choices').inner_text()
    capture(a,'oral')
    # Both seats can read the same source and shuffled choices. The agent
    # should have neither a marked answer nor a move on the human's turn.
    a.locator('.tale-player summary').click()
    transcript=a.locator('.tale-player details p').inner_text()
    choices=a.locator('.real-turn .answer-option strong').all_inner_texts()
    other=ai('view',code=code)
    prompt=other['prompt']
    assert transcript and prompt['transcript']==transcript
    assert prompt['question']==q and prompt['options']==choices
    assert not other['legal'] and {'answer','correct','fact'}.isdisjoint(prompt)
    a.reload()
    a.wait_for_selector('.real-turn')
    assert a.locator('.real-turn .question').inner_text()==q
    assert not b.locator('#modal[open]').count()
    purchase(a)
    b.locator('[data-action=roll]').wait_for()
    fixed(b,2,a)
    purchase(b)
    a.wait_for_function("document.querySelector('#turn')?.textContent.includes('编钟AI')")
    state=ai('view',code=code)
    assert state['game']['turn']==state['you']==2
    assert all(x['pos']==i+1 for i,x in enumerate(state['game']['players'][:2]))
    capture(a,'ai-turn')
    def play(s,move):
        assert move in [o['id'] for o in s['legal']]
        return ai('play',code=code,move=move,revision=s['revision'])
    roll=play(state,'fixed:3')
    assert roll['game']['dice']==[3]
    assert ai('play',True,code=code,revision=state['revision'],move='fixed:3')['error']['code']=='STALE'
    a.locator('.rolling[data-distance="3"]').wait_for()
    trip=play(roll,'walk')
    assert trip['trip']['to']==3
    state=ai('wait',code=code,revision=trip['revision'])
    while state['game']['phase']=='land':
        state=ai('wait',code=code,revision=state['revision'])
    assert len(state['prompt']['options'])==3 and 'answer' not in state['prompt']
    fact=play(state,'choose:0')
    assert fact['prompt']['correct']==(fact['prompt']['answer']==state['prompt']['options'][0])
    end=play(play(fact,'choose:ok'),'choose:buy')
    assert end['game']['phase']=='end'
    # ABC then BCA. Hosting is independent from the first turn.
    b.locator('#turn [data-action=roll]').wait_for()
    board=ai('view',code=code,board=True)
    assert board['game']['round']==2 and board['board'][3]['owner']==2
    assert keep==a.evaluate('k=>localStorage[k]',DATA_KEY)
    a.locator('.arena-tool').click()
    lobby(a,'confirm');lobby(a,'leave')
    a.wait_for_selector('body.online',state='detached')
    assert keep==a.evaluate('k=>localStorage[k]',DATA_KEY)
    assert ai('view',code=code)['host']==1
    assert not issues,issues
    print('Two devices + MCP, disconnect, reload, roll, quiz, buy, handoff and isolated offline save OK',flush=True)
    a.close();b.close()


def quiz_dubbing(browser,url,online):
    # Identify actual MP3 bytes decoded by the browser, not DOM labels.
    issues=[]
    p=page(browser,issues,390,844)
    requested=[]
    p.on('request',lambda req: requested.append(req.url) if '/audio/c' in req.url else None)
    p.add_init_script("Object.defineProperty(window,'speechSynthesis',{get:()=>{throw Error('Unexpected system voice')}})")
    p.goto(url+'#play')
    if not online:p.context.set_offline(True)
    p.locator('[data-action=speech]:visible').first.click()
    assert not requested
    p.locator('#modal [data-action=start-study][data-value=voiced]').click()
    p.wait_for_function("dubEvents.some(e=>/^c[0-9]+$/.test(e.id))")
    get_events="dubEvents.filter(e=>/^c[0-9]+$/.test(e.id))"
    head=p.evaluate(get_events)[0]
    assert head['offset']==0 and head['slot']==-1
    q=head['id']
    rev=hashlib.sha256((ROOT/'assets/quiz'/(q+'.mp3')).read_bytes()).hexdigest()[:12]
    assert requested==([url+'audio/'+q+'.mp3?v='+rev] if online else []),requested
    order=p.locator('.answer-option strong').all_inner_texts()
    data=json.loads(__import__('subprocess').check_output(['node','--input-type=module','-e',
        'import {QUIZ} from "./src/data.js";console.log(JSON.stringify(QUIZ))'],cwd=ROOT))
    row=data[int(q[1:])]
    assert p.locator('.question').inner_text()==row[0]
    cuts=json.loads((ROOT/'assets/quiz/times.json').read_text())[q]
    p.wait_for_function(get_events+".length===2",timeout=22000)
    capture(p,'read-'+str(online))
    p.wait_for_function(get_events+".length===4",timeout=22000)
    takes=p.evaluate(get_events)
    assert [e['slot'] for e in takes]==[-1,0,1,2]
    for e,idx in zip(takes,[0]+[row.index(o) for o in order]):
        assert e['id']==q and [e['offset'],e['length']]==cuts[idx],(e,idx,q)
    p.locator('.answer-option').nth(order.index(row[1])).click()
    excerpt=p.locator('.speaker-quote')
    if excerpt.count():
        p.wait_for_function("dubEvents.some(e=>e.id.startsWith('native-'))")
        # The explicitly labelled AI button plays the written lesson, even
        # if a continuous source already answers the question on its own.
        p.locator('#modal [data-action=listen]').click()
    p.wait_for_function(get_events+".length===5")
    last=p.evaluate(get_events)[-1]
    assert last['id']==q and [last['offset'],last['length']]==cuts[4]
    p.locator('#modal [data-action=listen]').click()
    assert p.evaluate(get_events)[-1]['aborted']
    assert not issues and p.evaluate('peakSpeakers')==1,issues
    p.close()
    print('Wuhan question + shuffled options + explanation verified by decoded MP3 and offsets, live =',online,flush=True)


if __name__=='__main__':
    executable=os.getenv('CHROMIUM_PATH') or shutil.which('chromium') or shutil.which('google-chrome')
    with service() as host,sync_playwright() as pw,agent(host) as ai:
        browser=pw.chromium.launch(executable_path=executable,headless=True)
        try:
            multiplayer(browser,host,ai)
            quiz_dubbing(browser,host,True)
            from browser import local_server
            with local_server() as url:quiz_dubbing(browser,url,False)
        finally:
            browser.close()
