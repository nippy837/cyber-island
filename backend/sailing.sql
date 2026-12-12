ALTER TABLE cyber_island
    ADD COLUMN xp              INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '累计经验，每 50 点升一级',
    ADD COLUMN gull_item       VARCHAR(8) CHARACTER SET ascii DEFAULT NULL COMMENT '海鸥携带的物品编号',
    ADD COLUMN gull_ready_at   BIGINT UNSIGNED NOT NULL DEFAULT 0 COMMENT '海鸥下次可领取的毫秒时间戳',
    ADD COLUMN collection      JSON NOT NULL DEFAULT (JSON_OBJECT('fries',0,'crumbs',0,'rod',0,'diamond',0)) COMMENT '海鸥物品数量',
    ADD COLUMN invite_code     CHAR(12) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL COMMENT '仅账号岛持有的登岛码',
    ADD COLUMN friends         JSON NOT NULL DEFAULT (JSON_ARRAY()) COMMENT '最近访问的 20 座岛',
    ADD UNIQUE KEY uk_invite_code (invite_code);
