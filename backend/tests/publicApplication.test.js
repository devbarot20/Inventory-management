'use strict';

const request = require('supertest');
const createApp = require('../src/app');
const { startTestDB, clearTestDB, stopTestDB } = require('./helpers/db');
const { JobOpening, JobApplication, MediaAsset, PublicFormEvent } = require('../src/models');
const cloudinary = require('../src/services/cms/cloudinary.service');
const mailer = require('../src/services/mailer');

const app = createApp();

async function createJob(overrides = {}) {
  return JobOpening.create({
    title: 'Demand Analyst',
    slug: 'demand-analyst',
    description: 'Analyse demand.',
    status: 'published',
    publishedAt: null,
    applicationMode: 'internal',
    ...overrides,
  });
}

function applicationRequest(slug = 'demand-analyst', overrides = {}) {
  const req = request(app)
    .post(`/api/careers/${slug}/applications`)
    .field('name', 'Jane Smith')
    .field('email', 'Jane@Example.com')
    .field('phone', '+1 555 0100')
    .field('portfolio', 'https://example.com/jane')
    .field('message', 'I would love to join.')
    .field('startedAt', String(Date.now() - 2000));

  if (overrides.website !== undefined) req.field('website', overrides.website);
  req.attach('resumeFile', overrides.buffer || Buffer.from('%PDF-1.7 CV'), {
    filename: overrides.filename || 'cv.pdf',
    contentType: overrides.contentType || 'application/pdf',
  });
  return req;
}

beforeAll(startTestDB);
afterEach(async () => {
  jest.restoreAllMocks();
  await clearTestDB();
});
afterAll(stopTestDB);

beforeEach(() => {
  jest.spyOn(cloudinary, 'assertConfigured').mockImplementation(() => {});
  jest.spyOn(cloudinary, 'uploadPrivateDocument').mockResolvedValue({
    key: 'cv_test',
    storageKey: 'forecastiq/private/cvs/cv_test',
    format: 'pdf',
    mimeType: 'application/pdf',
    originalName: 'cv.pdf',
    bytes: 12,
  });
  jest.spyOn(cloudinary, 'deleteAsset').mockResolvedValue({ deleted: true });
  jest.spyOn(mailer, 'sendNotification').mockResolvedValue({ configured: true, ok: true });
});

describe('Public career application API (Phase 08)', () => {
  test('accepts one multipart request and stores application plus private CV', async () => {
    const job = await createJob();
    const res = await applicationRequest();

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ ok: true, message: 'Your application has been received.' });
    expect(JSON.stringify(res.body)).not.toMatch(/cv_test|resumeMediaId|storageKey|https:\/\//);

    const application = await JobApplication.findOne({ email: 'jane@example.com' });
    expect(application).not.toBeNull();
    expect(String(application.job)).toBe(String(job._id));
    expect(application.notificationStatus).toBe('sent');

    const media = await MediaAsset.findById(application.resumeMediaId);
    expect(media.visibility).toBe('private');
    expect(media.storageProvider).toBe('cloudinary');
    expect(media.deliveryUrl).toBe('');
    expect(media.virusScanStatus).toBe('unavailable');

    const audit = await PublicFormEvent.findOne({ action: 'CV_UPLOAD' });
    expect(audit.status).toBe('succeeded');
    expect(audit.actorType).toBe('public');
    expect(audit.adminId).toBeUndefined();
    expect(JSON.stringify(audit.details)).not.toContain('cv_test');

    expect(cloudinary.uploadPrivateDocument).toHaveBeenCalledTimes(1);
    expect(mailer.sendNotification).toHaveBeenCalledTimes(1);
  });

  test('rejects bad MIME types and fake PDF signatures without storing records', async () => {
    await createJob();
    const badMime = await applicationRequest('demand-analyst', { contentType: 'text/plain' });
    expect(badMime.status).toBe(400);

    const fakeSignature = await applicationRequest('demand-analyst', { buffer: Buffer.from('not a pdf') });
    expect(fakeSignature.status).toBe(400);

    expect(await JobApplication.countDocuments()).toBe(0);
    expect(await MediaAsset.countDocuments()).toBe(0);
    expect(await PublicFormEvent.countDocuments()).toBe(0);
    expect(cloudinary.uploadPrivateDocument).not.toHaveBeenCalled();
  });

  test('rejects honeypot hits and missing config without creating an orphan', async () => {
    await createJob();
    const bot = await applicationRequest('demand-analyst', { website: 'https://spam.example' });
    expect(bot.status).toBe(400);

    cloudinary.assertConfigured.mockImplementation(() => {
      throw new Error('CV storage is not configured');
    });
    const unconfigured = await applicationRequest();
    expect(unconfigured.status).toBe(500);

    expect(await JobApplication.countDocuments()).toBe(0);
    expect(await MediaAsset.countDocuments()).toBe(0);
    expect(cloudinary.uploadPrivateDocument).not.toHaveBeenCalled();
  });

  test('keeps the stored application when notification delivery fails', async () => {
    await createJob();
    mailer.sendNotification.mockResolvedValue({ configured: true, ok: false });

    const res = await applicationRequest();

    expect(res.status).toBe(201);
    const application = await JobApplication.findOne({ email: 'jane@example.com' });
    expect(application).not.toBeNull();
    expect(application.notificationStatus).toBe('failed');
  });

  test('rejects storage failure and records a failed public audit', async () => {
    await createJob();
    cloudinary.uploadPrivateDocument.mockRejectedValue(new Error('provider failed'));

    const res = await applicationRequest();

    expect(res.status).toBe(500);
    expect(res.body.error.message).not.toMatch(/provider failed/);
    expect(await JobApplication.countDocuments()).toBe(0);
    expect(await MediaAsset.countDocuments()).toBe(0);
    const audit = await PublicFormEvent.findOne({ action: 'CV_UPLOAD' });
    expect(audit.status).toBe('failed');
    expect(mailer.sendNotification).not.toHaveBeenCalled();
  });

  test('rejects external and unpublished roles', async () => {
    await createJob({ slug: 'external-role', applicationMode: 'external', externalUrl: 'https://example.com/apply' });
    await createJob({ slug: 'draft-role', status: 'draft' });

    expect((await applicationRequest('external-role')).status).toBe(400);
    expect((await applicationRequest('draft-role')).status).toBe(404);
    expect(await JobApplication.countDocuments()).toBe(0);
  });
});
