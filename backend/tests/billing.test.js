'use strict';

const request = require('supertest');
const createApp = require('../src/app');
const { User } = require('../src/models');
const { startTestDB, clearTestDB, stopTestDB } = require('./helpers/db');

beforeAll(startTestDB);
afterEach(clearTestDB);
afterAll(stopTestDB);

describe('Stripe Billing & Subscription API', () => {
  let app;
  let token;
  let user;

  beforeAll(() => {
    app = createApp();
  });

  beforeEach(async () => {
    const userRes = await request(app).post('/api/auth/register').send({
      name: 'Paying Customer',
      email: 'customer@shop.com',
      password: 'password123',
    });
    token = userRes.body.token;
    user = userRes.body.user;
  });

  describe('POST /api/billing/create-checkout-session', () => {
    it('simulates a Growth plan upgrade in non-production when Stripe is not configured', async () => {
      const res = await request(app)
        .post('/api/billing/create-checkout-session')
        .set('Authorization', `Bearer ${token}`)
        .send({ planKey: 'growth' });

      expect(res.status).toBe(200);
      expect(res.body.simulated).toBe(true);
      expect(res.body.paymentConnected).toBe(false);
      expect(res.body.url).toContain('mode=dev-simulated');
      expect(res.body.url).not.toContain('payment=success');
      expect(res.body.message).toMatch(/development mode/i);
      expect(res.body.message).toMatch(/without payment/i);

      const updatedUser = await User.findById(user.id);
      expect(updatedUser.plan).toBe('growth');
    });

    it('simulates a Scale plan upgrade in non-production when Stripe is not configured', async () => {
      const res = await request(app)
        .post('/api/billing/create-checkout-session')
        .set('Authorization', `Bearer ${token}`)
        .send({ planKey: 'scale' });

      expect(res.status).toBe(200);
      expect(res.body.simulated).toBe(true);
      expect(res.body.paymentConnected).toBe(false);
      expect(res.body.url).toContain('mode=dev-simulated');

      const updatedUser = await User.findById(user.id);
      expect(updatedUser.plan).toBe('scale');
    });

    it('does not simulate paid upgrades in production when Stripe is not configured', async () => {
      const env = require('../src/config/env');
      const original = env.isProduction;
      env.isProduction = true;
      try {
        const res = await request(app)
          .post('/api/billing/create-checkout-session')
          .set('Authorization', `Bearer ${token}`)
          .send({ planKey: 'growth' });
        expect(res.status).toBe(400);
        expect(res.body.error.message).toMatch(/billing provider is not configured/i);
        const unchanged = await User.findById(user.id);
        expect(unchanged.plan).toBe('starter');
      } finally {
        env.isProduction = original;
      }
    });

    it('downgrades to starter plan directly without checkout redirect', async () => {
      // First upgrade to Growth
      await request(app)
        .post('/api/billing/create-checkout-session')
        .set('Authorization', `Bearer ${token}`)
        .send({ planKey: 'growth' });

      // Then downgrade to Starter
      const res = await request(app)
        .post('/api/billing/create-checkout-session')
        .set('Authorization', `Bearer ${token}`)
        .send({ planKey: 'starter' });

      expect(res.status).toBe(200);
      expect(res.body.plan).toBe('starter');

      const updatedUser = await User.findById(user.id);
      expect(updatedUser.plan).toBe('starter');
    });

    it('rejects an invalid plan key with 400 Bad Request', async () => {
      const res = await request(app)
        .post('/api/billing/create-checkout-session')
        .set('Authorization', `Bearer ${token}`)
        .send({ planKey: 'enterprise-diamond' });

      expect(res.status).toBe(400);
    });
  });

  describe('POST /api/billing/create-portal-session', () => {
    it('creates a billing customer portal session', async () => {
      const res = await request(app)
        .post('/api/billing/create-portal-session')
        .set('Authorization', `Bearer ${token}`)
        .send({ returnUrl: 'http://localhost:3000/settings' });

      expect(res.status).toBe(200);
      expect(res.body.url).toBeDefined();
    });
  });

  describe('POST /api/billing/webhook', () => {
    it('rejects unverified webhook events when Stripe billing is not configured and does not mutate plan', async () => {
      const webhookPayload = {
        type: 'checkout.session.completed',
        data: {
          object: {
            metadata: { userId: user.id, planKey: 'scale' },
            customer: 'cus_test_mock_456',
            subscription: 'sub_test_mock_789',
          },
        },
      };

      const res = await request(app).post('/api/billing/webhook').send(webhookPayload);

      expect(res.status).toBe(400);
      expect(res.body.error.message).toMatch(/not configured|cannot be verified/i);
      const unchanged = await User.findById(user.id);
      expect(unchanged.plan).toBe('starter');
      expect(unchanged.stripeCustomerId).toBeUndefined();
      expect(unchanged.stripeSubscriptionId).toBeUndefined();
    });

    it('rejects unverified cancellation webhooks when Stripe billing is not configured', async () => {
      await User.findByIdAndUpdate(user.id, {
        plan: 'scale',
        stripeSubscriptionId: 'sub_active_to_cancel',
      });

      const cancelPayload = {
        type: 'customer.subscription.deleted',
        data: { object: { id: 'sub_active_to_cancel' } },
      };

      const res = await request(app).post('/api/billing/webhook').send(cancelPayload);

      expect(res.status).toBe(400);
      expect(res.body.error.message).toMatch(/not configured|cannot be verified/i);
      const unchanged = await User.findById(user.id);
      expect(unchanged.plan).toBe('scale');
      expect(unchanged.stripeSubscriptionId).toBe('sub_active_to_cancel');
    });
  });

  describe('GET /api/billing/payment-status', () => {
    it('does not verify a manually entered payment=success URL when billing is not connected', async () => {
      const res = await request(app)
        .get('/api/billing/payment-status?payment=success&plan=scale')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.verified).toBe(false);
      expect(res.body.paymentConnected).toBe(false);
      expect(res.body.message).toMatch(/not connected yet/i);
      expect(res.body.message).not.toMatch(/upgraded|completed/i);
      const unchanged = await User.findById(user.id);
      expect(unchanged.plan).toBe('starter');
    });

    it('does not verify an unverified session_id when billing is not connected', async () => {
      const res = await request(app)
        .get('/api/billing/payment-status?payment=success&session_id=cs_test_ABC123')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.verified).toBe(false);
      expect(res.body.paymentConnected).toBe(false);
      const unchanged = await User.findById(user.id);
      expect(unchanged.plan).toBe('starter');
      expect(unchanged.stripeSubscriptionId).toBeUndefined();
    });

    it('requires authentication for payment status verification', async () => {
      const res = await request(app).get('/api/billing/payment-status?payment=success');
      expect(res.status).toBe(401);
    });
  });
});
