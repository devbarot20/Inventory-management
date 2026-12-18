'use strict';

const request = require('supertest');
const createApp = require('../src/app');
const { startTestDB, clearTestDB, stopTestDB } = require('./helpers/db');
const { User } = require('../src/models');

const app = createApp();

async function register(email, role = 'user') {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name: role === 'admin' ? 'Admin' : 'User', email, password: 'Password123!' });
  if (role === 'admin') {
    await User.updateOne({ email: email.toLowerCase() }, { $set: { role: 'admin' } });
    const login = await request(app).post('/api/auth/login').send({ email, password: 'Password123!' });
    return login.body.token;
  }
  return res.body.token;
}

beforeAll(startTestDB);
afterEach(clearTestDB);
afterAll(stopTestDB);

describe('CMS foundation (Phase 04)', () => {
  test('rejects unauthenticated and non-admin access', async () => {
    const unauth = await request(app).get('/api/admin/cms/services');
    expect(unauth.status).toBe(401);

    const userToken = await register('user@example.com', 'user');
    const forbidden = await request(app).get('/api/admin/cms/services').set('Authorization', `Bearer ${userToken}`);
    expect(forbidden.status).toBe(403);
  });

  test('admin can CRUD/publish/unpublish a service and settings are upserted', async () => {
    const adminToken = await register('admin@example.com', 'admin');

    const created = await request(app)
      .post('/api/admin/cms/services')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Forecast Setup', slug: 'forecast-setup', summary: 'Setup help', status: 'draft' });
    expect(created.status).toBe(201);
    expect(created.body.item.slug).toBe('forecast-setup');

    const list = await request(app).get('/api/admin/cms/services').set('Authorization', `Bearer ${adminToken}`);
    expect(list.status).toBe(200);
    expect(list.body.total).toBe(1);

    const id = created.body.item.id;
    const updated = await request(app)
      .put(`/api/admin/cms/services/${id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ summary: 'Updated summary' });
    expect(updated.status).toBe(200);
    expect(updated.body.item.summary).toBe('Updated summary');

    const published = await request(app).post(`/api/admin/cms/services/${id}/publish`).set('Authorization', `Bearer ${adminToken}`);
    expect(published.status).toBe(200);
    expect(published.body.item.status).toBe('published');
    expect(published.body.item.publishedAt).toBeTruthy();

    const unpublished = await request(app).post(`/api/admin/cms/services/${id}/unpublish`).set('Authorization', `Bearer ${adminToken}`);
    expect(unpublished.status).toBe(200);
    expect(unpublished.body.item.status).toBe('draft');

    const settings = await request(app)
      .put('/api/admin/cms/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ siteName: 'ForecastIQ', contactEmail: 'forecastiq.team@gmail.com', navigation: [{ label: 'Home', href: '/' }] });
    expect(settings.status).toBe(200);
    expect(settings.body.item.siteName).toBe('ForecastIQ');

    const gotSettings = await request(app).get('/api/admin/cms/settings').set('Authorization', `Bearer ${adminToken}`);
    expect(gotSettings.status).toBe(200);
    expect(gotSettings.body.item.contactEmail).toBe('forecastiq.team@gmail.com');
  });

  test('preview grant is admin-only and does not expose a URL token', async () => {
    const adminToken = await register('admin2@example.com', 'admin');
    const created = await request(app)
      .post('/api/admin/cms/services')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Previewed', slug: 'previewed', status: 'draft' });
    const id = created.body.item.id;

    const grant = await request(app)
      .post(`/api/admin/cms/services/${id}/preview-grant`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(grant.status).toBe(201);
    expect(grant.body.item.grantId).toBeTruthy();
    expect(grant.body.item.expiresAt).toBeTruthy();
    expect(grant.body.item.singleUse).toBe(true);
    expect(grant.body.item.token).toBeUndefined();
    expect(grant.body.item.url).toBeUndefined();
  });

  test('rejects unknown resource', async () => {
    const adminToken = await register('admin3@example.com', 'admin');
    const res = await request(app).get('/api/admin/cms/nope').set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(404);
  });
});
