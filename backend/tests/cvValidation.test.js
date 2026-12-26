'use strict';

const { validateCvFile, MAX_CV_SIZE_BYTES } = require('../src/validators/file.validator');
const { PublicFormEvent, AuditLog } = require('../src/models');

function file({ name = 'cv.pdf', mimeType = 'application/pdf', buffer = Buffer.from('%PDF-1.7 test') } = {}) {
  return { originalname: name, mimetype: mimeType, buffer, size: buffer.length };
}

describe('Phase 08 CV file validation and public audit', () => {
  test('accepts valid PDF and DOCX signatures', () => {
    expect(validateCvFile(file()).mimeType).toBe('application/pdf');
    const docx = file({
      name: 'cv.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      buffer: Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.from('word/document.xml')]),
    });
    expect(validateCvFile(docx).extension).toBe('docx');
  });

  test('rejects missing files, wrong extensions, MIME mismatches and fake signatures', () => {
    expect(() => validateCvFile(null)).toThrow(/required/i);
    expect(() => validateCvFile(file({ name: 'cv.exe' }))).toThrow(/PDF and DOCX/i);
    expect(() => validateCvFile(file({ mimeType: 'text/plain' }))).toThrow(/PDF and DOCX/i);
    expect(() => validateCvFile(file({ buffer: Buffer.from('not a pdf') }))).toThrow(/contents do not match/i);
    expect(() => validateCvFile(file({ buffer: Buffer.alloc(0) }))).toThrow(/empty/i);
  });

  test('enforces the 10 MB cap using the real buffer length', () => {
    const oversized = Buffer.alloc(MAX_CV_SIZE_BYTES + 1, 'x');
    oversized.write('%PDF-');
    expect(() => validateCvFile(file({ buffer: oversized }))).toThrow(/10 MB/i);

    const atLimit = Buffer.alloc(MAX_CV_SIZE_BYTES, 'x');
    atLimit.write('%PDF-');
    expect(validateCvFile(file({ buffer: atLimit })).size).toBe(MAX_CV_SIZE_BYTES);
  });

  test('public audit records need no fabricated admin identity', async () => {
    const event = new PublicFormEvent({ action: 'CV_UPLOAD', details: { jobSlug: 'analyst' } });
    await expect(event.validate()).resolves.toBeUndefined();
    expect(event.actorType).toBe('public');
    expect(event.status).toBe('pending');
    expect(event.adminId).toBeUndefined();
    expect(event.adminEmail).toBeUndefined();
  });

  test('existing admin AuditLog validation remains strict', async () => {
    await expect(new AuditLog({ action: 'CV_VIEW' }).validate()).rejects.toThrow(/Admin ID is required/);
  });
});

describe('CV upload failure handling', () => {
  const createApp = require('../src/app');
  const request = require('supertest');
  const { startTestDB, clearTestDB, stopTestDB } = require('./helpers/db');
  const { JobOpening, MediaAsset, JobApplication, PublicFormEvent } = require('../src/models');
  const cloudinary = require('../src/services/cms/cloudinary.service');
  const mailer = require('../src/services/mailer');

  const app = createApp();

  beforeAll(startTestDB);
  afterEach(async () => {
    jest.restoreAllMocks();
    await clearTestDB();
  });
  afterAll(stopTestDB);

  const pdf = Buffer.from('%PDF-1.7 fake test content');

  async function createPublishedJob() {
    return JobOpening.create({
      title: 'Demand Analyst',
      slug: 'demand-analyst',
      status: 'published',
      applicationMode: 'internal',
    });
  }

  function postApplication(reqBuilder) {
    return reqBuilder
      .field('name', 'Jane Smith')
      .field('email', 'jane@example.com')
      .field('website', '')
      .field('startedAt', String(Date.now() - 5000));
  }

  test('does not persist application or media when private upload fails', async () => {
    await createPublishedJob();
    jest.spyOn(cloudinary, 'assertConfigured').mockImplementation(() => {});
    jest.spyOn(cloudinary, 'uploadPrivateDocument').mockRejectedValue(new Error('provider down'));
    jest.spyOn(cloudinary, 'deleteAsset').mockResolvedValue({ deleted: true });
    const notify = jest.spyOn(mailer, 'sendNotification').mockResolvedValue({ configured: true, ok: true });

    const res = await postApplication(request(app).post('/api/careers/demand-analyst/applications'))
      .attach('resumeFile', pdf, { filename: 'cv.pdf', contentType: 'application/pdf' });

    expect(res.status).toBe(500);
    expect(await JobApplication.countDocuments()).toBe(0);
    expect(await MediaAsset.countDocuments()).toBe(0);
    expect(notify).not.toHaveBeenCalled();
    const audits = await PublicFormEvent.find({ action: 'CV_UPLOAD' }).lean();
    expect(audits).toHaveLength(1);
    expect(audits[0].status).toBe('failed');
  });

  test('cleans up uploaded asset and media when application persistence fails', async () => {
    await createPublishedJob();
    jest.spyOn(cloudinary, 'assertConfigured').mockImplementation(() => {});
    jest.spyOn(cloudinary, 'uploadPrivateDocument').mockResolvedValue({
      key: 'cv_test',
      storageKey: 'forecastiq/private/cvs/cv_test',
      format: 'pdf',
      mimeType: 'application/pdf',
      originalName: 'cv.pdf',
      bytes: pdf.length,
    });
    const del = jest.spyOn(cloudinary, 'deleteAsset').mockResolvedValue({ deleted: true });
    jest.spyOn(JobApplication, 'create').mockRejectedValue(new Error('db write failed'));

    const res = await postApplication(request(app).post('/api/careers/demand-analyst/applications'))
      .attach('resumeFile', pdf, { filename: 'cv.pdf', contentType: 'application/pdf' });

    expect(res.status).toBe(500);
    expect(await JobApplication.countDocuments()).toBe(0);
    expect(await MediaAsset.countDocuments()).toBe(0);
    expect(del).toHaveBeenCalledWith({ storageKey: 'forecastiq/private/cvs/cv_test' });
  });

  test('keeps stored application when notification fails and does not leak internals', async () => {
    await createPublishedJob();
    jest.spyOn(cloudinary, 'assertConfigured').mockImplementation(() => {});
    jest.spyOn(cloudinary, 'uploadPrivateDocument').mockResolvedValue({
      key: 'cv_test',
      storageKey: 'forecastiq/private/cvs/cv_test',
      format: 'pdf',
      mimeType: 'application/pdf',
      originalName: 'cv.pdf',
      bytes: pdf.length,
    });
    // sendNotification is best-effort and should not throw; this simulates provider failure.
    jest.spyOn(mailer, 'sendNotification').mockResolvedValue({ configured: true, ok: false });

    const res = await postApplication(request(app).post('/api/careers/demand-analyst/applications'))
      .attach('resumeFile', pdf, { filename: 'cv.pdf', contentType: 'application/pdf' });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ ok: true, message: 'Your application has been received.' });
    expect(JSON.stringify(res.body)).not.toContain('forecastiq/private/cvs');
    expect(JSON.stringify(res.body)).not.toContain('storageKey');
    expect(await JobApplication.countDocuments()).toBe(1);
    const appDoc = await JobApplication.findOne().lean();
    expect(appDoc.notificationStatus).toBe('failed');
  });
});
