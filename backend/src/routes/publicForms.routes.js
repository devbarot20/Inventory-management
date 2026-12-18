'use strict';

const { Router } = require('express');
const { formRateLimiter } = require('../middleware/security');
const ctrl = require('../controllers/publicForms.controller');
const applications = require('../controllers/publicApplications.controller');

const router = Router();

// Unauthenticated public form endpoints. Every route here is rate-limited and
// validated; no auth, preview, tenant or private content is accepted.
router.use(formRateLimiter);
router.post('/contact/enquiries', ctrl.submitEnquiry);
router.post('/careers/:slug/applications', applications.submitApplication);

module.exports = router;
