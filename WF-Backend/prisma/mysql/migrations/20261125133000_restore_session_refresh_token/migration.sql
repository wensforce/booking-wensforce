-- Restores sessions.refresh_token after 20261125120000_drop_session_refresh_token.
-- Rows created without an encrypted refresh token cannot be renewed.
SET @exists := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'sessions'
    AND COLUMN_NAME = 'refresh_token'
);

SET @add_sql := IF(
  @exists = 0,
  'ALTER TABLE `sessions` ADD COLUMN `refresh_token` TEXT NULL',
  'SELECT 1'
);
PREPARE stmt FROM @add_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

DELETE FROM `sessions` WHERE `refresh_token` IS NULL;

ALTER TABLE `sessions` MODIFY `refresh_token` TEXT NOT NULL;
