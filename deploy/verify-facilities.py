"""在关闭网络的本机临时 MySQL 8 测试旧设施补偿。仅使用本次创建的随机测试库。"""

import argparse
import hashlib
import json
import secrets
import tempfile
import threading
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from unittest.mock import patch

import pymysql

import refund_facilities as migration


def seed(cursor):
    sql = (Path(__file__).resolve().parents[1] / 'backend' / 'schema.sql').read_text()
    for statement in sql.split(';'):
        if statement.strip():
            cursor.execute(statement)
    areas = {
        'a': ['garden', 'spring', 'observatory', 'forest', 'aquarium', 'archipelago'],
        'b': ['forest', 'forest'],  # 重复标记只能补一次
        'c': ['spring'],
        'd': None,  # 只有坐标，没有购买
        'e': ['aquarium'],  # 无需任何写入
        'f': ['spring', 'forest'],  # 森林已返还
        'g': ['forest', 'spring'],  # 两项均已返还
    }
    for key, owned in areas.items():
        life = dict(tank=['clown'] * 10, discoveries=['springBlossom', 'otter'], souvenirs=['archipelago'])
        if owned is not None:
            life['areas'] = owned
        cursor.execute("INSERT INTO cyber_island(island_id,name,harvests,plots,created_on,revision,life,voyage,farm) "
                       "VALUES(%s,'测试',0,JSON_ARRAY(NULL,NULL,NULL),CURRENT_DATE,20,%s,%s,%s)",
                       (key, json.dumps(life), json.dumps({'run': {'route': 'archipelago'}}),
                        json.dumps({'kitchen': {'restaurant': {'shift': {'id': 'keep'}}}})))
        cursor.execute('INSERT INTO cyber_island_wallet VALUES(%s,99,9)', (key,))
    cursor.execute("INSERT INTO cyber_island_layout VALUES "
                   "('a',%s,%s,%s,%s),('d',%s,'[]',NULL,NULL),('e',%s,'[]',NULL,NULL)",
                   (json.dumps({'spring': '1,2,5', 'aquarium': '0,0,5', 'tank': '6,4,22'}),
                    json.dumps(['pine1', 'forest']), json.dumps({'observatory': '3,2,1', 'tree0': '3,-1,3'}),
                    json.dumps(['archipelago', 'balloons']), json.dumps({'forest': '1,2,3'}),
                    json.dumps({'tank': '6,4,22'})))
    cursor.execute("INSERT INTO cyber_island_wallet_log "
                   "(island_id,occurred_at,revision,reason,coins,diamonds,balance,diamond_balance) VALUES "
                   "('f',1,15,'森林瀑布建设返还',450,0,450,0),('g',1,15,'温泉和森林瀑布建设返还',1050,1,1050,1)")
    cursor.execute("INSERT INTO cyber_island_album(island_id,taken_on,taken_at,slot,scene) "
                   "VALUES('a',CURRENT_DATE,1,0,%s)", (json.dumps({'life': {'areas': areas['a']}}),))


