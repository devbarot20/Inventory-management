'use strict';

const request = require('supertest');
const createApp = require('../src/app');
const { startTestDB, clearTestDB, stopTestDB } = require('./helpers/db');
const { User, AuditLog } = require('../src/models');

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
afterEach(() => {
  jest.restoreAllMocks();
  return clearTestDB();
});
afterAll(stopTestDB);

describe('CMS Phase 04 corrections', () => {
  test('rejects invalid ObjectId on CMS resource routes', async () => {
    const adminToken = await register('admin-id@example.com', 'admin');
    const res = await request(app)
      .get('/api/admin/cms/services/not-an-id')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(400);
  });

  test('generic update cannot change protected lifecycle/identity fields', async () => {
    const adminToken = await register('admin-protected@example.com', 'admin');
    const created = await request(app)
      .post('/api/admin/cms/services')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Svc', slug: 'svc', summary: 'ok' });
    const id = created.body.item.id;

    const res = await request(app)
      .put(`/api/admin/cms/services/${id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'published', slug: 'hacked', createdBy: '000000000000000000000001' });
    expect(res.status).toBe(400);

    const got = await request(app).get(`/api/admin/cms/services/${id}`).set('Authorization', `Bearer ${adminToken}`);
    expect(got.body.item.status).toBe('draft');
    expect(got.body.item.slug).toBe('svc');
  });

  test('legal document requires explicit approval before publish and records approver', async () => {
    const adminToken = await register('admin-legal@example.com', 'admin');
    const created = await request(app)
      .post('/api/admin/cms/legal')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ type: 'privacy', version: 'v1', title: 'Privacy', body: 'Body' });
    expect(created.status).toBe(201);
    const id = created.body.item.id;

    const publishBefore = await request(app)
      .post(`/api/admin/cms/legal/${id}/publish`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(publishBefore.status).toBe(400);

    const userToken = await register('user-legal@example.com', 'user');
    const forbiddenApprove = await request(app)
      .post(`/api/admin/cms/legal/${id}/approve`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ approvalType: 'owner_fallback', note: 'ok' });
    expect(forbiddenApprove.status).toBe(403);

    const approved = await request(app)
      .post(`/api/admin/cms/legal/${id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ approvalType: 'owner_fallback', note: 'Owner approved' });
    expect(approved.status).toBe(200);
    expect(approved.body.item.status).toBe('in_review');
    expect(approved.body.item.approval.approvalType).toBe('owner_fallback');
    expect(approved.body.item.approval.approvedBy).toBeTruthy();
    expect(approved.body.item.approval.approvedAt).toBeTruthy();

    const published = await request(app)
      .post(`/api/admin/cms/legal/${id}/publish`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(published.status).toBe(200);
    expect(published.body.item.status).toBe('published');
  });

  test('soft-delete tombstones unique slug so it can be reused safely', async () => {
    const adminToken = await register('admin-slug@example.com', 'admin');
    const created = await request(app)
      .post('/api/admin/cms/services')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Svc', slug: 'reuse-me' });
    const id = created.body.item.id;

    const deleted = await request(app)
      .delete(`/api/admin/cms/services/${id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleted.status).toBe(200);

    const recreated = await request(app)
      .post('/api/admin/cms/services')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Svc 2', slug: 'reuse-me' });
    expect(recreated.status).toBe(201);
    expect(recreated.body.item.slug).toBe('reuse-me');
  });

  test('audit finalization failure is not silently treated as success', async () => {
    const adminToken = await register('admin-audit@example.com', 'admin');
    const created = await request(app)
      .post('/api/admin/cms/services')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Svc', slug: 'audit-fail' });
    const id = created.body.item.id;

    const spy = jest.spyOn(AuditLog, 'updateOne').mockRejectedValueOnce(new Error('audit store down'));
    const res = await request(app)
      .put(`/api/admin/cms/services/${id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ summary: 'changed' });
    expect(spy).toHaveBeenCalled();
    expect(res.status).toBe(503);
    expect(String(res.body.error?.message || '')).toMatch(/audit finalization failed/i);

    // mutation itself completed before finalization failed; record remains updated but response is an explicit failure
    const got = await request(app).get(`/api/admin/cms/services/${id}`).set('Authorization', `Bearer ${adminToken}`);
    expect(got.status).toBe(200);
    expect(got.body.item.summary).toBe('changed');
  });
});
