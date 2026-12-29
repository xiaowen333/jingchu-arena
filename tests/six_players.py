"""End-to-end Playwright verification for 6 Hubei characters, 5–6 players, 200 rounds, 3D WebGL, and 320px layout."""
import json
import os
import shutil
import urllib.error
import urllib.request
from playwright.sync_api import sync_playwright
from browser import DATA_KEY, local_server
from arena import service, page as arena_page, enter, lobby

HEROES = [
    ('黄鹤仔', '黄鹤楼祥鹤'),
    ('豚小江', '长江微笑江豚'),
    ('莲藕娃', '洪湖粉藕仙'),
    ('楚凤儿', '荆州火凤使'),
    ('编钟童', '随州楚乐官'),
    ('神农猴', '神农架金丝猴'),
]


def check_svg_avatars(locator, expected_count, require_all_distinct=False):
    info = locator.evaluate_all('''els => els.map(el => {
        const svg = el.querySelector('svg.portrait');
        if (!svg) return null;
        const r = svg.getBoundingClientRect();
        return {
            vb: svg.getAttribute('viewBox'),
            w: r.width,
            h: r.height,
            shapes: svg.querySelectorAll('path,circle,ellipse,rect,polygon,line').length,
            markup: svg.innerHTML,
        };
    })''')
    assert len(info) == expected_count, (len(info), expected_count)
    for idx, item in enumerate(info):
        assert item is not None, f'missing svg.portrait at index {idx}'
        assert item['vb'] == '0 0 64 64', item
        assert item['w'] >= 8 and item['h'] >= 8, item
        assert item['shapes'] >= 8, item
    if require_all_distinct:
        assert len({item['markup'] for item in info}) == expected_count, 'duplicate avatar SVGs found'


def check_dialog_fit(page):
    overflow = page.locator('dialog[open] .dialog-body').evaluate('''d => {
        const rect = d.getBoundingClientRect();
        const bad = [...d.querySelectorAll('button:not([hidden]),input:not([hidden])')].filter(e => {
            const r = e.getBoundingClientRect();
            return r.width > 0 && (r.right > rect.right + 1.5 || r.left < rect.left - 1.5);
        }).map(e => e.textContent.trim());
        if (d.scrollWidth > d.clientWidth + 2) bad.push([d.scrollWidth, d.clientWidth]);
        return bad;
    }''')
    assert not overflow, overflow


