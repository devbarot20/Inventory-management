'use strict';

const env = require('../config/env');
const { ContactEnquiry } = require('../models');
const mailer = require('./mailer');

function requestMeta(req = {}) {
  return {
    ipAddress: String(req.ip || '').slice(0, 120),
    userAgent: String(req.headers?.['user-agent'] || '').slice(0, 500),
  };
}

/** Mark notification outcome without ever failing a stored enquiry. */
async function recordNotificationStatus(id, status) {
  try {
    await ContactEnquiry.updateOne({ _id: id }, { $set: { notificationStatus: status } });
  } catch {
    if (!env.isTest) console.error('[notification] could not record enquiry status');
  }
}

/**
 * Persistence is authoritative: the enquiry is saved before any email is
 * attempted and a delivery failure never rolls the record back.
 */
async function submitContactEnquiry(data, req) {
  const enquiry = await ContactEnquiry.create({
    name: data.name,
    email: data.email.trim().toLowerCase(),
    subject: data.subject || '',
    message: data.message,
    ...requestMeta(req),
  });

  const notification = await mailer.sendNotification({
    subject: `New ForecastIQ contact enquiry from ${enquiry.name}`,
    text: [
      `Name: ${enquiry.name}`,
      `Email: ${enquiry.email}`,
      `Subject: ${enquiry.subject || '(none)'}`,
      '',
      enquiry.message,
      '',
      `Review in the admin inbox: ${env.appUrl}/admin/content/enquiries`,
    ].join('\n'),
  });

  if (notification.configured) {
    await recordNotificationStatus(enquiry._id, notification.ok ? 'sent' : 'failed');
  }

  // Deliberately minimal: no id, status, IP, user agent or internal notes.
  return { ok: true, message: 'Thanks — your message has been received.' };
}

module.exports = { submitContactEnquiry, requestMeta };
