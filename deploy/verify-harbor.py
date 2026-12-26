"""仅在隔离实例上运行。先用 API 创建随机账号，再为这几个账号准备等级、余额和提前成熟的作物。"""
import argparse
import json
import subprocess
from pathlib import Path
import secrets
import time
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

import pymysql

from isolated import client

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--isolated', action='store_true', required=True)
parser.add_argument('--port', type=int, default=8080)
parser.add_argument('--db-port', type=int, default=33389)
args = parser.parse_args()
if not __debug__:
    parser.error('测试需要开启断言')

db = pymysql.connect(host='127.0.0.1', port=args.db_port, user='root', database='lightfresh', autocommit=True)
cur = db.cursor()


def player():
    api = client(args.port)
    name = 'dock_' + secrets.token_hex(7)
    api('/register', dict(username=name, password=secrets.token_urlsafe(20)))
    assert cur.execute('SELECT island_id FROM cyber_island_account WHERE username=%s', (name,)) == 1
    key, = cur.fetchone()
    cur.execute("UPDATE cyber_island SET xp=200,life=JSON_SET(life,'$.houseLevel',3,'$.house',3) "
                "WHERE island_id=%s", (key,))
    cur.execute('UPDATE cyber_island_wallet SET coins=1500 WHERE island_id=%s', (key,))
    assert api()['coins'] == 1500
    return api, name, key


def action(api, kind, value, allowed=(200,), **extra):
    return api('/action', dict(type=kind, value=value, revision=api()['revision'], **extra), allowed)


def race(*jobs):
    start = Barrier(len(jobs))

    def run(job):
        start.wait(timeout=5)
        return job()

    with ThreadPoolExecutor(max_workers=len(jobs)) as pool:
        return list(pool.map(run, jobs))


host, name, key = player()
a, first, _ = player()
b, second, _ = player()
visitors = (a, b)
for guest, visitor in zip(visitors, (first, second)):
    guest('/friends', dict(type='ADD', username=name))
    host('/friends', dict(type='ACCEPT', username=visitor))
    guest('/visit', dict(username=name, revision=guest()['revision']), (400,))
    action(guest, 'BUY', 'boat')


def visit(api):
    return api('/visit', dict(username=name, revision=api()['revision']))['destination']


def crop(index, dest):
    field = (dest['plots'] + dest['beds'])[index]
    return dict(plot=index, kind=field['kind'], readyAt=field['readyAt'])


def take(api, claim, allowed=(200,), revision=None):
    body = dict(type='STEAL', username=name, crop=claim, revision=revision or api()['revision'], coins=99999)
    return api('/interact', body, allowed)


def ripen(index):
    # 唯一的时间加速点。仅修改本脚本刚为岛主创建的作物，之后的检查和结算均走真实 HTTP 接口。
    column, slot = ('plots', f'$[{index}]') if index < 3 else ('farm', f'$.beds[{index-3}]')
    cur.execute(f'UPDATE cyber_island SET {column}=JSON_SET({column},%s,%s), revision=revision+1 '
                'WHERE island_id=%s', (slot + '.readyAt', int(time.time() * 1000) - 2000, key))


for i, kind in enumerate(('daisy', 'tulip', 'sunflower', 'carrot', 'tomato', 'pumpkin')):
    action(host, 'PLANT', kind, plot=i)
    if i != 1:
        ripen(i)
before = host()
assert len(before['farm']['beds']) == 3
assert all('stolen' not in p for p in before['plots'] + before['farm']['beds'])
claim = crop(5, visit(a))
take(b, claim, (400,))  # 是好友但没有登岛
guest = client(args.port)
guest('/interact', dict(username=name, type='STEAL', crop=claim, revision=1), (401,))
host('/harbor', dict(host='', wave=False))
take(host, claim, (400,))
scene = visit(b)
for bad in (None, {}, dict(claim, plot=-1), dict(claim, plot=6), dict(claim, kind='carrot'),
            dict(claim, readyAt=claim['readyAt'] + 1), crop(1, scene)):
    take(a, bad, (400,))
