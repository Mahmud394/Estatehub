// Featured listings: a broker pays to pin ONE approved listing at the top of search for 7 or 30 days.
// The listing row keeps featured_until, so search only needs one cheap column (see propertyService).
const { query } = require('../config/db');
const env = require('../config/env');

const PERIODS = { week: { days: 7, label: '7 days' }, month: { days: 30, label: '30 days' } };

const priceFor = (period) => (period === 'month' ? env.featured.monthPrice : env.featured.weekPrice);
const slotsLeft = (activeCount) => Math.max(0, env.featured.maxSlots - activeCount);
// Only a listing the public can see is worth paying for.
const isEligible = (row) => !!row && row.approval_status === 'approved' && row.availability_status === 'available';

async function countActive() {
  const [{ n }] = await query('SELECT COUNT(*) AS n FROM properties WHERE featured_until IS NOT NULL AND featured_until > NOW()');
  return n;
}

// Extending a listing that is already featured does not use a new slot.
async function hasSlotFor(propertyId) {
  const [row] = await query('SELECT (featured_until IS NOT NULL AND featured_until > NOW()) AS on_now FROM properties WHERE id = ?', [propertyId]);
  if (row && row.on_now) return true;
  return slotsLeft(await countActive()) > 0;
}

async function create({ propertyId, userId, period, method, ref, amount }) {
  const result = await query(
    `INSERT INTO feature_requests (property_id, user_id, period, amount, status, payment_method, payment_ref)
     VALUES (?,?,?,?,'pending',?,?)`,
    [propertyId, userId, period, amount, method, ref || null]
  );
  return result.insertId;
}

// Pending -> active. A new period starts when the current one ends, so paying early wastes nothing.
// Returns { endsAt } or null when the request was not pending any more.
async function activate(id, propertyId, period, decidedBy) {
  const days = PERIODS[period].days; // from our own constant, never from user input
  const [{ base }] = await query(
    'SELECT IF(featured_until IS NOT NULL AND featured_until > NOW(), featured_until, NOW()) AS base FROM properties WHERE id = ?',
    [propertyId]
  );
  const result = await query(
    `UPDATE feature_requests SET status = 'active', starts_at = ?, ends_at = DATE_ADD(?, INTERVAL ${days} DAY),
            decided_by = ?, decided_at = NOW()
     WHERE id = ? AND status = 'pending'`,
    [base, base, decidedBy || null, id]
  );
  if (!result.affectedRows) return null;
  const [row] = await query('SELECT ends_at FROM feature_requests WHERE id = ?', [id]);
  await query('UPDATE properties SET featured_until = ? WHERE id = ?', [row.ends_at, propertyId]);
  return { endsAt: row.ends_at };
}

// Stops featuring a listing right now and closes its active requests.
async function stop(propertyId, decidedBy) {
  await query("UPDATE feature_requests SET status = 'cancelled', decided_by = ?, decided_at = NOW() WHERE property_id = ? AND status = 'active' AND ends_at > NOW()", [decidedBy || null, propertyId]);
  await query('UPDATE properties SET featured_until = NOW() WHERE id = ?', [propertyId]);
}

module.exports = { PERIODS, priceFor, slotsLeft, isEligible, countActive, hasSlotFor, create, activate, stop };
