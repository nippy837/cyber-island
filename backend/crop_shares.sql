-- 先为旧版增加可空列，再发布新版。旧包继续读写原作物 JSON，回退时保留该列。
ALTER TABLE cyber_island
    ADD COLUMN crop_shares JSON DEFAULT NULL COMMENT '本茬已由访客领取的金币，按地块号记录作物和成熟时间',
    ALGORITHM=INSTANT;
