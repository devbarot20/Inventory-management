'use strict';

const { Router } = require('express');
const ctrl = require('../controllers/cms/publicContent.controller');

const router = Router();

// Public, read-only CMS content. No auth. Never returns drafts/private/PII.
router.get('/site/settings', ctrl.getSettings);
router.get('/home/sections', ctrl.getHome);
router.get('/about', ctrl.getAbout);
router.get('/services', ctrl.listServices);
router.get('/services/:slug', ctrl.getService);
router.get('/blog/categories', ctrl.listBlogCategories);
router.get('/articles', ctrl.listArticles);
router.get('/articles/:slug', ctrl.getArticle);
router.get('/careers', ctrl.listCareers);
router.get('/careers/:slug', ctrl.getCareer);
router.get('/clients', ctrl.listClients);
router.get('/testimonials', ctrl.listTestimonials);
router.get('/faqs', ctrl.listFaqs);
router.get('/legal/:type', ctrl.getLegal);

module.exports = router;
