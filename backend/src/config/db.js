'use strict';

const mongoose = require('mongoose');

/**
 * MongoDB connection helpers (Mongoose).
 * The connection string always comes from the environment (MONGODB_URI).
 */

mongoose.set('strictQuery', true);

const STATE_LABELS = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

function isDBConnected(connection = mongoose.connection) {
  return connection.readyState === 1;
}

function getDBState(connection = mongoose.connection) {
  return STATE_LABELS[connection.readyState] || 'unknown';
}

function assertDBConnected() {
  if (!isDBConnected()) {
    const err = new Error('Database is not connected');
    err.code = 'DB_NOT_CONNECTED';
    throw err;
  }
}

function redactMongoUri(uri) {
  if (typeof uri !== 'string' || !uri) return '';
  return uri.replace(/\/\/([^@/]+)@/, '//<credentials>@');
}

function attachConnectionHandlers(connection = mongoose.connection) {
  // Avoid duplicate listeners when connectDB is invoked more than once in tests.
  if (connection.__forecastiqHandlersAttached) return;
  connection.__forecastiqHandlersAttached = true;

  connection.on('error', (err) => {
    if (process.env.NODE_ENV === 'test') return;
    const message = err && err.message ? err.message : 'unknown database error';
    console.error(`[db] connection error: ${redactMongoUri(message)}`);
  });

  connection.on('disconnected', () => {
    if (process.env.NODE_ENV === 'test') return;
    console.error('[db] MongoDB disconnected');
  });

  connection.on('reconnected', () => {
    if (process.env.NODE_ENV === 'test') return;
    console.log('[db] MongoDB reconnected');
  });
}

async function connectDB(uri) {
  if (!uri) {
    throw new Error('MONGODB_URI is not set. Add it to backend/.env (see .env.example).');
  }

  attachConnectionHandlers();

  if (isDBConnected()) return mongoose.connection;
  if (mongoose.connection.readyState === 2) {
    await mongoose.connection.asPromise();
    return mongoose.connection;
  }

  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  } catch (err) {
    // Prevent a half-open connection from lingering after a failed startup attempt.
    try {
      if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
      }
    } catch {
      // Ignore secondary disconnect errors; preserve the original connection failure.
    }
    throw err;
  }

  // Register models only. Index reconciliation is intentionally not automatic at startup
  // because syncIndexes() can drop undeclared indexes and fail on existing data.
  require('../models');

  assertDBConnected();
  return mongoose.connection;
}

async function disconnectDB() {
  if (mongoose.connection.readyState === 0) return;
  await mongoose.disconnect();
}

module.exports = {
  connectDB,
  disconnectDB,
  getDBState,
  isDBConnected,
  assertDBConnected,
  attachConnectionHandlers,
  redactMongoUri,
};
