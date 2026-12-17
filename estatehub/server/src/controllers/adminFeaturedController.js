// Admin side of featured listings: check payments, approve, reject, stop, or feature a listing directly.
const { query } = require('../config/db');
const { ok, AppError } = require('../utils/response');
const feat = require('../services/featuredService');
const notifications = require('../services/notificationService');
const mail = require('../services/mailService');
const audit = require('../services/auditService');

const offset = (page, limit) => (page - 1) * limit;

async function emailUser(userId, subject, headline, title) {
  try {
    const [u] = await query('SELECT email FROM users WHERE id = ?', [userId]);
    if (u) mail.notifyByEmail(u.email, subject, { headline, propertyTitle: title, path: '/broker/featured', linkLabel: 'Open featured listings' });
  } catch (err) { console.error('[admin] email lookup failed:', err.code || err.message); }
}

async function loadRequest(id) {
  const [row] = await query('SELECT f.*, p.title FROM feature_requests f JOIN properties p ON p.id = f.property_id WHERE f.id = ?', [id]);
  if (!row) throw new AppError(404, 'Request not found.');
  return row;
}

async function list(req, res, next) {
  try {
    const { page, limit, status } = req.validQuery;
    const where = status ? 'WHERE f.status = ?' : '';
    const params = status ? [status] : [];
    const [{ total }] = await query(`SELECT COUNT(*) AS total FROM feature_requests f ${where}`, params);
    const rows = await query(
      `SELECT f.*, p.title, u.full_name, u.email FROM feature_requests f
       JOIN properties p ON p.id = f.property_id JOIN users u ON u.id = f.user_id ${where}
       ORDER BY (f.status = 'pending') DESC, f.id DESC LIMIT ${limit} OFFSET ${offset(page, limit)}`, params);
    return ok(res, {
      items: rows.map((r) => ({
        id: r.id, propertyId: r.property_id, title: r.title, userId: r.user_id, fullName: r.full_name, email: r.email,
        period: r.period, amount: r.amount, status: r.status, paymentMethod: r.payment_method, paymentRef: r.payment_ref,
        startsAt: r.starts_at, endsAt: r.ends_at, createdAt: r.created_at,
      })),
      total, page, limit, pages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (err) { next(err); }
}

async function approve(req, res, next) {
  try {
    const r = await loadRequest(Number(req.params.id));
    if (r.status !== 'pending') throw new AppError(409, 'Only a pending request can be approved.');
    if (!(await feat.hasSlotFor(r.property_id))) throw new AppError(409, 'All featured places are taken. Stop another featured listing first.');
    const done = await feat.activate(r.id, r.property_id, r.period, req.user.id);
    if (!done) throw new AppError(409, 'This request was already handled.');
    await audit.log(req.user.id, 'approve_feature', 'property', r.property_id, `${r.period}, ref ${r.payment_ref || '-'}`);
    await notifications.createSafely(r.user_id, 'feature_approved', `"${r.title}" is now featured.`, '/broker/featured');
    emailUser(r.user_id, 'Your listing is featured', 'Your listing is now featured at the top of search.', r.title);
    return ok(res, { id: r.id, status: 'active', endsAt: done.endsAt }, 'Listing featured.');
  } catch (err) { next(err); }
}

async function reject(req, res, next) {
  try {
    const r = await loadRequest(Number(req.params.id));
    if (r.status !== 'pending') throw new AppError(409, 'Only a pending request can be rejected.');
    await query("UPDATE feature_requests SET status = 'rejected', decided_by = ?, decided_at = NOW() WHERE id = ? AND status = 'pending'", [req.user.id, r.id]);
    await audit.log(req.user.id, 'reject_feature', 'property', r.property_id, req.body.reason || null);
    await notifications.createSafely(r.user_id, 'feature_rejected', 'Your request to feature a listing was not approved. Check the transaction ID and try again.', '/broker/featured');
    emailUser(r.user_id, 'Featured listing request update', 'Your request to feature a listing was not approved.', r.title);
    return ok(res, { id: r.id, status: 'rejected' }, 'Request rejected.');
  } catch (err) { next(err); }
}

// Stops featuring the listing of an active request.
async function cancel(req, res, next) {
  try {
    const r = await loadRequest(Number(req.params.id));
    if (r.status !== 'active') throw new AppError(409, 'Only an active request can be stopped.');
    await feat.stop(r.property_id, req.user.id);
    await audit.log(req.user.id, 'stop_feature', 'property', r.property_id, null);
    await notifications.createSafely(r.user_id, 'feature_cancelled', `Featuring for "${r.title}" was stopped by an admin.`, '/broker/featured');
    return ok(res, { id: r.id, status: 'cancelled' }, 'Featuring stopped.');
  } catch (err) { next(err); }
}

// Admin features a listing directly (free promotion, cash payment, support case).
async function feature(req, res, next) {
  try {
    const propertyId = Number(req.params.id);
    const [p] = await query('SELECT id, broker_id, title, approval_status, availability_status FROM properties WHERE id = ?', [propertyId]);
    if (!p) throw new AppError(404, 'Listing not found.');
    if (!feat.isEligible(p)) throw new AppError(400, 'Only approved, available listings can be featured.');
    if (!(await feat.hasSlotFor(propertyId))) throw new AppError(409, 'All featured places are taken.');
    const id = await feat.create({ propertyId, userId: p.broker_id, period: req.body.period, method: 'admin', ref: `GRANTED-BY-${req.user.id}`, amount: 0 });
    const done = await feat.activate(id, propertyId, req.body.period, req.user.id);
    await audit.log(req.user.id, 'grant_feature', 'property', propertyId, req.body.period);
    await notifications.createSafely(p.broker_id, 'feature_approved', `"${p.title}" is now featured.`, '/broker/featured');
    return ok(res, { id, status: 'active', endsAt: done && done.endsAt }, 'Listing featured.', 201);
  } catch (err) { next(err); }
}

module.exports = { list, approve, reject, cancel, feature };
