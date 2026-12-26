'use strict';

const path = require('path');
const { execFileSync } = require('child_process');

const backendRoot = path.resolve(__dirname, '..');

function loadEnvInChild(overrides = {}) {
  const env = {
    PATH: process.env.PATH,
    NODE_ENV: 'production',
    MONGODB_URI: 'mongodb://127.0.0.1:27017/inventory_forecaster',
    JWT_SECRET: 'production-test-secret-at-least-32-chars',
    CORS_ORIGIN: 'https://www.httpsinventorymanagement.cv',
    ...overrides,
  };
  // Remove inherited app variables so each case is deterministic.
  for (const key of ['APP_URL', 'FRONTEND_URL', 'EMAIL_VERIFICATION', 'RESEND_API_KEY']) {
    delete env[key];
  }
  for (const [key, value] of Object.entries(overrides)) {
    if (value === undefined) delete env[key];
    else env[key] = value;
  }

  const script = `
    const env = require(${JSON.stringify(path.join(backendRoot, 'src/config/env.js'))});
    process.stdout.write(JSON.stringify({ appUrl: env.appUrl, corsOrigin: env.corsOrigin, processAppUrl: process.env.APP_URL }));
  `;

  try {
    const stdout = execFileSync(process.execPath, ['-e', script], {
      cwd: backendRoot,
      env,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return { ok: true, value: JSON.parse(stdout) };
  } catch (err) {
    return { ok: false, message: String(err.stderr || err.message) };
  }
}

describe('Production environment validation and APP_URL fallback', () => {
  test('derives APP_URL from CORS_ORIGIN with leading empty entries and trailing slashes', () => {
    const result = loadEnvInChild({
      CORS_ORIGIN: ' , https://www.httpsinventorymanagement.cv/ , ',
    });
    expect(result.ok).toBe(true);
    expect(result.value.appUrl).toBe('https://www.httpsinventorymanagement.cv');
    expect(result.value.processAppUrl).toBe('https://www.httpsinventorymanagement.cv');
  });

  test('uses the first explicit APP_URL entry and normalizes trailing slashes', () => {
    const result = loadEnvInChild({
      CORS_ORIGIN: 'https://www.httpsinventorymanagement.cv',
      APP_URL: 'https://primary.example.com/,https://secondary.example.com',
    });
    expect(result.ok).toBe(true);
    expect(result.value.appUrl).toBe('https://primary.example.com');
    expect(result.value.processAppUrl).toBe('https://primary.example.com');
  });

  test('falls back to the first valid CORS origin when APP_URL is blank', () => {
    const result = loadEnvInChild({
      CORS_ORIGIN: 'https://one.example.com, https://two.example.com',
      APP_URL: ' , ',
    });
    expect(result.ok).toBe(true);
    expect(result.value.appUrl).toBe('https://one.example.com');
    expect(result.value.processAppUrl).toBe('https://one.example.com');
  });

  test('rejects wildcard CORS_ORIGIN, missing MONGODB_URI, and short JWT_SECRET', () => {
    expect(loadEnvInChild({ CORS_ORIGIN: 'https://ok.example.com, *' }).message).toMatch(
      /CORS_ORIGIN must list/,
    );
    expect(loadEnvInChild({ MONGODB_URI: undefined }).message).toMatch(
      /MONGODB_URI must be set/,
    );
    expect(loadEnvInChild({ JWT_SECRET: 'short' }).message).toMatch(
      /JWT_SECRET must be set/,
    );
  });
});
