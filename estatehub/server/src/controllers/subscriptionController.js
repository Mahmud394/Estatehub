// Broker side of plans: see my plan, request Premium.
const { query } = require('../config/db');
const env = require('../config/env');
const { ok, AppError } = require('../utils/response');
const subs = require('../services/subscriptionService');
const notifications = require('../services/notificationService');
const paymentNotice = require('../services/paymentNoticeService');

const dto = (r) => ({
  id: r.id, period: r.period, amount: r.amount, status: r.status, paymentMethod: r.payment_method,
  paymentRef: r.payment_ref, startsAt: r.starts_at, endsAt: r.ends_at, createdAt: r.created_at,
});

// Public: what each plan includes and costs (the pricing page reads this).
function plans(req, res) {
  return ok(res, {
    paymentMode: env.billing.paymentMode,
    free: { name: 'Free', price: 0, listingLimit: env.billing.freeListingLimit },
    premium: {
      name: 'Premium', listingLimit: null,
      monthly: { price: env.billing.monthlyPrice, months: 1 },
      yearly: { price: env.billing.yearlyPrice, months: 12 },
    },
  });
}

async function me(req, res, next) {
  try {
    const plan = await subs.getPlan(req.user.id);
    const used = await subs.countListings(req.user.id);
    const rows = await query('SELECT * FROM subscriptions WHERE user_id = ? ORDER BY id DESC LIMIT 20', [req.user.id]);
    return ok(res, {
      plan: plan.isPremium ? 'premium' : 'free',
      expiresAt: plan.expiresAt,
      listingLimit: subs.limitFor(plan.isPremium),
      listingsUsed: used,
      hasPendingRequest: rows.some((r) => r.status === 'pending'),
      paymentMode: env.billing.paymentMode,
      payNumber: env.billing.payNumber,
      prices: { monthly: env.billing.monthlyPrice, yearly: env.billing.yearlyPrice },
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
      userId: req.user.id, period, amount: subs.priceFor(period),
      method: sandbox ? 'sandbox' : 'manual',
      ref: sandbox ? `SANDBOX-${Date.now()}` : paymentRef,
    });

    if (sandbox) {
      const row = await subs.activate(id, req.user.id, period, null);
      return ok(res, { id, status: 'active', endsAt: row && row.ends_at }, 'Demo payment accepted. Premium is active.', 201);
    }

    // Manual mode: tell every active admin that a payment needs checking.
    const admins = await query("SELECT id FROM users WHERE role = 'admin' AND status = 'active'");
    for (const a of admins) {
      await notifications.createSafely(a.id, 'subscription_request', 'A broker asked for a Premium plan.', '/admin/subscriptions', { dedupe: true });
    }
    await paymentNotice.sendReceived(req.user.id, { what: 'your Premium plan', path: '/broker/plan', linkLabel: 'Open your plan' });
    return ok(res, { id, status: 'pending' }, 'Request sent. An admin will check your payment and let you know within 24 hours.', 201);
  } catch (err) { next(err); }
}

module.exports = { plans, me, checkout };
