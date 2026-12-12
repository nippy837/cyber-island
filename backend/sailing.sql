ALTER TABLE cyber_island
    ADD COLUMN xp              INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '累计经验，每 50 点升一级',
    ADD COLUMN gull_item       VARCHAR(8) CHARACTER SET ascii DEFAULT NULL COMMENT '海鸥携带的物品编号',
    ADD COLUMN gull_ready_at   BIGINT UNSIGNED NOT NULL DEFAULT 0 COMMENT '海鸥下次可领取的毫秒时间戳',
    ADD COLUMN collection      JSON NOT NULL DEFAULT (JSON_OBJECT('fries',0,'crumbs',0,'rod',0,'diamond',0)) COMMENT '海鸥物品数量';
