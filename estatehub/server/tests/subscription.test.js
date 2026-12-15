// Integration tests for V1 broker plans: Free listing limit, Premium request, admin approval.
// Same style as the other test files: real MySQL from server/.env, random users, cleanup at the end.
// Needs the new table first: run database/migration_v1_subscriptions.sql (or npm run db:init:prod) once.
// Run (MySQL running):  npm test
process.env.NODE_ENV = 'test';
process.env.PAYMENT_MODE = 'manual'; // these tests check the admin-approval path
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');
const env = require('../src/config/env');
const { query, pool } = require('../src/config/db');

const tag = Date.now();
const PASSWORD = 'Test12345';
const agents = {};
const ids = {};

async function signup(name, role) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/register').send({ fullName: `${name} Tester`, email: `${name}${tag}@test.local`, password: PASSWORD, role });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  agents[name] = agent;
  ids[name] = res.body.data.user.id;
}
const listing = (n) => ({
  title: `Plan test flat ${n}`, description: 'Created by the V1 automated tests.',
  category: 'apartment', purpose: 'sale', price: 5000000, size: 900, bedrooms: 2, bathrooms: 1, city: 'Dhaka', area: 'Mirpur',
});
let requestId;

before(async () => {
  await signup('admin', 'client');
  await query("UPDATE users SET role = 'admin' WHERE id = ?", [ids.admin]);
  await signup('broker', 'broker');
  await signup('client', 'client');
});

after(async () => {
  await query('DELETE FROM subscriptions WHERE user_id = ?', [ids.broker]);
  await query('DELETE FROM users WHERE email LIKE ?', [`%${tag}@test.local`]); // properties, notifications cascade
  await pool.end();
});

test('a new broker is on the Free plan', async () => {
  const res = await agents.broker.get('/api/subscriptions/me');
  assert.equal(res.status, 200);
  assert.equal(res.body.data.plan, 'free');
  assert.equal(res.body.data.listingLimit, env.billing.freeListingLimit);
});

test('clients cannot use broker plan routes, and visitors need to log in', async () => {
  assert.equal((await agents.client.get('/api/subscriptions/me')).status, 403);
  assert.equal((await request(app).get('/api/subscriptions/me')).status, 401);
  assert.equal((await agents.client.post('/api/subscriptions/checkout').send({ period: 'monthly', paymentRef: 'TRX0001' })).status, 403);
});

test('the plans list is public', async () => {
  const res = await request(app).get('/api/subscriptions/plans');
  assert.equal(res.status, 200);
  assert.equal(res.body.data.premium.listingLimit, null);
});

test('Free broker is stopped at the listing limit', async () => {
  for (let i = 0; i < env.billing.freeListingLimit; i++) {
    const r = await agents.broker.post('/api/properties').send(listing(i));
    assert.equal(r.status, 201, JSON.stringify(r.body));
  }
  const blocked = await agents.broker.post('/api/properties').send(listing('over'));
  assert.equal(blocked.status, 403);
  assert.match(blocked.body.message, /Premium/);
});

test('manual checkout needs a transaction ID and creates a pending request', async () => {
  const noRef = await agents.broker.post('/api/subscriptions/checkout').send({ period: 'monthly' });
  assert.equal(noRef.status, 400);

  const res = await agents.broker.post('/api/subscriptions/checkout').send({ period: 'monthly', paymentRef: 'TRX-TEST-1' });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.equal(res.body.data.status, 'pending');
  requestId = res.body.data.id;

  const dup = await agents.broker.post('/api/subscriptions/checkout').send({ period: 'yearly', paymentRef: 'TRX-TEST-2' });
  assert.equal(dup.status, 409);

  const me = await agents.broker.get('/api/subscriptions/me');
  assert.equal(me.body.data.plan, 'free', 'still Free until an admin approves');
  assert.equal(me.body.data.hasPendingRequest, true);
});

test('only an admin can approve, and approval makes the broker Premium', async () => {
  assert.equal((await agents.broker.post(`/api/admin/subscriptions/${requestId}/approve`)).status, 403);
  assert.equal((await agents.admin.get('/api/admin/subscriptions?status=pending')).status, 200);

  const ok = await agents.admin.post(`/api/admin/subscriptions/${requestId}/approve`);
  assert.equal(ok.status, 200, JSON.stringify(ok.body));

  const me = await agents.broker.get('/api/subscriptions/me');
  assert.equal(me.body.data.plan, 'premium');
  assert.equal(me.body.data.listingLimit, null);
  assert.ok(me.body.data.expiresAt);

  const again = await agents.admin.post(`/api/admin/subscriptions/${requestId}/approve`);
  assert.equal(again.status, 409, 'cannot approve twice');

  const logs = await query("SELECT id FROM audit_logs WHERE action = 'approve_subscription' AND target_id = ?", [ids.broker]);
  assert.ok(logs.length >= 1, 'approval is in the audit log');
});

test('Premium broker can add more than the Free limit', async () => {
  const r = await agents.broker.post('/api/properties').send(listing('premium'));
  assert.equal(r.status, 201, JSON.stringify(r.body));
});

test('an expired plan goes back to Free', async () => {
  await query("UPDATE subscriptions SET ends_at = DATE_SUB(NOW(), INTERVAL 1 DAY) WHERE user_id = ?", [ids.broker]);
  const me = await agents.broker.get('/api/subscriptions/me');
  assert.equal(me.body.data.plan, 'free');
  const blocked = await agents.broker.post('/api/properties').send(listing('after-expiry'));
  assert.equal(blocked.status, 403);
});

test('admin can reject a request and grant a plan directly', async () => {
  const req = await agents.broker.post('/api/subscriptions/checkout').send({ period: 'monthly', paymentRef: 'TRX-TEST-3' });
  assert.equal(req.status, 201);
  const rej = await agents.admin.post(`/api/admin/subscriptions/${req.body.data.id}/reject`).send({ reason: 'Transaction not found' });
  assert.equal(rej.status, 200);

  const grant = await agents.admin.post(`/api/admin/brokers/${ids.broker}/grant-plan`).send({ period: 'yearly' });
  assert.equal(grant.status, 201, JSON.stringify(grant.body));
  const me = await agents.broker.get('/api/subscriptions/me');
  assert.equal(me.body.data.plan, 'premium');

  assert.equal((await agents.admin.post(`/api/admin/brokers/${ids.client}/grant-plan`).send({ period: 'yearly' })).status, 404, 'a client is not a broker');
});
