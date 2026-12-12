CREATE TABLE IF NOT EXISTS cyber_island (
    island_id  CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT '小岛存档标识',
    guest_key CHAR(36) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL COMMENT '一次性转入凭据',
    name       VARCHAR(10) NOT NULL COMMENT '岛名',
    harvests   INT UNSIGNED NOT NULL COMMENT '累计收获次数',
    plots      JSON NOT NULL COMMENT '三个花圃，空位为 null',
    apple_ready_at JSON NOT NULL DEFAULT (JSON_ARRAY(0,0,0,0,0,0,0,0,0,0,0,0)) COMMENT '12 颗苹果下次成熟的毫秒时间戳',
    xp              INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '累计经验，每 50 点升一级',
    gull_item       VARCHAR(8) CHARACTER SET ascii DEFAULT NULL COMMENT '海鸥携带的物品编号',
    gull_ready_at   BIGINT UNSIGNED NOT NULL DEFAULT 0 COMMENT '海鸥下次可领取的毫秒时间戳',
    life           JSON NOT NULL DEFAULT (JSON_OBJECT()) COMMENT '伙伴、目标、建设与探索进度',
    created_on DATE NOT NULL COMMENT '首次操作的北京时间日期',
    claimed_on DATE DEFAULT NULL COMMENT '最近领取奖励的北京时间日期',
    revision   BIGINT UNSIGNED NOT NULL COMMENT '乐观锁版本号',
    last_task_on DATE DEFAULT NULL COMMENT '上次打卡日期',
    streak INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '上次打卡时连续天数',
    PRIMARY KEY (island_id),
    UNIQUE KEY uk_guest_key (guest_key)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT = '赛博小岛存档';

CREATE TABLE IF NOT EXISTS cyber_island_diary (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '记录主键',
    island_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT '小岛标识',
    occurred_at BIGINT UNSIGNED NOT NULL COMMENT '事件发生毫秒时间戳',
    kind VARCHAR(12) NOT NULL COMMENT '日记分类',
    content VARCHAR(512) NOT NULL COMMENT '正文',
    PRIMARY KEY (id),
    KEY idx_island_time (island_id, occurred_at, id),
    KEY idx_island_kind (island_id, kind, occurred_at, id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT = '私密日记';

CREATE TABLE IF NOT EXISTS cyber_island_wallet (
    island_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT '小岛标识',
    coins INT UNSIGNED NOT NULL COMMENT '金币余额',
    diamonds INT UNSIGNED NOT NULL COMMENT '钻石余额',
    PRIMARY KEY (island_id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT = '小岛钱包';

CREATE TABLE IF NOT EXISTS cyber_island_wallet_log (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '记录主键',
    island_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT '小岛标识',
    occurred_at BIGINT UNSIGNED NOT NULL COMMENT '入账毫秒时间戳',
    revision BIGINT UNSIGNED NOT NULL COMMENT '结算版本',
    reason VARCHAR(40) NOT NULL COMMENT '操作说明',
    coins INT NOT NULL COMMENT '金币增减量',
    diamonds INT NOT NULL COMMENT '钻石增减量',
    balance INT UNSIGNED NOT NULL COMMENT '结算后金币',
    diamond_balance INT UNSIGNED NOT NULL COMMENT '结算后钻石',
    PRIMARY KEY (id),
    UNIQUE KEY uk_revision (island_id, revision),
    KEY idx_island_time (island_id, occurred_at, id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT = '资产变动记录';

CREATE TABLE IF NOT EXISTS cyber_island_todo (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '记录主键',
    island_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT '小岛标识',
    task_key VARCHAR(64) NOT NULL COMMENT '对外待办编号',
    title VARCHAR(50) NOT NULL COMMENT '待办标题',
    reward INT UNSIGNED NOT NULL COMMENT '基础金币',
    daily TINYINT(1) NOT NULL COMMENT '是否每天重复',
    category VARCHAR(20) DEFAULT NULL COMMENT '活动分类',
    completed_on DATE DEFAULT NULL COMMENT '最近完成日期',
    PRIMARY KEY (id),
    UNIQUE KEY uk_island_task (island_id, task_key),
    KEY idx_island_id (island_id, id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT = '待办事项';

CREATE TABLE IF NOT EXISTS cyber_island_todo_record (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '记录主键',
    island_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT '小岛标识',
    task_key VARCHAR(64) DEFAULT NULL COMMENT '待办编号',
    completed_on DATE NOT NULL COMMENT '北京时间打卡日期',
    title VARCHAR(50) NOT NULL COMMENT '当时的待办标题',
    reward INT UNSIGNED NOT NULL COMMENT '实发金币',
    bonus INT UNSIGNED NOT NULL COMMENT '连续打卡奖励',
    streak INT UNSIGNED NOT NULL COMMENT '完成时连续天数',
    PRIMARY KEY (id),
    KEY idx_island_day (island_id, completed_on, id),
    UNIQUE KEY uk_task_day (island_id, task_key, completed_on)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT = '打卡历史快照';

CREATE TABLE IF NOT EXISTS cyber_island_inventory (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '记录主键',
    island_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT '小岛标识',
    item_code VARCHAR(32) NOT NULL COMMENT '物品编号',
    quantity INT UNSIGNED NOT NULL COMMENT '持有数量',
    placed TINYINT(1) NOT NULL COMMENT '是否已摆放或穿戴',
    PRIMARY KEY (id),
    UNIQUE KEY uk_island_item (island_id, item_code)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT = '背包与穿戴';

CREATE TABLE IF NOT EXISTS cyber_island_layout (
    island_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT '小岛标识',
    positions JSON NOT NULL COMMENT '当前布置',
    hidden JSON NOT NULL COMMENT '已收纳物品',
    previous_layout JSON DEFAULT NULL COMMENT '上一步布置',
    previous_hidden JSON DEFAULT NULL COMMENT '上一步收纳清单',
    PRIMARY KEY (island_id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT = '当前布置和上一步快照';

CREATE TABLE IF NOT EXISTS cyber_island_visit (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '记录主键',
    island_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT '小岛标识',
    visitor VARCHAR(24) NOT NULL COMMENT '访客昵称',
    activity VARCHAR(16) NOT NULL COMMENT '互动类型',
    visited_on DATE NOT NULL COMMENT '北京时间日期',
    PRIMARY KEY (id),
    UNIQUE KEY uk_island_visit (island_id, visitor, visited_on, activity)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT = '到访与互动去重';

CREATE TABLE IF NOT EXISTS cyber_island_goal_archive (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '纪念树编号',
    island_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT '小岛标识',
    goal_key CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT '原目标编号',
    title VARCHAR(50) NOT NULL COMMENT '完成时的私密标题',
    category VARCHAR(20) NOT NULL COMMENT '活动分类',
    days INT UNSIGNED NOT NULL COMMENT '累计打卡天数',
    planted_on DATE DEFAULT NULL COMMENT '种下日期',
    completed_on DATE NOT NULL COMMENT '达成日期',
    PRIMARY KEY (id),
    UNIQUE KEY uk_island_goal (island_id, goal_key),
    KEY idx_island_trees (island_id, id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT = '目标树私人纪念册';

CREATE TABLE IF NOT EXISTS cyber_island_album (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '照片编号',
    island_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT '归属岛屿',
    taken_on DATE NOT NULL COMMENT '北京时间拍摄日',
    slot TINYINT UNSIGNED NOT NULL COMMENT '0 为每日记录，1 至 12 为手动，20 起为纪念',
    taken_at BIGINT UNSIGNED NOT NULL COMMENT '拍摄时间戳，毫秒',
    scene JSON NOT NULL COMMENT '只读的单帧画面，不含历史、余额和任务正文',
    PRIMARY KEY (id),
    UNIQUE KEY uk_day_slot (island_id, taken_on, slot),
    KEY idx_album_time (island_id, taken_at, id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT = '时光相册，一张照片一行';

CREATE TABLE IF NOT EXISTS cyber_island_log (
    id BIGINT NOT NULL COMMENT '事件编号，异步重试复用原编号',
    logged_at DATETIME(3) NOT NULL COMMENT '事件发生时间，北京时间',
    event_kind VARCHAR(12) CHARACTER SET ascii NOT NULL COMMENT 'REQUEST 请求、APP 应用、HISTORY 旧控制台',
    log_level VARCHAR(8) CHARACTER SET ascii NOT NULL COMMENT '原始日志级别',
    logger_name VARCHAR(180) NOT NULL COMMENT '日志组件',
    message VARCHAR(512) NOT NULL COMMENT '脱敏后的事件摘要',
    request_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL COMMENT '服务端请求追踪号',
    account_key CHAR(24) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL COMMENT '已认证岛屿的不可逆摘要前缀',
    http_method VARCHAR(10) CHARACTER SET ascii DEFAULT NULL COMMENT '请求方法',
    route VARCHAR(100) CHARACTER SET ascii DEFAULT NULL COMMENT '匹配的路由模板',
    action_type VARCHAR(48) CHARACTER SET ascii DEFAULT NULL COMMENT '业务操作枚举',
    revision BIGINT DEFAULT NULL COMMENT '成功后的存档版本或失败时的请求版本',
    http_status SMALLINT UNSIGNED DEFAULT NULL COMMENT '响应状态码',
    elapsed_ms BIGINT UNSIGNED DEFAULT NULL COMMENT '请求耗时，毫秒',
    error_code VARCHAR(64) CHARACTER SET ascii DEFAULT NULL COMMENT '错误分类',
    error_type VARCHAR(160) DEFAULT NULL COMMENT '异常类名',
    stack_trace TEXT DEFAULT NULL COMMENT '异常链与代码位置，不含异常原文',
    PRIMARY KEY (id),
    KEY idx_time (logged_at, id),
    KEY idx_request (request_id, id),
    KEY idx_level_time (log_level, logged_at, id),
    KEY idx_account_time (account_key, logged_at, id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT = '小岛服务端排障日志';
