'use strict';

const mongoose = require('mongoose');

describe('Database lifecycle and startup reliability', () => {
  const originalReadyState = mongoose.connection.readyState;
  const originalHandlerFlag = mongoose.connection.__forecastiqHandlersAttached;
  let db;

  beforeEach(() => {
    jest.restoreAllMocks();
    // Load the real module (no resetModules) so it shares the same mongoose singleton.
    db = require('../src/config/db');
    mongoose.connection.__forecastiqHandlersAttached = undefined;
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    Object.defineProperty(mongoose.connection, 'readyState', {
      value: originalReadyState,
      configurable: true,
      writable: true,
    });
    mongoose.connection.__forecastiqHandlersAttached = originalHandlerFlag;
    if (mongoose.connection.readyState !== 0 && originalReadyState === 0) {
      await mongoose.disconnect().catch(() => {});
    }
  });

  it('connectDB registers models and never calls syncIndexes/createIndexes on startup', async () => {
    const connectSpy = jest.spyOn(mongoose, 'connect').mockImplementation(async () => {
      Object.defineProperty(mongoose.connection, 'readyState', { value: 1, configurable: true, writable: true });
      return mongoose;
    });
    const syncSpy = jest.spyOn(mongoose.connection, 'syncIndexes').mockResolvedValue([]);
    const originalCreateIndexes = mongoose.connection.createIndexes;
    const createSpy = jest.fn().mockResolvedValue([]);
    mongoose.connection.createIndexes = createSpy;
    const asPromiseSpy = jest
      .spyOn(mongoose.connection, 'asPromise')
      .mockResolvedValue(mongoose.connection);
    Object.defineProperty(mongoose.connection, 'readyState', {
      value: 0,
      configurable: true,
      writable: true,
    });

    await db.connectDB('mongodb://example.test/db');

    expect(connectSpy).toHaveBeenCalledWith('mongodb://example.test/db', {
      serverSelectionTimeoutMS: 5000,
    });
    expect(syncSpy).not.toHaveBeenCalled();
    expect(createSpy).not.toHaveBeenCalled();
    expect(asPromiseSpy).not.toHaveBeenCalled();
    // models/index registers the known models
    expect(mongoose.modelNames()).toEqual(expect.arrayContaining(['User', 'Product', 'SaleEvent']));
    mongoose.connection.createIndexes = originalCreateIndexes;
  });

  it('connectDB fails predictably when URI is missing and does not attempt a connection', async () => {
    const connectSpy = jest.spyOn(mongoose, 'connect').mockResolvedValue(mongoose);
    await expect(db.connectDB('')).rejects.toThrow('MONGODB_URI is not set');
    expect(connectSpy).not.toHaveBeenCalled();
  });

  it('connectDB disconnects and rethrows when initial connection fails', async () => {
    const connectSpy = jest.spyOn(mongoose, 'connect').mockImplementation(async () => {
      // Simulate mongoose leaving a non-disconnected readyState before throwing.
      Object.defineProperty(mongoose.connection, 'readyState', { value: 2, configurable: true, writable: true });
      throw new Error('connect failed');
    });
    const disconnectSpy = jest.spyOn(mongoose, 'disconnect').mockImplementation(async () => {
      Object.defineProperty(mongoose.connection, 'readyState', { value: 0, configurable: true, writable: true });
      return undefined;
    });
    Object.defineProperty(mongoose.connection, 'readyState', {
      value: 0,
      configurable: true,
      writable: true,
    });

    await expect(db.connectDB('mongodb://bad-host/db')).rejects.toThrow('connect failed');
    expect(connectSpy).toHaveBeenCalledTimes(1);
    expect(disconnectSpy).toHaveBeenCalledTimes(1);
  });

  it('connectDB does not open a duplicate connection when already connected', async () => {
    const connectSpy = jest.spyOn(mongoose, 'connect').mockResolvedValue(mongoose);
    Object.defineProperty(mongoose.connection, 'readyState', {
      value: 1,
      configurable: true,
      writable: true,
    });

    const conn = await db.connectDB('mongodb://example.test/db');

    expect(conn).toBe(mongoose.connection);
    expect(connectSpy).not.toHaveBeenCalled();
  });

  it('connectDB waits for an in-flight connection instead of starting another', async () => {
    const connectSpy = jest.spyOn(mongoose, 'connect').mockResolvedValue(mongoose);
    Object.defineProperty(mongoose.connection, 'readyState', {
      value: 2,
      configurable: true,
      writable: true,
    });
    const asPromiseSpy = jest
      .spyOn(mongoose.connection, 'asPromise')
      .mockResolvedValue(mongoose.connection);

    await db.connectDB('mongodb://example.test/db');

    expect(asPromiseSpy).toHaveBeenCalledTimes(1);
    expect(connectSpy).not.toHaveBeenCalled();
  });

  it('disconnectDB is a no-op when already disconnected and disconnects otherwise', async () => {
    const disconnectSpy = jest.spyOn(mongoose, 'disconnect').mockResolvedValue(undefined);
    Object.defineProperty(mongoose.connection, 'readyState', {
      value: 0,
      configurable: true,
      writable: true,
    });
    await db.disconnectDB();
    expect(disconnectSpy).not.toHaveBeenCalled();

    Object.defineProperty(mongoose.connection, 'readyState', {
      value: 1,
      configurable: true,
      writable: true,
    });
    await db.disconnectDB();
    expect(disconnectSpy).toHaveBeenCalledTimes(1);
  });

  it('reports connection state safely and redacts credentials from URIs', () => {
    Object.defineProperty(mongoose.connection, 'readyState', {
      value: 0,
      configurable: true,
      writable: true,
    });
    expect(db.getDBState()).toBe('disconnected');
    expect(db.isDBConnected()).toBe(false);

    Object.defineProperty(mongoose.connection, 'readyState', {
      value: 1,
      configurable: true,
      writable: true,
    });
    expect(db.getDBState()).toBe('connected');
    expect(db.isDBConnected()).toBe(true);

    expect(db.redactMongoUri('mongodb+srv://user:secret@cluster.example.com/db')).toBe(
      'mongodb+srv://<credentials>@cluster.example.com/db',
    );
    expect(db.redactMongoUri('')).toBe('');
  });

  it('does not register duplicate connection event handlers across repeated connect attempts', async () => {
    const connectSpy = jest.spyOn(mongoose, 'connect').mockImplementation(async () => {
      Object.defineProperty(mongoose.connection, 'readyState', { value: 1, configurable: true, writable: true });
      return mongoose;
    });
    Object.defineProperty(mongoose.connection, 'readyState', {
      value: 0,
      configurable: true,
      writable: true,
    });
    const onSpy = jest.spyOn(mongoose.connection, 'on');

    await db.connectDB('mongodb://example.test/db');
    const firstCount = onSpy.mock.calls.length;
    // simulate already-connected subsequent startup
    await db.connectDB('mongodb://example.test/db');
    const secondCount = onSpy.mock.calls.length;

    expect(connectSpy).toHaveBeenCalledTimes(1);
    expect(firstCount).toBeGreaterThan(0);
    expect(secondCount).toBe(firstCount);
  });
});
