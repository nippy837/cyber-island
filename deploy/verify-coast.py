"""为地图回归准备本机隔离存档。只改脚本刚注册的账号，不接收地址或用户参数。"""
import json
import secrets
import sys
import pymysql
from isolated import client

if sys.stdout.isatty() or not __debug__ or sys.argv[1:] not in (['--isolated'], ['--isolated', '--baseline']):
    raise SystemExit('verify-coast.py --isolated [--baseline]')
old = '--baseline' in sys.argv
api = client(18089 if old else 8080)
login = dict(username='coast_' + secrets.token_hex(6), password=secrets.token_urlsafe(18))
api('/register', login)
with pymysql.connect(host='127.0.0.1', port=33389, user='root', database='before1227' if old else 'lightfresh',
                     connect_timeout=3, read_timeout=5, write_timeout=5) as db, db.cursor() as cur:
    assert cur.execute('SELECT island_id FROM cyber_island_account WHERE username=%s', (login['username'],)) == 1
    key, = cur.fetchone()
    assert cur.execute("""
        UPDATE cyber_island SET xp=1800, life=JSON_SET(life,'$.wood',100,'$.treeTarget',30,'$.treeDays',10,
        '$.fish',JSON_OBJECT('clown',2,'puffer',1,'bluefish',1,'jelly',1)), revision=revision+1 WHERE island_id=%s
        """, (key,)) == 1
    assert cur.execute('UPDATE cyber_island_wallet SET coins=20000,diamonds=30 WHERE island_id=%s',(key,)) == 1
    db.commit()


def cmd(kind, value='', **kw):
    action = kind in {'RENAME', 'BUY', 'PLANT'}
    return api('/action' if action else '/life', dict(type=kind, value=value, revision=api()['revision'], **kw))


cmd('RENAME', '蜜柑湾')
cmd('GUIDE', 'skip')
for level in range(2, 6):
    cmd('UPGRADE')
    assert api()['life']['houseLevel'] == level
for item in ['tent', 'balloons', 'windmill', 'throne', 'boat', 'crown', 'scepter', 'skirt', 'cape', 'garland', 'christmasSet']:
    cmd('BUY', item)
before = api()
assert set(before['owned']) >= set(before['rules']['prices'])
projects = before['rules']['areas']
expected = {'garden', 'aquarium', 'observatory', 'archipelago'}
if old:
    expected.update(('forest','spring'))
assert set(projects) == expected
for area in sorted(projects):
    last = api()
    cmd('BUILD', area)
    after = api()
    assert after['coins'] == last['coins'] - projects[area]['coins']
    assert after['collection']['diamond'] == last['collection']['diamond'] - projects[area]['diamonds']
    assert area in after['life']['areas']
for species in ['clown', 'jelly', 'bluefish', 'puffer']:
    cmd('TANK', species)
for slot, seed in enumerate(['daisy', 'tulip', 'sunflower', 'carrot', 'tomato', 'pumpkin', 'carrot']):
    cmd('PLANT', seed, plot=slot)
if old:
    cmd('RESET_LAYOUT')
state = api()
assert set(state['life']['areas']) == expected and len(state['life']['tank']) == 4
assert len(state['farm']['beds']) == 4
photo = api('/album', {})
assert photo['scene']['life']['house'] == 5
# 仅供 Playwright 父进程内存中登录。
print(json.dumps(login))
