"""隔离实例验收。仅写本轮随机账号，营业和烹饪使用真实时间。

python3 deploy/verify-dining.py --isolated
JDK 21 下加 --jar backend/target/cyber-island.jar，启动独立临时实例并在营业中重启。
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
import json
from pathlib import Path
import secrets
import shutil
import socket
import subprocess
import tempfile
from threading import Barrier
import time

import pymysql
from isolated import client


parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--isolated', action='store_true', required=True)
parser.add_argument('--port', type=int, default=8080, help='已启动的本地服务端口，指定 --jar 时另选空闲端口')
parser.add_argument('--db-port', type=int, default=33389)
parser.add_argument('--jar', type=Path, help='可选，启用真实 JVM 重启测试')
args = parser.parse_args()
if not __debug__:
    parser.error('需要开启断言')


@contextmanager
def local_server():
    """只重启本脚本启动的子进程，不接管其他测试或开发服务。"""
    if not args.jar:
        yield lambda: None
        return
    java = shutil.which('java')
    assert java and args.jar.is_file(), '请提供 JDK 21 和可运行的测试包'
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        args.port = sock.getsockname()[1]
    with tempfile.TemporaryDirectory() as tmp:
        process = None

        def stop():
            if process and process.poll() is None:
                process.terminate()
                process.wait(timeout=40)

        def restart():
            nonlocal process
            stop()
            process = subprocess.Popen([java, '-Xmx320m', '-jar', str(args.jar.resolve())], cwd=tmp,
                                       stdout=subprocess.DEVNULL, env=dict(
                                           SERVER_ADDRESS='127.0.0.1', SERVER_PORT=str(args.port),
                                           DB_URL=f'jdbc:mysql://127.0.0.1:{args.db_port}/lightfresh'
                                                  '?connectionTimeZone=Asia/Shanghai&allowPublicKeyRetrieval=true&useSSL=false',
                                           DB_USER='root', DB_PASSWORD='', COOKIE_SECURE='false', MUSIC_DIR=tmp))
            for _ in range(200):
                assert process.poll() is None, 'JVM 启动失败，请检查 JDK 21、测试包及隔离库'
                try:
                    with socket.create_connection(('127.0.0.1', args.port), timeout=.2):
                        return
                except OSError:
                    time.sleep(.2)
            raise TimeoutError('隔离应用未启动')

        try:
            restart()
            yield restart
        finally:
            stop()


def account():
    api = client(args.port)
    login = dict(username='dine_' + secrets.token_hex(7), password=secrets.token_urlsafe(20))
    api('/register', login)
    assert cur.execute('SELECT island_id FROM cyber_island_account WHERE username=%s', (login['username'],)) == 1
    key, = cur.fetchone()
    return api, login, key


def seed(key, fields, *values):
    assert cur.execute('UPDATE cyber_island SET ' + fields + ',revision=revision+1 WHERE island_id=%s',
                       (*values, key)) == 1


def kitchen(state):
    return state['farm']['kitchen']


def dining(state):
    return kitchen(state)['restaurant']


def call(api, kind, value='', allowed=(200,), path='/life', **extra):
    return api(path, dict(type=kind, value=value, revision=api()['revision'], **extra), allowed)


def once(kind, value='', path='/life', **extra):
    body = dict(type=kind, value=value, revision=a()['revision'], **extra)
    gate = Barrier(2)

    def send(browser):
        gate.wait(timeout=5)
        return browser(path, body, (200, 409))

    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(send, (a, b)))
    winner, = [r for r in results if r]
    b(path, body, (409,))  # 网络超时后旧请求重放
    return winner


def old_save():
    old = [a()['serverTime'] + 540000] + [0] * 11
    # 旧厨房只有 table 标记，无菜名、分品类记录或餐厅字段。
    seed(key, """apple_ready_at=%s, farm=JSON_SET(farm, '$.kitchen',
         JSON_OBJECT('table',true,'dishes',JSON_OBJECT(),'ingredients',JSON_OBJECT(),
                     'made',2,'firstAt',1670000000000,'bestQuality','normal'))""", json.dumps(old))
    st = b()
    assert st['appleReadyAt'] == old + [0] * 6
    assert kitchen(st)['tableRecipe'] == 'carrotSoup' and kitchen(st)['table']
    assert kitchen(once('STORE', 'carrotSoup'))['dishes'] == {'carrotSoup': 1}
    picked = once('PICK_APPLE', '12', '/action')
    assert picked['coins'] == st['coins'] + 2 and picked['xp'] == st['xp'] + 1
    assert kitchen(picked)['ingredients'] == {'apple': 1}
    assert picked['appleReadyAt'] == old + [picked['serverTime'] + 600000] + [0] * 5
    call(a, 'PICK_APPLE', '12', (400,), '/action')
    call(a, 'PICK_APPLE', '18', (400,), '/action')
    call(a, 'LAYOUT', 'foodTree:14.65,-0.1,84')
    call(a, 'STOW', 'foodTree')
    call(a, 'PICK_APPLE', '17', (400,), '/action')
    call(a, 'RESTORE', 'foodTree')
    assert b()['appleReadyAt'] == picked['appleReadyAt']
    second = once('PICK_APPLE', '17', '/action')
    assert second['appleReadyAt'][:17] == picked['appleReadyAt'][:17]
    assert second['appleReadyAt'][17] > second['appleReadyAt'][12]
    call(a, 'STOW', 'foodTable0')
    call(a, 'STOW', 'foodTable1')
    call(a, 'OPEN', 'carrotSoup', (400,))
    call(a, 'RESTORE', 'foodTable1')
    call(a, 'RESTORE', 'foodTable0')
    print('旧厨房摆桌、旧树 12 个果位、新果独立成熟、收纳和移动、无餐桌禁止开业通过')


def friend_and_crops():
    visitor, identity, visitor_key = account()
    seed(visitor_key, 'xp=200')
    assert cur.execute('UPDATE cyber_island_wallet SET coins=300 WHERE island_id=%s', (visitor_key,)) == 1
    visitor('/friends', dict(type='ADD', username=login['username']))
    a('/friends', dict(type='ACCEPT', username=identity['username']))
    call(visitor, 'BUY', 'boat', path='/action')
    call(a, 'PLANT', 'carrot', path='/action', plot=3)
    seed(key, "farm=JSON_SET(farm,'$.beds[0].readyAt',%s)", a()['serverTime'] - 100)
    before = a()
    dest = visitor('/visit', dict(username=login['username'], revision=visitor()['revision']))['destination']
    assert dest['appleReadyAt'] == before['appleReadyAt']
    assert not {'kitchen', 'ingredients', 'restaurant', 'farm'} & dest.keys()
    call(visitor, 'PICK_APPLE', '13', (400,), '/interact', username=login['username'])
    call(visitor, 'PICK_APPLE', '13', path='/action', username=login['username'])
    assert a()['appleReadyAt'] == before['appleReadyAt'] and visitor()['appleReadyAt'][13] > 0
    crop = dict(plot=3, kind='carrot', readyAt=dest['beds'][0]['readyAt'])
    call(visitor, 'STEAL', path='/interact', crop=crop, username=login['username'])
    result = once('HARVEST', '3', '/action')
    assert result['coins'] == before['coins'] + 3 and kitchen(result)['ingredients']['carrot'] == 1
    assert a()['rules']['recipes']['carrotSoup']['price'] == 8
    # 营业中的岛主不能同时在港口接收喂食。访客只看到忙碌标记。
    call(a, 'OPEN', 'carrotSoup')
    visit = visitor('/visit', dict(username=login['username'], revision=visitor()['revision']))['destination']
    assert visit['cooking'] and 'restaurant' not in visit
    call(visitor, 'FEED', '', (400,), '/interact', username=login['username'])
    call(a, 'CLOSE')
    print('好友只能摘自己的苹果，偷菜仅分走收获金币，仍得一份食材且汤价不变')
    return visitor, identity, visitor_key


def prep(other, veg):
    api, identity, other_key = other
    seed(other_key, "farm=JSON_SET(farm,'$.kitchen.ingredients',JSON_OBJECT(%s,1))", veg)
    name = veg + 'Soup'
    recipe = api()['rules']['recipes'][name]
    assert recipe['ingredients'] == {veg: 1}
    assert recipe['price'] == 5 + (api()['seeds'][veg]['reward'] + 1) // 2
    job = kitchen(call(api, 'COOK', name))['job']
    assert job['readyAt'] - job['startedAt'] == recipe['seconds'] * 1000
    call(api, 'COOK', name, (400,))
    call(api, 'OPEN', name, (400,))
    return identity, job


def enjoy(identity, job):
    api = client(args.port)
    st = api('/login', identity)
    time.sleep(max(0, job['readyAt'] - st['serverTime']) / 1000 + .1)
    recipe = job['recipe']
    ready = api()
    assert kitchen(ready)['job'] is None and kitchen(ready)['dishes'] == {recipe: 1}
    assert kitchen(ready)['firstMade'][recipe] == job['readyAt']
    call(api, 'SERVE', recipe)
    assert kitchen(api())['tableRecipe'] == recipe
    call(api, 'STORE', recipe)
    call(api, 'EAT', recipe)
    call(api, 'EAT', recipe, (400,))
    assert api()['life']['bond'] == ready['life']['bond'] + ready['rules']['recipes'][recipe]['bond']
    assert api()['coins'] == ready['coins']


def auto_start():
    # 试玩首收走真实 8 秒，营业中转入账号。之后只发在线心跳，不暂停、不帮助、不手动收摊。
    api = client(args.port)
    started = call(api, 'PLANT', 'carrot', path='/trial', plot=3)
    time.sleep((started['farm']['beds'][0]['readyAt'] - started['serverTime']) / 1000 + .05)
    before = call(api, 'HARVEST', '3', path='/trial')
    opened = call(api, 'OPEN', 'carrotSoup', path='/trial')
    login = dict(username='dine_' + secrets.token_hex(7), password=secrets.token_urlsafe(20))
    saved = api('/register', dict(**login, keepTrial=True, revision=opened['revision']))
    assert kitchen(saved) == kitchen(opened)
    return api, login, before['coins']


def service(restart, auto, auto_login, opening):
    for value in ('carrotSoup,unknown', 'tomatoSoup', 'apple'):
        call(a, 'OPEN', value, (400,))
    voyage = call(a, 'VOYAGE', 'tide')['life']['voyage']['run']
    call(b, 'OPEN', 'carrotSoup', (400,))
    assert b()['life']['voyage']['run'] == voyage and dining(b())['shift'] is None
    call(b, 'LAND')
    initial = a()
    state = once('OPEN', 'carrotSoup')
    call(b, 'VOYAGE', 'tide', (400,))
    for action in ('COOK', 'SERVE', 'EAT', 'SOUP', 'EXPLORE', 'STOW', 'OPEN'):
        call(a, action, 'carrotSoup', (400,))
    print('两端出海和开业互斥，航程保留，返航后可以正常开业')
    # 客户端随请求附带的伪时间和钱包不能推进营业或改变余额。
    state = once('TICK', now=9999999999999, coins=99999999, budget=999999, serverTime=9999999999999)
    assert not dining(state)['shift']['guests'] and a()['coins'] == initial['coins']
    events = set()
    tickets = {}
    while (s := dining(state)['shift']):
        assert state['serverTime'] - initial['serverTime'] < 260000
        guests = s['guests']
        assert len(guests) == len(set(g['table'] for g in guests)) <= 2
        assert kitchen(b()) == kitchen(state)
        for g in guests:
            ticket = g['budget'], g['mood'], g['hunger'], g['table']
            assert tickets.setdefault(g['id'], ticket) == ticket
            assert 0 <= g['paid'] <= g['budget'] and g['courses'] <= 1
            events.add(g['phase'])
        if 'cook' in events and 'paused' not in events:
            job = kitchen(state)['job']
            assert job['recipe'] == 'carrotSoup' and job['readyAt'] - job['startedAt'] == 32000
            assert kitchen(state)['ingredients']['carrot'] == kitchen(state)['dishes']['carrotSoup'] == 0
            assert {g['id']: g['ready'] for g in guests} == {'rabbit': True, 'bear': False}
            snap = a('/album', {})['scene']
            assert not {'restaurant', 'kitchen', 'farm', 'budget'} & snap.keys() and job['id'] not in json.dumps(snap)
            time.sleep(max(0, job['startedAt'] + 3150 - state['serverTime']) / 1000)
            state = once('HELP', 'bear:wash')
            assert kitchen(state)['job'] == job and dining(state)['shift']['hearts'] == 0
            begin = dict(id=job['id'], kind='wash', begin=True)
            held = once('WORK', work=begin)
            frozen = kitchen(held)['job']
            assert frozen['work']['at'] == held['serverTime'] + 4000
            assert frozen['readyAt'] == job['readyAt'] + 4000
            assert kitchen(once('WORK', work=begin))['job'] == frozen
            wipe = dict(id=job['id'], kind='wash', path=[
                [.05, .1, 0], [.55, .1, 180], [.94, .1, 330], [.94, .68, 470], [.52, .68, 640], [.08, .68, 840]])
            time.sleep(.33)
            partial = once('WORK', work={**wipe, 'path': wipe['path'][:3]})
            assert kitchen(partial)['job']['work']['washMask'] == 63
            paused = once('PAUSE')
            call(a, 'TICK', allowed=(400,))
            call(a, 'HELP', 'bear:wash', (400,))
            call(a, 'WORK', allowed=(400,), work=wipe)
            cur.execute('SELECT farm FROM cyber_island WHERE island_id=%s', (key,))
            assert json.loads(cur.fetchone()[0])['kitchen'] == kitchen(paused)
            for browser in (a, b):
                browser('/logout', {})
            in_progress = kitchen(auto())
            assert in_progress['job'] and in_progress['restaurant']['shift']['pausedAt'] == 0
            restart()
            auto = client(args.port)
            assert kitchen(auto('/login', auto_login)) == in_progress
            for browser in (a, b):
                fresh = browser('/login', login)
                assert kitchen(fresh) == kitchen(paused)
            resumed = once('RESUME_SHIFT')
            elapsed = resumed['serverTime'] - paused['serverTime']
            assert kitchen(resumed)['job']['readyAt'] == frozen['readyAt'] + elapsed
            assert kitchen(resumed)['job']['work']['at'] == frozen['work']['at'] + elapsed
            assert kitchen(resumed)['job']['work']['washMask'] == 63
            time.sleep(.84)
            washed = once('WORK', work=wipe)
            state = once('WORK', work=wipe)
            finished = kitchen(state)['job']
            assert finished == kitchen(washed)['job']
            used = washed['serverTime'] - held['serverTime'] - elapsed
            assert 0 < used < 4000 and finished['readyAt'] == job['readyAt'] + elapsed + used - 650
            assert finished['work']['at'] == washed['serverTime']
            assert finished['work']['helped'] == ['wash'] and dining(state)['shift']['hearts'] == 1
            bear, = [g for g in dining(state)['shift']['guests'] if g['id'] == 'bear']
            assert bear['waitCredit'] == used and bear['until'] == finished['readyAt']
            events.update(('paused', 'helped'))
            print('备餐优先、现做预留、暂停、接续擦洗和恢复通过，' + ('已重启 JVM' if args.jar else '仅重新登录'))
            continue
        if 'pay' in events and 'closed' not in events:
            state = once('CLOSE')
            assert dining(state)['shift']['closing']
            events.add('closed')
            continue
        due = [g['until'] for g in guests] + [s['nextAt']]
        delay = min([4500] + [t - state['serverTime'] for t in due if t > state['serverTime']])
        time.sleep(delay / 1000 + .05)
        state = once('TICK')
        if dining(auto())['shift']:
            call(auto, 'TICK')
    assert {'arrive', 'menu', 'seat', 'cook', 'deliver', 'eat', 'pay', 'clean', 'leave', 'helped', 'closed'} <= events
    after = b()
    assert dining(after) == dining(state)
    report = dining(after)['report']
    assert report['guests'] == 2 and report['sold'] == {'carrotSoup': 2} and report['income'] == 16
    assert report['income'] + report['tips'] == after['coins'] - initial['coins']
    assert kitchen(after)['made'] == 3 and kitchen(after)['prepared'] == {'carrotSoup': 3}
    assert kitchen(after)['firstMade'] == {'carrotSoup': 1670000000000}
    assert kitchen(after)['job'] is None and kitchen(after)['dishes']['carrotSoup'] == 0
    friends = dining(after)['friends']
    assert sum(f['spent'] for f in friends.values()) == after['coins'] - initial['coins']
    assert all(f['visits'] == 1 and f['favorite'] == 'carrotSoup' for f in friends.values())
    assert report['bond'] == {name: f['bond'] for name, f in friends.items()}
    entries = [e for e in a('/wallet')['entries'] if e['reason'] == '餐厅营业']
    assert len(entries) == 2 and sum(e['coins'] for e in entries) == after['coins'] - initial['coins']
    for action in ('TICK', 'CLOSE', 'OPEN'):
        call(a, action, 'carrotSoup', (400,))
    assert b()['coins'] == after['coins']
    print('双端并发、重复协作、提前打烊、钱包两笔流水及顾客记忆核对通过', report)
    while dining(auto())['shift']:
        assert auto()['serverTime'] - initial['serverTime'] < 200000
        time.sleep(1)
        call(auto, 'TICK')
    final = auto()
    report = dining(final)['report']
    assert report['sold'] == {'carrotSoup': 1} and report['income'] == 8
    assert final['coins'] == opening + report['income'] + report['tips']
    assert kitchen(final)['made'] == 1 and kitchen(final)['job'] is None
    assert not kitchen(final)['dishes'] and kitchen(final)['ingredients']['carrot'] == 0
    print('试玩营业转账号、未暂停的自动现做、清台收摊及余额通过', report)


def offline():
    seed(key, "farm=JSON_SET(farm,'$.kitchen.ingredients.carrot',9)")
    before = a()
    assert dining(once('OPEN', 'carrotSoup'))['shift']['cursor'] == 2  # 上一场接待了两人
    # 仅为这个无在途订单的测试场次构造已离线一天的存档。
    past = before['serverTime'] - 86400000
    seed(key, """farm=JSON_SET(farm,'$.kitchen.restaurant.shift.startedAt',%s,
          '$.kitchen.restaurant.shift.lastAt',%s,'$.kitchen.restaurant.shift.nextAt',%s,
          '$.kitchen.restaurant.shift.endsAt',%s)""", past, past, past + 9500, past + 210000)
    result = once('TICK')
    assert dining(result)['shift'] is None and dining(result)['report']['guests'] == 0
    assert dining(result)['friends'] == dining(before)['friends']
    assert a()['coins'] == before['coins'] and kitchen(result)['ingredients'] == kitchen(before)['ingredients']
    print('离线一天不补客、不扣菜、不发币')


with local_server() as restart, pymysql.connect(host='127.0.0.1', port=args.db_port, user='root',
                                               database='lightfresh', autocommit=True) as db:
    cur = db.cursor()
    a, login, key = account()
    b = client(args.port)
    b('/login', login)
    old_save()
    visitor = friend_and_crops()
    jobs = [prep(visitor, 'tomato'), prep(account(), 'pumpkin')]
    service(restart, *auto_start())
    for pair in jobs:
        enjoy(*pair)
    print('两份独立的番茄汤与南瓜浓汤真实计时、享用及亲密度通过')
    offline()
