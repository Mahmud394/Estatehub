// Unit tests for broker plans that need NO database: prices, limits and request validation.
// Run with the other tests:  npm test
const { test } = require('node:test');
const assert = require('node:assert/strict');

const subs = require('../src/services/subscriptionService');
const env = require('../src/config/env');
const s = require('../src/validators/subscriptionSchemas');

test('Free brokers have a listing limit, Premium has none', () => {
  assert.equal(subs.limitFor(false), env.billing.freeListingLimit);
  assert.equal(subs.limitFor(true), null);
});

test('canAddListing: Free stops at the limit, Premium never stops', () => {
  const limit = env.billing.freeListingLimit;
  assert.equal(subs.canAddListing(false, 0), true);
  assert.equal(subs.canAddListing(false, limit - 1), true);
  assert.equal(subs.canAddListing(false, limit), false);
  assert.equal(subs.canAddListing(false, limit + 10), false);
  assert.equal(subs.canAddListing(true, limit + 100), true);
});

test('price and length of each period', () => {
  assert.equal(subs.priceFor('monthly'), env.billing.monthlyPrice);
  assert.equal(subs.priceFor('yearly'), env.billing.yearlyPrice);
  assert.equal(subs.PERIODS.monthly.months, 1);
  assert.equal(subs.PERIODS.yearly.months, 12);
  assert.ok(env.billing.yearlyPrice < env.billing.monthlyPrice * 12, 'yearly should be cheaper than 12 months');
});

test('payment mode is manual unless PAYMENT_MODE=sandbox is set', () => {
  assert.ok(['manual', 'sandbox'].includes(env.billing.paymentMode));
});

test('checkout body accepts only a known period and a sensible transaction ID', () => {
  assert.equal(s.checkoutBody.safeParse({ period: 'monthly', paymentRef: 'TRX12345' }).success, true);
  assert.equal(s.checkoutBody.safeParse({ period: 'yearly' }).success, true);
  assert.equal(s.checkoutBody.safeParse({ period: 'weekly' }).success, false);
  assert.equal(s.checkoutBody.safeParse({ period: 'monthly', paymentRef: 'ab' }).success, false);
  assert.equal(s.checkoutBody.safeParse({ period: 'monthly', amount: 1 }).success, false, 'extra fields (like amount) are refused');
});

test('admin grant and list validation', () => {
  assert.equal(s.grantBody.safeParse({ period: 'yearly' }).success, true);
  assert.equal(s.grantBody.safeParse({ period: 'forever' }).success, false);
  assert.equal(s.adminSubscriptionQuery.safeParse({ status: 'pending' }).success, true);
  assert.equal(s.adminSubscriptionQuery.safeParse({ status: 'expired' }).success, false);
});
