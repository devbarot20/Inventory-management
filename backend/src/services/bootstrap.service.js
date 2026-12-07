'use strict';

const { User } = require('../models');

const MIN_PASSWORD_LENGTH = 12;

function readBootstrapAdmin() {
  const name = (process.env.ADMIN_NAME || '').trim();
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  const confirm = (process.env.ADMIN_BOOTSTRAP_CONFIRM || '').trim().toLowerCase();

  if (!name && !email && !password && !confirm) return null;
  if (!name || !email || !password) {
    throw new Error('ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD must all be set for admin bootstrap.');
  }
  if (confirm !== email) {
    throw new Error('ADMIN_BOOTSTRAP_CONFIRM must match ADMIN_EMAIL exactly.');
  }
  if (password.length < MIN_PASSWORD_LENGTH || password.length > 128) {
    throw new Error(`ADMIN_PASSWORD must be between ${MIN_PASSWORD_LENGTH} and 128 characters.`);
  }

  return { name, email, password };
}

/**
 * Optional, explicit first-admin bootstrap.
 * No default credentials are created. This only provisions when secure env vars are present.
 * It never overwrites or reactivates an existing account.
 */
async function ensureFixedAdmins() {
  const adminData = readBootstrapAdmin();
  if (!adminData) return;

  const existing = await User.findOne({ email: adminData.email }).select('_id');
  if (existing) {
    console.log(`[Bootstrap] Admin bootstrap skipped; account already exists: ${adminData.email}`);
    return;
  }

  await User.create({
    ...adminData,
    role: 'admin',
    plan: 'scale',
    emailVerificationRequired: true,
    emailVerifiedAt: new Date(),
  });
  console.log(`[Bootstrap] Created initial admin account: ${adminData.email}`);
}

module.exports = {
  ensureFixedAdmins,
};
