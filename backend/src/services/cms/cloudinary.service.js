'use strict';

const ApiError = require('../../errors/ApiError');

/**
 * Phase 04 foundation interface only.
 * Real Cloudinary uploads/signing require server-side credentials and Phase 03 verification.
 * No secrets are exposed; no public CV URLs are generated here.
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
    throw ApiError.badRequest('Media storage is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET on the server.');
  }
}

async function uploadPublicAsset() {
  assertConfigured();
  throw ApiError.badRequest('Cloudinary upload adapter is not implemented yet (Phase 04 foundation only).');
}

async function uploadPrivateDocument() {
  assertConfigured();
  throw ApiError.badRequest('Cloudinary private document adapter is not implemented yet (Phase 04 foundation only).');
}

async function getSignedAccessUrl() {
  assertConfigured();
  throw ApiError.badRequest('Cloudinary signed access is not implemented yet (Phase 04 foundation only).');
}

async function deleteAsset() {
  assertConfigured();
  throw ApiError.badRequest('Cloudinary delete adapter is not implemented yet (Phase 04 foundation only).');
}

module.exports = { isConfigured, assertConfigured, uploadPublicAsset, uploadPrivateDocument, getSignedAccessUrl, deleteAsset };
