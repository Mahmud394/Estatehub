// Unit tests for the Trusted Broker badge that need NO database: rules, price and request validation.
// Run with the other tests:  npm test
const { test } = require('node:test');
const assert = require('node:assert/strict');

const trusted = require('../src/services/trustedService');
const env = require('../src/config/env');
const s = require('../src/validators/trustedSchemas');
const { toDto } = require('../src/services/propertyService');

const good = { businessName: 'Rahman Realty', licenseNumber: 'TL-12345', phone: '01712345678' };

test('the badge lasts 12 months and has a price', () => {
  assert.equal(trusted.MONTHS, 12);
  assert.equal(trusted.price(), env.trusted.price);
  assert.ok(trusted.price() > 0);
});

test('only a verified broker with an active account can apply', () => {
  assert.equal(trusted.canApply({ verification_status: 'approved', user_status: 'active' }), true);
  assert.equal(trusted.canApply({ verification_status: 'pending', user_status: 'active' }), false);
  assert.equal(trusted.canApply({ verification_status: 'approved', user_status: 'suspended' }), false);
  assert.equal(trusted.canApply(null), false);
});

test('request needs business name, license number and a Bangladesh mobile number', () => {
  assert.equal(s.requestBody.safeParse(good).success, true);
  assert.equal(s.requestBody.safeParse({ ...good, phone: '+8801712345678' }).success, true);
  assert.equal(s.requestBody.safeParse({ ...good, phone: '12345' }).success, false);
  assert.equal(s.requestBody.safeParse({ ...good, phone: '01212345678' }).success, false, '012 is not a mobile prefix');
  assert.equal(s.requestBody.safeParse({ ...good, businessName: 'A' }).success, false);
  assert.equal(s.requestBody.safeParse({ phone: good.phone }).success, false);
});

test('optional link must be http(s), and extra fields (like amount) are refused', () => {
  assert.equal(s.requestBody.safeParse({ ...good, pageUrl: 'https://facebook.com/rahmanrealty' }).success, true);
  assert.equal(s.requestBody.safeParse({ ...good, pageUrl: 'javascript:alert(1)' }).success, false);
  assert.equal(s.requestBody.safeParse({ ...good, amount: 0 }).success, false);
  assert.equal(s.requestBody.safeParse({ ...good, paymentRef: 'ab' }).success, false);
});

test('admin list accepts only known statuses', () => {
  assert.equal(s.adminTrustedQuery.safeParse({ status: 'pending' }).success, true);
  assert.equal(s.adminTrustedQuery.safeParse({ status: 'expired' }).success, false);
});

test('the public listing shape says if the broker is trusted', () => {
  const base = { id: 1, title: 't', broker_id: 2, broker_name: 'B' };
  assert.equal(toDto({ ...base, broker_trusted: 1 }).broker.trusted, true);
  assert.equal(toDto({ ...base, broker_trusted: 0 }).broker.trusted, false);
  assert.equal(toDto(base).broker.trusted, false);
});
