'use strict';

const ApiError = require('../errors/ApiError');

/** Minimum time a human needs to reasonably complete a public form. */
const MIN_FILL_MS = 1000;
/** Form sessions older than this are rejected so replayed payloads cannot be reused. */
const MAX_FILL_MS = 24 * 60 * 60 * 1000;

/**
 * Hidden fields expected from every public form. These are part of the Zod
 * payload in each form validator; this shared helper applies the spam rules.
 */
const spamFields = {
  website: '',
  startedAt: null,
};

function assertHumanSubmission(input = {}, now = Date.now()) {
  // Honeypot: real visitors never see or fill this field. Use one generic
  // message so a bot cannot probe which control rejected it.
  if (String(input.website ?? '').trim()) {
    throw ApiError.badRequest('Form submission rejected. Please reload and try again.');
  }

  const startedAt = input.startedAt;
  if (startedAt === null || startedAt === undefined || !/^\d{10,17}$/.test(String(startedAt))) {
    throw ApiError.badRequest('Form submission rejected. Please reload and try again.');
  }

  const elapsed = now - Number(startedAt);
  if (!Number.isFinite(elapsed) || elapsed < MIN_FILL_MS) {
    throw ApiError.badRequest('Form was submitted too quickly. Please try again.');
  }
  if (elapsed > MAX_FILL_MS) {
    throw ApiError.badRequest('Form session expired. Please reload and try again.');
  }
}

module.exports = {
  MIN_FILL_MS,
  MAX_FILL_MS,
  spamFields,
  assertHumanSubmission,
};
