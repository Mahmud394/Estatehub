// Broker plans: Free (limited listings) and Premium (monthly or yearly, unlimited listings).
// Premium is never a flag on the user: it is derived from subscription rows, so it expires by itself.
const { query } = require('../config/db');
const env = require('../config/env');

const PERIODS = { monthly: { months: 1, label: 'Monthly' }, yearly: { months: 12, label: 'Yearly' } };

const priceFor = (period) => (period === 'yearly' ? env.billing.yearlyPrice : env.billing.monthlyPrice);
// Free plan limit as a number, Premium as null (= unlimited).
const limitFor = (isPremium) => (isPremium ? null : env.billing.freeListingLimit);
const canAddListing = (isPremium, listingCount) => isPremium || listingCount < env.billing.freeListingLimit;

// { isPremium, expiresAt } for one broker. A row counts only while starts_at <= now < ends_at.
async function getPlan(userId) {
  const [row] = await query(
    `SELECT SUM(starts_at <= NOW() AND ends_at > NOW()) AS current_rows,
            MAX(CASE WHEN ends_at > NOW() THEN ends_at END) AS expires_at
     FROM subscriptions WHERE user_id = ? AND status = 'active'`,
    [userId]
  );
  const isPremium = Number(row.current_rows) > 0;
  return { isPremium, expiresAt: isPremium ? row.expires_at : null };
}

// Rejected listings do not use up the Free quota.
async function countListings(userId) {
  const [{ n }] = await query("SELECT COUNT(*) AS n FROM properties WHERE broker_id = ? AND approval_status <> 'rejected'", [userId]);
  return n;
}

// Turns a pending request into an active subscription. If the broker is already Premium, the new period
// starts when the current one ends (so paying early never wastes days). Returns the row or null if it was not pending.
async function activate(id, userId, period, decidedBy) {
  const months = PERIODS[period].months; // from our own constant, never from user input
  const [{ base }] = await query(
    "SELECT COALESCE(MAX(ends_at), NOW()) AS base FROM subscriptions WHERE user_id = ? AND status = 'active' AND ends_at > NOW()",
    [userId]
  );
  const result = await query(
    `UPDATE subscriptions SET status = 'active', starts_at = ?, ends_at = DATE_ADD(?, INTERVAL ${months} MONTH),
            decided_by = ?, decided_at = NOW()
     WHERE id = ? AND status = 'pending'`,
    [base, base, decidedBy || null, id]
  );
  if (!result.affectedRows) return null;
  const [row] = await query('SELECT id, starts_at, ends_at FROM subscriptions WHERE id = ?', [id]);
  return row;
}

async function create({ userId, period, method, ref, amount }) {
  const result = await query(
    `INSERT INTO subscriptions (user_id, period, amount, status, payment_method, payment_ref)
     VALUES (?,?,?,'pending',?,?)`,
    [userId, period, amount, method, ref || null]
  );
  return result.insertId;
}

module.exports = { PERIODS, priceFor, limitFor, canAddListing, getPlan, countListings, activate, create };
