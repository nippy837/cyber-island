CREATE TABLE IF NOT EXISTS cyber_island_goal_archive (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '纪念树编号',
    island_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT '小岛标识',
    goal_key CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT '岛内唯一的纪念编号',
    title VARCHAR(50) NOT NULL COMMENT '纪念树名称',
    category VARCHAR(20) NOT NULL COMMENT '树木来源',
    days INT UNSIGNED NOT NULL COMMENT '生长天数',
    planted_on DATE DEFAULT NULL COMMENT '种下日期',
    completed_on DATE NOT NULL COMMENT '长成日期',
    PRIMARY KEY (id),
    UNIQUE KEY uk_island_goal (island_id, goal_key),
    KEY idx_island_trees (island_id, id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT = '纪念树收藏';
