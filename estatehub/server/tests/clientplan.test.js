// Integration tests for V4: saved searches, Free / Premium limits, and alerts for new matching listings.
// Same style as the other test files: real MySQL from server/.env, random users, cleanup at the end.
// Needs V4 tables first: run database/migration_v4_saved_searches.sql (and V1's subscriptions table) once.
// Run (MySQL running):  npm test
process.env.NODE_ENV = 'test';
process.env.PAYMENT_MODE = 'manual';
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
let searchId;

async function signup(name, role) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/register').send({ fullName: `${name} Tester`, email: `${name}${tag}@test.local`, password: PASSWORD, role });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  agents[name] = agent;
  ids[name] = res.body.data.user.id;
}
const listing = (label, area) => ({
  title: `Alert${tag} ${label}`, description: 'Created by the V4 automated tests.',
  category: 'apartment', purpose: 'rent', price: 25000, size: 800, bedrooms: 2, bathrooms: 1, city: 'Dhaka', area,
});
const alertCount = async (agent) => (await agent.get('/api/notifications?limit=50')).body.data.items.filter((n) => n.type === 'saved_search_match').length;
const approve = (id) => agents.admin.post(`/api/admin/properties/${id}/approve`);

before(async () => {
  await signup('admin', 'client');
  await query("UPDATE users SET role = 'admin' WHERE id = ?", [ids.admin]);
  await signup('broker', 'broker');
  await signup('client', 'client');
  await signup('other', 'client');
});

after(async () => {
  await query('DELETE FROM users WHERE email LIKE ?', [`%${tag}@test.local`]); // searches, alerts, plans, listings cascade
  await pool.end();
});

test('only clients use saved searches', async () => {
  assert.equal((await agents.broker.get('/api/saved-searches')).status, 403);
  assert.equal((await request(app).get('/api/saved-searches')).status, 401);
  assert.equal((await agents.broker.get('/api/client-plan/me')).status, 403);
});

test('a new client is on Free: limited searches, no alerts', async () => {
  const me = (await agents.client.get('/api/client-plan/me')).body.data;
  assert.equal(me.plan, 'free');
  assert.equal(me.savedSearchLimit, env.clientPlan.freeSavedSearches);

  const bad = await agents.client.post('/api/saved-searches').send({ name: 'Empty', filters: {} });
  assert.equal(bad.status, 400);
  const noAlert = await agents.client.post('/api/saved-searches').send({ name: 'Alert try', filters: { city: 'Dhaka' }, alertEnabled: true });
  assert.equal(noAlert.status, 403);
  assert.match(noAlert.body.message, /Premium/);

  for (let i = 0; i < env.clientPlan.freeSavedSearches; i++) {
    const r = await agents.client.post('/api/saved-searches').send({ name: `Search ${i}`, filters: { city: 'Dhaka', maxPrice: 30000 + i } });
    assert.equal(r.status, 201, JSON.stringify(r.body));
    searchId = r.body.data.id;
  }
  const over = await agents.client.post('/api/saved-searches').send({ name: 'One too many', filters: { city: 'Dhaka' } });
  assert.equal(over.status, 403);
  assert.equal((await agents.client.patch(`/api/saved-searches/${searchId}`).send({ alertEnabled: true })).status, 403);
});

test('nobody else can read, change or delete my saved search', async () => {
  assert.equal((await agents.other.patch(`/api/saved-searches/${searchId}`).send({ name: 'Hacked' })).status, 404);
  assert.equal((await agents.other.delete(`/api/saved-searches/${searchId}`)).status, 404);
  assert.equal((await agents.other.get('/api/saved-searches')).body.data.items.length, 0);
});

test('a client can rename and delete a saved search', async () => {
  const ren = await agents.client.patch(`/api/saved-searches/${searchId}`).send({ name: 'Renamed' });
  assert.equal(ren.status, 200);
  assert.equal(ren.body.data.name, 'Renamed');
  assert.equal((await agents.client.delete(`/api/saved-searches/${searchId}`)).status, 200);
  assert.equal((await agents.client.get('/api/saved-searches')).body.data.items.length, env.clientPlan.freeSavedSearches - 1);
});

