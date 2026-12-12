CREATE TABLE IF NOT EXISTS cyber_island_account (
    username      VARCHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT '小写账号',
    password_hash VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT '含随机盐的密码摘要',
    island_id     CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT '仅服务端可用的账号存档标识',
    created_at    DATETIME NOT NULL DEFAULT (UTC_TIMESTAMP() + INTERVAL 8 HOUR) COMMENT '注册时间（北京时间）',
    PRIMARY KEY (username),
    UNIQUE KEY uk_island_id (island_id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT = '赛博小岛账号';
