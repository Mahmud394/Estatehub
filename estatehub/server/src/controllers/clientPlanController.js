// Client side of Premium: see my plan, request Premium. Payment works exactly like the broker plan (V1).
const { query } = require('../config/db');
const env = require('../config/env');
const { ok, AppError } = require('../utils/response');
const subs = require('../services/subscriptionService');
const plan = require('../services/clientPlanService');
const notifications = require('../services/notificationService');
const paymentNotice = require('../services/paymentNoticeService');

const dto = (r) => ({
  id: r.id, period: r.period, amount: r.amount, status: r.status, paymentMethod: r.payment_method,
  startsAt: r.starts_at, endsAt: r.ends_at, createdAt: r.created_at,
});

async function me(req, res, next) {
  try {
    const current = await subs.getPlan(req.user.id);
    const [{ n }] = await query('SELECT COUNT(*) AS n FROM saved_searches WHERE user_id = ?', [req.user.id]);
    const rows = await query('SELECT * FROM subscriptions WHERE user_id = ? ORDER BY id DESC LIMIT 20', [req.user.id]);
    return ok(res, {
      plan: current.isPremium ? 'premium' : 'free',
      expiresAt: current.expiresAt,
      savedSearchLimit: plan.savedSearchLimit(current.isPremium),
      freeLimit: env.clientPlan.freeSavedSearches, premiumLimit: env.clientPlan.premiumSavedSearches,
      savedSearchesUsed: n,
      hasPendingRequest: rows.some((r) => r.status === 'pending'),
      paymentMode: env.billing.paymentMode, payNumber: env.billing.payNumber,
      prices: { monthly: env.clientPlan.monthlyPrice, yearly: env.clientPlan.yearlyPrice },
      history: rows.map(dto),
    });
  } catch (err) { next(err); }
}

async function checkout(req, res, next) {
  try {
    const { period, paymentRef } = req.body;
    const [pending] = await query("SELECT id FROM subscriptions WHERE user_id = ? AND status = 'pending' LIMIT 1", [req.user.id]);
    if (pending) throw new AppError(409, 'You already have a request waiting for approval.');
    const sandbox = env.billing.paymentMode === 'sandbox';
    if (!sandbox && !paymentRef) throw new AppError(400, 'Enter the bKash/Nagad transaction ID of your payment.');

    const id = await subs.create({
      userId: req.user.id, period, amount: plan.priceFor(period),
      method: sandbox ? 'sandbox' : 'manual', ref: sandbox ? `SANDBOX-${Date.now()}` : paymentRef,
    });
    if (sandbox) {
      const row = await subs.activate(id, req.user.id, period, null);
      return ok(res, { id, status: 'active', endsAt: row && row.ends_at }, 'Demo payment accepted. Premium is active.', 201);
    }
    const admins = await query("SELECT id FROM users WHERE role = 'admin' AND status = 'active'");
    for (const a of admins) {
      await notifications.createSafely(a.id, 'subscription_request', 'A client asked for a Premium plan.', '/admin/subscriptions', { dedupe: true });
    }
    await paymentNotice.sendReceived(req.user.id, { what: 'your Premium plan', path: '/client/plan', linkLabel: 'Open your plan' });
    return ok(res, { id, status: 'pending' }, 'Request sent. An admin will check your payment and let you know within 24 hours.', 201);
  } catch (err) { next(err); }
}

module.exports = { me, checkout };
