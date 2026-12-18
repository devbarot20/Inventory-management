'use strict';
const { z } = require('zod');

const objectId = z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid id');
const slugSchema = z.string().trim().min(1).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Invalid slug');

const seoSchema = z.object({
  metaTitle: z.string().trim().max(160).optional(),
  metaDescription: z.string().trim().max(320).optional(),
  ogTitle: z.string().trim().max(160).optional(),
  ogDescription: z.string().trim().max(320).optional(),
  ogImageMediaId: objectId.optional().nullable(),
  canonicalPath: z.string().trim().max(300).optional(),
  noindex: z.boolean().optional(),
}).strict().partial();

const navItemSchema = z.object({ label: z.string().trim().max(60), href: z.string().trim().max(200), order: z.number().int().optional(), isExternal: z.boolean().optional() }).strict();

const base = {
  'home-sections': z.object({
    key: z.string().trim().min(1).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Invalid key'),
    type: z.enum(['hero','banner','problem','step','feature','stat','cta','logoStrip','faqTeaser','testimonialTeaser']),
    title: z.string().trim().max(200).optional(),
    body: z.string().trim().max(5000).optional(),
    items: z.array(z.record(z.string(), z.unknown())).max(50).optional(),
    mediaId: objectId.optional().nullable(),
    ctaLabel: z.string().trim().max(60).optional(),
    ctaHref: z.string().trim().max(200).optional(),
    sortOrder: z.number().int().optional(),
    scheduledFor: z.coerce.date().optional().nullable(),
  }).strict(),
  about: z.object({
    heading: z.string().trim().max(200).optional(),
    story: z.string().trim().max(10000).optional(),
    values: z.array(z.record(z.string(), z.unknown())).max(50).optional(),
    stack: z.array(z.record(z.string(), z.unknown())).max(50).optional(),
    mediaId: objectId.optional().nullable(),
    seo: seoSchema.optional(),
  }).strict(),
  services: z.object({
    name: z.string().trim().min(1).max(160), slug: slugSchema, summary: z.string().trim().max(500).optional(),
    body: z.string().max(20000).optional(), icon: z.string().trim().max(120).optional(), mediaId: objectId.optional().nullable(),
    features: z.array(z.string().trim().max(200)).max(50).optional(), seo: seoSchema.optional(), sortOrder: z.number().int().optional(),
  }).strict(),
  categories: z.object({
    name: z.string().trim().min(1).max(120), slug: slugSchema, description: z.string().trim().max(400).optional(), sortOrder: z.number().int().optional(),
  }).strict(),
  articles: z.object({
    title: z.string().trim().min(1).max(200), slug: slugSchema, excerpt: z.string().trim().max(500).optional(), body: z.string().max(100000).optional(),
    format: z.enum(['markdown','html']).optional(), category: objectId.optional().nullable(), coverMediaId: objectId.optional().nullable(),
    authorLabel: z.string().trim().max(120).optional(), tags: z.array(z.string().trim().max(60)).max(30).optional(), seo: seoSchema.optional(),
    sortOrder: z.number().int().optional(), scheduledFor: z.coerce.date().optional().nullable(),
  }).strict(),
  jobs: z.object({
    title: z.string().trim().min(1).max(160), slug: slugSchema, team: z.string().trim().max(120).optional(), location: z.string().trim().max(160).optional(),
    employmentType: z.string().trim().max(60).optional(), description: z.string().max(20000).optional(), requirements: z.array(z.string().trim().max(300)).max(50).optional(),
    applicationMode: z.enum(['internal','external']).optional(), externalUrl: z.string().trim().max(500).optional(),
    closesAt: z.coerce.date().optional().nullable(), sortOrder: z.number().int().optional(),
  }).strict(),
  clients: z.object({
    name: z.string().trim().min(1).max(160), slug: slugSchema, logoMediaId: objectId.optional().nullable(), websiteUrl: z.string().trim().max(500).optional(),
    tier: z.string().trim().max(60).optional(), sortOrder: z.number().int().optional(),
  }).strict(),
  testimonials: z.object({
    quote: z.string().trim().min(1).max(2000), authorName: z.string().trim().min(1).max(120), authorRole: z.string().trim().max(120).optional(),
    authorCompany: z.string().trim().max(160).optional(), avatarMediaId: objectId.optional().nullable(), rating: z.number().int().min(1).max(5).optional(),
    source: z.string().trim().max(120).optional(), featured: z.boolean().optional(), sortOrder: z.number().int().optional(),
  }).strict(),
  faqs: z.object({
    group: objectId.optional().nullable(), question: z.string().trim().min(1).max(300), answer: z.string().trim().min(1).max(5000), sortOrder: z.number().int().optional(),
  }).strict(),
  'faq-groups': z.object({
    name: z.string().trim().min(1).max(120), slug: slugSchema, sortOrder: z.number().int().optional(),
  }).strict(),
  legal: z.object({
    type: z.enum(['privacy','terms']), version: z.string().trim().min(1).max(40), title: z.string().trim().min(1).max(200),
    body: z.string().min(1).max(200000), summary: z.string().trim().max(1000).optional(), effectiveAt: z.coerce.date().optional().nullable(),
  }).strict(),
};

