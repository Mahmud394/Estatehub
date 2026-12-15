// Client side: saved searches (Free: few, Premium: many, with alerts).
const { query } = require('../config/db');
const { ok, AppError } = require('../utils/response');
const subs = require('../services/subscriptionService');
const plan = require('../services/clientPlanService');
const saved = require('../services/savedSearchService');

const dto = (r, isPremium) => ({
  id: r.id, name: r.name, filters: saved.parseFilters(r.filters) || {},
  alertEnabled: !!r.alert_enabled,
  alertsActive: !!r.alert_enabled && isPremium, // turned on AND the plan is Premium right now
  createdAt: r.created_at,
});

async function list(req, res, next) {
  try {
    const { isPremium } = await subs.getPlan(req.user.id);
    const rows = await query('SELECT * FROM saved_searches WHERE user_id = ? ORDER BY id DESC', [req.user.id]);
    return ok(res, {
      items: rows.map((r) => dto(r, isPremium)),
      used: rows.length, limit: plan.savedSearchLimit(isPremium), isPremium, alertsAvailable: plan.canUseAlerts(isPremium),
    });
  } catch (err) { next(err); }
}

async function create(req, res, next) {
  try {
    const { name, filters, alertEnabled } = req.body;
    const { isPremium } = await subs.getPlan(req.user.id);
    const [{ n }] = await query('SELECT COUNT(*) AS n FROM saved_searches WHERE user_id = ?', [req.user.id]);
    if (!plan.canSaveSearch(isPremium, n)) {
      throw new AppError(403, `The ${isPremium ? 'Premium' : 'Free'} plan allows ${plan.savedSearchLimit(isPremium)} saved searches.${isPremium ? '' : ' Upgrade to Premium to save more.'}`);
    }
    if (alertEnabled && !plan.canUseAlerts(isPremium)) throw new AppError(403, 'Alerts are a Premium feature.');
    const result = await query('INSERT INTO saved_searches (user_id, name, filters, alert_enabled) VALUES (?,?,?,?)',
      [req.user.id, name, JSON.stringify(filters), alertEnabled ? 1 : 0]);
    const [row] = await query('SELECT * FROM saved_searches WHERE id = ?', [result.insertId]);
    return ok(res, dto(row, isPremium), 'Search saved.', 201);
  } catch (err) { next(err); }
}

async function update(req, res, next) {
  try {
    const [row] = await query('SELECT * FROM saved_searches WHERE id = ? AND user_id = ?', [Number(req.params.id), req.user.id]);
    if (!row) throw new AppError(404, 'Saved search not found.');
    const { isPremium } = await subs.getPlan(req.user.id);
    const { name, alertEnabled } = req.body;
    if (alertEnabled && !plan.canUseAlerts(isPremium)) throw new AppError(403, 'Alerts are a Premium feature.');
    await query('UPDATE saved_searches SET name = ?, alert_enabled = ? WHERE id = ?',
      [name !== undefined ? name : row.name, alertEnabled !== undefined ? (alertEnabled ? 1 : 0) : row.alert_enabled, row.id]);
    const [fresh] = await query('SELECT * FROM saved_searches WHERE id = ?', [row.id]);
    return ok(res, dto(fresh, isPremium), 'Saved.');
  } catch (err) { next(err); }
}

async function remove(req, res, next) {
  try {
    const result = await query('DELETE FROM saved_searches WHERE id = ? AND user_id = ?', [Number(req.params.id), req.user.id]);
    if (!result.affectedRows) throw new AppError(404, 'Saved search not found.');
    return ok(res, { id: Number(req.params.id) }, 'Search deleted.');
  } catch (err) { next(err); }
}

module.exports = { list, create, update, remove };
