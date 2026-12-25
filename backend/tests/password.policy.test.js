'use strict';

const request = require('supertest');
const createApp = require('../src/app');
const { User } = require('../src/models');
const mailer = require('../src/services/mailer');
const { startTestDB, clearTestDB, stopTestDB } = require('./helpers/db');

beforeAll(startTestDB);
afterEach(clearTestDB);
afterAll(stopTestDB);

describe('Eight character minimum password policy', () => {
  let app;
  let sentResetUrl;

  beforeAll(() => {
    app = createApp();
  });

  beforeEach(() => {
    sentResetUrl = null;
    jest.spyOn(mailer, 'sendPasswordReset').mockImplementation(async (to, name, url) => {
      sentResetUrl = url;
    });
  });

  afterEach(() => jest.restoreAllMocks());

  it('rejects short passwords on registration and accepts an eight character password', async () => {
    const short = await request(app).post('/api/auth/register').send({
      name: 'Short User',
      email: 'short@example.com',
      password: '1234567',
    });
    expect(short.status).toBe(400);
    expect(short.body.error.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          field: 'password',
          message: 'Password must be at least 8 characters long',
        }),
      ]),
    );
    expect(await User.findOne({ email: 'short@example.com' })).toBeNull();

    const ok = await request(app).post('/api/auth/register').send({
      name: 'Eight User',
      email: 'eight@example.com',
      password: '12345678',
    });
    expect(ok.status).toBe(201);
  });

  it('rejects short new passwords on change-password without modifying the account', async () => {
    const signup = await request(app).post('/api/auth/register').send({
      name: 'Change User',
      email: 'change@example.com',
      password: 'password123',
    });
    expect(signup.status).toBe(201);

    const short = await request(app)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${signup.body.token}`)
      .send({ currentPassword: 'password123', newPassword: '1234567' });
    expect(short.status).toBe(400);
    expect(short.body.error.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          field: 'newPassword',
          message: 'New password must be at least 8 characters long',
        }),
      ]),
    );

    const user = await User.findById(signup.body.user.id).select('+password +authVersion');
    expect(await user.comparePassword('password123')).toBe(true);
    expect(user.authVersion || 0).toBe(0);
    expect(
      (await request(app).get('/api/auth/me').set('Authorization', `Bearer ${signup.body.token}`))
        .status,
    ).toBe(200);
  });

  it('rejects short passwords on reset-password without consuming the reset link', async () => {
    const signup = await request(app).post('/api/auth/register').send({
      name: 'Reset Policy User',
      email: 'resetpolicy@example.com',
      password: 'password123',
    });
    expect(signup.status).toBe(201);

    await request(app).post('/api/auth/forgot-password').send({ email: 'resetpolicy@example.com' });
    expect(sentResetUrl).toBeTruthy();
    const token = new URL(sentResetUrl).searchParams.get('token');

    const short = await request(app)
      .post('/api/auth/reset-password')
      .send({ token, password: '1234567' });
    expect(short.status).toBe(400);
    expect(short.body.error.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          field: 'password',
          message: 'Password must be at least 8 characters long',
        }),
      ]),
    );

    const user = await User.findById(signup.body.user.id).select('+password +authVersion');
    expect(await user.comparePassword('password123')).toBe(true);
    expect(user.authVersion || 0).toBe(0);

    const ok = await request(app)
      .post('/api/auth/reset-password')
      .send({ token, password: '12345678' });
    expect(ok.status).toBe(200);
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'resetpolicy@example.com', password: '12345678' });
    expect(login.status).toBe(200);
  });

  it('still allows existing users with legacy short passwords to sign in', async () => {
    await User.create({
      name: 'Legacy User',
      email: 'legacy@example.com',
      password: 'short',
    });

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'legacy@example.com', password: 'short' });
    expect(login.status).toBe(200);
    expect(login.body.token).toBeDefined();
    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${login.body.token}`);
    expect(me.status).toBe(200);
  });
});