def verify(connect, directory):
    db = connect()
    cursor = db.cursor()
    seed(cursor)

    def snapshot():
        tables = ('', '_layout', '_diary', '_wallet', '_wallet_log', '_album')
        rows = []
        for suffix in tables:
            cursor.execute('SELECT * FROM cyber_island' + suffix + ' ORDER BY 1')
            rows.append(cursor.fetchall())
        return rows

    def execute(plan, name):
        with connect() as session:
            return migration.reconcile(session, apply=True, expected=plan, backup=directory / name)

    def rejects(error, plan, name):
        try:
            execute(plan, name)
        except error:
            return
        raise AssertionError('本次执行应失败')

    before = snapshot()
    plan = migration.reconcile(db)
    assert {key: value for key, value in plan.items() if key != 'sha256'} == dict(
        islands=6, layouts=2, spring=3, forest=2, coins=2700, diamonds=3)
    rejects(RuntimeError, dict(plan, sha256='changed'), 'changed')
    (directory / 'exists').write_bytes(b'keep')
    rejects(FileExistsError, plan, 'exists')
    assert snapshot() == before and (directory / 'exists').read_bytes() == b'keep'
    print('混合旧档试算、计划比对、禁止覆盖备份通过')

    # 让第三笔入账触发已有流水的唯一键，前两笔也必须撤回。
    cursor.execute("INSERT INTO cyber_island_wallet_log "
                   "(island_id,occurred_at,revision,reason,coins,diamonds,balance,diamond_balance) "
                   "VALUES('c',1,21,'探险',1,0,99,9)")
    before = snapshot()
    rejects(pymysql.IntegrityError, plan, 'collision')
    assert snapshot() == before
    cursor.execute("UPDATE cyber_island SET revision=21 WHERE island_id='c'")
    print('中途流水冲突整批回滚通过')

    # 模拟玩家在本次试算快照之后保存了新进度，不能用旧余额或旧版本覆盖它。
    original = migration._backup

    def game_save(path, data):
        original(path, data)
        with connect() as player, player.cursor() as update:
            update.execute("UPDATE cyber_island SET xp=xp+1, revision=revision+1 WHERE island_id='b'")

    plan = migration.reconcile(db)
    with patch.object(migration, '_backup', game_save):
        rejects(RuntimeError, plan, 'conflict')
    cursor.execute("SELECT xp,revision FROM cyber_island WHERE island_id='b'")
    assert cursor.fetchone() == (1, 21)
    assert snapshot()[1:] == before[1:]
    rejects(RuntimeError, plan, 'stale')
    plan = migration.reconcile(db)
    barrier = threading.Barrier(2, timeout=10)

    def simultaneous(path, data):
        original(path, data)
        barrier.wait()

    def race(name):
        try:
            return execute(plan, name) == plan
        except RuntimeError as error:
            assert '存档有新变化' in str(error)
            return False

    with patch.object(migration, '_backup', simultaneous), ThreadPoolExecutor(2) as pool:
        assert sum(pool.map(race, ['first', 'second'])) == 1
    for name in ['first', 'second']:
        file = directory / name
        assert file.stat().st_mode & 0o777 == 0o600
        assert hashlib.sha256(file.read_bytes()).hexdigest() == plan['sha256']
    print('并发玩家写入与两次补偿竞争通过，只有一笔事务成功')

    cursor.execute('SELECT island_id,coins,diamonds FROM cyber_island_wallet ORDER BY island_id')
    assert cursor.fetchall() == (('a', 1149, 10), ('b', 549, 9), ('c', 699, 10), ('d', 99, 9),
                                 ('e', 99, 9), ('f', 699, 10), ('g', 99, 9))
    cursor.execute('SELECT revision FROM cyber_island ORDER BY island_id')
    assert [v for v, in cursor.fetchall()] == [21, 22, 22, 21, 20, 21, 21]
    cursor.execute("SELECT life,voyage,farm FROM cyber_island WHERE island_id='a'")
    life, voyage, farm = map(json.loads, cursor.fetchone())
    assert life['areas'] == ['garden', 'observatory', 'aquarium', 'archipelago']
    assert life['tank'] == ['clown'] * 10 and life['discoveries'] == ['springBlossom', 'otter']
    assert life['souvenirs'] == ['archipelago'] and voyage['run']['route'] == 'archipelago'
    assert farm['kitchen']['restaurant']['shift']['id'] == 'keep'
    cursor.execute("SELECT positions,hidden,previous_layout,previous_hidden FROM cyber_island_layout WHERE island_id='a'")
    assert list(map(json.loads, cursor.fetchone())) == [
        {'tank': '6,4,22'}, ['pine1'], {'tree0': '3,-1,3'}, ['balloons']]
    cursor.execute("SELECT life->'$.areas' FROM cyber_island WHERE island_id='d'")
    assert cursor.fetchone() == (None,)
    after = snapshot()
    assert after[-1] == before[-1] and len(after[2]) == 4 and len(after[4]) == len(before[4]) + 4
    empty = migration.reconcile(db)
    assert empty['islands'] == 0 and execute(empty, 'again') == empty and snapshot() == after
    cursor.execute("UPDATE cyber_island SET life=JSON_ARRAY_APPEND(life,'$.areas','spring') WHERE island_id='a'")
    prior = migration.reconcile(db)
    assert prior['islands'] == 1 and prior['coins'] == prior['diamonds'] == 0
    execute(prior, 'restore')
    assert snapshot()[1:] == after[1:]
    print('鱼缸、图鉴、航程、餐厅、历史相册、撤销快照保留，重跑与旧凭据回灌均未重复入账')
    db.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--isolated', action='store_true', required=True)
    parser.add_argument('--socket', type=Path, required=True)
    args = parser.parse_args()
    if not __debug__ or not args.socket.is_socket():
        raise SystemExit('请使用独立的本机测试套接字，并启用 Python 断言')
    database = 'island_test_' + secrets.token_hex(8)

    def connect(name=database):
        return pymysql.connect(unix_socket=str(args.socket), user='root', database=name, autocommit=True,
                               charset='utf8mb4', connect_timeout=3, read_timeout=15, write_timeout=5)

    with connect(None) as server, server.cursor() as admin, tempfile.TemporaryDirectory() as folder:
        admin.execute('SELECT @@skip_networking, @@socket')
        skip, sock = admin.fetchone()
        if not skip or not args.socket.samefile(sock):
            raise SystemExit('只在以 --skip-networking 启动的本地隔离 MySQL 上测试')
        admin.execute('CREATE DATABASE ' + database + ' CHARACTER SET utf8mb4')
        try:
            verify(connect, Path(folder))
        finally:
            admin.execute('DROP DATABASE ' + database)
