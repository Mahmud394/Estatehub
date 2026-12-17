// Integration tests: after a manual payment request the person gets a bell notification ("within 24 hours"),
// and after the admin rejects or approves it they get another one. Real MySQL, random users, cleanup at the end.
// Run (MySQL running):  npm test
process.env.NODE_ENV = 'test';
process.env.PAYMENT_MODE = 'manual';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');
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
const notes = async (name, type) => query('SELECT title, link FROM notifications WHERE user_id = ? AND type = ?', [ids[name], type]);

before(async () => {
  await signup('admin', 'client');
  await query("UPDATE users SET role = 'admin' WHERE id = ?", [ids.admin]);
  await signup('broker', 'broker');
  await signup('client', 'client');
});

after(async () => {
  await query('DELETE FROM subscriptions WHERE user_id IN (?, ?)', [ids.broker, ids.client]);
  await query('DELETE FROM users WHERE email LIKE ?', [`%${tag}@test.local`]);
  await pool.end();
});

test('a broker plan request tells the broker it will be checked within 24 hours', async () => {
  const res = await agents.broker.post('/api/subscriptions/checkout').send({ period: 'monthly', paymentRef: `TRX${tag}` });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.match(res.body.message, /24 hours/);
  const got = await notes('broker', 'payment_received');
  assert.equal(got.length, 1);
  assert.match(got[0].title, /within 24 hours/);
  assert.equal(got[0].link, '/broker/plan');
});

test('a client Premium request tells the client the same', async () => {
  const res = await agents.client.post('/api/client-plan/checkout').send({ period: 'monthly', paymentRef: `TRX${tag}` });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  const got = await notes('client', 'payment_received');
  assert.equal(got.length, 1);
  assert.equal(got[0].link, '/client/plan');
});

test('the admin rejecting the broker request sends a rejected notification', async () => {
  const [row] = await query("SELECT id FROM subscriptions WHERE user_id = ? AND status = 'pending'", [ids.broker]);
  const res = await agents.admin.post(`/api/admin/subscriptions/${row.id}/reject`).send({ reason: 'Transaction ID not found' });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal((await notes('broker', 'subscription_rejected')).length, 1);
});

test('the admin approving the client request sends an approved notification', async () => {
  const [row] = await query("SELECT id FROM subscriptions WHERE user_id = ? AND status = 'pending'", [ids.client]);
  const res = await agents.admin.post(`/api/admin/subscriptions/${row.id}/approve`).send({});
  assert.equal(res.status, 200, JSON.stringify(res.body));
  const got = await notes('client', 'subscription_approved');
  assert.equal(got.length, 1);
  assert.equal(got[0].link, '/client/plan');
});
