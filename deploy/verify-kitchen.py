"""隔离实例真实计时验收。只改本轮随机账号的测试数据，不缩短烹饪时间。"""
import argparse
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
import json
import secrets
import time

import pymysql

from isolated import client


parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--isolated', action='store_true', required=True)
parser.add_argument('--port', type=int, default=8080)
parser.add_argument('--db-port', type=int, default=33389)
parser.add_argument('--fallback-port', type=int, help='同一隔离库上运行的兼容回退包端口')
parser.add_argument('--dining-fallback', action='store_true', help='使用保留三道汤接口的餐厅兼容包')
args = parser.parse_args()
if args.dining_fallback and not args.fallback_port:
    parser.error('餐厅兼容检查需要指定兼容服务端口')
if not __debug__:
    parser.error('需要启用断言')

db = pymysql.connect(host='127.0.0.1', port=args.db_port, user='root', database='lightfresh', autocommit=True)
cur = db.cursor()
a, b, guest = [client(args.port) for _ in range(3)]
login = dict(username='soup_' + secrets.token_hex(7), password=secrets.token_urlsafe(20))
a('/register', login)
b('/login', login)
assert cur.execute('SELECT island_id FROM cyber_island_account WHERE username=%s', (login['username'],)) == 1
key, = cur.fetchone()


def seed(sql, *params):
    assert cur.execute('UPDATE cyber_island SET ' + sql + ',revision=revision+1 WHERE island_id=%s',
                       (*params, key)) == 1


def pantry(data):
    return data['farm']['kitchen']


def action(kind, value='', plot=None):
    return a('/action', dict(type=kind, value=value, plot=plot, revision=a()['revision']))


def life(kind, value='carrotSoup', allowed=(200,)):
    return a('/life', dict(type=kind, value=value, revision=a()['revision']), allowed)


def trial(kind, value):
    return guest('/trial', dict(type=kind, value=value, revision=guest()['revision']))


def race(operation):
    barrier = Barrier(2)

    def run(browser):
        barrier.wait(timeout=5)
        return operation(browser)

    with ThreadPoolExecutor(max_workers=2) as pool:
        return list(pool.map(run, (a, b)))


def once(kind, value='carrotSoup'):
    body = dict(type=kind, value=value, revision=a()['revision'])
    results = race(lambda browser: browser('/life', body, (200, 409)))
    assert sum(r is not None for r in results) == 1, kind
    b('/life', body, (409,))  # 丢包重放，不能再扣或再加
    return next(r for r in results if r)


# 试玩首收真实计时。并行准备旧存档、观赏鱼和三种作物。
starter = trial('PLANT', 'carrot')
seed("""farm=JSON_REMOVE(JSON_SET(farm,'$.produce',2),'$.kitchen'),
        life=JSON_SET(life,'$.houseLevel',3,'$.house',3,'$.fish',JSON_OBJECT('koi',1),
          '$.tank',JSON_ARRAY('jelly'),'$.caughtFish',JSON_ARRAY('koi','jelly')),
        voyage=JSON_SET(voyage,'$.bonds',JSON_OBJECT('jelly',7))""")
old = a()
assert pantry(old)['ingredients'] == {'vegetable': 2}
assert pantry(b()) == pantry(old)
assert pantry(action('PICK_APPLE', '0'))['ingredients'] == {'vegetable': 2, 'apple': 1}
life('COOK', allowed=(400,))
life('COOK', 'koi', (400,))
assert pantry(life('SOUP'))['ingredients']['vegetable'] == 1
for slot, kind in enumerate(('carrot', 'tomato', 'pumpkin')):
    action('PLANT', kind, plot=slot + 3)
    seed('farm=JSON_SET(farm,%s,%s)', f'$.beds[{slot}].readyAt', int(time.time() * 1000) - 500)
    before = a()
    reward = before['seeds'][kind]
    result = action('HARVEST', str(slot + 3))
    assert pantry(result)['ingredients'][kind] == 1
    assert result['coins'] - before['coins'] == reward['reward']
    assert result['xp'] - before['xp'] == reward['xp']
state = b()
assert state['farm']['produce'] == 4
assert pantry(state)['ingredients'] == dict(vegetable=1, apple=1, carrot=1, tomato=1, pumpkin=1)
print('旧通用菜保留，苹果和三种蔬菜单独入库，种植收益不变')

time.sleep(max(0, starter['farm']['beds'][0]['readyAt'] - guest()['serverTime']) / 1000 + .1)
trial('HARVEST', '3')
trial_job = pantry(trial('COOK', 'carrotSoup'))['job']
started = once('COOK')
job = pantry(started)['job']
assert job['readyAt'] - job['startedAt'] == 32_000
assert trial_job['id'] != job['id'] and job['recipe'] == 'carrotSoup'
assert started['farm']['produce'] == 3 and pantry(started)['ingredients']['carrot'] == 0
for kind in ('EAT', 'SERVE', 'COOK', 'SOUP'):
    life(kind, allowed=(400,))