def verify_single_player_and_3d(browser, url):
    # Test with real WebGL (SwiftShader / Chromium GPU) to catch any GLSL shader/uniform errors.
    page = browser.new_page(viewport=dict(width=1280, height=800))
    page.set_default_timeout(14000)
    page_errors, console_errors = [], []
    page.on('pageerror', lambda e: page_errors.append(str(e)))
    page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)

    page.goto(url + '#play')
    page.locator('.city-view.loaded').wait_for()

    def click(action, val=None):
        sel = f'[data-action="{action}"]' + ('' if val is None else f'[data-value="{val}"]')
        if page.locator('dialog[open]').count():
            sel = 'dialog ' + sel
        page.locator(sel + ':visible').first.click()

    # 1. Verify rules copy mentions 两到六人 and 延长到 200 轮
    click('rules')
    rules_text = page.locator('dialog[open] .rules').inner_text()
    assert '两到六人' in rules_text, rules_text
    assert '延长到 200 轮' in rules_text, rules_text
    check_dialog_fit(page)
    click('close')

    # 2. Verify setup dialog: 2..6 seats, lengths up to 200, avatar picker with 6 Hubei names & titles
    click('setup')
    for n in [2, 3, 4, 5, 6]:
        assert page.locator(f'dialog[open] [data-action=seats][data-value="{n}"]').count() == 1
    for length in [12, 20, 32, 50, 80, 100, 150, 200]:
        assert page.locator(f'dialog[open] [data-action=length][data-value="{length}"]').count() == 1

    click('seats', 6)
    click('length', 200)
    check_svg_avatars(page.locator('dialog[open] .seat .avatar'), 6, require_all_distinct=True)
    check_dialog_fit(page)

    # Open avatar picker and inspect all 6 Hubei cultural characters + titles + distinct SVG portraits
    click('avatar', 0)
    cards = page.locator('dialog[open] .characters button')
    assert cards.count() == 6
    check_svg_avatars(cards.locator('.avatar'), 6, require_all_distinct=True)
    for i, (name, title) in enumerate(HEROES):
        text = cards.nth(i).inner_text()
        assert name in text and title in text, (i, name, title, text)
    check_dialog_fit(page)
    # Test avatar picker on narrow 320px phone as well
    page.set_viewport_size(dict(width=320, height=568))
    check_dialog_fit(page)
    page.set_viewport_size(dict(width=1280, height=800))
    click('back')

    # Launch 6-player 200-round 3D match (44-space)
    click('launch')
    page.locator('.city-view.loaded').wait_for()
    state = page.evaluate('k => JSON.parse(localStorage[k])', DATA_KEY)
    assert len(state['players']) == 6 and state['limit'] == 200
    assert [p['name'] for p in state['players']] == [h[0] for h in HEROES]

    # Wait a couple of animation frames in 3D mode (WebGL + actors[6] shader) and verify rendered canvas
    page.evaluate('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))')
    page.wait_for_timeout(300)
    canvas_ok = page.evaluate('''() => {
        const c = document.querySelector('.city-view canvas');
        if (!c || c.width < 100 || c.height < 100) return { ok: false, reason: 'small canvas' };
        return { ok: true, w: c.width, h: c.height };
    }''')
    assert canvas_ok['ok'], canvas_ok
    assert page.locator('.roster.count-6 .player').count() == 6
    check_svg_avatars(page.locator('.roster.count-6 .player .avatar'), 6, require_all_distinct=True)

    # Verify 320px narrow viewport with 200/200 rounds in 3D mode has zero horizontal overflow
    state['round'] = 200
    state['limit'] = 200
    page.evaluate('([k, s]) => localStorage.setItem(k, JSON.stringify(s))', [DATA_KEY, state])
    page.set_viewport_size(dict(width=320, height=678))
    page.reload()
    page.locator('.city-view.loaded').wait_for()
    page.evaluate('document.fonts.ready')
    assert page.locator('.top .counter').inner_text().count('200') == 2
    assert page.locator('.top').evaluate('e => e.clientWidth + 1 >= e.scrollWidth')
    assert page.locator('#tools .arena-tool').evaluate('e => e.getBoundingClientRect().right <= innerWidth')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')

    # Switch to 2D board and verify 6 tokens on Start square + 6-player roster across viewports (44-space)
    page.set_viewport_size(dict(width=1280, height=800))
    click('world')
    assert page.locator('.cell').count() == 44
    assert page.locator('.start .tokens.n-6 .token').count() == 6
    check_svg_avatars(page.locator('.start .tokens.n-6 .token'), 6, require_all_distinct=True)
    for w, h in [(320, 568), (390, 844), (667, 375), (768, 1024), (1280, 800)]:
        page.set_viewport_size(dict(width=w, height=h))
        issues = page.evaluate('''() => {
            const bad = [];
            if (document.documentElement.scrollWidth > innerWidth + 1) bad.push('horizontal scroll');
            const top = document.querySelector('.top');
            if (top.scrollWidth > top.clientWidth + 1) bad.push('top overflow');
            const invite = document.querySelector('#tools .arena-tool').getBoundingClientRect();
            if (invite.right > innerWidth + 1) bad.push('arena-tool clipped');
            for (const el of document.querySelectorAll('.player')) {
                const r = el.getBoundingClientRect();
                if (r.width < 10 || r.height < 10 || r.right > innerWidth + 1 || r.left < -1)
                    bad.push('player box: ' + el.textContent.trim());
            }
            const startRect = document.querySelector('.start').getBoundingClientRect();
            for (const tok of document.querySelectorAll('.start .token')) {
                const r = tok.getBoundingClientRect();
                if (r.width < 6 || r.height < 6 || r.right > startRect.right + 4 || r.left < startRect.left - 4)
                    bad.push('token overflow');
            }
            return bad;
        }''')
        assert not issues, (w, h, issues)

    # Also test 5-player 150-round match on classic 28-space board + settings extend to 200
    page.set_viewport_size(dict(width=1280, height=800))
    click('setup')
    click('seats', 5)
    click('size', 28)
    click('length', 150)
    click('launch')
    st5 = page.evaluate('k => JSON.parse(localStorage[k])', DATA_KEY)
    assert len(st5['players']) == 5 and len(st5['land']) == 28 and st5['limit'] == 150
    assert page.locator('.roster.count-5 .player').count() == 5
    assert page.locator('.start .tokens.n-5 .token').count() == 5
    check_svg_avatars(page.locator('.start .tokens.n-5 .token'), 5, require_all_distinct=True)

    # Extend from 150 to 200 via settings dialog
    click('settings')
    assert page.locator('dialog[open] [data-action=extend][data-value="200"]').count() == 1
    click('extend', 200)
    assert page.evaluate('k => JSON.parse(localStorage[k]).limit', DATA_KEY) == 200
    check_dialog_fit(page)
    click('close')

    # Verify zero page errors and zero WebGL/shader console errors
    assert not page_errors, page_errors
    webgl_errors = [e for e in console_errors if any(k in e.lower() for k in ('webgl', 'shader', 'gl_', 'three', 'uniform', 'syntaxerror', 'typeerror'))]
    assert not webgl_errors, webgl_errors
    page.close()
    print('Single-player 6 Hubei SVGs, 5/6-player boards, 3D WebGL 6 tokens, 200/200 @ 320px OK', flush=True)


