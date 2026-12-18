'use strict';

const request = require('supertest');
const createApp = require('../src/app');
const { startTestDB, clearTestDB, stopTestDB } = require('./helpers/db');
const { User, JobOpening, JobApplication, MediaAsset, AuditLog } = require('../src/models');
const cloudinary = require('../src/services/cms/cloudinary.service');

const app = createApp();

async function register(email, role = 'user') {
  await request(app)
    .post('/api/auth/register')
    .send({ name: role === 'admin' ? 'Admin' : 'User', email, password: 'Password123!' });
  if (role === 'admin') {
    await User.updateOne({ email }, { $set: { role: 'admin' } });
  }
  const login = await request(app).post('/api/auth/login').send({ email, password: 'Password123!' });
  return login.body.token;
}

async function createApplication(attachCv = true) {
  const job = await JobOpening.create({
    title: 'Demand Analyst',
    slug: 'demand-analyst',
    status: 'published',
    applicationMode: 'internal',
  });
  const media = await MediaAsset.create({
    key: 'cv_test',
    originalName: 'cv.pdf',
    mimeType: 'application/pdf',
    size: 12,
    storageProvider: 'cloudinary',
    storageKey: 'forecastiq/private/cvs/cv_test',
    folder: 'forecastiq/private/cvs',
    visibility: 'private',
    deliveryUrl: '',
    virusScanStatus: 'unavailable',
  });
  const application = await JobApplication.create({
    job: job._id,
    name: 'Jane Smith',
    email: 'jane@example.com',
    resumeMediaId: attachCv ? media._id : undefined,
  });
  return { media, application };
}

beforeAll(startTestDB);
afterEach(async () => {
  jest.restoreAllMocks();
  await clearTestDB();
});
afterAll(stopTestDB);

beforeEach(() => {
  jest.spyOn(cloudinary, 'getSignedAccessUrl').mockResolvedValue({
    url: 'https://api.cloudinary.com/v1_1/test/raw/download?signature=abc',
    expiresAt: Math.floor(Date.now() / 1000) + 300,
  });
  jest.spyOn(cloudinary, 'deleteAsset').mockResolvedValue({ deleted: true });
});

describe('Admin CV access and deletion (Phase 08)', () => {
  test('allows an admin to request a short-lived signed URL and audits CV_VIEW', async () => {
    const adminToken = await register('admin@example.com', 'admin');
    const { media } = await createApplication();

    const res = await request(app)
      .post(`/api/admin/cms/documents/${media._id}/access-url`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ expiresIn: 120 });

    expect(res.status).toBe(200);
    expect(res.body.url).toMatch(/^https:\/\//);
    expect(res.body.expiresAt).toBeGreaterThan(0);
    expect(res.body.storageKey).toBeUndefined();
    expect(res.headers['cache-control']).toMatch(/no-store/);
    expect(cloudinary.getSignedAccessUrl).toHaveBeenCalledWith(expect.objectContaining({ expiresIn: 120 }));

    const audit = await AuditLog.findOne({ action: 'CV_VIEW' });
    expect(audit.status).toBe('succeeded');
    expect(String(audit.targetId)).toBe(String(media._id));
    expect(JSON.stringify(audit.details)).not.toContain('signature=abc');
  });

  test('denies unauthenticated and non-admin access', async () => {
    const { media } = await createApplication();
    const userToken = await register('user@example.com');

    const unauth = await request(app).post(`/api/admin/cms/documents/${media._id}/access-url`).send({});
    expect(unauth.status).toBe(401);

    const forbidden = await request(app)
      .post(`/api/admin/cms/documents/${media._id}/access-url`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({});
    expect(forbidden.status).toBe(403);
    expect(cloudinary.getSignedAccessUrl).not.toHaveBeenCalled();
  });

  test('blocks IDOR against unattached, public or deleted media', async () => {
    const adminToken = await register('admin@example.com', 'admin');
    const { media } = await createApplication(false);

    const unattached = await request(app)
      .post(`/api/admin/cms/documents/${media._id}/access-url`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(unattached.status).toBe(404);

    await MediaAsset.updateOne({ _id: media._id }, { $set: { visibility: 'public' } });
    expect((await request(app)
      .post(`/api/admin/cms/documents/${media._id}/access-url`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({})).status).toBe(404);

    expect(cloudinary.getSignedAccessUrl).not.toHaveBeenCalled();
  });

  test('rejects overlong TTL requests', async () => {
    const adminToken = await register('admin@example.com', 'admin');
    const { media } = await createApplication();

    const res = await request(app)
      .post(`/api/admin/cms/documents/${media._id}/access-url`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ expiresIn: 9999 });

    expect(res.status).toBe(400);
    expect(cloudinary.getSignedAccessUrl).not.toHaveBeenCalled();
  });

  test('deletes the provider asset, marks the record deleted and audits CV_DELETE', async () => {
    const adminToken = await register('admin@example.com', 'admin');
    const { media } = await createApplication();

    const res = await request(app)
      .delete(`/api/admin/cms/documents/${media._id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
    expect(cloudinary.deleteAsset).toHaveBeenCalledWith({ storageKey: media.storageKey });
    const deleted = await MediaAsset.findById(media._id);
    expect(deleted.deletedAt).not.toBeNull();
    const audit = await AuditLog.findOne({ action: 'CV_DELETE' });
    expect(audit.status).toBe('succeeded');
  });

  test('queues deletion when the provider fails and records a failed audit', async () => {
    const adminToken = await register('admin@example.com', 'admin');
    const { media } = await createApplication();
    cloudinary.deleteAsset.mockRejectedValue(new Error('provider failed'));

    const res = await request(app)
      .delete(`/api/admin/cms/documents/${media._id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(500);
    expect(res.body.error.message).not.toMatch(/provider failed/);
    const updated = await MediaAsset.findById(media._id);
    expect(updated.pendingDeletion).toBe(true);
    expect(updated.deletedAt).toBeNull();
    const audit = await AuditLog.findOne({ action: 'CV_DELETE' });
    expect(audit.status).toBe('failed');
  });
});
