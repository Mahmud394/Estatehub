// Unit tests for V4 (Premium client: saved searches and alerts) that need NO database.
// Run with the other tests:  npm test
const { test } = require('node:test');
const assert = require('node:assert/strict');

const plan = require('../src/services/clientPlanService');
const env = require('../src/config/env');
const saved = require('../src/services/savedSearchService');
const s = require('../src/validators/savedSearchSchemas');

test('Premium allows more saved searches than Free, and only Premium gets alerts', () => {
  assert.equal(plan.savedSearchLimit(false), env.clientPlan.freeSavedSearches);
  assert.equal(plan.savedSearchLimit(true), env.clientPlan.premiumSavedSearches);
  assert.ok(plan.savedSearchLimit(true) > plan.savedSearchLimit(false));
  assert.equal(plan.canUseAlerts(false), false);
  assert.equal(plan.canUseAlerts(true), true);
});

test('canSaveSearch stops exactly at the limit', () => {
  const free = plan.savedSearchLimit(false);
  assert.equal(plan.canSaveSearch(false, free - 1), true);
  assert.equal(plan.canSaveSearch(false, free), false);
  assert.equal(plan.canSaveSearch(true, free), true);
});

test('client prices: yearly is cheaper than twelve months', () => {
  assert.equal(plan.priceFor('monthly'), env.clientPlan.monthlyPrice);
  assert.equal(plan.priceFor('yearly'), env.clientPlan.yearlyPrice);
  assert.ok(plan.priceFor('yearly') < plan.priceFor('monthly') * 12);
});

test('a saved search needs at least one real filter and only known filter names', () => {
  assert.equal(s.createBody.safeParse({ name: 'Uttara flats', filters: { city: 'Dhaka', category: 'apartment' } }).success, true);
  assert.equal(s.createBody.safeParse({ name: 'Uttara flats', filters: {} }).success, false, 'no filters');
  assert.equal(s.createBody.safeParse({ name: 'x', filters: { city: 'Dhaka' } }).success, false, 'name too short');
  assert.equal(s.createBody.safeParse({ name: 'Rent', filters: { sort: 'price_asc' } }).success, false, 'sort and page are not filters');
  assert.equal(s.createBody.safeParse({ name: 'Rent', filters: { purpose: 'lease' } }).success, false);
  assert.equal(s.createBody.safeParse({ name: 'Rent', filters: { purpose: 'rent' }, userId: 5 }).success, false);
});

test('number filters are turned into numbers', () => {
  const r = s.createBody.safeParse({ name: 'Budget', filters: { maxPrice: '5000000', bedrooms: '2' } });
  assert.equal(r.success, true);
  assert.equal(r.data.filters.maxPrice, 5000000);
  assert.equal(r.data.filters.bedrooms, 2);
});

test('update needs something to change, checkout needs a known period', () => {
  assert.equal(s.updateBody.safeParse({}).success, false);
  assert.equal(s.updateBody.safeParse({ alertEnabled: true }).success, true);
  assert.equal(s.updateBody.safeParse({ name: 'New name' }).success, true);
  assert.equal(s.checkoutBody.safeParse({ period: 'monthly', paymentRef: 'TRX1234' }).success, true);
  assert.equal(s.checkoutBody.safeParse({ period: 'week' }).success, false);
});

test('stored filters that are broken never crash an alert run', () => {
  assert.deepEqual(saved.parseFilters('{"city":"Dhaka"}'), { city: 'Dhaka' });
  assert.equal(saved.parseFilters('not json'), null);
  assert.equal(saved.parseFilters('{}'), null);
  assert.equal(saved.parseFilters('{"purpose":"lease"}'), null);
});
