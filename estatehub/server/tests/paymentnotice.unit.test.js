// Unit test (no database): the "we received your payment" text fits a notification and says 24 hours.
process.env.NODE_ENV = 'test';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { sentence, HOURS } = require('../src/services/paymentNoticeService');

test('the received-payment message promises an answer within 24 hours and fits the 160 character limit', () => {
  assert.equal(HOURS, 24);
  for (const what of ['your Premium plan', 'featuring your listing', 'the Trusted badge']) {
    const text = sentence(what);
    assert.match(text, /within 24 hours/);
    assert.ok(text.length <= 160, `${what}: ${text.length} characters`);
  }
});
