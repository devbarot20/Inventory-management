'use strict';

const { MongoMemoryServer } = require('mongodb-memory-server');
const { redactMongoUri } = require('../src/config/db');

async function start() {
  const mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri('forecastiq_e2e');

  process.env.NODE_ENV = process.env.NODE_ENV || 'test';
  process.env.MONGODB_URI = uri;
  process.env.JWT_SECRET = process.env.JWT_SECRET || 'e2e-jwt-secret-at-least-32-characters-long';
  process.env.CORS_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:3000';
  process.env.APP_URL = process.env.APP_URL || 'http://localhost:3000';
  process.env.EMAIL_VERIFICATION = 'false';
  delete process.env.STRIPE_SECRET_KEY;
  delete process.env.STRIPE_WEBHOOK_SECRET;
  delete process.env.RESEND_API_KEY;
  delete process.env.CLOUDINARY_CLOUD_NAME;
  delete process.env.CLOUDINARY_API_KEY;
  delete process.env.CLOUDINARY_API_SECRET;

  const mongoose = require('mongoose');
  const { connectDB } = require('../src/config/db');
  const { User } = require('../src/models');
  const createApp = require('../src/app');

  await connectDB(uri);

  const adminEmail = process.env.E2E_ADMIN_EMAIL || 'e2e-admin@forecastiq.test';
  const adminPassword = process.env.E2E_ADMIN_PASSWORD || 'E2EAdminPass123!';
  const existing = await User.findOne({ email: adminEmail }).select('_id');
  if (!existing) {
    await User.create({
      name: 'E2E Admin',
      email: adminEmail,
      password: adminPassword,
      role: 'admin',
      plan: 'scale',
      emailVerificationRequired: true,
      emailVerifiedAt: new Date(),
    });
  }

  const app = createApp();
  const port = Number(process.env.PORT || 5001);
  const server = app.listen(port, () => {
    console.log(`[e2e] backend listening on http://localhost:${port}`);
    console.log('[e2e] mongodb connected');
  });

  const shutdown = async () => {
    server.close();
    await mongoose.disconnect();
    await mongoServer.stop();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error(`[e2e] failed to start: ${redactMongoUri(err && err.message ? err.message : String(err))}`);
  process.exit(1);
});
