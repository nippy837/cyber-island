CREATE TABLE IF NOT EXISTS cyber_island (
    island_id  CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT '小岛存档标识',
    name       VARCHAR(10) NOT NULL COMMENT '岛名',
    coins      INT UNSIGNED NOT NULL COMMENT '金币余额',
    harvests   INT UNSIGNED NOT NULL COMMENT '累计收获次数',
    plots      JSON NOT NULL COMMENT '三个花圃，空位为 null',
    owned      JSON NOT NULL COMMENT '已购买的装饰',
    placed     JSON NOT NULL COMMENT '当前展示的装饰',
    apple_ready_at JSON NOT NULL DEFAULT (JSON_ARRAY(0,0,0,0,0,0,0,0,0,0,0,0)) COMMENT '12 颗苹果下次成熟的毫秒时间戳',
    todos          JSON NOT NULL DEFAULT (JSON_ARRAY()) COMMENT '岛主的待办清单',
    history        JSON NOT NULL DEFAULT (JSON_ARRAY()) COMMENT '待办完成记录，最近一次在前',
    created_on DATE NOT NULL COMMENT '首次操作的北京时间日期',
    claimed_on DATE DEFAULT NULL COMMENT '最近领取奖励的北京时间日期',
    revision   BIGINT UNSIGNED NOT NULL COMMENT '乐观锁版本号',
    PRIMARY KEY (island_id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT = '赛博小岛存档';
