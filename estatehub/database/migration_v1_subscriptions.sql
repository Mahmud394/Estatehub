-- V2: featured listings. Run ONCE on your Railway database (Railway > MySQL > Data > Query).
-- (If you prefer: `npm run db:init:prod` from /server does the same thing safely, and can be repeated.)
ALTER TABLE properties ADD COLUMN featured_until DATETIME NULL AFTER is_demo;
ALTER TABLE properties ADD INDEX idx_prop_featured (featured_until);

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
