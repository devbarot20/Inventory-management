'use strict';

const { Router } = require('express');
const { formRateLimiter } = require('../middleware/security');
const ctrl = require('../controllers/publicForms.controller');
const applications = require('../controllers/publicApplications.controller');

const router = Router();

// Unauthenticated public form endpoints. Each submission route is rate-limited
// and validated; no auth, preview, tenant or private content is accepted.
router.post('/contact/enquiries', formRateLimiter, ctrl.submitEnquiry);
router.post('/careers/:slug/applications', formRateLimiter, ...applications.submitApplication);

module.exports = router;