const statusCreate = z.enum(['draft','in_review']);
const createSchemas = {
  ...base,
  'home-sections': base['home-sections'].extend({ status: statusCreate.optional() }).strict(),
  about: base.about.extend({ status: statusCreate.optional() }).strict(),
  services: base.services.extend({ status: statusCreate.optional() }).strict(),
  categories: base.categories.extend({ status: z.enum(['draft']).optional() }).strict(),
  articles: base.articles.extend({ status: statusCreate.optional() }).strict(),
  jobs: base.jobs.extend({ status: statusCreate.optional() }).strict(),
  clients: base.clients.extend({ status: statusCreate.optional() }).strict(),
  testimonials: base.testimonials.extend({ status: z.enum(['draft','in_review']).optional() }).strict(),
  faqs: base.faqs.extend({ status: z.enum(['draft']).optional() }).strict(),
  'faq-groups': base['faq-groups'].extend({ status: z.enum(['draft']).optional() }).strict(),
  legal: base.legal.extend({ status: statusCreate.optional() }).strict(),
};

const updateSchemas = {
  'home-sections': base['home-sections'].omit({ key: true }).partial().strict(),
  about: base.about.partial().strict(),
  services: base.services.omit({ slug: true }).partial().strict(),
  categories: base.categories.omit({ slug: true }).partial().strict(),
  articles: base.articles.omit({ slug: true }).partial().strict(),
  jobs: base.jobs.omit({ slug: true }).partial().strict(),
  clients: base.clients.omit({ slug: true }).partial().strict(),
  testimonials: base.testimonials.partial().strict(),
  faqs: base.faqs.partial().strict(),
  'faq-groups': base['faq-groups'].omit({ slug: true }).partial().strict(),
  legal: base.legal.omit({ type: true, version: true }).partial().strict(),
};

function getCreateSchema(resource) { return createSchemas[resource]; }
function getUpdateSchema(resource) { return updateSchemas[resource]; }

const settingsSchema = z.object({
  siteName: z.string().trim().max(120).optional(),
  tagline: z.string().trim().max(200).optional(),
  description: z.string().trim().max(500).optional(),
  contactEmail: z.string().trim().email().max(254).optional(),
  repoUrl: z.string().trim().max(300).optional(),
  socials: z.array(z.object({ label: z.string().trim().max(60).optional(), url: z.string().trim().max(300).optional() }).strict()).max(20).optional(),
  navigation: z.array(navItemSchema).max(30).optional(),
  footerColumns: z.array(z.object({ title: z.string().trim().max(60), links: z.array(navItemSchema).max(20).optional(), order: z.number().int().optional() }).strict()).max(10).optional(),
  contactBlock: z.object({ heading: z.string().trim().max(160).optional(), intro: z.string().trim().max(1000).optional(), email: z.string().trim().email().max(254).optional(), phone: z.string().trim().max(60).optional(), address: z.string().trim().max(300).optional() }).strict().optional(),
  hero: z.object({ eyebrow: z.string().trim().max(120).optional(), title: z.string().trim().max(200).optional(), subtitle: z.string().trim().max(500).optional(), primaryCtaLabel: z.string().trim().max(60).optional(), primaryCtaHref: z.string().trim().max(200).optional(), secondaryCtaLabel: z.string().trim().max(60).optional(), secondaryCtaHref: z.string().trim().max(200).optional() }).strict().optional(),
  seoDefaults: seoSchema.optional(),
}).strict();

const legalApprovalSchema = z.object({
  approvalType: z.enum(['second_admin', 'owner_fallback', 'single_admin_owner_recorded']),
  note: z.string().trim().max(1000).optional(),
}).strict();

const idParamSchema = z.object({ id: objectId }).strict();

module.exports = { getCreateSchema, getUpdateSchema, settingsSchema, legalApprovalSchema, objectId, idParamSchema };
