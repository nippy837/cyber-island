-- 在独立连接中升级旧账号表。仅本会话按北京时间读取历史 TIMESTAMP。
SET @island_previous_time_zone = @@SESSION.time_zone;
SET SESSION time_zone = '+08:00';

-- 转换时保留当前会话看到的日期和时间。默认表达式只用于新注册的账号。
ALTER TABLE cyber_island_account
    MODIFY COLUMN created_at DATETIME NOT NULL DEFAULT (UTC_TIMESTAMP() + INTERVAL 8 HOUR) COMMENT '注册时间（北京时间）';

SET SESSION time_zone = @island_previous_time_zone;
