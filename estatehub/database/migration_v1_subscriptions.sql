-- V3: Trusted Broker badge. Run ONCE on your Railway database (Railway > MySQL > Data > Query).
-- (Or run `npm run db:init:prod` from /server, which does the same thing safely and can be repeated.)
ALTER TABLE broker_profiles ADD COLUMN trusted_until DATETIME NULL AFTER verified_at;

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