test('client asks for Premium, admin approves, limits go up and alerts open', async () => {
  const req = await agents.client.post('/api/client-plan/checkout').send({ period: 'monthly' });
  assert.equal(req.status, 400, 'transaction ID needed');
  const ok = await agents.client.post('/api/client-plan/checkout').send({ period: 'monthly', paymentRef: 'TRX-C-1' });
  assert.equal(ok.status, 201, JSON.stringify(ok.body));
  assert.equal((await agents.client.get('/api/client-plan/me')).body.data.plan, 'free', 'still Free until approved');
  assert.equal((await agents.client.post(`/api/admin/subscriptions/${ok.body.data.id}/approve`)).status, 403);
  assert.equal((await agents.admin.post(`/api/admin/subscriptions/${ok.body.data.id}/approve`)).status, 200);

  const me = (await agents.client.get('/api/client-plan/me')).body.data;
  assert.equal(me.plan, 'premium');
  assert.equal(me.savedSearchLimit, env.clientPlan.premiumSavedSearches);
  const note = (await agents.client.get('/api/notifications?limit=20')).body.data.items.find((n) => n.type === 'subscription_approved');
  assert.equal(note.link, '/client/plan', 'a client is sent to the client plan page, not the broker one');
});

test('Premium alert: a new matching listing notifies once, a different area does not', async () => {
  const mine = await agents.client.post('/api/saved-searches').send({ name: 'Mirpur rent', filters: { q: `Alert${tag}`, area: 'Mirpur' }, alertEnabled: true });
  assert.equal(mine.status, 201, JSON.stringify(mine.body));
  assert.equal(mine.body.data.alertsActive, true);

  const hit = await agents.broker.post('/api/properties').send(listing('hit', 'Mirpur'));
  const miss = await agents.broker.post('/api/properties').send(listing('miss', 'Gulshan'));
  assert.equal(hit.status, 201); assert.equal(miss.status, 201);

  assert.equal(await alertCount(agents.client), 0, 'pending listings alert nobody');
  assert.equal((await approve(miss.body.data.id)).status, 200);
  assert.equal(await alertCount(agents.client), 0, 'different area, no alert');
  assert.equal((await approve(hit.body.data.id)).status, 200);
  assert.equal(await alertCount(agents.client), 1, 'matching listing, one alert');
  assert.equal(await alertCount(agents.other), 0, 'other clients are not alerted');

  assert.equal((await approve(hit.body.data.id)).status, 200);
  assert.equal(await alertCount(agents.client), 1, 'approving again does not alert twice');
});

test('when Premium ends, alerts stop by themselves', async () => {
  await query("UPDATE subscriptions SET ends_at = DATE_SUB(NOW(), INTERVAL 1 DAY) WHERE user_id = ?", [ids.client]);
  const list = (await agents.client.get('/api/saved-searches')).body.data;
  assert.equal(list.isPremium, false);
  assert.equal(list.items.find((i) => i.name === 'Mirpur rent').alertsActive, false);

  const again = await agents.broker.post('/api/properties').send(listing('after', 'Mirpur'));
  assert.equal((await approve(again.body.data.id)).status, 200);
  assert.equal(await alertCount(agents.client), 1, 'no new alert after Premium ended');
});

test('admin can give a client Premium directly, but not a broker through the client route', async () => {
  const g = await agents.admin.post(`/api/admin/clients/${ids.client}/grant-plan`).send({ period: 'yearly' });
  assert.equal(g.status, 201, JSON.stringify(g.body));
  assert.equal((await agents.client.get('/api/client-plan/me')).body.data.plan, 'premium');
  assert.equal((await agents.admin.post(`/api/admin/clients/${ids.broker}/grant-plan`).send({ period: 'yearly' })).status, 404);
});
