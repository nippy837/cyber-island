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
