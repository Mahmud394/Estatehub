// Creates the EstateHub tables in an EXISTING (cloud) database. Safe to run again: it never drops or deletes anything,
// and it adds NO demo data. Use it for the real, hosted site.
// Usage (from /server, with the cloud DB settings in .env):  npm run db:init:prod
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const env = require('../config/env');

async function main() {
  const conn = await mysql.createConnection({ ...env.db, multipleStatements: true });
  let sql = fs.readFileSync(path.join(__dirname, '..', '..', '..', 'database', 'schema.sql'), 'utf8');
  sql = sql
    .replace(/^\s*CREATE DATABASE.*$/gim, '')
    .replace(/^\s*USE .*$/gim, '')
    .replace(/^\s*SET FOREIGN_KEY_CHECKS.*$/gim, '')
    .replace(/DROP TABLE IF EXISTS[^;]*;/gi, '') // never delete existing tables
    .replace(/CREATE TABLE (?!IF NOT EXISTS)/gi, 'CREATE TABLE IF NOT EXISTS ');
  await conn.query(sql);
  // Upgrade an older database: add users.google_id if it is missing (safe to repeat).
  const [col] = await conn.query("SELECT 1 FROM information_schema.columns WHERE table_schema = ? AND table_name = 'users' AND column_name = 'google_id'", [env.db.database]);
  if (!col.length) {
    await conn.query('ALTER TABLE users ADD COLUMN google_id VARCHAR(40) NULL UNIQUE AFTER phone');
    console.log('Added users.google_id (needed for "Continue with Google").');
  }
  // Upgrade an older database: add properties.featured_until (V2) if it is missing (safe to repeat).
  const [fcol] = await conn.query("SELECT 1 FROM information_schema.columns WHERE table_schema = ? AND table_name = 'properties' AND column_name = 'featured_until'", [env.db.database]);
  if (!fcol.length) {
    await conn.query('ALTER TABLE properties ADD COLUMN featured_until DATETIME NULL AFTER is_demo');
    await conn.query('ALTER TABLE properties ADD INDEX idx_prop_featured (featured_until)');
    console.log('Added properties.featured_until (needed for featured listings).');
  }
  // V3: add broker_profiles.trusted_until if it is missing (safe to repeat).
  const [tcol] = await conn.query("SELECT 1 FROM information_schema.columns WHERE table_schema = ? AND table_name = 'broker_profiles' AND column_name = 'trusted_until'", [env.db.database]);
  if (!tcol.length) {
    await conn.query('ALTER TABLE broker_profiles ADD COLUMN trusted_until DATETIME NULL AFTER verified_at');
    console.log('Added broker_profiles.trusted_until (needed for the Trusted Broker badge).');
  }
  const [rows] = await conn.query('SHOW TABLES');
  console.log(`Done. ${rows.length} tables exist in "${env.db.database}". No demo data was added.`);
  console.log('Next: npm run create-admin');
  await conn.end();
}

main().catch((err) => { console.error('Setup failed:', err.message); process.exit(1); });
