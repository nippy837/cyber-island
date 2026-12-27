"""本地真实时钟与 HTTP 回归，使用全新随机账号和试玩岛，只在本地隔离库给新账号放一份原料。

python3 deploy/verify-work.py --isolated --port 8080 --db-port 33389
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
import json
import math
import secrets
import time

import pymysql
from isolated import client

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--isolated', action='store_true', required=True)
parser.add_argument('--port', type=int, default=8080)
parser.add_argument('--db-port', type=int, default=33389)
args = parser.parse_args()
if not __debug__:
    parser.error('需要开启断言')

TAP = [[.5, .5, 0], [.5, .5, 300], [.5, .5, 600]]
WIPE = [[.05, .1, 0], [.55, .1, 180], [.94, .1, 330], [.94, .68, 470], [.52, .68, 640], [.08, .68, 840]]
POUR = [[.1, .2, 0], [.5, .4, 140], [.9, .8, 300]]
CIRCLE = [[.5 + .43 * math.cos(i * .65), .5 + .43 * math.sin(i * .65), 70 * i] for i in range(11)]


def credentials():
    return dict(username='work_' + secrets.token_hex(7), password=secrets.token_urlsafe(20))


def island(veg):
    api, login = client(args.port), credentials()
    if veg:
        api('/register', login)
        with pymysql.connect(host='127.0.0.1', port=args.db_port, user='root', database='lightfresh',
                             autocommit=True) as db, db.cursor() as cur:
            assert cur.execute('SELECT island_id FROM cyber_island_account WHERE username=%s',
                               (login['username'],)) == 1
            key, = cur.fetchone()
            assert cur.execute("""UPDATE cyber_island SET revision=revision+1,
                farm=JSON_SET(farm,'$.kitchen.ingredients',JSON_OBJECT(%s,1))
                WHERE island_id=%s""", (veg, key)) == 1
        return api, login
    planted = call(api, 'PLANT', 'carrot', '/trial', plot=3)
    wait(planted, planted['farm']['beds'][0]['readyAt'])
    call(api, 'HARVEST', '3', '/trial')
    return api, login


def call(api, kind, value='', route='/life', allowed=(200,), **extra):
    return api(route, dict(type=kind, value=value, revision=api()['revision'], **extra), allowed)


def kitchen(state):
    return state['farm']['kitchen']


def wait(state, target):
    time.sleep(max(0, target - state['serverTime']) / 1000 + .05)


def stage(state, second):
    job = kitchen(state)['job']
    work = job.get('work', {})
    p, at = work.get('progress', 0), work.get('at', job['startedAt'])
    wait(state, at + (second / 32 - p) * (job['readyAt'] - at) / (1 - p))


def cook(veg, ideal):
    api, login = island(veg)
    route = '/life' if veg else '/trial'
    recipe = (veg or 'carrot') + 'Soup'
    initial = api()
    state = call(api, 'COOK', recipe, route)
    start = kitchen(state)['job']
    assert kitchen(state)['ingredients'][veg or 'carrot'] == 0

    def work(kind, path=None, allowed=(200,), **kwargs):
        nonlocal state
        payload = dict(id=start['id'], kind=kind, path=path) | kwargs
        result = call(api, 'WORK', route=route, allowed=allowed, work=payload)
        if result:
            state = result
        return kitchen(state)['job']

    for invalid in (None, TAP[:2], [None] * 3, TAP * 17, [TAP[0]] * 3, [[2, .5, 0], *TAP[1:]],
                    [TAP[0], TAP[1], [.2, .5, 12001]]):
        assert work('wash', invalid, (400,)) == start
    assert work('wash', WIPE) == work('cut', begin=True) == start
    stage(state, 3.2)
    assert work('wash', WIPE, id='another-pot') == start
    held = work('wash', begin=True)
    assert held['readyAt'] - start['readyAt'] == 4000 and work('wash', begin=True) == held
    assert work('wash', TAP) == held
    time.sleep(.33)
    partial = work('wash', WIPE[:3])
    assert partial['work']['washMask'] == 63 and not partial['work']['helped']
    assert work('wash', WIPE[:3]) == partial
    time.sleep(.84)
    washed = work('wash', WIPE)
    saved = held['work']['at'] - washed['work']['at']
    assert 0 < saved <= 4000
    assert held['readyAt'] - washed['readyAt'] == 650 + saved and work('wash', WIPE) == washed
    assert washed['work']['helped'] == ['wash'] and 'path' not in json.dumps(washed['work'])

    stage(state, 7.3)
    assert work('wash', begin=True) == washed
    assert work('cut', list(reversed(TAP)), (400,)) == washed
    assert work('cut', [[.2, .8, 0], [.2, .5, 160], [.2, .1, 320]]) == washed
    for u in (.11, .11, .14, .21, .31, .41, .51, .61, .71, .81, .91):
        cut = work('cut', [[u, .2, 0], [u, .52, 105], [u, .8, 215]])
    assert cut['work']['cuts'] == [.11, .21, .31, .41, .51, .61, .71, .81]
    assert washed['readyAt'] - cut['readyAt'] == 850
    if not veg:
        registered = api('/register', dict(**login, keepTrial=True, revision=state['revision']))
        assert kitchen(registered)['job'] == cut
        route = '/life'
    other = client(args.port)
    assert kitchen(other('/login', login))['job'] == cut
    api = other
    stage(state, 12.4)
    assert work('pour', TAP) == cut
    poured = work('pour', POUR)
    assert cut['readyAt'] - poured['readyAt'] == 350
    stage(state, 15.4)
    order = ('heat', 'stir') if veg == 'pumpkin' else ('stir', 'heat')
    stove = work(order[0], begin=True)
    assert stove['readyAt'] == poured['readyAt'] + 6000 and work(order[1], begin=True) == stove
    assert work('stir', TAP) == work('stir', CIRCLE[:4]) == stove
    assert work('heat', [[.2, .5, 0], [.4, .5, 120], [1, .5, 235]]) == stove
    # 首项单独完成保留最多 1.8 秒，慢操作只留原有余量，第二项达标就释放。
    if veg == 'tomato':
        time.sleep(3.9)
    for i, kind in enumerate(order):
        trace = CIRCLE if kind == 'stir' else [[.1, .5, 0], [.2, .5, 120], [ideal, .5, 235]]
        time.sleep(trace[-1][2] / 1000)
        changed = work(kind, trace)
        at = min(stove['work']['at'], state['serverTime'] + (0 if i else 1800))
        assert changed['work']['at'] == at
        unused = stove['work']['at'] - at
        assert stove['readyAt'] - changed['readyAt'] == unused + (1100 if kind == 'stir' else 350)
        assert work(kind, trace) == changed
        saved += unused
        stove = changed

    stage(state, 26.3)
    ladled = work('ladle', POUR)
    assert stove['readyAt'] - ladled['readyAt'] == 350
    stage(state, 28.8)
    assert work('garnish', POUR, item='invalid') == ladled
    assert work('garnish', [[.2, .5, 0], [.6, .3, 80], [1, 0, 220]], item='herb') == ladled
    plating = work('garnish', begin=True)
    assert plating['readyAt'] == ladled['readyAt'] + 6000
    if veg == 'tomato':
        time.sleep(3.7)
    for i, x in enumerate((.2, .2, .3, .4, .5, .6, .7, .8)):
        time.sleep(.21)
        decorated = work('garnish', [[.5, 1, 0], [x, .8, 80], [x, .5, 210]], item='seed', angle=.34)
        if i == 0:
            release = min(plating['work']['at'], state['serverTime'] + 2500)
            saved += plating['work']['at'] - release
        assert decorated['work']['at'] == release
    stored = decorated['work']['garnish']
    assert [g['x'] for g in stored] == [.2, .3, .4, .5, .6, .7]
    assert len(decorated['work']['helped']) == 7
    assert 12000 <= decorated['readyAt'] + saved - start['readyAt'] < 12300
    wait(state, decorated['readyAt'])
    result = api()
    k = kitchen(result)
    assert k['job'] is None and k['lastGarnishRecipe'] == recipe and k['lastGarnish'] == stored
    assert k['made'] == 1 and k['bestQuality'] == 'careful' and k['dishes'] == {recipe: 1}
    assert k['firstMade'][recipe] == decorated['readyAt'] and initial['coins'] == result['coins']
    assert work('ladle', POUR) is None and kitchen(api()) == k
    assert kitchen(call(api, 'SERVE', recipe))['tableGarnish'] == stored
    assert kitchen(call(api, 'STORE', recipe))['lastGarnish'] == stored
    after = call(api, 'EAT', recipe)
    assert not kitchen(after).get('lastGarnish') and kitchen(after)['dishes'] == {recipe: 0}
    assert api()['life']['bond'] - result['life']['bond'] == result['rules']['recipes'][recipe]['bond']
    print(recipe, '真实计时、七步手势、重复提交、跨端恢复、出锅、摆桌与享用通过')


def timeout():
    """每步接管都不操作，反复点也不能续期，最后登出让小猫独自出锅。"""
    api, login = island('carrot')
    state = call(api, 'COOK', 'carrotSoup')
    start = kitchen(state)['job']
    deadline = start['readyAt']
    for kind, second, hold in (('wash', 3.3, 4), ('cut', 7.6, 7), ('pour', 12.3, 4),
                               ('heat', 15.5, 6), ('ladle', 26.3, 4), ('garnish', 28.9, 6)):
        stage(state, second)
        first = dict(id=start['id'], kind=kind, begin=True)
        state = call(api, 'WORK', work=first)
        deadline += hold * 1000
        job = kitchen(state)['job']
        assert job['readyAt'] == deadline and job['work']['at'] == state['serverTime'] + hold * 1000
        if kind == 'heat':
            first['kind'] = 'stir'
        assert kitchen(call(api, 'WORK', work=first))['job'] == job
        assert not job['work']['helped']
    assert deadline == start['readyAt'] + 31000
    api('/logout', {})
    wait(state, deadline)
    saved = kitchen(client(args.port)('/login', login))
    assert saved['job'] is None and saved['dishes'] == {'carrotSoup': 1}
    assert saved['made'] == 1 and saved['bestQuality'] == 'normal'
    print('重复接管和中途登出不续时、不额外扣菜或加分，小猫按截止时间自行收尾')


def service():
    api, _ = island('carrot')
    initial = api()
    state = call(api, 'OPEN', 'carrotSoup')

    def shift():
        return kitchen(state)['restaurant']['shift']

    def guest():
        g, = shift()['guests']
        return g

    def advance(phase):
        nonlocal state
        wait(state, guest()['until'] if shift()['guests'] else shift()['nextAt'])
        state = call(api, 'TICK')
        assert guest()['phase'] == phase

    def serve(kind, path, target, count):
        nonlocal state
        assert shift()['hearts'] == count - 1
        for trace, identity in ((TAP, target), (path, target + '0'), (path, target), (path, target)):
            state = call(api, 'WORK', work=dict(id=identity, kind=kind, path=trace))
            assert shift()['hearts'] == (count if trace == path and identity == target else count - 1)
        assert kind in guest()['helped']

    advance('arrive')
    state = call(api, 'HELP', 'rabbit:hello')
    assert shift()['hearts'] == 0
    for phase in ('menu', 'seat', 'cook'):
        advance(phase)
    target = f"{shift()['id']}:{guest()['id']}:{guest()['orderedAt']}"
    time.sleep(.35)
    serve('water', POUR, target, 1)
    stage(state, 29)
    job = kitchen(state)['job']
    state = call(api, 'WORK', work=dict(id=job['id'], kind='garnish', item='basil',
                                        path=[[.6, 1, 0], [.6, .7, 130], [.5, .5, 250]]))
    assert shift()['hearts'] == 2
    advance('deliver')
    assert guest()['garnish'] == [dict(item='basil', x=.5, y=.5, angle=0)]
    due = guest()['until']
    serve('deliver', POUR, target, 3)
    assert guest()['until'] < due
    advance('eat')
    advance('pay')
    state = call(api, 'HELP', 'rabbit:collect')
    assert shift()['hearts'] == 3
    advance('clean')
    due = guest()['until']
    serve('clean', WIPE, target, 4)
    assert guest()['until'] < due
    advance('leave')
    wait(state, guest()['until'])
    final = call(api, 'TICK')
    assert kitchen(final)['restaurant']['shift'] is None
    report = kitchen(final)['restaurant']['report']
    assert report['income'] == 8 and api()['coins'] - initial['coins'] == 8 + report['tips']
    print('餐厅现做点缀、倒水、送餐、清台、旧点击不加分与单次收银通过')


with ThreadPoolExecutor(max_workers=5) as pool:
    runs = [pool.submit(service), pool.submit(timeout)]
    runs.extend(pool.submit(cook, veg, ideal) for veg, ideal in ((None, .62), ('tomato', .49), ('pumpkin', .38)))
    for task in reversed(runs):
        task.result()
