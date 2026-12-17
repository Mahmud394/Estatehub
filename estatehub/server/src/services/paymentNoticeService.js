// "We got your payment details" message for the person who just paid (in-app bell + short email with a link).
// Sent when a manual payment request (plan, featured listing, Trusted badge) is submitted. The admin gets
// their own notification elsewhere. Approve and reject messages are sent by the admin controllers.
const { query } = require('../config/db');
const notifications = require('./notificationService');
const mail = require('./mailService');

const HOURS = 24;

const sentence = (what) => `We received your payment for ${what}. An admin will check it and let you know within ${HOURS} hours.`;

async function sendReceived(userId, { what, path, linkLabel, propertyTitle }) {
  const text = sentence(what);
  await notifications.createSafely(userId, 'payment_received', text, path);
  try {
    const [u] = await query('SELECT email FROM users WHERE id = ?', [userId]);
    if (u) mail.notifyByEmail(u.email, 'We received your payment details', { headline: text, propertyTitle, path, linkLabel });
  } catch (err) { console.error('[payment notice] email lookup failed:', err.code || err.message); }
}

module.exports = { sendReceived, sentence, HOURS };
