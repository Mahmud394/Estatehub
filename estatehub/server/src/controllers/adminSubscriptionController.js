// Admin side of plans: check payments, approve or reject requests, give or cancel Premium.
const { query } = require('../config/db');
const { ok, AppError } = require('../utils/response');
const subs = require('../services/subscriptionService');
const notifications = require('../services/notificationService');
const mail = require('../services/mailService');
const audit = require('../services/auditService');

const offset = (page, limit) => (page - 1) * limit;

// Brokers and clients each have their own plan page.
const planPath = (role) => (role === 'client' ? '/client/plan' : '/broker/plan');

// Short email with a link only (same rule as every other email).
async function emailUser(userId, subject, headline, path = '/broker/plan') {
  try {
    const [u] = await query('SELECT email FROM users WHERE id = ?', [userId]);
    if (u) mail.notifyByEmail(u.email, subject, { headline, path, linkLabel: 'Open your plan' });
  } catch (err) { console.error('[admin] email lookup failed:', err.code || err.message); }
}

async function loadSub(id) {
  const [row] = await query('SELECT s.*, u.role AS user_role FROM subscriptions s JOIN users u ON u.id = s.user_id WHERE s.id = ?', [id]);
  if (!row) throw new AppError(404, 'Subscription not found.');
  return row;
}

async function list(req, res, next) {
  try {
    const { page, limit, status } = req.validQuery;
    const where = status ? 'WHERE s.status = ?' : '';
    const params = status ? [status] : [];
    const [{ total }] = await query(`SELECT COUNT(*) AS total FROM subscriptions s ${where}`, params);
    const rows = await query(
      `SELECT s.*, u.full_name, u.email, u.role AS user_role FROM subscriptions s JOIN users u ON u.id = s.user_id ${where}
       ORDER BY (s.status = 'pending') DESC, s.id DESC LIMIT ${limit} OFFSET ${offset(page, limit)}`, params);
    return ok(res, {
      items: rows.map((r) => ({
        id: r.id, userId: r.user_id, role: r.user_role, fullName: r.full_name, email: r.email, period: r.period, amount: r.amount,
        status: r.status, paymentMethod: r.payment_method, paymentRef: r.payment_ref,
        startsAt: r.starts_at, endsAt: r.ends_at, createdAt: r.created_at,
      })),
      total, page, limit, pages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (err) { next(err); }
}

async function approve(req, res, next) {
  try {
    const sub = await loadSub(Number(req.params.id));
    if (sub.status !== 'pending') throw new AppError(409, 'Only a pending request can be approved.');
    const row = await subs.activate(sub.id, sub.user_id, sub.period, req.user.id);
    if (!row) throw new AppError(409, 'This request was already handled.');
    await audit.log(req.user.id, 'approve_subscription', 'user', sub.user_id, `${sub.period}, ref ${sub.payment_ref || '-'}`);
    await notifications.createSafely(sub.user_id, 'subscription_approved', 'Your Premium plan is active.', planPath(sub.user_role));
    emailUser(sub.user_id, 'Your Premium plan is active', 'Your EstateHub Premium plan is now active.', planPath(sub.user_role));
    return ok(res, { id: sub.id, status: 'active', endsAt: row.ends_at }, 'Premium activated.');
  } catch (err) { next(err); }
}

async function reject(req, res, next) {
  try {
    const sub = await loadSub(Number(req.params.id));
    if (sub.status !== 'pending') throw new AppError(409, 'Only a pending request can be rejected.');
    await query("UPDATE subscriptions SET status = 'rejected', decided_by = ?, decided_at = NOW() WHERE id = ? AND status = 'pending'", [req.user.id, sub.id]);
    await audit.log(req.user.id, 'reject_subscription', 'user', sub.user_id, req.body.reason || null);
    await notifications.createSafely(sub.user_id, 'subscription_rejected', 'Your Premium request was not approved. Check the transaction ID and try again.', planPath(sub.user_role));
    emailUser(sub.user_id, 'Premium request update', 'Your Premium request was not approved.', planPath(sub.user_role));
    return ok(res, { id: sub.id, status: 'rejected' }, 'Request rejected.');
  } catch (err) { next(err); }
}

async function cancel(req, res, next) {
  try {
    const sub = await loadSub(Number(req.params.id));
    if (sub.status !== 'active') throw new AppError(409, 'Only an active plan can be cancelled.');
    await query("UPDATE subscriptions SET status = 'cancelled', decided_by = ?, decided_at = NOW() WHERE id = ?", [req.user.id, sub.id]);
    await audit.log(req.user.id, 'cancel_subscription', 'user', sub.user_id, null);
    await notifications.createSafely(sub.user_id, 'subscription_cancelled', 'Your Premium plan was cancelled by an admin.', planPath(sub.user_role));
    return ok(res, { id: sub.id, status: 'cancelled' }, 'Plan cancelled.');
  } catch (err) { next(err); }
}

// Admin gives Premium directly (cash payment, promotion, support case).
async function grant(req, res, next) {
  try {
    const brokerId = Number(req.params.id);
    const [b] = await query("SELECT id FROM users WHERE id = ? AND role = 'broker'", [brokerId]);
    if (!b) throw new AppError(404, 'Broker not found.');
    const id = await subs.create({ userId: brokerId, period: req.body.period, method: 'admin', ref: `GRANTED-BY-${req.user.id}`, amount: 0 });
    const row = await subs.activate(id, brokerId, req.body.period, req.user.id);
    await audit.log(req.user.id, 'grant_plan', 'user', brokerId, req.body.period);
    await notifications.createSafely(brokerId, 'subscription_approved', 'You received a Premium plan.', '/broker/plan');
    emailUser(brokerId, 'You received a Premium plan', 'An EstateHub admin gave you a Premium plan.');
    return ok(res, { id, status: 'active', endsAt: row && row.ends_at }, 'Premium granted.', 201);
  } catch (err) { next(err); }
}

// Admin gives a client Premium directly.
async function grantClient(req, res, next) {
  try {
    const clientId = Number(req.params.id);
    const [c] = await query("SELECT id FROM users WHERE id = ? AND role = 'client'", [clientId]);
    if (!c) throw new AppError(404, 'Client not found.');
    const id = await subs.create({ userId: clientId, period: req.body.period, method: 'admin', ref: `GRANTED-BY-${req.user.id}`, amount: 0 });
    const row = await subs.activate(id, clientId, req.body.period, req.user.id);
    await audit.log(req.user.id, 'grant_plan', 'user', clientId, req.body.period);
    await notifications.createSafely(clientId, 'subscription_approved', 'You received a Premium plan.', '/client/plan');
    emailUser(clientId, 'You received a Premium plan', 'An EstateHub admin gave you a Premium plan.', '/client/plan');
    return ok(res, { id, status: 'active', endsAt: row && row.ends_at }, 'Premium granted.', 201);
  } catch (err) { next(err); }
}

module.exports = { list, approve, reject, cancel, grant, grantClient };
