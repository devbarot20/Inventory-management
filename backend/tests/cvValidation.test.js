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
