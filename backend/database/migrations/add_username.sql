-- The backend applies this migration automatically on startup.
-- This idempotent script is for manually upgrading an older database.
SET @username_column_exists = (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'users'
    AND COLUMN_NAME = 'username'
);
SET @username_column_sql = IF(
  @username_column_exists = 0,
  'ALTER TABLE users ADD COLUMN username VARCHAR(30) NULL AFTER email',
  'SELECT 1'
);
PREPARE add_username_column FROM @username_column_sql;
EXECUTE add_username_column;
DEALLOCATE PREPARE add_username_column;

SELECT COUNT(*) INTO @username_unique_index_exists
FROM (
  SELECT INDEX_NAME
  FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'users'
    AND COLUMN_NAME = 'username'
    AND NON_UNIQUE = 0
  GROUP BY INDEX_NAME
  HAVING COUNT(*) = 1 AND MAX(SEQ_IN_INDEX) = 1
) AS unique_username_indexes;
SET @username_index_sql = IF(
  @username_unique_index_exists = 0,
  'ALTER TABLE users ADD UNIQUE KEY uq_users_username (username)',
  'SELECT 1'
);
PREPARE add_username_index FROM @username_index_sql;
EXECUTE add_username_index;
DEALLOCATE PREPARE add_username_index;
