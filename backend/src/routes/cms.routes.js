'use strict';

const { Router } = require('express');
const { authenticate, authorize } = require('../middleware/auth');
const { adminRateLimiter } = require('../middleware/security');
const ctrl = require('../controllers/cms/cms.controller');
const extras = require('../controllers/cms/cms.extras.controller');

const router = Router();
router.use(adminRateLimiter, authenticate, authorize('admin'));

router.get('/settings', ctrl.getSettings);
router.put('/settings', ctrl.updateSettings);

router.get('/enquiries', extras.listEnquiries);
router.patch('/enquiries/:id', extras.updateEnquiry);
router.delete('/enquiries/:id', extras.deleteEnquiry);
router.get('/applications', extras.listApplications);
router.patch('/applications/:id', extras.updateApplication);
router.delete('/applications/:id', extras.deleteApplication);
router.get('/media', extras.listMedia);
router.post('/documents/:id/access-url', extras.getDocumentAccessUrl);
router.delete('/documents/:id', extras.deleteDocument);
router.post('/revalidate', extras.revalidate);

router.get('/:resource', ctrl.list);
router.post('/:resource', ctrl.create);
router.get('/:resource/:id', ctrl.get);
router.put('/:resource/:id', ctrl.update);
router.delete('/:resource/:id', ctrl.remove);
router.post('/:resource/:id/publish', ctrl.publish);
router.post('/:resource/:id/unpublish', ctrl.unpublish);
router.post('/:resource/:id/approve', ctrl.approveLegal);
router.post('/:resource/:id/preview-grant', ctrl.previewGrant);

module.exports = router;
