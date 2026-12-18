'use strict';

const svc = require('../../services/cms/publicContent.service');

function setCache(res, tags = []) {
  // Public, cacheable at edge/CDN; stale-while-revalidate for resilience.
  res.set('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=600');
  if (tags.length) res.set('Cache-Tag', tags.join(','));
}

exports.getSettings = async (req, res, next) => { try { setCache(res, ['cms:settings']); res.json({ item: await svc.getSiteSettings() }); } catch (e) { next(e); } };
exports.getHome = async (req, res, next) => { try { setCache(res, ['cms:home']); res.json({ items: await svc.getHomeSections() }); } catch (e) { next(e); } };
exports.getAbout = async (req, res, next) => { try { setCache(res, ['cms:about']); const item = await svc.getAbout(); res.json({ item }); } catch (e) { next(e); } };
exports.listServices = async (req, res, next) => { try { setCache(res, ['cms:services']); res.json(await svc.listServices(req.query)); } catch (e) { next(e); } };
exports.getService = async (req, res, next) => { try { setCache(res, ['cms:services', `cms:service:${req.params.slug}`]); res.json({ item: await svc.getServiceBySlug(req.params.slug) }); } catch (e) { next(e); } };
exports.listBlogCategories = async (req, res, next) => { try { setCache(res, ['cms:blog', 'cms:blog:categories']); res.json({ items: await svc.listBlogCategories() }); } catch (e) { next(e); } };
exports.listArticles = async (req, res, next) => { try { setCache(res, ['cms:blog', 'cms:articles']); res.json(await svc.listArticles(req.query)); } catch (e) { next(e); } };
exports.getArticle = async (req, res, next) => { try { setCache(res, ['cms:blog', `cms:article:${req.params.slug}`]); res.json({ item: await svc.getArticleBySlug(req.params.slug) }); } catch (e) { next(e); } };
exports.listCareers = async (req, res, next) => { try { setCache(res, ['cms:careers']); res.json(await svc.listCareers(req.query)); } catch (e) { next(e); } };
exports.getCareer = async (req, res, next) => { try { setCache(res, ['cms:careers', `cms:career:${req.params.slug}`]); res.json({ item: await svc.getCareerBySlug(req.params.slug) }); } catch (e) { next(e); } };
exports.listClients = async (req, res, next) => { try { setCache(res, ['cms:clients']); res.json(await svc.listClients(req.query)); } catch (e) { next(e); } };
exports.listTestimonials = async (req, res, next) => { try { setCache(res, ['cms:testimonials']); res.json(await svc.listTestimonials(req.query)); } catch (e) { next(e); } };
exports.listFaqs = async (req, res, next) => { try { setCache(res, ['cms:faqs']); res.json(await svc.listFaqs()); } catch (e) { next(e); } };
exports.getLegal = async (req, res, next) => { try { setCache(res, ['cms:legal', `cms:legal:${req.params.type}`]); res.json({ item: await svc.getLegalByType(req.params.type) }); } catch (e) { next(e); } };
