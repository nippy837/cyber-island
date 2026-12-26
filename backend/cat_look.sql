-- 既有实例在发布前按需执行。旧版在更新进度、拍照时都不会读写这些独立列。
ALTER TABLE cyber_island
    ADD COLUMN cat_look JSON DEFAULT NULL COMMENT '小猫外观',
    ADD COLUMN cat_styles JSON DEFAULT NULL COMMENT '收藏的猫咪造型与穿搭',
    ALGORITHM=INSTANT;

ALTER TABLE cyber_island_album
    ADD COLUMN cat_look JSON DEFAULT NULL COMMENT '拍照时的猫咪外观',
    ALGORITHM=INSTANT;
