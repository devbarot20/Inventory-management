'use strict';

const request = require('supertest');
const express = require('express');
const { assertHumanSubmission, MIN_FILL_MS } = require('../src/validators/form.validator');
const { createFormRateLimiter } = require('../src/middleware/security');
const ApiError = require('../src/errors/ApiError');
const errorHandler = require('../src/middleware/errorHandler');

describe('Phase 08 public form security primitives', () => {
  const now = 1_800_000_000_000;

  test('accepts a normal human submission', () => {
    expect(() => assertHumanSubmission({ website: '', startedAt: String(now - 5000) }, now)).not.toThrow();
  });

  test('rejects honeypot, missing timing, instant and replayed submissions', () => {
    expect(() => assertHumanSubmission({ website: 'spam.example', startedAt: String(now - 5000) }, now)).toThrow(/rejected/i);
    expect(() => assertHumanSubmission({ website: '', startedAt: '' }, now)).toThrow(/rejected/i);
    expect(() => assertHumanSubmission({ website: '', startedAt: String(now - 100) }, now)).toThrow(/too quickly/i);
    expect(() => assertHumanSubmission({ website: '', startedAt: String(now - 25 * 60 * 60 * 1000) }, now)).toThrow(/expired/i);
    expect(MIN_FILL_MS).toBeGreaterThan(0);
  });

  test('form rate limiter returns 429 independently of the general limiter', async () => {
    const app = express();
    app.use(createFormRateLimiter({ windowMs: 60_000, limit: 2 }));
    app.post('/submit', (req, res) => res.json({ ok: true }));
    app.use((req, res, next) => next(ApiError.notFound('nope')));
    app.use(errorHandler);

    expect((await request(app).post('/submit')).status).toBe(200);
    expect((await request(app).post('/submit')).status).toBe(200);
    const blocked = await request(app).post('/submit');
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.message).toMatch(/form submissions/i);
  });
});
