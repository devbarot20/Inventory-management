'use strict';

const env = require('../config/env');

/**
 * Authorised notification recipient. This is a recipient only: it is not
 * assumed to be a verified Resend sender. The sender remains env.mailFrom.
 * No environment variable is added for this value.
 */
const NOTIFICATION_RECIPIENT = 'forecastiq.team@gmail.com';

/**
 * Sends a transactional email through Resend when RESEND_API_KEY is set.
 * Otherwise delivery is skipped with a fixed log marker: never log the recipient,
 * subject or body, which may contain password reset or verification tokens.
 */
async function sendMail({ to, subject, text }) {
  if (!env.resendApiKey) {
    if (!env.isTest) {
      console.log('[mail:dev] email delivery skipped: RESEND_API_KEY is not configured');
    }
    return { delivered: false };
  }

  let res;
  try {
    res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from: env.mailFrom, to: [to], subject, text }),
      // Bound provider latency so auth and form requests cannot hang indefinitely.
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    // Undici/network errors can echo request details; withhold them everywhere.
    throw new Error('Email provider is unavailable.');
  }
  if (!res.ok) {
    throw new Error(`Email provider responded with status ${res.status}`);
  }
  return { delivered: true };
}

/**
 * Notification wrapper for CMS form submissions. Delivery is best-effort:
 * callers persist first and never roll back a record when this fails.
 * Unlike sendMail(), a missing key produces no dev console log at all.
 */
async function sendNotification({ subject, text }) {
  if (!env.resendApiKey) {
    return { configured: false, ok: false };
  }

  try {
    const result = await sendMail({ to: NOTIFICATION_RECIPIENT, subject, text });
    return { configured: true, ok: Boolean(result.delivered) };
  } catch {
    // Never log the payload, provider error text, API key or any signed URL:
    // provider messages can echo credentials. Log a fixed marker only.
    if (!env.isTest) {
      console.error('[notification] delivery failed (details withheld)');
    }
    return { configured: true, ok: false };
  }
}

async function sendPasswordReset(to, name, resetUrl) {
  return sendMail({
    to,
    subject: 'Reset your ForecastIQ password',
    text:
      `Hi ${name},\n\nWe received a request to reset your password. ` +
      `Open this link within one hour to choose a new one:\n\n${resetUrl}\n\n` +
      'If you did not request this, you can ignore this email.',
  });
}

async function sendVerification(to, name, verifyUrl) {
  return sendMail({
    to,
    subject: 'Verify your ForecastIQ email',
    text:
      `Hi ${name},\n\nWelcome to ForecastIQ! Confirm your email address to unlock your workspace. ` +
      `The link is valid for 24 hours:\n\n${verifyUrl}\n\n` +
      'If you did not create this account, you can ignore this email.',
  });
}

async function sendStockoutAlert(to, name, saleName, highRiskItems) {
  const lines = highRiskItems
    .map(
      (f) =>
        `- ${f.sku}: ${f.unitsAvailable ?? 0} available vs ${f.expected} expected (high: ${f.high})`,
    )
    .join('\n');
  return sendMail({
    to,
    subject: `Stockout alert: ${highRiskItems.length} high-risk SKU(s) for ${saleName}`,
    text:
      `Hi ${name},\n\nYour forecast for "${saleName}" flagged ${highRiskItems.length} high-risk SKU(s):\n\n` +
      `${lines}\n\nReview your restock plan at ${env.appUrl}/dashboard`,
  });
}

module.exports = {
  NOTIFICATION_RECIPIENT,
  sendMail,
  sendNotification,
  sendPasswordReset,
  sendVerification,
  sendStockoutAlert,
};
