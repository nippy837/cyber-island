ALTER TABLE cyber_island
    ADD COLUMN apple_ready_at JSON NOT NULL DEFAULT (JSON_ARRAY(0,0,0,0,0,0,0,0,0,0,0,0)) COMMENT '12 颗苹果下次成熟的毫秒时间戳';
