'use strict';

const http = require('http');
const request = require('supertest');
const createApp = require('../src/app');
const { startTestDB, clearTestDB, stopTestDB } = require('./helpers/db');
const { User } = require('../src/models');

const app = createApp();
const SECRET = 'test-only-cms-revalidation-secret';
const originalEnv = {
  CMS_REVALIDATE_SECRET: process.env.CMS_REVALIDATE_SECRET,
  FRONTEND_URL: process.env.FRONTEND_URL,
  APP_URL: process.env.APP_URL,
};

let frontendServer;
let frontendUrl;
let received;

function startFrontendStub() {
  return new Promise((resolve) => {
    received = [];
    frontendServer = http.createServer((req, res) => {
      let raw = '';
      req.on('data', (chunk) => {
        raw += chunk;
      });
      req.on('end', () => {
        const body = (() => {
          try {
            return JSON.parse(raw);
          } catch {
            return null;
          }
        })();
        received.push({
          method: req.method,
          url: req.url,
          secretHeader: req.headers['x-cms-revalidate-secret'],
          contentType: req.headers['content-type'],
          body,
        });
        // Mirrors the frontend /api/revalidate route contract.
        const authorized = req.method === 'POST' && req.url === '/api/revalidate' && req.headers['x-cms-revalidate-secret'] === SECRET;
        if (!authorized) {
          res.writeHead(401, { 'content-type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'unauthorized' }));
          return;
        }
        const allowedTag = /^cms:(?:home|about|services|articles|careers|clients|testimonials|faqs|legal|settings)$/;
        const tags = Array.isArray(body?.tags) ? body.tags : [];
        if (tags.length === 0 || !tags.every((t) => typeof t === 'string' && allowedTag.test(t))) {
          res.writeHead(400, { 'content-type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'invalid_tag' }));
          return;
        }
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ ok: true, revalidated: { tags, paths: [] }, count: tags.length }));
      });
    });
    frontendServer.listen(0, '127.0.0.1', () => {
      frontendUrl = `http://127.0.0.1:${frontendServer.address().port}`;
      resolve();
    });
  });
}

async function registerAdmin() {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Admin', email: 'cms-revalidate-admin@example.com', password: 'Password123!' });
  await User.updateOne({ email: 'cms-revalidate-admin@example.com' }, { $set: { role: 'admin' } });
  const login = await request(app)
    .post('/api/auth/login')
    .send({ email: 'cms-revalidate-admin@example.com', password: 'Password123!' });
  return login.body.token || res.body.token;
}

beforeAll(async () => {
  await startTestDB();
  await startFrontendStub();
  process.env.CMS_REVALIDATE_SECRET = SECRET;
  process.env.FRONTEND_URL = frontendUrl;
  delete process.env.APP_URL;
});

afterEach(async () => {
  received = [];
  await clearTestDB();
});

afterAll(async () => {
  for (const [key, value] of Object.entries(originalEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  await new Promise((resolve) => frontendServer.close(resolve));
  await stopTestDB();
});

describe('CMS revalidation forwarding contract', () => {
  test('forwards authorized tags to POST /api/revalidate with shared secret and safe response', async () => {
    const adminToken = await registerAdmin();
    const res = await request(app)
      .post('/api/admin/cms/revalidate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ tags: ['cms:settings', ' cms:services '] });

    expect(res.status).toBe(202);
    expect(res.body.ok).toBe(true);
    expect(res.body.tags).toEqual(['cms:settings', 'cms:services']);
    expect(res.body.forwarded).toEqual({ attempted: true, ok: true, status: 200 });
    expect(JSON.stringify(res.body)).not.toContain(SECRET);

    expect(received).toHaveLength(1);
    expect(received[0]).toMatchObject({
      method: 'POST',
      url: '/api/revalidate',
      secretHeader: SECRET,
      contentType: 'application/json',
      body: { tags: ['cms:settings', 'cms:services'] },
    });
    expect(Object.keys(received[0].body)).toEqual(['tags']);
  });

  test('unauthenticated and non-admin callers never reach the frontend endpoint', async () => {
    const unauth = await request(app).post('/api/admin/cms/revalidate').send({ tags: ['cms:settings'] });
    expect(unauth.status).toBe(401);

    await request(app)
      .post('/api/auth/register')
      .send({ name: 'User', email: 'revalidate-user@example.com', password: 'Password123!' });
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'revalidate-user@example.com', password: 'Password123!' });
    const forbidden = await request(app)
      .post('/api/admin/cms/revalidate')
      .set('Authorization', `Bearer ${login.body.token}`)
      .send({ tags: ['cms:settings'] });
    expect(forbidden.status).toBe(403);
    expect(received).toHaveLength(0);
  });

  test('rejects disallowed tags at the frontend without exposing the secret', async () => {
    const adminToken = await registerAdmin();
    const res = await request(app)
      .post('/api/admin/cms/revalidate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ tags: ['admin:secrets'] });

    expect(res.status).toBe(202);
    expect(res.body.forwarded).toEqual({ attempted: true, ok: false, status: 400 });
    expect(JSON.stringify(res.body)).not.toContain(SECRET);
    expect(received).toHaveLength(1);
  });

  test('reports forwarding failures without leaking secrets or claiming success', async () => {
    const adminToken = await registerAdmin();
    process.env.FRONTEND_URL = 'http://127.0.0.1:1';
    try {
      const res = await request(app)
        .post('/api/admin/cms/revalidate')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ tags: ['cms:settings'] });
      expect(res.status).toBe(202);
      expect(res.body.forwarded).toMatchObject({ attempted: true, ok: false, error: 'request_failed' });
      expect(res.body.note).toMatch(/failed/i);
      expect(JSON.stringify(res.body)).not.toContain(SECRET);
    } finally {
      process.env.FRONTEND_URL = frontendUrl;
    }
  });

  test('falls back to APP_URL when FRONTEND_URL is unset', async () => {
    const adminToken = await registerAdmin();
    delete process.env.FRONTEND_URL;
    process.env.APP_URL = frontendUrl;
    try {
      const res = await request(app)
        .post('/api/admin/cms/revalidate')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ tags: ['cms:settings'] });
      expect(res.status).toBe(202);
      expect(res.body.forwarded).toEqual({ attempted: true, ok: true, status: 200 });
      expect(received).toHaveLength(1);
      expect(received[0].secretHeader).toBe(SECRET);
    } finally {
      process.env.FRONTEND_URL = frontendUrl;
      delete process.env.APP_URL;
    }
  });

  test('does not report forwarding success when the secret is missing or wrong', async () => {
    const adminToken = await registerAdmin();
    delete process.env.CMS_REVALIDATE_SECRET;
    try {
      const missing = await request(app)
        .post('/api/admin/cms/revalidate')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ tags: ['cms:settings'] });
      expect(missing.status).toBe(202);
      expect(missing.body.forwarded).toEqual({ attempted: false, ok: false });
      expect(missing.body.note).toMatch(/Configure FRONTEND_URL\/APP_URL and CMS_REVALIDATE_SECRET/);
      expect(received).toHaveLength(0);
    } finally {
      process.env.CMS_REVALIDATE_SECRET = SECRET;
    }

    process.env.CMS_REVALIDATE_SECRET = 'wrong-frontend-secret';
    try {
      const wrong = await request(app)
        .post('/api/admin/cms/revalidate')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ tags: ['cms:settings'] });
      expect(wrong.status).toBe(202);
      expect(wrong.body.forwarded).toEqual({ attempted: true, ok: false, status: 401 });
      expect(wrong.body.note).toMatch(/failed/i);
      expect(JSON.stringify(wrong.body)).not.toContain(SECRET);
      expect(JSON.stringify(wrong.body)).not.toContain('wrong-frontend-secret');
    } finally {
      process.env.CMS_REVALIDATE_SECRET = SECRET;
    }
  });
});