assert pantry(action('PICK_APPLE', '1'))['job'] == job
before = b()
assert pantry(before)['ingredients']['apple'] == 2
assert pantry(before)['job'] == job and pantry(before)['dishes'] == {}
photo = a('/album', {})['scene']
assert photo['cooking'] and not {'farm', 'ingredients', 'job'} & photo.keys()
assert job['id'] not in json.dumps(photo)
peers = a('/harbor', {'host': ''})['people']
assert peers[0]['cooking'] and job['id'] not in json.dumps(peers)
b('/logout', {})
assert pantry(b('/login', login))['job'] == job
cur.execute('SELECT farm FROM cyber_island WHERE island_id=%s', (key,))
assert json.loads(cur.fetchone()[0])['kitchen']['job'] == job
if args.fallback_port:
    fallback = client(args.fallback_port)
    previous = fallback('/login', login)
    assert pantry(previous)['job'] == job
    if args.dining_fallback:
        assert set(previous['rules']['recipes']) == {'carrotSoup', 'tomatoSoup', 'pumpkinSoup'}
        assert pantry(previous)['restaurant'] == pantry(b())['restaurant']
    else:
        assert 'recipes' not in previous['rules']
    assert fallback('/album')['entries'][0]['scene']['cooking']
    fallback('/action', dict(type='PICK_APPLE', value='2', revision=previous['revision']))
    before = b()
    assert pantry(before)['ingredients']['apple'] == 3 and pantry(before)['job'] == job
    print('兼容版可读写烹饪中存档和相册，重新切换后任务仍在')
print('两个独立登录会话并发开锅只扣一次。后台摘果、重登、落库、试玩和相册隐私通过')

time.sleep(max(0, job['readyAt'] - b()['serverTime']) / 1000 + .1)
ready, repeated = race(lambda browser: browser())
assert pantry(ready) == pantry(repeated) == pantry(a())
assert not a('/harbor', {'host': ''})['people'][0].get('cooking')
assert pantry(ready)['job'] is None and not ready['farm']['guide']
assert pantry(ready)['made'] == 1 and pantry(ready)['dishes'] == {'carrotSoup': 1}
assert pantry(ready)['firstAt'] == job['readyAt'] and pantry(ready)['bestQuality'] == 'normal'
entries = a('/diary?kind=MEMORY')['entries']
assert sum('暖心胡萝卜汤' in row['text'] for row in entries) == 1
assert pantry(guest())['made'] == 1 and pantry(guest())['dishes'] == {'carrotSoup': 1}
assert trial('EAT', 'carrotSoup')['life']['bond'] == 3
print('真实 32 秒到期，跨端并发读只发放一份成品和首次记录，试玩可直接享用')

def on_table(placed):
    saved = pantry(b())
    assert saved['table'] is placed and saved['dishes']['carrotSoup'] == int(not placed)


once('SERVE')
on_table(True)
snap = a('/album', {})['scene']
assert snap['table'] and not snap.get('cooking')
life('EAT', allowed=(400,))
life('SERVE', allowed=(400,))
once('STORE')
on_table(False)
life('STORE', allowed=(400,))
once('SERVE')
once('EAT', 'table')
life('EAT', 'table', (400,))
after = a()
assert not pantry(after)['table'] and pantry(after)['dishes']['carrotSoup'] == 0
assert after['life']['bond'] == before['life']['bond'] + 3
for field in ('coins', 'xp', 'collection'):
    assert after[field] == before[field]
for field in ('fish', 'tank', 'caughtFish', 'voyage', 'catLook'):
    assert after['life'][field] == old['life'][field]
assert a('/album')['entries'][0]['scene']['table']
if args.fallback_port:
    assert fallback('/album')['entries'][0]['scene']['table']
    fallback('/life', dict(type='SOUP', revision=fallback()['revision']))
    assert pantry(b())['ingredients']['vegetable'] == 0
else:
    assert pantry(life('SOUP'))['ingredients']['vegetable'] == 0
assert pantry(life('SOUP'))['ingredients']['tomato'] == 0
assert pantry(life('SOUP'))['ingredients']['pumpkin'] == 0
life('SOUP', allowed=(400,))
assert a()['farm']['produce'] == 0 and pantry(a())['ingredients']['apple'] == (3 if args.fallback_port else 2)
db.close()
print('并发摆桌、收回、享用和重放通过，亲密度只增加一次，鱼类及原有厨房兼容')
