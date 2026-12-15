// Admin side of the Trusted badge: review details and payment, approve, reject, revoke, or grant directly.
const { query } = require('../config/db');
const { ok, AppError } = require('../utils/response');
const trusted = require('../services/trustedService');
const notifications = require('../services/notificationService');
const mail = require('../services/mailService');
const audit = require('../services/auditService');

const offset = (page, limit) => (page - 1) * limit;

async function emailUser(userId, subject, headline) {
  try {
    const [u] = await query('SELECT email FROM users WHERE id = ?', [userId]);
    if (u) mail.notifyByEmail(u.email, subject, { headline, path: '/broker/trusted', linkLabel: 'Open your badge page' });
  } catch (err) { console.error('[admin] email lookup failed:', err.code || err.message); }
}

async function loadRequest(id) {
  const [row] = await query('SELECT * FROM trust_requests WHERE id = ?', [id]);
  if (!row) throw new AppError(404, 'Request not found.');
  return row;
}

async function list(req, res, next) {
  try {
    const { page, limit, status } = req.validQuery;
    const where = status ? 'WHERE t.status = ?' : '';
    const params = status ? [status] : [];
    const [{ total }] = await query(`SELECT COUNT(*) AS total FROM trust_requests t ${where}`, params);
    const rows = await query(
      `SELECT t.*, u.full_name, u.email FROM trust_requests t JOIN users u ON u.id = t.user_id ${where}
       ORDER BY (t.status = 'pending') DESC, t.id DESC LIMIT ${limit} OFFSET ${offset(page, limit)}`, params);
    return ok(res, {
      items: rows.map((r) => ({
        id: r.id, userId: r.user_id, fullName: r.full_name, email: r.email, businessName: r.business_name,
        licenseNumber: r.license_number, phone: r.contact_phone, pageUrl: r.page_url, note: r.note,
        amount: r.amount, status: r.status, paymentMethod: r.payment_method, paymentRef: r.payment_ref,
        rejectReason: r.reject_reason, startsAt: r.starts_at, endsAt: r.ends_at, createdAt: r.created_at,
      })),
      total, page, limit, pages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (err) { next(err); }
}

async function approve(req, res, next) {
  try {
    const r = await loadRequest(Number(req.params.id));
    if (r.status !== 'pending') throw new AppError(409, 'Only a pending request can be approved.');
    const done = await trusted.activate(r.id, r.user_id, req.user.id);
    if (!done) throw new AppError(409, 'This request was already handled.');
    await audit.log(req.user.id, 'approve_trusted', 'user', r.user_id, `ref ${r.payment_ref || '-'}`);
    await notifications.createSafely(r.user_id, 'trust_approved', 'You are now a Trusted Broker.', '/broker/trusted');
    emailUser(r.user_id, 'You are now a Trusted Broker', 'Your EstateHub Trusted Broker badge is active.');
    return ok(res, { id: r.id, status: 'approved', endsAt: done.endsAt }, 'Trusted badge activated.');
  } catch (err) { next(err); }
}

async function reject(req, res, next) {
  try {
    const r = await loadRequest(Number(req.params.id));
    if (r.status !== 'pending') throw new AppError(409, 'Only a pending request can be rejected.');
    const reason = req.body.reason || null;
    await query("UPDATE trust_requests SET status = 'rejected', reject_reason = ?, decided_by = ?, decided_at = NOW() WHERE id = ? AND status = 'pending'", [reason, req.user.id, r.id]);
    await audit.log(req.user.id, 'reject_trusted', 'user', r.user_id, reason);
    await notifications.createSafely(r.user_id, 'trust_rejected', 'Your Trusted badge request was not approved.', '/broker/trusted');
    emailUser(r.user_id, 'Trusted badge request update', 'Your Trusted badge request was not approved.');
    return ok(res, { id: r.id, status: 'rejected' }, 'Request rejected.');
  } catch (err) { next(err); }
}

// Takes the badge away now (for example after a complaint).
async function revoke(req, res, next) {
  try {
    const r = await loadRequest(Number(req.params.id));
    if (r.status !== 'approved') throw new AppError(409, 'Only an approved badge can be revoked.');
    await trusted.revoke(r.user_id, req.user.id);
    await audit.log(req.user.id, 'revoke_trusted', 'user', r.user_id, null);
    await notifications.createSafely(r.user_id, 'trust_revoked', 'Your Trusted badge was removed by an admin.', '/broker/trusted');
    return ok(res, { id: r.id, status: 'cancelled' }, 'Badge revoked.');
  } catch (err) { next(err); }
}

// Admin gives the badge directly (for example after checking the broker in person).
async function grant(req, res, next) {
  try {
    const brokerId = Number(req.params.id);
    const profile = await trusted.getProfile(brokerId);
    if (!profile) throw new AppError(404, 'Broker not found.');
    if (!trusted.canApply(profile)) throw new AppError(400, 'Verify the broker first.');
    const id = await trusted.create({
      userId: brokerId, businessName: profile.company_name || 'Granted by admin', licenseNumber: profile.license_number || 'n/a',
      phone: '-', amount: 0, method: 'admin', ref: `GRANTED-BY-${req.user.id}`,
    });
    const done = await trusted.activate(id, brokerId, req.user.id);
    await audit.log(req.user.id, 'grant_trusted', 'user', brokerId, null);
    await notifications.createSafely(brokerId, 'trust_approved', 'You are now a Trusted Broker.', '/broker/trusted');
    emailUser(brokerId, 'You are now a Trusted Broker', 'An EstateHub admin gave you the Trusted Broker badge.');
    return ok(res, { id, status: 'approved', endsAt: done && done.endsAt }, 'Trusted badge granted.', 201);
  } catch (err) { next(err); }
}

module.exports = { list, approve, reject, revoke, grant };
