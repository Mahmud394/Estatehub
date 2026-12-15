-- EstateHub: ALL upgrades V1 to V4 in ONE file.
-- Run it ONCE on your Railway database (Railway > MySQL service > Data > Query), or any MySQL client.
-- It is safe to run again: it only adds what is missing and never deletes or changes your data.
--   V1 broker plans (subscriptions)  V2 featured listings  V3 Trusted Broker badge  V4 saved searches for clients

-- ===== V1: Free / Premium plans (brokers, and clients in V4) =====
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

-- ===== V2: featured listings =====
SET @s = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE properties ADD COLUMN featured_until DATETIME NULL AFTER is_demo, ADD INDEX idx_prop_featured (featured_until)', 'SELECT 1')
  FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'properties' AND column_name = 'featured_until');
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;

CREATE TABLE IF NOT EXISTS feature_requests (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  property_id    INT UNSIGNED NOT NULL,
  user_id        INT UNSIGNED NOT NULL,
  period         ENUM('week','month') NOT NULL,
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
  CONSTRAINT fk_feat_property FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE,
  CONSTRAINT fk_feat_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_feat_admin FOREIGN KEY (decided_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_feat_property (property_id, status),
  INDEX idx_feat_user (user_id, status),
  INDEX idx_feat_status (status, created_at)
) ENGINE=InnoDB;

-- ===== V3: Trusted Broker badge =====
SET @s = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE broker_profiles ADD COLUMN trusted_until DATETIME NULL AFTER verified_at', 'SELECT 1')
  FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'broker_profiles' AND column_name = 'trusted_until');
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;

CREATE TABLE IF NOT EXISTS trust_requests (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id        INT UNSIGNED NOT NULL,
  business_name  VARCHAR(120) NOT NULL,
  license_number VARCHAR(80) NOT NULL,
  contact_phone  VARCHAR(20) NOT NULL,
  page_url       VARCHAR(200) NULL,           -- website or Facebook page
  note           VARCHAR(500) NULL,
  amount         DECIMAL(10,2) NOT NULL DEFAULT 0,
  currency       CHAR(3) NOT NULL DEFAULT 'BDT',
  status         ENUM('pending','approved','rejected','cancelled') NOT NULL DEFAULT 'pending',
  payment_method ENUM('manual','sandbox','admin') NOT NULL DEFAULT 'manual',
  payment_ref    VARCHAR(80) NULL,
  reject_reason  VARCHAR(500) NULL,
  starts_at      DATETIME NULL,
  ends_at        DATETIME NULL,
  decided_by     INT UNSIGNED NULL,
  decided_at     DATETIME NULL,
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_trust_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_trust_admin FOREIGN KEY (decided_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_trust_user (user_id, status),
  INDEX idx_trust_status (status, created_at)
) ENGINE=InnoDB;

-- ===== V4: saved searches and alerts for clients =====
CREATE TABLE IF NOT EXISTS saved_searches (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id       INT UNSIGNED NOT NULL,
  name          VARCHAR(80) NOT NULL,
  filters       TEXT NOT NULL,
  alert_enabled TINYINT(1) NOT NULL DEFAULT 0,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ss_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_ss_user (user_id),
  INDEX idx_ss_alert (alert_enabled)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS saved_search_alerts (
  search_id   INT UNSIGNED NOT NULL,
  property_id INT UNSIGNED NOT NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (search_id, property_id),
  CONSTRAINT fk_ssa_search FOREIGN KEY (search_id) REFERENCES saved_searches(id) ON DELETE CASCADE,
  CONSTRAINT fk_ssa_property FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE
) ENGINE=InnoDB;