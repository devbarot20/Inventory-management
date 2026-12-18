'use strict';

const ApiError = require('../errors/ApiError');

/** Approved Phase 08 CV cap: 10 MB. */
const MAX_CV_SIZE_BYTES = 10 * 1024 * 1024;

const CV_TYPES = Object.freeze({
  pdf: {
    mimeType: 'application/pdf',
    hasSignature: (buffer) =>
      buffer.length >= 5 && buffer.subarray(0, 5).toString('latin1') === '%PDF-',
  },
  docx: {
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    hasSignature: (buffer) =>
      buffer.length >= 4 && buffer.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04])),
  },
});

function safeOriginalName(originalName) {
  return String(originalName || '').split(/[\\/]/).pop().slice(0, 255);
}

function normalizeExtension(originalName) {
  const name = safeOriginalName(originalName);
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
}

/** Metadata-only check for multer's fileFilter, before bytes are buffered. */
function validateCvMetadata(file) {
  if (!file) throw ApiError.badRequest('A CV file is required.');
  const extension = normalizeExtension(file.originalname);
  const allowed = CV_TYPES[extension];
  if (!allowed || String(file.mimetype || '').toLowerCase() !== allowed.mimeType) {
    throw ApiError.badRequest('Only PDF and DOCX CV files are accepted.');
  }
  return { extension, mimeType: allowed.mimeType, originalName: safeOriginalName(file.originalname) };
}

/**
 * Validate a multer memory-storage file by extension, declared MIME type,
 * actual byte signature and size. No file content is logged or returned.
 */
function validateCvFile(file) {
  if (!file || !Buffer.isBuffer(file.buffer)) {
    throw ApiError.badRequest('A CV file is required.');
  }

  const size = file.buffer.length;
  if (!size) {
    throw ApiError.badRequest('The CV file is empty.');
  }
  if (size > MAX_CV_SIZE_BYTES) {
    throw ApiError.badRequest('CV files must be 10 MB or smaller.');
  }

  const metadata = validateCvMetadata(file);
  if (!CV_TYPES[metadata.extension].hasSignature(file.buffer)) {
    throw ApiError.badRequest('CV file contents do not match the selected file type.');
  }

  return { ...metadata, size };
}

module.exports = { MAX_CV_SIZE_BYTES, CV_TYPES, safeOriginalName, normalizeExtension, validateCvMetadata, validateCvFile };
