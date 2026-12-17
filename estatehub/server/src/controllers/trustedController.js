// Broker side of the Trusted badge: see my status, send business details and payment.
const { query } = require('../config/db');
const env = require('../config/env');
const { ok, AppError } = require('../utils/response');
const trusted = require('../services/trustedService');
const notifications = require('../services/notificationService');
const paymentNotice = require('../services/paymentNoticeService');

// Public: price and length of the badge (shown on the pricing text before a broker logs in).
function options(req, res) {
  return ok(res, { paymentMode: env.billing.paymentMode, price: trusted.price(), months: trusted.MONTHS });
}

async function me(req, res, next) {
  try {
    const profile = await trusted.getProfile(req.user.id);
    const history = await query(
      'SELECT id, status, amount, payment_method, reject_reason, starts_at, ends_at, created_at FROM trust_requests WHERE user_id = ? ORDER BY id DESC LIMIT 20', [req.user.id]);
    return ok(res, {
      canApply: trusted.canApply(profile),
      verified: !!profile && profile.verification_status === 'approved',
      trusted: !!(profile && profile.is_trusted),
      trustedUntil: profile && profile.is_trusted ? profile.trusted_until : null,
      hasPending: history.some((h) => h.status === 'pending'),
      price: trusted.price(), months: trusted.MONTHS,
      paymentMode: env.billing.paymentMode, payNumber: env.billing.payNumber,
      defaults: { businessName: profile ? profile.company_name || '' : '', licenseNumber: profile ? profile.license_number || '' : '' },
      history: history.map((h) => ({
        id: h.id, status: h.status, amount: h.amount, paymentMethod: h.payment_method, rejectReason: h.reject_reason,
        startsAt: h.starts_at, endsAt: h.ends_at, createdAt: h.created_at,
      })),
    });
  } catch (err) { next(err); }
}

async function request(req, res, next) {
  try {
    const profile = await trusted.getProfile(req.user.id);
    if (!trusted.canApply(profile)) throw new AppError(403, 'Your broker account must be verified by an admin before you can ask for the Trusted badge.');
    const [pending] = await query("SELECT id FROM trust_requests WHERE user_id = ? AND status = 'pending' LIMIT 1", [req.user.id]);
    if (pending) throw new AppError(409, 'You already have a request waiting for review.');

    const sandbox = env.billing.paymentMode === 'sandbox';
    const d = req.body;
    if (!sandbox && !d.paymentRef) throw new AppError(400, 'Enter the bKash/Nagad transaction ID of your payment.');

    const id = await trusted.create({
      userId: req.user.id, businessName: d.businessName, licenseNumber: d.licenseNumber, phone: d.phone,
      pageUrl: d.pageUrl, note: d.note, amount: trusted.price(),
      method: sandbox ? 'sandbox' : 'manual', ref: sandbox ? `SANDBOX-${Date.now()}` : d.paymentRef,
    });

    if (sandbox) {
      const done = await trusted.activate(id, req.user.id, null);
      return ok(res, { id, status: 'approved', endsAt: done && done.endsAt }, 'Demo payment accepted. The Trusted badge is active.', 201);
    }
    const admins = await query("SELECT id FROM users WHERE role = 'admin' AND status = 'active'");
    for (const a of admins) {
      await notifications.createSafely(a.id, 'trust_request', 'A broker asked for the Trusted badge.', '/admin/trusted', { dedupe: true });
    }
    await paymentNotice.sendReceived(req.user.id, { what: 'the Trusted badge', path: '/broker/trusted', linkLabel: 'Open your badge page' });
    return ok(res, { id, status: 'pending' }, 'Request sent. An admin will check your details and payment and let you know within 24 hours.', 201);
  } catch (err) { next(err); }
}

module.exports = { options, me, request };
