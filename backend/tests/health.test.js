'use strict';

const request = require('supertest');
const mongoose = require('mongoose');

const createApp = require('../src/app');

describe('GET /api/health', () => {
  const app = createApp();
  let originalReadyState;

  beforeEach(() => {
    originalReadyState = mongoose.connection.readyState;
  });

  afterEach(() => {
    Object.defineProperty(mongoose.connection, 'readyState', {
      value: originalReadyState,
      configurable: true,
      writable: true,
    });
    jest.restoreAllMocks();
  });

  it('returns 200 only when MongoDB is connected', async () => {
    Object.defineProperty(mongoose.connection, 'readyState', {
      value: 1,
      configurable: true,
      writable: true,
    });

    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      status: 'ok',
      service: 'inventory-forecaster-api',
      database: 'connected',
    });
    expect(res.body).toHaveProperty('environment');
    expect(res.body).toHaveProperty('uptimeSeconds');
    expect(res.body).toHaveProperty('timestamp');
  });

  it('returns 503 when MongoDB is disconnected', async () => {
    Object.defineProperty(mongoose.connection, 'readyState', {
      value: 0,
      configurable: true,
      writable: true,
    });

    const res = await request(app).get('/api/health');

    expect(res.status).toBe(503);
    expect(res.body.status).toBe('unavailable');
    expect(res.body.database).toBe('disconnected');
  });

  it('returns 503 when MongoDB is connecting', async () => {
    Object.defineProperty(mongoose.connection, 'readyState', {
      value: 2,
      configurable: true,
      writable: true,
    });

    const res = await request(app).get('/api/health');

    expect(res.status).toBe(503);
    expect(res.body.status).toBe('unavailable');
    expect(res.body.database).toBe('connecting');
  });

  it('returns 503 when MongoDB state is unavailable/unknown', async () => {
    Object.defineProperty(mongoose.connection, 'readyState', {
      value: 99,
      configurable: true,
      writable: true,
    });

    const res = await request(app).get('/api/health');

    expect(res.status).toBe(503);
    expect(res.body.status).toBe('unavailable');
    expect(res.body.database).toBe('unknown');
  });

  it('does not expose secrets, connection strings, or stack traces', async () => {
    Object.defineProperty(mongoose.connection, 'readyState', {
      value: 0,
      configurable: true,
      writable: true,
    });

    const res = await request(app).get('/api/health');
    const body = JSON.stringify(res.body);

    expect(body).not.toMatch(/mongodb(\+srv)?:\/\//i);
    expect(body).not.toMatch(/JWT_SECRET|RESEND_API_KEY|STRIPE_SECRET|CLOUDINARY/i);
    expect(body).not.toMatch(/stack|at\s+\w+/i);
    expect(res.body).not.toHaveProperty('uri');
    expect(res.body).not.toHaveProperty('error');
  });

  it('does not perform database commands during health checks', async () => {
    Object.defineProperty(mongoose.connection, 'readyState', {
      value: 1,
      configurable: true,
      writable: true,
    });
    const originalDb = mongoose.connection.db;
    const command = jest.fn();
    mongoose.connection.db = { command, admin: jest.fn() };

    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(command).not.toHaveBeenCalled();
    mongoose.connection.db = originalDb;
  });

  it('returns 404 JSON for unknown routes', async () => {
    const res = await request(app).get('/api/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body.error.message).toMatch(/Route not found/);
  });
});
