// Unit tests for featured listings that need NO database: prices, slots, eligibility and validation.
// Run with the other tests:  npm test
const { test } = require('node:test');
const assert = require('node:assert/strict');

const feat = require('../src/services/featuredService');
const env = require('../src/config/env');
const s = require('../src/validators/featuredSchemas');
const { toDto } = require('../src/services/propertyService');

test('periods last 7 and 30 days, and the month is cheaper per day', () => {
  assert.equal(feat.PERIODS.week.days, 7);
  assert.equal(feat.PERIODS.month.days, 30);
  assert.equal(feat.priceFor('week'), env.featured.weekPrice);
  assert.equal(feat.priceFor('month'), env.featured.monthPrice);
  assert.ok(env.featured.monthPrice / 30 < env.featured.weekPrice / 7);
});

test('slotsLeft never goes below zero', () => {
  assert.equal(feat.slotsLeft(0), env.featured.maxSlots);
  assert.equal(feat.slotsLeft(env.featured.maxSlots), 0);
  assert.equal(feat.slotsLeft(env.featured.maxSlots + 5), 0);
});

test('only approved and available listings can be featured', () => {
  assert.equal(feat.isEligible({ approval_status: 'approved', availability_status: 'available' }), true);
  assert.equal(feat.isEligible({ approval_status: 'pending', availability_status: 'available' }), false);
  assert.equal(feat.isEligible({ approval_status: 'approved', availability_status: 'sold' }), false);
  assert.equal(feat.isEligible(undefined), false);
});

test('request body needs a numeric listing, a known period and a sensible transaction ID', () => {
  assert.equal(s.requestBody.safeParse({ propertyId: 5, period: 'week', paymentRef: 'TRX1234' }).success, true);
  assert.equal(s.requestBody.safeParse({ propertyId: '7', period: 'month' }).success, true);
  assert.equal(s.requestBody.safeParse({ propertyId: 0, period: 'week' }).success, false);
  assert.equal(s.requestBody.safeParse({ propertyId: 5, period: 'year' }).success, false);
  assert.equal(s.requestBody.safeParse({ propertyId: 5, period: 'week', amount: 1 }).success, false, 'extra fields (like amount) are refused');
  assert.equal(s.featureBody.safeParse({ period: 'month' }).success, true);
});

test('the public listing shape tells the website if a listing is featured', () => {
  const base = { id: 1, title: 't', broker_id: 2, broker_name: 'B', approval_status: 'approved' };
  assert.equal(toDto({ ...base, is_featured: 1 }).featured, true);
  assert.equal(toDto({ ...base, is_featured: 0 }).featured, false);
  assert.equal(toDto(base).featured, false);
});
