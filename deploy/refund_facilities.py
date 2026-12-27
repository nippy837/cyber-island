"""旧景观迁移。新版停止旧项目购买后，用独立 PyMySQL 连接先试算，再核对并执行。"""

import hashlib
import json
import os
from pathlib import Path


# 从首次开放到下线价格未变。拆表前只有永久购买标记，没有逐笔资金流水。
# 只认服务端 life.areas，坐标、相册、收纳、日记均不单独证明购买。
PRICES = {'spring': (600, 1), 'forest': (450, 0)}
RECEIPTS = {
    ('spring',): '温泉建设返还',
    ('forest',): '森林瀑布建设返还',
    ('spring', 'forest'): '温泉和森林瀑布建设返还',
}
FIXTURES = [*PRICES, 'aquarium', 'observatory', 'archipelago']


def _clean(value):
    if value is None:
        return None
    if isinstance(value, list):
        return [key for key in value if key not in FIXTURES]
    if isinstance(value, dict):
        return {key: pose for key, pose in value.items() if key not in FIXTURES}
    raise ValueError('未知的布置格式')


def _plan(cursor):
    # 不锁全表。主存档、布局、钱包共享 revision，写入前再按版本做条件更新。
    fixtures = json.dumps(FIXTURES)
    cursor.execute("""
        SELECT i.island_id, i.revision, i.life->'$.areas', l.positions, l.hidden,
               l.previous_layout, l.previous_hidden, w.coins, w.diamonds
        FROM cyber_island i
        LEFT JOIN cyber_island_layout l ON l.island_id=i.island_id
        LEFT JOIN cyber_island_wallet w ON w.island_id=i.island_id
        WHERE JSON_OVERLAPS(i.life->'$.areas', %s)
           OR JSON_OVERLAPS(JSON_KEYS(l.positions), %s) OR JSON_OVERLAPS(l.hidden, %s)
           OR JSON_OVERLAPS(JSON_KEYS(l.previous_layout), %s) OR JSON_OVERLAPS(l.previous_hidden, %s)
        ORDER BY i.island_id
    """, (json.dumps(list(PRICES)), fixtures, fixtures, fixtures, fixtures))
    rows = []
    totals = dict(islands=0, layouts=0, spring=0, forest=0, coins=0, diamonds=0)
    for island, revision, raw, *fields, coins, diamonds in cursor.fetchall():
        areas = json.loads(raw) if raw is not None else []
        if not isinstance(areas, list) or coins is None or diamonds is None:
            raise ValueError('存档或钱包不完整，请先核对备份')
        layout = [json.loads(value) if value is not None else None for value in fields]
        cursor.execute('SELECT reason FROM cyber_island_wallet_log WHERE island_id=%s '
                       'AND reason IN (%s,%s,%s)', (island, *RECEIPTS.values()))
        paid = {reason for reason, in cursor.fetchall()}
        credited = {key for keys, reason in RECEIPTS.items() if reason in paid for key in keys}
        refund = tuple(key for key in PRICES if key in areas and key not in credited)
        totals['islands'] += 1
        totals['layouts'] += int(any(_clean(value) != value for value in layout))
        for key in refund:
            totals[key] += 1
            totals['coins'] += PRICES[key][0]
            totals['diamonds'] += PRICES[key][1]
        rows.append(dict(island_id=island, revision=revision, areas=areas, layout=layout,
                         coins=coins, diamonds=diamonds, refund=refund))
    cursor.execute('SELECT DATABASE()')
    before = dict(database=cursor.fetchone()[0], rows=rows)
    data = json.dumps(before, ensure_ascii=False, sort_keys=True).encode('utf-8')
    totals['sha256'] = hashlib.sha256(data).hexdigest()
    return rows, data, totals


def _backup(path, data):
    # 只新建文件，避免复跑覆盖原值。备份中含内部存档标识，不输出到终端。
    with os.fdopen(os.open(path, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600), 'wb') as stream:
        stream.write(data)
        stream.flush()
        os.fsync(stream.fileno())
    if Path(path).read_bytes() != data:
        raise RuntimeError('备份回读失败')


def _update(cursor, row, now):
    island, revision = row['island_id'], row['revision']
    areas = [key for key in row['areas'] if key not in PRICES]
    if areas != row['areas']:
        cursor.execute("UPDATE cyber_island SET revision=revision+1, "
                       "life=JSON_SET(life,'$.areas',CAST(%s AS JSON)) WHERE island_id=%s AND revision=%s",
                       (json.dumps(areas), island, revision))
    else:
        cursor.execute('UPDATE cyber_island SET revision=revision+1 WHERE island_id=%s AND revision=%s',
                       (island, revision))
    if cursor.rowcount != 1:
        raise RuntimeError('存档有新变化，请重新试算')
    layout = [_clean(value) for value in row['layout']]
    if layout != row['layout']:
        values = [json.dumps(value) if value is not None else None for value in layout]
        cursor.execute('UPDATE cyber_island_layout SET positions=%s, hidden=%s, '
                       'previous_layout=%s, previous_hidden=%s WHERE island_id=%s', (*values, island))
        if cursor.rowcount != 1:
            raise RuntimeError('布置更新失败')

    if not row['refund']:
        return
    reason = RECEIPTS[row['refund']]
    coins, diamonds = map(sum, zip(*(PRICES[key] for key in row['refund'])))
    balance, gems = row['coins'] + coins, row['diamonds'] + diamonds
    if max(balance, gems) > 2**31 - 1:
        raise ValueError('余额超出游戏上限')
    cursor.execute('UPDATE cyber_island_wallet SET coins=%s, diamonds=%s '
                   'WHERE island_id=%s AND coins=%s AND diamonds=%s',
                   (balance, gems, island, row['coins'], row['diamonds']))
    if cursor.rowcount != 1:
        raise RuntimeError('钱包余额已变化，请重新试算')
    cursor.execute('INSERT INTO cyber_island_wallet_log '
                   '(island_id,occurred_at,revision,reason,coins,diamonds,balance,diamond_balance) '
                   'VALUES (%s,%s,%s,%s,%s,%s,%s,%s)',
                   (island, now, revision + 1, reason, coins, diamonds, balance, gems))
    amount = f'{coins} 金币' + (f'和 {diamonds} 颗钻石' if diamonds else '')
    cursor.execute("INSERT INTO cyber_island_diary (island_id,occurred_at,kind,content) "
                   "VALUES (%s,%s,'MEMORY',%s)", (island, now, f'{reason}，已收到 {amount}。'))


def reconcile(connection, *, apply=False, expected=None, backup=None):
    """先计划 p = reconcile(db)，核准后 reconcile(db, apply=True, expected=p, backup=新文件路径)。"""
    if apply and (expected is None or not backup):
        raise ValueError('执行前请提供已核对的试算结果和新的备份文件路径')
    try:
        with connection.cursor() as cursor:
            cursor.execute('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ')
            connection.begin()
            rows, data, totals = _plan(cursor)
            if not apply:
                connection.rollback()
                return totals
            if expected != totals:
                raise RuntimeError('计划发生变化，请重新试算')
            _backup(backup, data)
            cursor.execute('SELECT CAST(UNIX_TIMESTAMP(CURRENT_TIMESTAMP(3))*1000 AS UNSIGNED)')
            now = cursor.fetchone()[0]
            for row in rows:
                _update(cursor, row, now)
            if _plan(cursor)[0]:
                raise RuntimeError('仍有旧景观或旧布置，整批回滚')
        connection.commit()
        return totals
    except Exception:
        connection.rollback()
        raise