assert host()['revision'] == before['revision']
print('未停靠、无船、自己、游客、未成熟、错误地块和过期茬次均已拒绝')

# 竞争同一茬时，包括客户端重试、伪造价格在内，最多只结算一次。
balances = [api()['coins'] for api in visitors]
responses = race(*(lambda api=api: take(api, claim, (200, 400, 409)) for api in visitors))
winner, = [i for i, response in enumerate(responses) if response]
paid = visitors[winner]
result = responses[winner]
assert result['destination']['stolen']['5'] == 35
assert result['home']['coins'] == balances[winner] + 35
for i, api in enumerate(visitors):
    take(api, claim, (400,))
    assert api()['coins'] == balances[i] + (35 if winner == i else 0)
    assert api('/harbor', dict(host=name))['destination']['stolen']['5'] == 35
assert host()['coins'] == before['coins']
receipt = paid('/wallet')['entries'][0]
assert receipt['reason'] == '好友岛偷菜' and receipt['coins'] == 35
assert len([e for e in host('/diary?kind=SOCIAL')['entries'] if '南瓜' in e['text']]) == 1
assert name in paid('/diary?kind=SOCIAL')['entries'][0]['text']
photo = host('/album', {})
assert 'stolen' not in photo['scene'] and photo['scene']['beds'][2]['kind'] == 'pumpkin'
print('两位访客抢收同一茬只记一笔，钱包、双方日记、访岛心跳和照片已核对')

# 同一天允许拿其他地块。浇水和偷菜不占用同一额度，不会清除上一格的标记。
paid('/interact', dict(type='WATER', username=name, revision=paid()['revision']))
paid('/interact', dict(type='WATER', username=name, revision=paid()['revision']), (400,))
ripen(1)
scene = visit(paid)
assert scene['stolen']['5'] == 35
for i in range(4):
    take(paid, crop(i, scene))
assert paid()['coins'] == balances[winner] + 35 + 2 + 10 + 35 + 2
for index in (0, 1, 2, 3, 5):
    patch = action(host, 'HARVEST', str(index))
    assert str(index) not in patch['stolen']
after = host()
assert after['coins'] == before['coins'] + 3 + 10 + 35 + 3 + 35
assert after['xp'] == before['xp'] + 1 + 4 + 14 + 1 + 14
assert after['life']['flowers'] == before['life']['flowers'] + 3
assert after['farm']['produce'] == before['farm']['produce'] + 2
assert after['farm']['harvests'] == 2 and after['harvests'] == 3
saved = next(p for p in host('/album')['entries'] if p['id'] == photo['id'])
assert 'stolen' not in saved['scene'] and saved['scene']['beds'][2] == photo['scene']['beds'][2]
assert not after['stolen']
print('花园和菜园多格结算、奇数余币、经验、食材、浇水和相册回放均正确')

# 重种同品种，旧的画面不得领取新作物。相同客户端版本并发也只入账一次。
action(host, 'PLANT', 'pumpkin', plot=5)
ripen(5)
take(a, claim, (400,))
next_claim = crop(5, visit(a))
revision = a()['revision']
duplicate = lambda: take(a, next_claim, (200, 400, 409), revision)
assert sum(bool(r) for r in race(duplicate, duplicate, duplicate)) == 1
action(host, 'HARVEST', '5')
totals = sum(p()['coins'] for p in (host, a, b))
current = crop(4, visit(b))
host_rev = host()['revision']
harvest = lambda: host('/action', dict(type='HARVEST', value='4', revision=host_rev), (200, 409))
steal = lambda: take(b, current, (200, 400, 409))
own, other = race(harvest, steal)
assert bool(own) != bool(other)
if other:
    action(host, 'HARVEST', '4')
assert sum(p()['coins'] for p in (host, a, b)) == totals + 20
print('重种、重复提交及岛主与访客并发操作均未超发或吞掉金币')

