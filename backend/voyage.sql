-- 航行和鱼缸养成进度与小岛共用乐观锁。旧版不读写此列，渔获仍进入原有鱼篓、鱼缸。
ALTER TABLE cyber_island
    ADD COLUMN voyage JSON DEFAULT NULL COMMENT '航程、养鱼与鱼缸位置',
    ALGORITHM=INSTANT;
