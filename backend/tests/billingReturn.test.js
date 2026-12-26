'use strict';

describe('Stripe checkout return verification', () => {
  const originalKey = process.env.STRIPE_SECRET_KEY;
  let retrieve;
  let service;

  beforeEach(() => {
    retrieve = jest.fn();
    process.env.STRIPE_SECRET_KEY = 'sk_test_dummy_not_a_real_key';
    jest.isolateModules(() => {
      jest.doMock('stripe', () =>
        jest.fn().mockImplementation(() => ({
          checkout: { sessions: { retrieve } },
        })),
      );
      service = require('../src/services/billing.service');
    });
  });

  afterEach(() => {
    jest.dontMock('stripe');
    jest.resetModules();
    if (originalKey === undefined) delete process.env.STRIPE_SECRET_KEY;
    else process.env.STRIPE_SECRET_KEY = originalKey;
  });

  function makeUser() {
    return {
      _id: 'user123',
      plan: 'starter',
      save: jest.fn().mockResolvedValue(),
    };
  }

  test('verifies a paid session owned by the user and activates its plan', async () => {
    retrieve.mockResolvedValue({
      mode: 'subscription',
      payment_status: 'paid',
      customer: 'cus_test_123',
      subscription: 'sub_test_123',
      metadata: { userId: 'user123', planKey: 'growth' },
    });
    const user = makeUser();

    const result = await service.verifyPaymentReturn({ user, sessionId: 'cs_test_ABC123' });

    expect(retrieve).toHaveBeenCalledWith('cs_test_ABC123');
    expect(result.verified).toBe(true);
    expect(result.plan).toBe('growth');
    expect(user.plan).toBe('growth');
    expect(user.save).toHaveBeenCalledTimes(1);
  });

  test('does not activate a plan for an unpaid session', async () => {
    retrieve.mockResolvedValue({
      mode: 'subscription',
      payment_status: 'unpaid',
      metadata: { userId: 'user123', planKey: 'scale' },
    });
    const user = makeUser();

    const result = await service.verifyPaymentReturn({ user, sessionId: 'cs_test_ABC123' });

    expect(result.verified).toBe(false);
    expect(user.plan).toBe('starter');
    expect(user.save).not.toHaveBeenCalled();
  });

  test('does not activate a plan when session metadata belongs to another user', async () => {
    retrieve.mockResolvedValue({
      mode: 'subscription',
      payment_status: 'paid',
      metadata: { userId: 'someone_else', planKey: 'scale' },
    });
    const user = makeUser();

    const result = await service.verifyPaymentReturn({ user, sessionId: 'cs_test_ABC123' });

    expect(result.verified).toBe(false);
    expect(user.plan).toBe('starter');
  });

  test('does not leak provider errors or activate a plan when retrieval fails', async () => {
    retrieve.mockRejectedValue(new Error('stripe_secret_key_exposed_in_message'));
    const user = makeUser();

    const result = await service.verifyPaymentReturn({ user, sessionId: 'cs_test_ABC123' });

    expect(result.verified).toBe(false);
    expect(JSON.stringify(result)).not.toContain('stripe_secret_key_exposed_in_message');
    expect(user.plan).toBe('starter');
  });

  test('rejects malformed session IDs without contacting the provider', async () => {
    const user = makeUser();

    const result = await service.verifyPaymentReturn({ user, sessionId: 'invalid-session' });

    expect(result.verified).toBe(false);
    expect(retrieve).not.toHaveBeenCalled();
    expect(user.plan).toBe('starter');
  });
});
