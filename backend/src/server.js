'use strict';

const env = require('./config/env');
const { connectDB, disconnectDB, redactMongoUri } = require('./config/db');
const { ensureFixedAdmins } = require('./services/bootstrap.service');
const createApp = require('./app');

async function shutdown(signal, server) {
  console.log(`${signal} received, shutting down`);
  try {
    if (server && server.listening) {
      await new Promise((resolve) => server.close(() => resolve()));
    }
  } catch (err) {
    console.error(`Error closing HTTP server: ${err.message}`);
  }

  try {
    await disconnectDB();
  } catch (err) {
    console.error(`Error disconnecting database: ${err.message}`);
  }

  process.exit(0);
}

async function start() {
  try {
    await connectDB(env.mongodbUri);
    console.log('MongoDB connected');
    await ensureFixedAdmins();
  } catch (err) {
    const safeMessage = redactMongoUri(err && err.message ? err.message : String(err));
    console.error(`Could not connect to MongoDB: ${safeMessage}`);
    console.error('Is MongoDB running? Check MONGODB_URI in backend/.env.');
    try {
      await disconnectDB();
    } catch {
      // Ignore secondary disconnect errors during failed startup.
    }
    process.exit(1);
  }

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`API listening on http://localhost:${env.port} (${env.nodeEnv})`);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(
        `Port ${env.port} is already in use. Set a different PORT in backend/.env ` +
          '(and update NEXT_PUBLIC_API_URL in frontend/.env.local to match).',
      );
    } else {
      console.error(`Failed to start server: ${err.message}`);
    }
    process.exit(1);
  });

  process.once('SIGINT', () => {
    shutdown('SIGINT', server).catch((err) => {
      console.error(`Shutdown failed: ${err.message}`);
      process.exit(1);
    });
  });
  process.once('SIGTERM', () => {
    shutdown('SIGTERM', server).catch((err) => {
      console.error(`Shutdown failed: ${err.message}`);
      process.exit(1);
    });
  });
}

if (require.main === module) {
  start().catch((err) => {
    const safeMessage = redactMongoUri(err && err.message ? err.message : String(err));
    console.error(`Fatal startup error: ${safeMessage}`);
    process.exit(1);
  });
}

module.exports = { start, shutdown };
