CREATE TABLE IF NOT EXISTS user_logs (
  id              BIGINT       NOT NULL AUTO_INCREMENT,
  user_id         INT          NOT NULL,
  session_id      VARCHAR(64)  NOT NULL,
  event_type      VARCHAR(50)  NOT NULL COMMENT 'click | scroll | page_view | search | recipe_add | profile_change | focus | tab_focus',
  page_path       VARCHAR(255) NOT NULL,
  component_name  VARCHAR(255) NULL     COMMENT 'data-log-name or aria-label of the target element',
  x_coord         INT          NULL     COMMENT 'clientX at click',
  y_coord         INT          NULL     COMMENT 'clientY at click',
  scroll_y        INT          NULL     COMMENT 'window.scrollY at scroll event',
  viewport_width  INT          NULL,
  viewport_height INT          NULL,
  metadata        JSON         NULL     COMMENT 'arbitrary extra data (keyword, recipeId, etc.)',
  created_at      DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_user_logs_user_id   (user_id),
  KEY idx_user_logs_session   (session_id),
  KEY idx_user_logs_event     (event_type),
  KEY idx_user_logs_created   (created_at),
  CONSTRAINT fk_user_logs_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
