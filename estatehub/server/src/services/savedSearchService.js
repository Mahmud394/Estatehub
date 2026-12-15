// Saved searches and alerts. When an admin approves a listing, every Premium client who turned alerts on
// and whose saved search matches the NEW listing gets a bell notification and an email (link only).
const { query } = require('../config/db');
const { buildPublicWhere } = require('./propertyService');
const { filtersSchema } = require('../validators/savedSearchSchemas');
const notifications = require('./notificationService');
const mail = require('./mailService');

const MAX_SEARCHES_PER_RUN = 1000; // safety cap for one approval

// Stored text -> filters object. A broken row never breaks an approval: it just matches nothing.
function parseFilters(text) {
  try {
    const parsed = filtersSchema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch { return null; }
}

// Does one listing match one saved search? Uses the exact same WHERE as the website search,
// so "approved and available" can never differ between the search page and the alerts.
async function matches(filters, propertyId) {
  const { where, params } = buildPublicWhere(filters);
  const rows = await query(`SELECT 1 FROM properties p WHERE ${where.join(' AND ')} AND p.id = ? LIMIT 1`, [...params, propertyId]);
  return rows.length > 0;
}

// Returns how many clients were alerted. Never throws (alerts are a convenience).
async function alertMatches(propertyId) {
  let alerted = 0;
  try {
    const [property] = await query('SELECT id, title FROM properties WHERE id = ?', [propertyId]);
    if (!property) return 0;
    const searches = await query(
      `SELECT ss.id, ss.user_id, ss.name, ss.filters, u.email
       FROM saved_searches ss
       JOIN users u ON u.id = ss.user_id AND u.status = 'active' AND u.role = 'client'
       WHERE ss.alert_enabled = 1
         AND EXISTS (SELECT 1 FROM subscriptions s WHERE s.user_id = ss.user_id AND s.status = 'active'
                     AND s.starts_at <= NOW() AND s.ends_at > NOW())
       LIMIT ${MAX_SEARCHES_PER_RUN}`);
    for (const ss of searches) {
      const filters = parseFilters(ss.filters);
      if (!filters || !(await matches(filters, property.id))) continue;
      const inserted = await query('INSERT IGNORE INTO saved_search_alerts (search_id, property_id) VALUES (?,?)', [ss.id, property.id]);
      if (!inserted.affectedRows) continue; // already alerted for this listing
      await notifications.createSafely(ss.user_id, 'saved_search_match', `New listing for "${ss.name}": ${property.title}`, `/properties/${property.id}`);
      mail.notifyByEmail(ss.email, 'A new listing matches your saved search', {
        headline: `A new listing matches your saved search "${ss.name}".`,
        propertyTitle: property.title, path: `/properties/${property.id}`, linkLabel: 'View the listing',
      });
      alerted += 1;
    }
  } catch (err) {
    console.error('[saved searches] alert run failed:', err.code || err.message);
  }
  return alerted;
}

module.exports = { parseFilters, matches, alertMatches };
