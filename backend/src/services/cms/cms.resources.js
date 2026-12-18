'use strict';

const models = require('../../models');

const RESOURCES = {
  'home-sections': { model: models.HomeSection, alias: 'home', slug: false, publish: true },
  about: { model: models.AboutContent, slug: false, singletonKey: 'main', publish: true },
  services: { model: models.Service, slug: true, publish: true },
  categories: { model: models.ArticleCategory, slug: true, publish: true, statuses: ['draft','published','archived'] },
  articles: { model: models.Article, slug: true, publish: true },
  jobs: { model: models.JobOpening, slug: true, publish: true },
  clients: { model: models.ClientPartner, slug: true, publish: true },
  testimonials: { model: models.Testimonial, slug: false, publish: true, moderated: true },
  'faq-groups': { model: models.FaqGroup, slug: true, publish: true, statuses: ['draft','published','archived'] },
  faqs: { model: models.Faq, slug: false, publish: true, statuses: ['draft','published','archived'] },
  legal: { model: models.LegalDocument, slug: false, publish: true, legal: true },
};

function getResource(name) {
  const cfg = RESOURCES[name];
  if (!cfg) return null;
  return { name, ...cfg };
}

module.exports = { RESOURCES, getResource };
