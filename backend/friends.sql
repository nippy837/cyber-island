CREATE TABLE IF NOT EXISTS cyber_island_friend (
    pair_key  VARCHAR(49) NOT NULL COMMENT '两个小写昵称按字典序排列，中间用冒号分隔',
    sender    VARCHAR(24) NOT NULL COMMENT '发起申请的唯一昵称',
    recipient VARCHAR(24) NOT NULL COMMENT '收到申请的唯一昵称',
    accepted  TINYINT(1) NOT NULL DEFAULT 0 COMMENT '0 待同意，1 已成为双向好友',
    PRIMARY KEY (pair_key),
    KEY idx_sender (sender),
    KEY idx_recipient (recipient),
    CONSTRAINT fk_friend_sender FOREIGN KEY (sender) REFERENCES cyber_island_account (username),
    CONSTRAINT fk_friend_recipient FOREIGN KEY (recipient) REFERENCES cyber_island_account (username)
) ENGINE = InnoDB DEFAULT CHARSET = ascii COLLATE = ascii_bin COMMENT = '小岛好友及待处理的申请';
