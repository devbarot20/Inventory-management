'use strict';

const ApiError = require('../../errors/ApiError');
const {
  SiteSettings,
  HomeSection,
  AboutContent,
  Service,
  ArticleCategory,
  Article,
  JobOpening,
  ClientPartner,
  Testimonial,
  FaqGroup,
  Faq,
  LegalDocument,
} = require('../../models');

function safeInt(v, fallback) {
  const n = parseInt(v, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function pagination(query = {}, { defaultLimit = 20, maxLimit = 50 } = {}) {
  const page = Math.max(1, safeInt(query.page, 1));
  const limit = Math.min(maxLimit, Math.max(1, safeInt(query.limit, defaultLimit)));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

function publishedFilter(extra = {}) {
  return {
    status: 'published',
    deletedAt: { $in: [null, undefined] },
    ...extra,
  };
}

function publishedAtVisible() {
  return { $or: [{ publishedAt: null }, { publishedAt: { $lte: new Date() } }] };
}

const PUBLIC_SETTINGS_SELECT = 'siteName tagline description contactEmail repoUrl socials navigation footerColumns contactBlock hero seoDefaults updatedAt';
const PUBLIC_SECTION_SELECT = 'key type title body items mediaId ctaLabel ctaHref sortOrder updatedAt';
const PUBLIC_ABOUT_SELECT = 'heading story values stack mediaId seo updatedAt';
const PUBLIC_SERVICE_SELECT = 'name slug summary body icon mediaId features seo sortOrder updatedAt';
const PUBLIC_CATEGORY_SELECT = 'name slug description sortOrder updatedAt';
const PUBLIC_ARTICLE_LIST_SELECT = 'title slug excerpt category coverMediaId authorLabel tags seo publishedAt updatedAt';
const PUBLIC_ARTICLE_DETAIL_SELECT = 'title slug excerpt body format category coverMediaId authorLabel tags seo publishedAt updatedAt';
const PUBLIC_JOB_SELECT = 'title slug team location employmentType description requirements applicationMode externalUrl closesAt publishedAt updatedAt';
const PUBLIC_CLIENT_SELECT = 'name slug logoMediaId websiteUrl tier sortOrder updatedAt';
const PUBLIC_TESTIMONIAL_SELECT = 'quote authorName authorRole authorCompany avatarMediaId rating source featured sortOrder updatedAt';
const PUBLIC_FAQ_GROUP_SELECT = 'name slug sortOrder updatedAt';
const PUBLIC_FAQ_SELECT = 'group question answer sortOrder updatedAt';
const PUBLIC_LEGAL_SELECT = 'type version title body summary effectiveAt publishedAt updatedAt';

async function getSiteSettings() {
  const doc = await SiteSettings.findOne({ key: 'default' }).select(PUBLIC_SETTINGS_SELECT).lean();
  if (!doc) {
    return {
      siteName: 'ForecastIQ',
      tagline: '',
      description: '',
      contactEmail: 'forecastiq.team@gmail.com',
      repoUrl: '',
      socials: [],
      navigation: [],
      footerColumns: [],
      contactBlock: {},
      hero: {},
      seoDefaults: {},
    };
  }
  return doc;
}

async function getHomeSections() {
  return HomeSection.find(publishedFilter())
    .select(PUBLIC_SECTION_SELECT)
    .sort({ sortOrder: 1, createdAt: 1 })
    .lean();
}

async function getAbout() {
  return AboutContent.findOne(publishedFilter({ key: 'main' })).select(PUBLIC_ABOUT_SELECT).lean();
}

async function listServices(query = {}) {
  const { page, limit, skip } = pagination(query, { defaultLimit: 24, maxLimit: 100 });
  const filter = publishedFilter();
  const [items, total] = await Promise.all([
    Service.find(filter).select(PUBLIC_SERVICE_SELECT).sort({ sortOrder: 1, name: 1 }).skip(skip).limit(limit).lean(),
    Service.countDocuments(filter),
  ]);
  return { items, total, page, totalPages: Math.ceil(total / limit) };
}

async function getServiceBySlug(slug) {
  const item = await Service.findOne(publishedFilter({ slug: String(slug).toLowerCase() })).select(PUBLIC_SERVICE_SELECT).lean();
  if (!item) throw ApiError.notFound('Service not found');
  return item;
}

async function listBlogCategories() {
  return ArticleCategory.find(publishedFilter()).select(PUBLIC_CATEGORY_SELECT).sort({ sortOrder: 1, name: 1 }).lean();
}

async function listArticles(query = {}) {
  const { page, limit, skip } = pagination(query, { defaultLimit: 12, maxLimit: 50 });
  const filter = { ...publishedFilter(), ...publishedAtVisible() };
  if (query.category) {
    const cat = await ArticleCategory.findOne(publishedFilter({ slug: String(query.category).toLowerCase() })).select('_id').lean();
    if (!cat) return { items: [], total: 0, page, totalPages: 0 };
    filter.category = cat._id;
  }
  if (query.tag) {
    filter.tags = String(query.tag).trim().slice(0, 60).toLowerCase();
  }
  if (query.search) {
    const s = String(query.search).slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [{ title: { $regex: s, $options: 'i' } }, { excerpt: { $regex: s, $options: 'i' } }];
  }
  const [items, total] = await Promise.all([
    Article.find(filter)
      .select(PUBLIC_ARTICLE_LIST_SELECT)
      .populate({ path: 'category', select: PUBLIC_CATEGORY_SELECT, match: { status: 'published', deletedAt: { $in: [null, undefined] } } })
      .sort({ publishedAt: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Article.countDocuments(filter),
  ]);
  return { items, total, page, totalPages: Math.ceil(total / limit) };
}

async function getArticleBySlug(slug) {
  const item = await Article.findOne({ ...publishedFilter({ slug: String(slug).toLowerCase() }), ...publishedAtVisible() })
    .select(PUBLIC_ARTICLE_DETAIL_SELECT)
    .populate({ path: 'category', select: PUBLIC_CATEGORY_SELECT, match: { status: 'published', deletedAt: { $in: [null, undefined] } } })
    .lean();
  if (!item) throw ApiError.notFound('Article not found');
  return item;
}

async function listCareers(query = {}) {
  const { page, limit, skip } = pagination(query, { defaultLimit: 20, maxLimit: 100 });
  const now = new Date();
  const filter = {
    ...publishedFilter(),
    $and: [
      { $or: [{ publishedAt: null }, { publishedAt: { $lte: now } }] },
      { $or: [{ closesAt: null }, { closesAt: { $gte: now } }] },
    ],
  };
  const [items, total] = await Promise.all([
    JobOpening.find(filter).select(PUBLIC_JOB_SELECT).sort({ publishedAt: -1, createdAt: -1 }).skip(skip).limit(limit).lean(),
    JobOpening.countDocuments(filter),
  ]);
  return { items, total, page, totalPages: Math.ceil(total / limit) };
}

async function getCareerBySlug(slug) {
  const now = new Date();
  const item = await JobOpening.findOne({
    ...publishedFilter({ slug: String(slug).toLowerCase() }),
    $and: [
      { $or: [{ publishedAt: null }, { publishedAt: { $lte: now } }] },
      { $or: [{ closesAt: null }, { closesAt: { $gte: now } }] },
    ],
  }).select(PUBLIC_JOB_SELECT).lean();
  if (!item) throw ApiError.notFound('Job opening not found');
  return item;
}

async function listClients(query = {}) {
  const { page, limit, skip } = pagination(query, { defaultLimit: 50, maxLimit: 100 });
  const filter = publishedFilter();
  const [items, total] = await Promise.all([
    ClientPartner.find(filter).select(PUBLIC_CLIENT_SELECT).sort({ sortOrder: 1, name: 1 }).skip(skip).limit(limit).lean(),
    ClientPartner.countDocuments(filter),
  ]);
  return { items, total, page, totalPages: Math.ceil(total / limit) };
}

async function listTestimonials(query = {}) {
  const { page, limit, skip } = pagination(query, { defaultLimit: 20, maxLimit: 100 });
  const filter = publishedFilter();
  if (query.featured === 'true') filter.featured = true;
  const [items, total] = await Promise.all([
    Testimonial.find(filter).select(PUBLIC_TESTIMONIAL_SELECT).sort({ featured: -1, sortOrder: 1, createdAt: -1 }).skip(skip).limit(limit).lean(),
    Testimonial.countDocuments(filter),
  ]);
  return { items, total, page, totalPages: Math.ceil(total / limit) };
}

async function listFaqs() {
  const groups = await FaqGroup.find(publishedFilter()).select(PUBLIC_FAQ_GROUP_SELECT).sort({ sortOrder: 1, name: 1 }).lean();
  const groupIds = groups.map((g) => g._id);
  const items = await Faq.find(publishedFilter({ group: { $in: groupIds } }))
    .select(PUBLIC_FAQ_SELECT)
    .sort({ sortOrder: 1, createdAt: 1 })
    .lean();
  const byGroup = new Map(groups.map((g) => [String(g._id), { ...g, items: [] }]));
  for (const item of items) {
    const key = String(item.group);
    const group = byGroup.get(key);
    if (group) group.items.push(item);
  }
  return { groups: Array.from(byGroup.values()) };
}

async function getLegalByType(type) {
  const normalized = String(type || '').toLowerCase();
  if (!['privacy', 'terms'].includes(normalized)) throw ApiError.notFound('Legal document not found');
  const item = await LegalDocument.findOne(publishedFilter({ type: normalized }))
    .select(PUBLIC_LEGAL_SELECT)
    .sort({ publishedAt: -1, effectiveAt: -1, createdAt: -1 })
    .lean();
  if (!item) throw ApiError.notFound('Legal document not found');
  return item;
}

module.exports = {
  getSiteSettings,
  getHomeSections,
  getAbout,
  listServices,
  getServiceBySlug,
  listBlogCategories,
  listArticles,
  getArticleBySlug,
  listCareers,
  getCareerBySlug,
  listClients,
  listTestimonials,
  listFaqs,
  getLegalByType,
};
