ALTER TABLE cyber_island
    ADD COLUMN life           JSON NOT NULL DEFAULT (JSON_OBJECT()) COMMENT '日记、伙伴、目标、建设与探索进度';