def verify_online_six_player_lobby(browser, host_url):
    issues = []
    p = arena_page(browser, issues, 1240, 840)
    p.goto(host_url + '#arena')
    assert '2–6 人联机' in p.locator('.arena-kicker').inner_text()
    picks = p.locator('.arena-pick button')
    assert picks.count() == 6
    check_svg_avatars(picks.locator('.avatar'), 6, require_all_distinct=True)
    for i, (name, title) in enumerate(HEROES):
        txt = picks.nth(i).inner_text()
        assert name in txt and title in txt, (i, name, title, txt)

    # Select 200 rounds and create room
    p.locator('select[name=limit]').select_option('200')
    code = enter(p, '黄鹤房主')
    assert p.locator('.arena-roster > *').count() == 6
    lobby(p, 'scan')
    assert '还空 5 个位子' in p.locator('.arena-kicker').inner_text()
    lobby(p, 'close')
    # Verify status bar shows 等伙计 · 1/6
    assert '等伙计 · 1/6' in p.locator('#room-status').text_content()

    # Join 5 additional players via live HTTP API and mark them ready
    def post(payload):
        req = urllib.request.Request(
            host_url + 'api/arena',
            data=json.dumps(payload).encode('utf-8'),
            headers={'Content-Type': 'application/json'},
            method='POST',
        )
        with urllib.request.urlopen(req, timeout=8) as resp:
            return json.loads(resp.read().decode('utf-8'))

    for i in range(1, 6):
        joined = post({'op': 'join', 'code': code, 'name': f'荆楚客{i}', 'character': i})
        assert joined['you'] == i
        post({'op': 'ready', 'code': code, 'ticket': joined['ticket'], 'revision': joined['revision']})

    # 7th join must be rejected with HTTP 409 FULL
    try:
        post({'op': 'join', 'code': code, 'name': '第七客'})
        raise AssertionError('Expected HTTP 409 FULL for 7th player')
    except urllib.error.HTTPError as err:
        assert err.code == 409, err.code
        body = json.loads(err.read().decode('utf-8'))
        assert (body.get('code') or body.get('error', {}).get('code')) == 'FULL', body

    # Wait for host lobby to reflect all 6 seats and enable Start
    p.locator('[data-lobby=start]:enabled').wait_for()
    assert '6 人同桌' in p.locator('.arena-invite').inner_text()
    check_svg_avatars(p.locator('.arena-roster .avatar'), 6, require_all_distinct=True)

    # Check 6-seat lobby on 320px narrow mobile viewport
    p.set_viewport_size(dict(width=320, height=670))
    assert p.locator('.arena-pane').evaluate('e => e.scrollWidth <= e.clientWidth + 2')

    # Start 6-player 200-round online match and verify narrow 320px toolbar + 6-player roster
    lobby(p, 'start')
    p.locator('#arena[open]').wait_for(state='detached')
    p.locator('.roster.count-6').wait_for()
    p.locator('[data-action=roll]').wait_for()
    assert p.locator('.roster.count-6 .player').count() == 6
    assert '200' in p.locator('.top .counter').inner_text()
    assert p.locator('.top').evaluate('e => e.clientWidth + 1 >= e.scrollWidth')
    assert p.locator('#tools .arena-tool').evaluate('e => e.getBoundingClientRect().right <= innerWidth')
    assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert not issues, issues
    p.close()
    print('Online 6-player 200-round lobby, QR count, 7th FULL, 6-seat start & 320px UI OK', flush=True)


if __name__ == '__main__':
    executable = os.getenv('CHROMIUM_PATH') or shutil.which('chromium') or shutil.which('google-chrome')
    with local_server() as static_url, service() as host_url, sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=executable,
            headless=True,
            args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
        )
        try:
            verify_single_player_and_3d(browser, static_url)
            verify_online_six_player_lobby(browser, host_url)
        finally:
            browser.close()
