"""将单表存档拆分到空的候选库。只读源库，不迁移账号凭据，不切换线上表。"""

import json
import re
import uuid
from collections import Counter
from pathlib import Path

import pymysql


def check(valid, message):
    if not valid:
        raise ValueError(message)


def encode(value):
    return json.dumps(value, ensure_ascii=False) if value is not None else None


def classify(text):
    # 旧数据只有文本。保留原文和发生时间，新事件直接由业务指定分类。
    if re.match(r"^(?:在 [a-z0-9_]{3,24} 的小岛上，|[a-z0-9_]{3,24} (?:乘船来过|留了一封信|送来一|给花圃浇了水|喂了 |留下一朵鲜花))", text):
        return "SOCIAL"
    if text.startswith(("第一次钓到了", "岛上建好了", "远航找到", "给小猫取了一个名字", "今天的坚持给岛上添了",
                        "极光铺满", "流星一颗", "雨停了，海上", "雨后，海上", "一头鲸", "浪尖亮起", "今晚的月亮",
                        "一只小兔子从远处", "一只小狐狸决定")):
        return "MEMORY"
    if text.endswith(("，目标树已长成！", "」种下一棵小树苗。", "在小屋门口第一次见到了你。", "和 1 颗钻石。")):
        return "MEMORY"
    return "DAILY"


def copy_island(row, save):
    key = row["island_id"]
    guest_key = None
    if not key.startswith("u_"):
        check(str(uuid.UUID(key)) == key, "未知小岛标识")
        guest_key, key = key, "u_" + uuid.uuid4().hex
    life = json.loads(row["life"])
    history = json.loads(row["history"])
    collection = json.loads(row["collection"])
    owned = json.loads(row["owned"])
    placed = json.loads(row["placed"])
    check(len(owned) == len(set(owned)) and set(placed) <= set(owned), "存档中有重复或未知物品")
    check(len(placed) == len(set(placed)), "重复摆放物品")
    check(set(owned) <= {"tent", "balloons", "windmill", "boat", "crown", "cape", "throne", "garland", "skirt", "scepter"}, "未知物品编号")
    check(set(collection) <= {"fries", "crumbs", "rod", "diamond"}, "未知收藏物，请先确认迁移规则")
    recent = history[0] if history else {}

    #1、相同事件时间按原有顺序倒着插入，按主键倒序翻页时可还原旧顺序
    for event in reversed(life.pop("diary", [])):
        save("diary", key, occurred_at=event["at"], content=event["text"], kind=classify(event["text"]))
    for tag, day in life.pop("visits", {}).items():
        activity, visitor = tag.split(":", 1)
        save("visit", key, visitor=visitor, activity=activity, visited_on=day)
    for task in reversed(json.loads(row["todos"])):
        save("todo", key, task_key=task["id"], title=task["title"], reward=task["reward"],
             daily=task["daily"], category=task.get("category"), completed_on=task.get("completedOn"))
    for entry in reversed(history):
        save("todo_record", key, completed_on=entry["date"], title=entry["title"], reward=entry["reward"],
             bonus=entry.get("bonus", 0), streak=entry.get("streak", 1))

    #2、旧余额作为期初余额，不杜撰历史流水
    save("wallet", key, coins=row["coins"], diamonds=collection.pop("diamond", 0))
    for code in owned:
        save("inventory", key, item_code=code, quantity=1, placed=code in placed)
    for code, count in collection.items():
        if count:
            save("inventory", key, item_code=code, quantity=count, placed=False)
    save("layout", key, positions=encode(life.pop("layout", {})), hidden=encode(life.pop("hidden", [])),
         previous_layout=encode(life.pop("previousLayout", None)), previous_hidden=encode(life.pop("previousHidden", None)))

    #3、迁移有界的当前状态和原始版本，核对剩余数据没有夹带历史
    columns = ("name", "xp", "harvests", "plots", "apple_ready_at", "created_on", "claimed_on",
               "gull_item", "gull_ready_at", "revision")
    save("", key, guest_key=guest_key, **{col: row[col] for col in columns}, life=encode(life),
         last_task_on=recent.get("date"), streak=recent.get("streak", 1 if recent else 0))


def migrate(connection, source):
    """连接须选中空候选库。DDL 与数据事务分离，失败后原库保持不变。"""
    check(re.fullmatch(r"[a-zA-Z0-9_]+", source), "源库名无效")
    sql = (Path(__file__).resolve().parents[1] / "backend" / "schema.sql").read_text()
    totals = Counter()
    with connection.cursor(pymysql.cursors.DictCursor) as cursor:
        cursor.execute("SELECT DATABASE() AS target")
        target = cursor.fetchone()["target"]
        check(target and target != source, "请使用独立的空候选库")
        cursor.execute("SHOW TABLES")
        check(not cursor.fetchall(), "候选库不为空")
        for statement in sql.split(";"):
            if statement.strip():
                cursor.execute(statement)

        cursor.execute("SHOW TABLES")
        totals.update({next(iter(row.values())): 0 for row in cursor.fetchall()})

        def save(suffix, island_id, **fields):
            table = "cyber_island" + ("_" + suffix if suffix else "")
            values = {"island_id": island_id, **fields}
            args = ",".join(["%s"] * len(values))
            names = ",".join(values)
            cursor.execute(f"INSERT INTO {table} ({names}) VALUES ({args})", tuple(values.values()))
            # 按主键回读核对全部迁移列，既核对数量也核对 JSON 语义、日期、正文和余额
            column, pk = ("island_id", island_id) if suffix in ("", "layout", "wallet") else ("id", cursor.lastrowid)
            cursor.execute(f"SELECT {names} FROM {table} WHERE {column}=%s", (pk,))
            stored = cursor.fetchone()
            for field, expected in values.items():
                actual = stored[field]
                if field in ("life", "plots", "apple_ready_at", "positions", "hidden", "previous_layout", "previous_hidden"):
                    if expected is not None:
                        actual, expected = json.loads(actual), json.loads(expected)
                elif field.endswith("_on"):
                    actual, expected = str(actual), str(expected)
                check(actual == expected, f"回读核验失败 {table}.{field}")
            totals[table] += 1

        connection.begin()
        try:
            cursor.execute(
                "SELECT island_id, name, coins, harvests, plots, owned, placed, apple_ready_at, todos, history, "
                "xp, gull_item, gull_ready_at, collection, life, created_on, claimed_on, revision "
                f"FROM `{source}`.cyber_island ORDER BY island_id"
            )
            rows = cursor.fetchall()
            for row in rows:
                copy_island(row, save)
            for table, count in totals.items():
                cursor.execute(f"SELECT COUNT(*) AS n FROM {table}")
                check(cursor.fetchone()["n"] == count, "行数核验失败")
            connection.commit()
        except Exception:
            connection.rollback()
            raise

    return dict(totals)
