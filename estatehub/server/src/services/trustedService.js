// Trusted Broker badge: a broker who is already verified pays for an extra check (business details reviewed by an admin)
// and gets a gold badge for 12 months. The badge is just broker_profiles.trusted_until, so it expires by itself.
const { query } = require('../config/db');
const env = require('../config/env');

const MONTHS = env.trusted.months;
const price = () => env.trusted.price;

// Only a broker the admin already verified, with an active account, can ask for the badge.
const canApply = (profile) => !!profile && profile.verification_status === 'approved' && profile.user_status === 'active';

async function getProfile(userId) {
  const [row] = await query(
    `SELECT bp.verification_status, bp.company_name, bp.license_number, u.status AS user_status,
            (bp.trusted_until IS NOT NULL AND bp.trusted_until > NOW()) AS is_trusted, bp.trusted_until
     FROM broker_profiles bp JOIN users u ON u.id = bp.user_id WHERE bp.user_id = ?`, [userId]);
  return row || null;
}

async function create(r) {
  const result = await query(
    `INSERT INTO trust_requests (user_id, business_name, license_number, contact_phone, page_url, note, amount, status, payment_method, payment_ref)
     VALUES (?,?,?,?,?,?,?,'pending',?,?)`,
    [r.userId, r.businessName, r.licenseNumber, r.phone, r.pageUrl || null, r.note || null, r.amount, r.method, r.ref || null]
  );
  return result.insertId;
}

// Pending -> approved. Renewing early starts the new year when the current badge ends, so no days are lost.
async function activate(id, userId, decidedBy) {
  const [{ base }] = await query(
    'SELECT IF(trusted_until IS NOT NULL AND trusted_until > NOW(), trusted_until, NOW()) AS base FROM broker_profiles WHERE user_id = ?', [userId]);
  const result = await query(
    `UPDATE trust_requests SET status = 'approved', starts_at = ?, ends_at = DATE_ADD(?, INTERVAL ${Number(MONTHS)} MONTH),
            decided_by = ?, decided_at = NOW()
     WHERE id = ? AND status = 'pending'`,
    [base, base, decidedBy || null, id]);
  if (!result.affectedRows) return null;
  const [row] = await query('SELECT ends_at FROM trust_requests WHERE id = ?', [id]);
  await query('UPDATE broker_profiles SET trusted_until = ? WHERE user_id = ?', [row.ends_at, userId]);
  return { endsAt: row.ends_at };
}

async function revoke(userId, decidedBy) {
  await query("UPDATE trust_requests SET status = 'cancelled', decided_by = ?, decided_at = NOW() WHERE user_id = ? AND status = 'approved' AND ends_at > NOW()", [decidedBy || null, userId]);
  await query('UPDATE broker_profiles SET trusted_until = NOW() WHERE user_id = ?', [userId]);
}

module.exports = { MONTHS, price, canApply, getProfile, create, activate, revoke };
