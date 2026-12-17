// Integration tests: the admin can find people and listings by name/email/title (the pickers on the Plans, Featured
// and Trusted pages) instead of typing IDs. Real MySQL, random users, cleanup at the end.
// Run (MySQL running):  npm test
process.env.NODE_ENV = 'test';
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
  const res = await agent.post('/api/auth/register').send({ fullName: `${name}Find ${tag}`, email: `${name}${tag}@test.local`, password: PASSWORD, role });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  agents[name] = agent;
  ids[name] = res.body.data.user.id;
}

before(async () => {
  await signup('admin', 'client');
  await query("UPDATE users SET role = 'admin' WHERE id = ?", [ids.admin]);
  await signup('broker', 'broker');
  const res = await agents.broker.post('/api/properties').send({
    title: `Lakeview Zebra Flat ${tag}`, description: 'Created by the admin search tests.', category: 'apartment', purpose: 'sale',
    price: 5000000, size: 900, bedrooms: 2, bathrooms: 1, city: 'Dhaka', area: 'Mirpur',
  });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  ids.property = res.body.data.id;
  await query("UPDATE properties SET approval_status = 'approved' WHERE id = ?", [ids.property]);
});

after(async () => {
  await query('DELETE FROM users WHERE email LIKE ?', [`%${tag}@test.local`]);
  await pool.end();
});

test('users can be found by name or email, filtered by role', async () => {
  const byName = await agents.admin.get(`/api/admin/users?role=broker&status=active&q=brokerFind&limit=8`);
  assert.equal(byName.status, 200);
  assert.ok(byName.body.data.items.some((u) => u.id === ids.broker));
  const byEmail = await agents.admin.get(`/api/admin/users?role=broker&q=broker${tag}@test`);
  assert.ok(byEmail.body.data.items.some((u) => u.id === ids.broker));
  const wrongRole = await agents.admin.get(`/api/admin/users?role=client&q=brokerFind`);
  assert.ok(!wrongRole.body.data.items.some((u) => u.id === ids.broker));
});

test('listings can be found by title, area or broker name', async () => {
  for (const q of ['Zebra', 'Mirpur', 'brokerFind']) {
    const res = await agents.admin.get(`/api/admin/properties?status=approved&q=${encodeURIComponent(q)}&limit=8`);
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.ok(res.body.data.items.some((p) => p.id === ids.property), `q=${q}`);
  }
  const none = await agents.admin.get(`/api/admin/properties?status=approved&q=${encodeURIComponent('no-such-listing-' + tag)}`);
  assert.equal(none.body.data.items.length, 0);
});

test('only an admin can use these searches', async () => {
  assert.equal((await agents.broker.get('/api/admin/properties?q=Zebra')).status, 403);
  assert.equal((await agents.broker.get('/api/admin/users?q=Find')).status, 403);
});