action(host, 'PLANT', 'daisy', plot=0)
ripen(0)
fresh = crop(0, visit(a))
action(a, 'TOGGLE', 'boat')
take(a, fresh, (400,))
visit(b)
host('/friends', dict(type='REMOVE', username=second))
take(b, fresh, (400,))
assert not host()['stolen']
print('停靠期间收船或解除好友关系均不可继续偷菜')
# 给同一测试账号足够的材料。所有购买、解锁和布置走客户端实际接口。
cur.execute("UPDATE cyber_island SET xp=1800,life=JSON_SET(life,'$.wood',100,'$.fish',JSON_OBJECT('clown',1)),"
            "revision=revision+1 WHERE island_id=%s", (key,))
cur.execute('UPDATE cyber_island_wallet SET coins=12500, diamonds=20 WHERE island_id=%s', (key,))
action(a, 'TOGGLE', 'boat')


def design(kind, value='', allowed=(200,)):
    return host('/life', dict(type=kind, value=value, revision=host()['revision']), allowed)


for invalid in ('boat:0,5,0', 'forest:4.4,-4,0', 'windmill:3.72,0.69,0', 'tank:5,2,0',
                'house:0,6,0', 'mailbox:1,1,360', 'unknown:0,0,0', 'snowCape:0,0,0',
                'memory99999999:0,0,0', 'mailbox:-1.89,-0.46,24', 'mailbox:-1.89,-0.46,24|tree1:-1.89,-0.46,0'):
    design('LAYOUT', invalid, (400,))
design('STOW', 'plots', (400,))
design('LAYOUT', 'mailbox:-1.89,-0.46,24|tree1:-1.17,1.41,0')
assert host()['life']['layout'] == {'mailbox': '-1.89,-0.46,24', 'tree1': '-1.17,1.41,0'}
design('UNDO_LAYOUT')
assert not host()['life']['layout']

# 先把信箱放在未来的帐篷位置。买入后无须强行挪动岛主已摆好的东西。
design('LAYOUT', 'mailbox:-2.27,1.12,10')
action(host, 'BUY', 'tent')
assert 'tent' in host()['life']['layout']
design('UNDO_LAYOUT')
assert 'tent' in host()['placed'] and not host()['life']['layout']
for item in ('windmill', 'balloons', 'throne', 'boat'):
    action(host, 'BUY', item)
design('LAYOUT', 'boat:0,0,0', (400,))
for area in host()['rules']['areas']:
    design('BUILD', area)
design('TANK', 'clown')
design('UPGRADE')
design('UPGRADE')
design('RESET_LAYOUT')
built = host()
assert built['life']['houseLevel'] == 5 and len(built['farm']['beds']) == 4
script = Path(__file__).with_name('verify-layout.mjs')
moves = json.loads(subprocess.check_output(['node', str(script), '--poses']))
for item, pose in moves.items():
    result = design('LAYOUT', item + ':' + pose)
    assert result['life']['layout'][item] == pose, item
assert host()['life']['layout'] == moves
island_view = visit(a)
assert island_view['life']['layout'] == moves
assert 'canUndo' not in island_view['life'] and 'owned' not in island_view
shot = host('/album', {})
assert shot['scene']['life']['layout'] == moves
action(host, 'TOGGLE', 'boat')
assert 'boat' not in visit(a)['life']['layout']
design('UNDO_LAYOUT')
assert 'boat' in host()['placed'] and host()['life']['layout'] == moves
design('RESET_LAYOUT')
assert not visit(a)['life']['layout']
assert next(x for x in host('/album')['entries'] if x['id'] == shot['id'])['scene']['life']['layout'] == moves
design('UNDO_LAYOUT')
restored = host()
assert restored['life']['layout'] == moves and restored['coins'] == built['coins']
assert restored['plots'] == built['plots'] and restored['farm'] == built['farm']
print(len(moves), '件建筑和陈设已同步验收，含联动让位、自动选址、商店、布置、撤销、访客和相册')
db.close()
