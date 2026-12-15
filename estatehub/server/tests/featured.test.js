// Integration tests for V2 featured listings: request, admin approval, pinned search order, expiry.
// Same style as the other test files: real MySQL from server/.env, random users, cleanup at the end.
// Needs V2 database changes first: run database/migration_v2_featured.sql (or npm run db:init:prod) once.
// Run (MySQL running):  npm test
process.env.NODE_ENV = 'test';
process.env.PAYMENT_MODE = 'manual'; // these tests check the admin-approval path
process.env.FEATURED_MAX_SLOTS = '1000'; // other data in the database must not use up the places
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');
const { query, pool } = require('../src/config/db');

const tag = Date.now();
const PASSWORD = 'Test12345';
const agents = {};
const ids = {};
const props = {};
let requestId;

async function signup(name, role) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/register').send({ fullName: `${name} Tester`, email: `${name}${tag}@test.local`, password: PASSWORD, role });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  agents[name] = agent;
  ids[name] = res.body.data.user.id;
}
const listing = (label) => ({
  title: `Feat${tag} ${label}`, description: 'Created by the V2 automated tests.',
  category: 'apartment', purpose: 'sale', price: 5000000, size: 900, bedrooms: 2, bathrooms: 1, city: 'Dhaka', area: 'Mirpur',
});
const search = async () => (await request(app).get(`/api/properties?q=Feat${tag}&limit=20`)).body.data.items;

before(async () => {
  await signup('admin', 'client');
  await query("UPDATE users SET role = 'admin' WHERE id = ?", [ids.admin]);
  await signup('broker', 'broker');
  await signup('other', 'broker');
  await signup('client', 'client');
  // "older" is created first, so by default it is listed AFTER "newer".
  for (const label of ['older', 'newer']) {
    const r = await agents.broker.post('/api/properties').send(listing(label));
    assert.equal(r.status, 201, JSON.stringify(r.body));
    props[label] = r.body.data.id;
    assert.equal((await agents.admin.post(`/api/admin/properties/${props[label]}/approve`)).status, 200);
  }
  const pend = await agents.broker.post('/api/properties').send(listing('pending'));
  props.pending = pend.body.data.id; // stays pending
});

after(async () => {
  await query('DELETE FROM users WHERE email LIKE ?', [`%${tag}@test.local`]); // properties, requests cascade
  await pool.end();
});

test('without featuring, the newest listing comes first', async () => {
  const items = await search();
  assert.equal(items.length, 2);
  assert.equal(items[0].id, props.newer);
  assert.equal(items.every((i) => i.featured === false), true);
});

test('the options are public and show free places', async () => {
  const res = await request(app).get('/api/featured/options');
  assert.equal(res.status, 200);
  assert.ok(res.body.data.slotsLeft > 0);
  assert.ok(res.body.data.prices.week > 0);
});

test('only brokers can use the broker routes', async () => {
  assert.equal((await agents.client.get('/api/featured/mine')).status, 403);
  assert.equal((await request(app).get('/api/featured/mine')).status, 401);
});

test('a broker cannot feature someone else\'s or an unapproved listing', async () => {
  const body = { period: 'week', paymentRef: 'TRX-F-1' };
  assert.equal((await agents.other.post('/api/featured/request').send({ propertyId: props.older, ...body })).status, 404);
  assert.equal((await agents.broker.post('/api/featured/request').send({ propertyId: props.pending, ...body })).status, 400);
});

test('manual request needs a transaction ID and stays pending', async () => {
  assert.equal((await agents.broker.post('/api/featured/request').send({ propertyId: props.older, period: 'week' })).status, 400);
  const res = await agents.broker.post('/api/featured/request').send({ propertyId: props.older, period: 'week', paymentRef: 'TRX-F-2' });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.equal(res.body.data.status, 'pending');
  requestId = res.body.data.id;

  assert.equal((await agents.broker.post('/api/featured/request').send({ propertyId: props.older, period: 'month', paymentRef: 'TRX-F-3' })).status, 409, 'one pending request per listing');
  assert.equal((await search())[0].id, props.newer, 'not featured until an admin approves');
});

test('only an admin can approve, then the listing is pinned to the top', async () => {
  assert.equal((await agents.broker.post(`/api/admin/featured/${requestId}/approve`)).status, 403);
  const ok = await agents.admin.post(`/api/admin/featured/${requestId}/approve`);
  assert.equal(ok.status, 200, JSON.stringify(ok.body));

  const items = await search();
  assert.equal(items[0].id, props.older, 'featured listing is first even though it is older');
  assert.equal(items[0].featured, true);
  assert.equal(items[1].featured, false);

  const price = (await request(app).get(`/api/properties?q=Feat${tag}&sort=price_asc`)).body.data.items;
  assert.equal(price[0].id, props.older, 'pinned for every sort order');

  assert.equal((await agents.admin.post(`/api/admin/featured/${requestId}/approve`)).status, 409, 'cannot approve twice');
  const logs = await query("SELECT id FROM audit_logs WHERE action = 'approve_feature' AND target_id = ?", [props.older]);
  assert.ok(logs.length >= 1);
});

test('the broker sees the listing as featured with an end date', async () => {
  const mine = (await agents.broker.get('/api/featured/mine')).body.data;
  const row = mine.listings.find((l) => l.id === props.older);
  assert.equal(row.featured, true);
  assert.ok(row.featuredUntil);
  assert.equal(mine.history[0].status, 'active');
});

test('an expired listing is no longer pinned', async () => {
  await query("UPDATE properties SET featured_until = DATE_SUB(NOW(), INTERVAL 1 DAY) WHERE id = ?", [props.older]);
  const items = await search();
  assert.equal(items[0].id, props.newer);
  assert.equal(items.every((i) => i.featured === false), true);
});

test('admin can reject a request, feature directly, and stop featuring', async () => {
  const req = await agents.broker.post('/api/featured/request').send({ propertyId: props.newer, period: 'week', paymentRef: 'TRX-F-4' });
  assert.equal(req.status, 201);
  assert.equal((await agents.admin.post(`/api/admin/featured/${req.body.data.id}/reject`).send({ reason: 'Transaction not found' })).status, 200);

  const grant = await agents.admin.post(`/api/admin/properties/${props.older}/feature`).send({ period: 'month' });
  assert.equal(grant.status, 201, JSON.stringify(grant.body));
  assert.equal((await search())[0].id, props.older);
  assert.equal((await agents.admin.post(`/api/admin/properties/${props.pending}/feature`).send({ period: 'week' })).status, 400, 'pending listing cannot be featured');

  assert.equal((await agents.admin.post(`/api/admin/featured/${grant.body.data.id}/cancel`)).status, 200);
  assert.equal((await search()).every((i) => i.featured === false), true);
});
