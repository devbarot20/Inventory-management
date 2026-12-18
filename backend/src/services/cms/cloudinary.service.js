'use strict';

const crypto = require('crypto');
const { v2: cloudinary } = require('cloudinary');
const ApiError = require('../../errors/ApiError');

const PRIVATE_CV_FOLDER = 'forecastiq/private/cvs';
const DEFAULT_SIGNED_URL_SECONDS = 300;
const MAX_SIGNED_URL_SECONDS = 300;
const MIN_SIGNED_URL_SECONDS = 30;

const FORMATS_BY_MIME = Object.freeze({
  'application/pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
});

/**
 * Cloudinary adapter. Credentials are read only on the server; nothing here
 * returns a permanent delivery URL and no provider error text or signed URL is
 * ever logged.
 */
function config() {
  return {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  };
}

function isConfigured() {
  const c = config();
  return Boolean(c.cloudName && c.apiKey && c.apiSecret);
}

function assertConfigured() {
  if (!isConfigured()) {
    throw ApiError.badRequest(
      'CV storage is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET on the server.',
    );
  }
}

function getClient() {
  const c = config();
  cloudinary.config({
    cloud_name: c.cloudName,
    api_key: c.apiKey,
    api_secret: c.apiSecret,
    secure: true,
    signature_algorithm: 'sha256',
  });
  return cloudinary;
}

function formatForMime(mimeType) {
  const format = FORMATS_BY_MIME[String(mimeType || '').toLowerCase()];
  if (!format) throw ApiError.badRequest('Unsupported CV file type.');
  return format;
}

function safeOriginalName(originalName) {
  return String(originalName || '').split(/[\\/]/).pop().slice(0, 255);
}

function clampTtl(expiresIn) {
  const parsed = Number(expiresIn);
  const seconds = Number.isFinite(parsed) && parsed > 0
    ? Math.floor(parsed)
    : DEFAULT_SIGNED_URL_SECONDS;
  return Math.min(MAX_SIGNED_URL_SECONDS, Math.max(MIN_SIGNED_URL_SECONDS, seconds));
}

async function uploadPublicAsset() {
  assertConfigured();
  throw ApiError.badRequest('Public image uploads are outside the Phase 08 CV scope.');
}

/** Upload a validated CV buffer as a non-public raw Cloudinary asset. */
async function uploadPrivateDocument({ buffer, mimeType, originalName } = {}) {
  assertConfigured();
  const format = formatForMime(mimeType);
  if (!Buffer.isBuffer(buffer) || !buffer.length) {
    throw ApiError.badRequest('The CV file is empty or invalid.');
  }

  const publicId = `cv_${crypto.randomUUID()}`;
  const client = getClient();

  let result;
  try {
    result = await new Promise((resolve, reject) => {
      const stream = client.uploader.upload_stream(
        {
          resource_type: 'raw',
          type: 'private',
          folder: PRIVATE_CV_FOLDER,
          public_id: publicId,
          overwrite: false,
          unique_filename: false,
          use_filename: false,
          tags: ['cv', 'private'],
          headers: 'X-Robots-Tag: noindex',
        },
        (error, uploadResult) => (error ? reject(error) : resolve(uploadResult)),
      );
      stream.end(buffer);
    });
  } catch {
    // Provider errors can contain request details; withhold them.
    throw ApiError.internal('Private CV storage is unavailable.');
  }

  const storageKey = result?.public_id;
  if (!storageKey) {
    throw ApiError.internal('Private CV storage did not return a valid identifier.');
  }

  // Only internal fields are returned. Callers must never send these to applicants.
  return {
    key: publicId,
    storageKey,
    format,
    mimeType,
    originalName: safeOriginalName(originalName),
    bytes: Number(result.bytes) || buffer.length,
  };
}

/** Issue a short-lived signed download URL for an already authorized admin request. */
async function getSignedAccessUrl({ storageKey, mimeType, expiresIn } = {}) {
  assertConfigured();
  if (!storageKey || typeof storageKey !== 'string') {
    throw ApiError.badRequest('Invalid private document.');
  }

  const format = formatForMime(mimeType);
  const ttlSeconds = clampTtl(expiresIn);
  const expiresAt = Math.floor(Date.now() / 1000) + ttlSeconds;
  const client = getClient();

  let url;
  try {
    url = client.utils.private_download_url(storageKey, format, {
      resource_type: 'raw',
      type: 'private',
      expires_at: expiresAt,
      attachment: true,
    });
  } catch {
    throw ApiError.internal('Unable to prepare private CV access.');
  }

  if (typeof url !== 'string' || !url.startsWith('https://')) {
    throw ApiError.internal('Unable to prepare private CV access.');
  }

  return { url, expiresAt };
}

/** Delete a private raw asset. A missing asset is treated as already deleted. */
async function deleteAsset({ storageKey } = {}) {
  assertConfigured();
  if (!storageKey || typeof storageKey !== 'string') {
    throw ApiError.badRequest('Invalid private document.');
  }

  const client = getClient();
  let result;
  try {
    result = await client.uploader.destroy(storageKey, {
      resource_type: 'raw',
      type: 'private',
      invalidate: false,
    });
  } catch {
    throw ApiError.internal('Private CV deletion is unavailable.');
  }

  if (result?.result !== 'ok' && result?.result !== 'not found') {
    throw ApiError.internal('Private CV deletion was not confirmed.');
  }
  return { deleted: true };
}

module.exports = {
  PRIVATE_CV_FOLDER,
  DEFAULT_SIGNED_URL_SECONDS,
  MAX_SIGNED_URL_SECONDS,
  isConfigured,
  assertConfigured,
  uploadPublicAsset,
  uploadPrivateDocument,
  getSignedAccessUrl,
  deleteAsset,
};
