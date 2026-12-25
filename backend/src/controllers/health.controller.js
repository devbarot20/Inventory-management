'use strict';

const env = require('../config/env');
const { isDBConnected, getDBState } = require('../config/db');

/**
 * GET /api/health
 * Readiness/liveness probe that reports database availability.
 * Returns 200 only when MongoDB is connected; otherwise 503 with a safe status.
 */
function getHealth(req, res) {
  const database = getDBState();
  const connected = isDBConnected();

  res.status(connected ? 200 : 503).json({
    status: connected ? 'ok' : 'unavailable',
    service: 'inventory-forecaster-api',
    environment: env.nodeEnv,
    database,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
}

module.exports = { getHealth };
