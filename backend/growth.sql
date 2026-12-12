ALTER TABLE cyber_island
    ADD COLUMN apple_ready_at JSON NOT NULL DEFAULT (JSON_ARRAY(0,0,0,0,0,0,0,0,0,0,0,0)) COMMENT '12 颗苹果下次成熟的毫秒时间戳',
    ADD COLUMN todos          JSON NOT NULL DEFAULT (JSON_ARRAY()) COMMENT '岛主的待办清单',
    ADD COLUMN history        JSON NOT NULL DEFAULT (JSON_ARRAY()) COMMENT '待办完成记录，最近一次在前';
