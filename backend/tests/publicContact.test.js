'use strict';

const request = require('supertest');
const createApp = require('../src/app');
const { startTestDB, clearTestDB, stopTestDB } = require('./helpers/db');
const { ContactEnquiry } = require('../src/models');
const mailer = require('../src/services/mailer');

const app = createApp();

function validEnquiry(overrides = {}) {
  return {
    name: 'Jane Smith',
    email: 'Jane@Example.com',
    subject: 'Question',
    message: 'Please help with my next sale.',
    website: '',
    startedAt: String(Date.now() - 3000),
    ...overrides,
  };
}

beforeAll(startTestDB);
afterAll(stopTestDB);

beforeEach(() => {
  jest.spyOn(mailer, 'sendNotification').mockResolvedValue({ configured: true, ok: true });
});

afterEach(async () => {
  jest.restoreAllMocks();
  await clearTestDB();
});

describe('Public contact enquiry API (Phase 08)', () => {
  test('stores a validated enquiry and returns no private metadata', async () => {
    const res = await request(app).post('/api/contact/enquiries').send(validEnquiry());

    expect(res.status).toBe(201);
    expect(res.body.ok).toBe(true);
    expect(res.body.notificationStatus).toBeUndefined();
    expect(res.body.ipAddress).toBeUndefined();
    expect(res.body.item).toBeUndefined();

    const stored = await ContactEnquiry.findOne({ email: 'jane@example.com' });
    expect(stored).not.toBeNull();
    expect(stored.status).toBe('new');
    expect(stored.notificationStatus).toBe('sent');
    expect(mailer.sendNotification).toHaveBeenCalledTimes(1);
  });

  test('rejects invalid payloads, honeypot hits, instant submits and unknown fields', async () => {
    const invalid = await request(app).post('/api/contact/enquiries').send(validEnquiry({ email: 'not-an-email' }));
    expect(invalid.status).toBe(400);

    const bot = await request(app).post('/api/contact/enquiries').send(validEnquiry({ website: 'https://spam.example' }));
    expect(bot.status).toBe(400);

    const instant = await request(app).post('/api/contact/enquiries').send(validEnquiry({ startedAt: String(Date.now()) }));
    expect(instant.status).toBe(400);

    const unknown = await request(app).post('/api/contact/enquiries').send(validEnquiry({ role: 'admin' }));
    expect(unknown.status).toBe(400);

    expect(await ContactEnquiry.countDocuments()).toBe(0);
    expect(mailer.sendNotification).not.toHaveBeenCalled();
  });

  test('keeps the enquiry when notification delivery fails', async () => {
    mailer.sendNotification.mockResolvedValue({ configured: true, ok: false });

    const res = await request(app).post('/api/contact/enquiries').send(validEnquiry());

    expect(res.status).toBe(201);
    const stored = await ContactEnquiry.findOne({ email: 'jane@example.com' });
    expect(stored.notificationStatus).toBe('failed');
    expect(stored.message).toBe('Please help with my next sale.');
  });

  test('missing email configuration leaves notification not_required', async () => {
    mailer.sendNotification.mockResolvedValue({ configured: false, ok: false });

    const res = await request(app).post('/api/contact/enquiries').send(validEnquiry());

    expect(res.status).toBe(201);
    const stored = await ContactEnquiry.findOne({ email: 'jane@example.com' });
    expect(stored.notificationStatus).toBe('not_required');
  });
});
