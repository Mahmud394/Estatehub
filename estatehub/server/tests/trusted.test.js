// Integration tests for V3 Trusted Broker badge: eligibility, request, admin review, expiry, public badge.
// Same style as the other test files: real MySQL from server/.env, random users, cleanup at the end.
// Needs V3 database changes first: run database/migration_v3_trusted.sql (or npm run db:init:prod) once.
// Run (MySQL running):  npm test
process.env.NODE_ENV = 'test';
process.env.PAYMENT_MODE = 'manual'; // these tests check the admin-review path
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');
const { query, pool } = require('../src/config/db');

const tag = Date.now();
const PASSWORD = 'Test12345';
const agents = {};
const ids = {};
let requestId;

async function signup(name, role) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/register').send({ fullName: `${name} Tester`, email: `${name}${tag}@test.local`, password: PASSWORD, role });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  agents[name] = agent;
  ids[name] = res.body.data.user.id;
}
const form = (extra = {}) => ({ businessName: 'Test Realty', licenseNumber: 'TL-98765', phone: '01712345678', paymentRef: 'TRX-T-1', ...extra });

before(async () => {
  await signup('admin', 'client');
  await query("UPDATE users SET role = 'admin' WHERE id = ?", [ids.admin]);
  await signup('broker', 'broker'); // starts NOT verified
  await signup('client', 'client');
});

after(async () => {
  await query('DELETE FROM users WHERE email LIKE ?', [`%${tag}@test.local`]); // profile and requests cascade
  await pool.end();
});

test('options are public, broker routes are broker only', async () => {
  const o = await request(app).get('/api/trusted/options');
  assert.equal(o.status, 200);
  assert.ok(o.body.data.price > 0);
  assert.equal((await agents.client.get('/api/trusted/me')).status, 403);
  assert.equal((await request(app).get('/api/trusted/me')).status, 401);
});

test('an unverified broker cannot ask for the badge', async () => {
  const me = await agents.broker.get('/api/trusted/me');
  assert.equal(me.body.data.canApply, false);
  assert.equal((await agents.broker.post('/api/trusted/request').send(form())).status, 403);
});

test('after normal verification the broker can send a request (pending, no badge yet)', async () => {
  assert.equal((await agents.admin.post(`/api/admin/brokers/${ids.broker}/verify`)).status, 200);
  assert.equal((await agents.broker.get('/api/trusted/me')).body.data.canApply, true);

  assert.equal((await agents.broker.post('/api/trusted/request').send(form({ paymentRef: undefined }))).status, 400, 'transaction ID is needed');
  assert.equal((await agents.broker.post('/api/trusted/request').send(form({ phone: '123' }))).status, 400);

  const res = await agents.broker.post('/api/trusted/request').send(form());
  assert.equal(res.status, 201, JSON.stringify(res.body));
  requestId = res.body.data.id;
  assert.equal((await agents.broker.post('/api/trusted/request').send(form())).status, 409, 'one pending request at a time');

  const profile = (await request(app).get(`/api/brokers/${ids.broker}`)).body.data;
  assert.equal(profile.trusted, false);
});

test('only an admin sees the details, and only an admin can approve', async () => {
  assert.equal((await agents.broker.get('/api/admin/trusted')).status, 403);
  const list = await agents.admin.get('/api/admin/trusted?status=pending');
  assert.equal(list.status, 200);
  assert.ok(list.body.data.items.some((i) => i.id === requestId && i.phone === '01712345678'));
  assert.equal((await agents.broker.post(`/api/admin/trusted/${requestId}/approve`)).status, 403);
});

test('approval turns the badge on everywhere the broker is shown', async () => {
  const ok = await agents.admin.post(`/api/admin/trusted/${requestId}/approve`);
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.equal((await agents.admin.post(`/api/admin/trusted/${requestId}/approve`)).status, 409, 'cannot approve twice');

  const me = (await agents.broker.get('/api/trusted/me')).body.data;
  assert.equal(me.trusted, true);
  assert.ok(me.trustedUntil);
  const profile = (await request(app).get(`/api/brokers/${ids.broker}`)).body.data;
  assert.equal(profile.trusted, true);
  const logs = await query("SELECT id FROM audit_logs WHERE action = 'approve_trusted' AND target_id = ?", [ids.broker]);
  assert.ok(logs.length >= 1);
});

test('the public API never shows the broker phone number', async () => {
  const profile = JSON.stringify((await request(app).get(`/api/brokers/${ids.broker}`)).body);
  assert.equal(profile.includes('01712345678'), false);
});

test('an expired badge disappears by itself', async () => {
  await query('UPDATE broker_profiles SET trusted_until = DATE_SUB(NOW(), INTERVAL 1 DAY) WHERE user_id = ?', [ids.broker]);
  assert.equal((await request(app).get(`/api/brokers/${ids.broker}`)).body.data.trusted, false);
  assert.equal((await agents.broker.get('/api/trusted/me')).body.data.trusted, false);
});

test('admin can reject, grant directly and revoke', async () => {
  const req2 = await agents.broker.post('/api/trusted/request').send(form({ paymentRef: 'TRX-T-2' }));
  assert.equal(req2.status, 201);
  const rej = await agents.admin.post(`/api/admin/trusted/${req2.body.data.id}/reject`).send({ reason: 'License number could not be confirmed' });
  assert.equal(rej.status, 200);
  const hist = (await agents.broker.get('/api/trusted/me')).body.data.history;
  assert.equal(hist[0].status, 'rejected');
  assert.match(hist[0].rejectReason, /License/);

  const grant = await agents.admin.post(`/api/admin/brokers/${ids.broker}/grant-trusted`);
  assert.equal(grant.status, 201, JSON.stringify(grant.body));
  assert.equal((await request(app).get(`/api/brokers/${ids.broker}`)).body.data.trusted, true);

  assert.equal((await agents.admin.post(`/api/admin/trusted/${grant.body.data.id}/revoke`)).status, 200);
  assert.equal((await request(app).get(`/api/brokers/${ids.broker}`)).body.data.trusted, false);
  assert.equal((await agents.admin.post(`/api/admin/brokers/${ids.client}/grant-trusted`)).status, 404, 'a client has no broker profile');
});
