-- V1: broker subscriptions (Free / Premium). Safe to run more than once. Nothing is deleted.
-- Run it on your Railway database (Railway > MySQL > Data > Query, or any MySQL client).
CREATE TABLE IF NOT EXISTS subscriptions (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id        INT UNSIGNED NOT NULL,
  period         ENUM('monthly','yearly') NOT NULL,
  amount         DECIMAL(10,2) NOT NULL DEFAULT 0,
  currency       CHAR(3) NOT NULL DEFAULT 'BDT',
  status         ENUM('pending','active','rejected','cancelled') NOT NULL DEFAULT 'pending',
  payment_method ENUM('manual','sandbox','admin') NOT NULL DEFAULT 'manual',
  payment_ref    VARCHAR(80) NULL,
  starts_at      DATETIME NULL,
  ends_at        DATETIME NULL,
  decided_by     INT UNSIGNED NULL,
  decided_at     DATETIME NULL,
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_sub_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_sub_admin FOREIGN KEY (decided_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_sub_user (user_id, status, ends_at),
  INDEX idx_sub_status (status, created_at)
) ENGINE=InnoDB;

