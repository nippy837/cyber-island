CREATE TABLE IF NOT EXISTS cyber_island_album (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '照片编号',
    island_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT '归属岛屿',
    taken_on DATE NOT NULL COMMENT '北京时间拍摄日',
    slot TINYINT UNSIGNED NOT NULL COMMENT '0 为每日记录，1 至 12 为手动，20 起为纪念',
    taken_at BIGINT UNSIGNED NOT NULL COMMENT '拍摄时间戳，毫秒',
    scene JSON NOT NULL COMMENT '只读的单帧画面，不含历史、余额和私人正文',
    beds JSON DEFAULT NULL COMMENT '拍照时的菜地',
    cat_look JSON DEFAULT NULL COMMENT '拍照时的猫咪外观',
    PRIMARY KEY (id),
    UNIQUE KEY uk_day_slot (island_id, taken_on, slot),
    KEY idx_album_time (island_id, taken_at, id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT = '时光相册，一张照片一行';
