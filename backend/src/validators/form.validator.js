'use strict';

const { z } = require('zod');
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
  website: z.string().trim().max(200).optional().default(''),
  startedAt: z.string().regex(/^\d{10,17}$/, 'Invalid form timing value').optional(),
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

const contactEnquirySchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    email: z.string().trim().email().max(254),
    subject: z.string().trim().max(200).optional().default(''),
    message: z.string().trim().min(1).max(5000),
    ...spamFields,
  })
  .strict();

const applicationSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    email: z.string().trim().email().max(254),
    phone: z.string().trim().max(60).optional().default(''),
    portfolio: z.union([z.literal(''), z.string().trim().url().max(500)]).optional().default(''),
    message: z.string().trim().max(5000).optional().default(''),
    ...spamFields,
  })
  .strict();

module.exports = {
  MIN_FILL_MS,
  MAX_FILL_MS,
  spamFields,
  assertHumanSubmission,
  contactEnquirySchema,
  applicationSchema,
};
