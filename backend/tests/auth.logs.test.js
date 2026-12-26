'use strict';

const request = require('supertest');
const createApp = require('../src/app');
const { User } = require('../src/models');
const env = require('../src/config/env');
const mailer = require('../src/services/mailer');
const authService = require('../src/services/auth.service');
const { startTestDB, clearTestDB, stopTestDB } = require('./helpers/db');

beforeAll(startTestDB);
afterEach(clearTestDB);
afterAll(stopTestDB);

describe('Authentication email log safety', () => {
  const originalIsTest = env.isTest;
  const originalResendApiKey = env.resendApiKey;
  let app;
  let logSpy;
  let errorSpy;

  beforeAll(() => {
    app = createApp();
  });

  beforeEach(() => {
    // Exercise the dev log paths that previously printed full auth email bodies.
    env.isTest = false;
    env.resendApiKey = '';
    logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    env.isTest = originalIsTest;
    env.resendApiKey = originalResendApiKey;
    logSpy.mockRestore();
    errorSpy.mockRestore();
    jest.restoreAllMocks();
  });

  const loggedOutput = () =>
    [...logSpy.mock.calls, ...errorSpy.mock.calls].map((args) => args.join(' ')).join('\n');

  it('never logs reset tokens, reset URLs or email bodies when Resend is unconfigured', async () => {
    const user = await User.create({
      name: 'Log Safe',
      email: 'logsafe@example.com',
      password: 'password123',
    });
    const sendResetSpy = jest.spyOn(mailer, 'sendPasswordReset');

    const res = await request(app).post('/api/auth/forgot-password').send({ email: user.email });
    expect(res.status).toBe(200);
    expect(sendResetSpy).toHaveBeenCalledTimes(1);

    const resetUrl = sendResetSpy.mock.calls[0][2];
    const token = new URL(resetUrl).searchParams.get('token');
    expect(token).toHaveLength(64);

    const output = loggedOutput();
    expect(output).not.toContain(token);
    expect(output).not.toContain('/reset-password?token=');
    expect(output).not.toContain('We received a request to reset your password');
    expect(output).not.toContain(user.email);
    expect(logSpy).toHaveBeenCalledWith(
      '[mail:dev] email delivery skipped: RESEND_API_KEY is not configured',
    );

    // Best-effort delivery is preserved: only the token hash is stored.
    const saved = await User.findById(user.id).select('+resetTokenHash');
    expect(saved.resetTokenHash).toBeTruthy();
    expect(saved.resetTokenHash).not.toBe(token);
  });

  it('never logs verification tokens, verification URLs or email bodies when Resend is unconfigured', async () => {
    const user = await User.create({
      name: 'Verify Safe',
      email: 'verifysafe@example.com',
      password: 'password123',
      emailVerificationRequired: true,
    });
    const sendVerifySpy = jest.spyOn(mailer, 'sendVerification');

    const result = await authService.resendVerification(user);
    expect(result).toEqual({ alreadyVerified: false, delivered: false });
    expect(sendVerifySpy).toHaveBeenCalledTimes(1);

    const verifyUrl = sendVerifySpy.mock.calls[0][2];
    const token = new URL(verifyUrl).searchParams.get('token');
    expect(token).toHaveLength(64);

    const output = loggedOutput();
    expect(output).not.toContain(token);
    expect(output).not.toContain('/verify-email?token=');
    expect(output).not.toContain('Confirm your email address to unlock your workspace');
    expect(output).not.toContain(user.email);

    const saved = await User.findById(user.id).select('+verifyTokenHash');
    expect(saved.verifyTokenHash).toBeTruthy();
    expect(saved.verifyTokenHash).not.toBe(token);
  });

  it('withholds provider error details from auth email failure logs', async () => {
    const user = await User.create({
      name: 'Error Safe',
      email: 'errorsafe@example.com',
      password: 'password123',
      emailVerificationRequired: true,
    });
    const sensitiveMessage = 'provider rejected /reset-password?token=abc123def456';
    jest.spyOn(mailer, 'sendVerification').mockRejectedValue(new Error(sensitiveMessage));
    jest.spyOn(mailer, 'sendPasswordReset').mockRejectedValue(new Error(sensitiveMessage));

    await expect(authService.resendVerification(user)).resolves.toEqual({ alreadyVerified: false, delivered: false });
    await expect(authService.requestPasswordReset(user.email)).resolves.toEqual({ delivered: false });

    const output = loggedOutput();
    expect(output).not.toContain(sensitiveMessage);
    expect(output).not.toContain('provider rejected');
    expect(errorSpy).toHaveBeenCalledWith(
      '[mail:auth] verification email delivery failed (details withheld)',
    );
    expect(errorSpy).toHaveBeenCalledWith(
      '[mail:auth] password reset email delivery failed (details withheld)',
    );
  });

  it('does not lock new registration when auto-enabled verification email cannot be delivered', async () => {
    const originalKey = env.resendApiKey;
    const originalVerify = env.emailVerificationEnabled;
    const originalEnv = process.env.EMAIL_VERIFICATION;
    env.resendApiKey = 'test-key';
    env.emailVerificationEnabled = true;
    delete process.env.EMAIL_VERIFICATION;

    jest.spyOn(mailer, 'sendVerification').mockResolvedValue({ delivered: false });

    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'No Lockout', email: 'nolockout@example.com', password: 'password123' });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();

    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${res.body.token}`);
    expect(me.status).toBe(200);
    // Verification should not be required when delivery failed under auto-enabled mode.
    expect(me.body.user.emailVerificationRequired).not.toBe(true);
    expect(me.body.user.emailVerified).toBe(true);

    env.resendApiKey = originalKey;
    env.emailVerificationEnabled = originalVerify;
    if (originalEnv === undefined) delete process.env.EMAIL_VERIFICATION;
    else process.env.EMAIL_VERIFICATION = originalEnv;
  });
});
