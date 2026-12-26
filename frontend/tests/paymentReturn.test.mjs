import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCheckoutReturnUrls,
  parsePaymentReturn,
  resolvePaymentNotice,
} from '../src/lib/paymentReturn.mjs';

test('manually entered payment=success only requests verification and never confirms payment', () => {
  const parsed = parsePaymentReturn('?payment=success&plan=growth');
  assert.equal(parsed.shouldVerify, true);
  assert.equal(parsed.sessionId, null);
  assert.equal(parsed.notice, null);

  const notice = resolvePaymentNotice({
    verified: false,
    paymentConnected: false,
    message: 'Payment verification is unavailable because payments are not connected yet.',
  });
  assert.equal(notice.tone, 'neutral');
  assert.equal(notice.title, 'Payment not verified');
  assert.match(notice.text, /not connected yet/i);
  assert.doesNotMatch(`${notice.title} ${notice.text}`, /completed|upgraded/i);
});

test('missing payment verification yields a neutral notice', () => {
  const notice = resolvePaymentNotice(null);
  assert.equal(notice.tone, 'neutral');
  assert.match(notice.text, /could not be verified/i);
  assert.equal(resolvePaymentNotice({ verified: false }).tone, 'neutral');
});

test('failed or canceled payment does not attempt success verification', () => {
  for (const value of ['failed', 'canceled', 'cancelled']) {
    const parsed = parsePaymentReturn(`?payment=${value}&plan=scale`);
    assert.equal(parsed.shouldVerify, false);
    assert.equal(parsed.notice.tone, 'neutral');
    assert.match(parsed.notice.text, /not completed|plan has not changed/i);
    assert.doesNotMatch(`${parsed.notice.title} ${parsed.notice.text}`, /success|upgraded/i);
  }
});

test('a properly verified payment result produces a success notice', () => {
  const notice = resolvePaymentNotice({
    verified: true,
    plan: 'growth',
    message: 'Payment verified. Your subscription plan is active.',
  });
  assert.equal(notice.tone, 'success');
  assert.equal(notice.title, 'Payment verified');
  assert.match(notice.text, /payment verified/i);
});

test('checkout return URLs carry a session ID rather than a success flag', () => {
  const urls = buildCheckoutReturnUrls('http://localhost:3000', 'growth');
  assert.equal(urls.successUrl, 'http://localhost:3000/settings?session_id={CHECKOUT_SESSION_ID}');
  assert.doesNotMatch(urls.successUrl, /payment=success/);
  assert.equal(urls.cancelUrl, 'http://localhost:3000/settings?payment=canceled&plan=growth');

  const pricingUrls = buildCheckoutReturnUrls('http://localhost:3000', 'scale', '/pricing');
  assert.equal(pricingUrls.cancelUrl, 'http://localhost:3000/pricing?payment=canceled&plan=scale');
});

test('malformed session IDs are not passed to billing verification', () => {
  const parsed = parsePaymentReturn('?payment=success&session_id=not-a-stripe-session');
  assert.equal(parsed.shouldVerify, true);
  assert.equal(parsed.sessionId, null);

  const valid = parsePaymentReturn('?session_id=cs_test_ABC123');
  assert.equal(valid.shouldVerify, true);
  assert.equal(valid.sessionId, 'cs_test_ABC123');
});
