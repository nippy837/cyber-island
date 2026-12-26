"""小屋换价时一次性补回旧价差额。使用独立 PyMySQL 连接，默认只计算，不输出岛主标识。"""

REASON = '小屋升级差价返还'
# 拆分钱包前的升级没有逐笔流水，使用当时自动生成的永久建造记录核对。
CHANGES = (
    (2, '岛上建好了「花园小屋」。', 150, 5, 1),
    (3, '岛上建好了「阁楼海景房」。', 300, 180, 1),
)


def _difference(cursor, island, level, cutoff):
    cursor.execute('SELECT coins,reason FROM cyber_island_wallet_log WHERE island_id=%s '
                   'AND (reason=%s OR (reason=%s AND occurred_at<%s))',
                   (island, REASON, '升级房屋', cutoff))
    ledger = cursor.fetchall()
    if any(reason == REASON for _, reason in ledger):
        return 0, 0
    charges = {-delta for delta, _ in ledger}
    cursor.execute('SELECT content FROM cyber_island_diary WHERE island_id=%s AND occurred_at<%s '
                   'AND kind=%s AND content IN (%s,%s)',
                   (island, cutoff, 'MEMORY', CHANGES[0][1], CHANGES[1][1]))
    builds = {row[0] for row in cursor.fetchall()}
    coins = wood = 0
    for step, record, original, current, saved in CHANGES:
        if level >= step and (original in charges or (record in builds and current not in charges)):
            coins += original - current
            wood += saved
    return coins, wood


def reconcile(connection, cutoff_ms, *, apply=False, expected=None):
    """cutoff_ms 固定为首次新包启动的 Unix 毫秒数。复跑必须用同一值。"""
    if not isinstance(cutoff_ms, int) or cutoff_ms < 10**12:
        raise ValueError('请提供首次切换的毫秒时间戳')
    if apply and expected is None:
        raise ValueError('请先试算，执行时传入已核对的汇总')
    totals = dict(islands=0, coins=0, wood=0)
    try:
        with connection.cursor() as cursor:
            # 锁主存档再向下读取钱包，其他操作沿用小岛原有乐观锁。
            cursor.execute('SET TRANSACTION ISOLATION LEVEL READ COMMITTED')
            connection.begin()
            cursor.execute('SELECT CAST(UNIX_TIMESTAMP(CURRENT_TIMESTAMP(3))*1000 AS UNSIGNED)')
            now = cursor.fetchone()[0]
            if cutoff_ms > now:
                raise ValueError('换价时间不能晚于数据库当前时间')
            query = ("SELECT island_id,revision,CAST(life->>'$.houseLevel' AS UNSIGNED) "
                     "FROM cyber_island WHERE CAST(life->>'$.houseLevel' AS UNSIGNED)>=2 ORDER BY island_id")
            cursor.execute(query + (' FOR UPDATE' if apply else ''))
            for island, revision, level in cursor.fetchall():
                coins, wood = _difference(cursor, island, level, cutoff_ms)
                if not coins:
                    continue
                totals['islands'] += 1
                totals['coins'] += coins
                totals['wood'] += wood
                if not apply:
                    continue
                cursor.execute("UPDATE cyber_island SET revision=revision+1,life=JSON_SET(life,'$.wood',"
                               "COALESCE(CAST(life->>'$.wood' AS UNSIGNED),0)+%s) "
                               "WHERE island_id=%s AND revision=%s", (wood, island, revision))
                if cursor.rowcount != 1:
                    raise RuntimeError('岛屿版本已变化')
                cursor.execute('UPDATE cyber_island_wallet SET coins=coins+%s WHERE island_id=%s', (coins, island))
                if cursor.rowcount != 1:
                    raise RuntimeError('没有找到对应钱包')
                cursor.execute('INSERT INTO cyber_island_wallet_log '
                               '(island_id,occurred_at,revision,reason,coins,diamonds,balance,diamond_balance) '
                               'SELECT island_id,%s,%s,%s,%s,0,coins,diamonds FROM cyber_island_wallet WHERE island_id=%s',
                               (now, revision + 1, REASON, coins, island))
                cursor.execute('INSERT INTO cyber_island_diary (island_id,occurred_at,kind,content) VALUES (%s,%s,%s,%s)',
                               (island, now, 'MEMORY', f'小屋升级降价，已返还 {coins} 金币和 {wood} 木材。'))
        if apply:
            if totals != expected:
                raise RuntimeError('补偿名单汇总已变化，整批回滚，请重新试算')
            connection.commit()
        else:
            connection.rollback()
        return totals
    except Exception:
        connection.rollback()
        raise
