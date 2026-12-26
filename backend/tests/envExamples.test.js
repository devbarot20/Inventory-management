'use strict';

const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '../..');
const backendExample = fs.readFileSync(path.join(root, 'backend/.env.example'), 'utf8');
const frontendExample = fs.readFileSync(path.join(root, 'frontend/.env.example'), 'utf8');
const compose = fs.readFileSync(path.join(root, 'docker-compose.production.yml'), 'utf8');

function documentedVars(text) {
  return new Set(
    [...text.matchAll(/^([A-Z][A-Z0-9_]*)=/gm)].map((match) => match[1]),
  );
}

describe('Environment example completeness and secret scoping', () => {
  test('backend example documents every server-side variable used by the code', () => {
    const vars = documentedVars(backendExample);
    for (const name of [
      'NODE_ENV',
      'PORT',
      'CORS_ORIGIN',
      'MONGODB_URI',
      'JWT_SECRET',
      'JWT_EXPIRES_IN',
      'APP_URL',
      'RESEND_API_KEY',
      'MAIL_FROM',
      'EMAIL_VERIFICATION',
      'CLOUDINARY_CLOUD_NAME',
      'CLOUDINARY_API_KEY',
      'CLOUDINARY_API_SECRET',
      'STRIPE_SECRET_KEY',
      'STRIPE_WEBHOOK_SECRET',
      'FRONTEND_URL',
      'CMS_REVALIDATE_SECRET',
      'ADMIN_NAME',
      'ADMIN_EMAIL',
      'ADMIN_PASSWORD',
      'ADMIN_BOOTSTRAP_CONFIRM',
      'WINDOW_HOURS',
    ]) {
      expect(vars.has(name)).toBe(true);
    }
    expect(backendExample).toMatch(/Backend-only/);
    expect(backendExample).toMatch(/Required in production/);
    expect([...vars].some((name) => name.startsWith('NEXT_PUBLIC_'))).toBe(false);
  });

  test('frontend example documents browser URL and server-only revalidation secret', () => {
    const vars = documentedVars(frontendExample);
    expect(vars.has('NEXT_PUBLIC_API_URL')).toBe(true);
    expect(vars.has('CMS_REVALIDATE_SECRET')).toBe(true);
    expect(frontendExample).toMatch(/server-only/i);
    expect(frontendExample).not.toMatch(/NEXT_PUBLIC_CMS/);
    expect(frontendExample).not.toMatch(/MONGODB_URI|JWT_SECRET|CLOUDINARY_|STRIPE_|RESEND_/);
  });

  test('production compose passes through optional Cloudinary and revalidation variables', () => {
    for (const name of [
      'CLOUDINARY_CLOUD_NAME',
      'CLOUDINARY_API_KEY',
      'CLOUDINARY_API_SECRET',
      'FRONTEND_URL',
      'CMS_REVALIDATE_SECRET',
    ]) {
      expect(compose).toContain(`${name}: "\${${name}:-}"`);
      expect(compose).not.toContain(`NEXT_PUBLIC_${name}`);
    }
    // Secret is a runtime environment variable for the frontend server, not a build arg.
    expect(compose).not.toMatch(/args:\s*\n\s*CMS_REVALIDATE_SECRET/);
  });
});
