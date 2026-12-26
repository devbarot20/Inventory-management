/**
 * Payment-return helpers.
 * A query string never proves that a payment succeeded; only a verified
 * server-side billing result may produce a payment-success confirmation.
 */

const CHECKOUT_SESSION_ID = 'cs_[A-Za-z0-9_]+';

export function buildCheckoutReturnUrls(origin, planKey, cancelPath = '/settings') {
  const base = String(origin || '').replace(/\/+$/, '');
  return {
    successUrl: `${base}/settings?session_id={CHECKOUT_SESSION_ID}`,
    cancelUrl: `${base}${cancelPath}?payment=canceled&plan=${encodeURIComponent(planKey || '')}`,
  };
}

export function parsePaymentReturn(search = '') {
  const params = new URLSearchParams(search);
  const payment = params.get('payment');
  const rawSessionId = params.get('session_id');
  const sessionId = rawSessionId && new RegExp(`^${CHECKOUT_SESSION_ID}$`).test(rawSessionId)
    ? rawSessionId
    : null;

  if (payment === 'failed' || payment === 'canceled' || payment === 'cancelled') {
    return {
      shouldVerify: false,
      sessionId: null,
      notice: {
        tone: 'neutral',
        title: 'Payment not completed',
        text: 'Payment was not completed. Your plan has not changed.',
      },
    };
  }

  // payment=success or an unverified query parameter alone only triggers a
  // server-side verification attempt; it never activates a plan or shows success.
  if (payment === 'success' || rawSessionId) {
    return {
      shouldVerify: true,
      sessionId,
      notice: null,
    };
  }

  return { shouldVerify: false, sessionId: null, notice: null };
}

export function resolvePaymentNotice(result) {
  if (result && result.verified === true) {
    return {
      tone: 'success',
      title: 'Payment verified',
      text: result.message || 'Payment verified. Your subscription plan is active.',
    };
  }

  return {
    tone: 'neutral',
    title: 'Payment not verified',
    text:
      (result && result.message) ||
      'Payment status could not be verified. Your plan has not changed.',
  };
}
