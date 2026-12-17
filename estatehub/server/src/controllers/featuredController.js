// Broker side of featured listings: see my listings, ask to feature one.
const { query } = require('../config/db');
const env = require('../config/env');
const { ok, AppError } = require('../utils/response');
const feat = require('../services/featuredService');
const notifications = require('../services/notificationService');
const paymentNotice = require('../services/paymentNoticeService');

const prices = () => ({ week: env.featured.weekPrice, month: env.featured.monthPrice });

// Public: prices and how many featured places are free (shown before a broker logs in).
async function options(req, res, next) {
  try {
    const active = await feat.countActive();
    return ok(res, { paymentMode: env.billing.paymentMode, prices: prices(), maxSlots: env.featured.maxSlots, slotsLeft: feat.slotsLeft(active) });
  } catch (err) { next(err); }
}

async function mine(req, res, next) {
  try {
    const listings = await query(
      `SELECT p.id, p.title, p.area, p.city, p.featured_until,
              (p.featured_until IS NOT NULL AND p.featured_until > NOW()) AS is_featured,
              EXISTS(SELECT 1 FROM feature_requests f WHERE f.property_id = p.id AND f.status = 'pending') AS has_pending
       FROM properties p
       WHERE p.broker_id = ? AND p.approval_status = 'approved' AND p.availability_status = 'available'
       ORDER BY p.created_at DESC`, [req.user.id]);
    const history = await query(
      `SELECT f.*, p.title FROM feature_requests f JOIN properties p ON p.id = f.property_id
       WHERE f.user_id = ? ORDER BY f.id DESC LIMIT 30`, [req.user.id]);
    const active = await feat.countActive();
    return ok(res, {
      paymentMode: env.billing.paymentMode, payNumber: env.billing.payNumber, prices: prices(),
      slotsLeft: feat.slotsLeft(active), maxSlots: env.featured.maxSlots,
      listings: listings.map((l) => ({
        id: l.id, title: l.title, area: l.area, city: l.city, featured: !!l.is_featured,
        featuredUntil: l.is_featured ? l.featured_until : null, hasPending: !!l.has_pending,
      })),
      history: history.map((h) => ({
        id: h.id, propertyId: h.property_id, title: h.title, period: h.period, amount: h.amount, status: h.status,
        paymentMethod: h.payment_method, startsAt: h.starts_at, endsAt: h.ends_at, createdAt: h.created_at,
      })),
    });
  } catch (err) { next(err); }
}

async function request(req, res, next) {
  try {
    const { propertyId, period, paymentRef } = req.body;
    const [p] = await query('SELECT id, broker_id, title, approval_status, availability_status FROM properties WHERE id = ?', [propertyId]);
    // Someone else's listing looks like "not found", same as everywhere else in the API.
    if (!p || p.broker_id !== req.user.id) throw new AppError(404, 'Listing not found.');
    if (!feat.isEligible(p)) throw new AppError(400, 'Only approved, available listings can be featured.');

    const [pending] = await query("SELECT id FROM feature_requests WHERE property_id = ? AND status = 'pending' LIMIT 1", [propertyId]);
    if (pending) throw new AppError(409, 'This listing already has a request waiting for approval.');
    if (!(await feat.hasSlotFor(propertyId))) throw new AppError(409, 'All featured places are taken right now. Please try again later.');

    const sandbox = env.billing.paymentMode === 'sandbox';
    if (!sandbox && !paymentRef) throw new AppError(400, 'Enter the bKash/Nagad transaction ID of your payment.');

    const id = await feat.create({
      propertyId, userId: req.user.id, period, amount: feat.priceFor(period),
      method: sandbox ? 'sandbox' : 'manual', ref: sandbox ? `SANDBOX-${Date.now()}` : paymentRef,
    });

    if (sandbox) {
      const done = await feat.activate(id, propertyId, period, null);
      return ok(res, { id, status: 'active', endsAt: done && done.endsAt }, 'Demo payment accepted. Your listing is featured.', 201);
    }
    const admins = await query("SELECT id FROM users WHERE role = 'admin' AND status = 'active'");
    for (const a of admins) {
      await notifications.createSafely(a.id, 'feature_request', 'A broker asked to feature a listing.', '/admin/featured', { dedupe: true });
    }
    const [prop] = await query('SELECT title FROM properties WHERE id = ?', [propertyId]);
    await paymentNotice.sendReceived(req.user.id, { what: 'featuring your listing', path: '/broker/featured', linkLabel: 'Open featured listings', propertyTitle: prop && prop.title });
    return ok(res, { id, status: 'pending' }, 'Request sent. An admin will check your payment and let you know within 24 hours.', 201);
  } catch (err) { next(err); }
}

module.exports = { options, mine, request };
