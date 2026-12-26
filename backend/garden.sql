-- 在发布新版之前执行一次。独立列保留原有三块花圃，旧应用更新主存档时也不会覆盖菜园。
ALTER TABLE cyber_island
    ADD COLUMN farm JSON DEFAULT NULL COMMENT '菜地、厨房和新手指引',
    ALGORITHM=INSTANT;

-- 照片只保存当时可见的菜地，不写入背包数量或指引状态。旧包仍可独立读取原场景。
ALTER TABLE cyber_island_album
    ADD COLUMN beds JSON DEFAULT NULL COMMENT '拍照时的菜地',
    ALGORITHM=INSTANT;
