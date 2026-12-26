'use strict';

const mongoose = require('mongoose');
const env = require('../src/config/env');
const { redactMongoUri, attachConnectionHandlers } = require('../src/config/db');
const errorHandler = require('../src/middleware/errorHandler');
const { seed } = require('../scripts/seed');
const { main: runStockoutCheck } = require('../scripts/checkStockouts');

const URI_WITH_CREDENTIALS =
  'mongodb://db_admin:super_secret_password@cluster.example.net:27017/inventory_forecaster?authSource=admin';

async function captureConsole(fn) {
  const logs = [];
  const originalLog = console.log;
  const originalError = console.error;
  console.log = (...args) => logs.push(args.map(String).join(' '));
  console.error = (...args) => logs.push(args.map(String).join(' '));
  let error = null;
  try {
    await fn();
  } catch (err) {
    error = err;
  } finally {
    console.log = originalLog;
    console.error = originalError;
  }
  return { output: logs.join('\n'), error };
}

function assertNoSecrets(output) {
  expect(output).not.toContain(URI_WITH_CREDENTIALS);
  expect(output).not.toContain('super_secret_password');
  expect(output).not.toContain('db_admin');
}

describe('Operational script and log redaction', () => {
  let originalUri;
  let originalNodeEnv;

  beforeEach(() => {
    originalUri = env.mongodbUri;
    originalNodeEnv = process.env.NODE_ENV;
    env.mongodbUri = URI_WITH_CREDENTIALS;
    process.env.NODE_ENV = 'development';
  });

  afterEach(() => {
    jest.restoreAllMocks();
    env.mongodbUri = originalUri;
    process.env.NODE_ENV = originalNodeEnv;
  });

  test('redactMongoUri removes credentials from standard and SRV URIs', () => {
    expect(redactMongoUri(URI_WITH_CREDENTIALS)).toBe(
      'mongodb://<credentials>@cluster.example.net:27017/inventory_forecaster?authSource=admin',
    );
    expect(redactMongoUri('mongodb+srv://user:pw@cluster0.example.net/db')).toBe(
      'mongodb+srv://<credentials>@cluster0.example.net/db',
    );
    expect(redactMongoUri('')).toBe('');
  });

  test('seed script does not print the MongoDB URI or credentials', async () => {
    jest.spyOn(mongoose, 'connect').mockRejectedValue(
      new Error(`Failed to connect to ${URI_WITH_CREDENTIALS}`),
    );

    const { output, error } = await captureConsole(() => seed());
    expect(error).toBeTruthy();
    expect(output).toContain('Connecting to MongoDB');
    assertNoSecrets(output);
  });

  test('checkStockouts script does not print the MongoDB URI on failure or success', async () => {
    jest.spyOn(mongoose, 'connect').mockRejectedValue(
      new Error(`Failed to connect to ${URI_WITH_CREDENTIALS}`),
    );

    const failure = await captureConsole(() => runStockoutCheck());
    expect(failure.error).toBeTruthy();
    expect(failure.output).toContain('Connecting to MongoDB');
    assertNoSecrets(failure.output);

    mongoose.connect.mockResolvedValue(undefined);
    // checkStockouts destructures the service at load time, so isolate and inject a stub.
    jest.resetModules();
    jest.doMock('../src/services/scheduledStockoutChecker.service', () => ({
      checkUpcomingStockouts: jest.fn().mockResolvedValue({
        evaluatedAt: new Date().toISOString(),
        totalSalesEvaluated: 0,
        totalHighRiskItems: 0,
        totalAlertsSent: 0,
        results: [],
      }),
    }));
    const isolatedMongoose = require('mongoose');
    jest.spyOn(isolatedMongoose, 'connect').mockResolvedValue(undefined);
    jest.spyOn(isolatedMongoose, 'disconnect').mockResolvedValue(undefined);
    const isolatedScript = require('../scripts/checkStockouts');

    const success = await captureConsole(() => isolatedScript.main());
    expect(success.error).toBeNull();
    expect(success.output).toContain('Evaluated at:');
    assertNoSecrets(success.output);
    jest.dontMock('../src/services/scheduledStockoutChecker.service');
    jest.resetModules();
  });

  test('db connection error handler redacts connection details', async () => {
    const listeners = {};
    const fakeConnection = {
      readyState: 0,
      on: (event, handler) => {
        listeners[event] = handler;
      },
    };
    attachConnectionHandlers(fakeConnection);

    const { output } = await captureConsole(() => {
      listeners.error(new Error(`server selection failed for ${URI_WITH_CREDENTIALS}`));
    });
    expect(output).toContain('[db] connection error:');
    assertNoSecrets(output);
  });

  test('unhandled error logging redacts connection details while returning a generic response', async () => {
    const originalIsTest = env.isTest;
    env.isTest = false;
    try {
      const json = jest.fn();
      const res = { status: jest.fn(() => ({ json })) };
      const err = new Error(`unexpected database failure: ${URI_WITH_CREDENTIALS}`);

      const { output } = await captureConsole(() => errorHandler(err, {}, res, jest.fn()));

      expect(res.status).toHaveBeenCalledWith(500);
      expect(json).toHaveBeenCalledWith({ error: { message: 'Internal server error' } });
      expect(output).toContain('Unhandled server error:');
      assertNoSecrets(output);
    } finally {
      env.isTest = originalIsTest;
    }
  });
});
