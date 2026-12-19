import { apiFetch } from '@/lib/api';

/**
 * Phase 06 admin CMS registry.
 * Field descriptors mirror the Phase 04 Zod schemas: the backend remains the
 * authority; these rules exist to give immediate, safe feedback in the UI.
 */

const SEO_FIELDS = [
  { name: 'metaTitle', label: 'Meta title', type: 'text', maxLength: 160 },
  { name: 'metaDescription', label: 'Meta description', type: 'textarea', maxLength: 320 },
  { name: 'ogTitle', label: 'Open Graph title', type: 'text', maxLength: 160 },
  { name: 'ogDescription', label: 'Open Graph description', type: 'textarea', maxLength: 320 },
  { name: 'ogImageMediaId', label: 'Open Graph image', type: 'media' },
  { name: 'canonicalPath', label: 'Canonical path', type: 'text', maxLength: 300 },
  { name: 'noindex', label: 'Do not index this page', type: 'boolean' },
];

export const CMS_RESOURCES = {
  'home-sections': {
    label: 'Home Sections',
    singular: 'Home section',
    description: 'Reorderable sections used by the public home page.',
    listColumns: ['key', 'type', 'title', 'status'],
    fields: [
      { name: 'key', label: 'Key', type: 'text', required: true, maxLength: 80, pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$', createOnly: true, help: 'Lowercase slug-style identifier, e.g. hero.' },
      { name: 'type', label: 'Section type', type: 'select', required: true, options: ['hero', 'banner', 'problem', 'step', 'feature', 'stat', 'cta', 'logoStrip', 'faqTeaser', 'testimonialTeaser'] },
      { name: 'title', label: 'Title', type: 'text', maxLength: 200 },
      { name: 'body', label: 'Body', type: 'textarea', maxLength: 5000 },
      { name: 'items', label: 'Items (JSON array)', type: 'json', maxItems: 50 },
      { name: 'mediaId', label: 'Media', type: 'media' },
      { name: 'ctaLabel', label: 'CTA label', type: 'text', maxLength: 60 },
      { name: 'ctaHref', label: 'CTA href', type: 'text', maxLength: 200 },
      { name: 'sortOrder', label: 'Sort order', type: 'number' },
      { name: 'scheduledFor', label: 'Scheduled for', type: 'datetime' },
    ],
  },
  about: {
    label: 'About Content',
    singular: 'About content',
    description: 'Singleton story, values and stack block.',
    singleton: true,
    listColumns: ['heading', 'status'],
    fields: [
      { name: 'heading', label: 'Heading', type: 'text', maxLength: 200 },
      { name: 'story', label: 'Story', type: 'textarea', maxLength: 10000 },
      { name: 'values', label: 'Values (JSON array)', type: 'json', maxItems: 50 },
      { name: 'stack', label: 'Tech stack (JSON array)', type: 'json', maxItems: 50 },
      { name: 'mediaId', label: 'Media', type: 'media' },
      { name: 'seo', label: 'SEO', type: 'seo', fields: SEO_FIELDS },
    ],
  },
  services: {
    label: 'Services',
    singular: 'Service',
    description: 'Service cards and detail pages.',
    listColumns: ['name', 'slug', 'status'],
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true, maxLength: 160 },
      { name: 'slug', label: 'Slug', type: 'slug', required: true, maxLength: 120, createOnly: true, source: 'name' },
      { name: 'summary', label: 'Summary', type: 'textarea', maxLength: 500 },
      { name: 'body', label: 'Body', type: 'textarea', maxLength: 20000 },
      { name: 'icon', label: 'Icon name', type: 'text', maxLength: 120 },
      { name: 'features', label: 'Features (one per line)', type: 'lines', maxItems: 50, itemMaxLength: 200 },
      { name: 'mediaId', label: 'Media', type: 'media' },
      { name: 'seo', label: 'SEO', type: 'seo', fields: SEO_FIELDS },
      { name: 'sortOrder', label: 'Sort order', type: 'number' },
    ],
  },
  categories: {
    label: 'Blog Categories',
    singular: 'Category',
    description: 'Categories used to filter public articles.',
    listColumns: ['name', 'slug', 'status'],
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true, maxLength: 120 },
      { name: 'slug', label: 'Slug', type: 'slug', required: true, maxLength: 120, createOnly: true, source: 'name' },
      { name: 'description', label: 'Description', type: 'textarea', maxLength: 400 },
      { name: 'sortOrder', label: 'Sort order', type: 'number' },
    ],
  },
  articles: {
    label: 'Articles',
    singular: 'Article',
    description: 'Blog posts. Body is rendered as plain text; never as raw HTML.',
    listColumns: ['title', 'slug', 'status', 'publishedAt'],
    fields: [
      { name: 'title', label: 'Title', type: 'text', required: true, maxLength: 200 },
      { name: 'slug', label: 'Slug', type: 'slug', required: true, maxLength: 120, createOnly: true, source: 'title' },
      { name: 'excerpt', label: 'Excerpt', type: 'textarea', maxLength: 500 },
      { name: 'body', label: 'Body', type: 'textarea', maxLength: 100000, rows: 12 },
      { name: 'format', label: 'Body format', type: 'select', options: ['markdown', 'html'], help: 'Stored as text and rendered safely; HTML is never injected.' },
      { name: 'category', label: 'Category', type: 'reference', resource: 'categories' },
      { name: 'coverMediaId', label: 'Cover media', type: 'media' },
      { name: 'authorLabel', label: 'Author label', type: 'text', maxLength: 120 },
      { name: 'tags', label: 'Tags (comma separated)', type: 'tags', maxItems: 30, itemMaxLength: 60 },
      { name: 'seo', label: 'SEO', type: 'seo', fields: SEO_FIELDS },
      { name: 'sortOrder', label: 'Sort order', type: 'number' },
      { name: 'scheduledFor', label: 'Scheduled for', type: 'datetime' },
    ],
  },
  jobs: {
    label: 'Careers',
    singular: 'Job opening',
    description: 'Published roles shown on the public careers page.',
    listColumns: ['title', 'slug', 'status', 'closesAt'],
    fields: [
      { name: 'title', label: 'Title', type: 'text', required: true, maxLength: 160 },
      { name: 'slug', label: 'Slug', type: 'slug', required: true, maxLength: 120, createOnly: true, source: 'title' },
      { name: 'team', label: 'Team', type: 'text', maxLength: 120 },
      { name: 'location', label: 'Location', type: 'text', maxLength: 160 },
      { name: 'employmentType', label: 'Employment type', type: 'text', maxLength: 60 },
      { name: 'description', label: 'Description', type: 'textarea', maxLength: 20000 },
      { name: 'requirements', label: 'Requirements (one per line)', type: 'lines', maxItems: 50, itemMaxLength: 300 },
      { name: 'applicationMode', label: 'Application mode', type: 'select', options: ['internal', 'external'] },
      { name: 'externalUrl', label: 'External application URL', type: 'text', maxLength: 500 },
      { name: 'closesAt', label: 'Closes at', type: 'datetime' },
      { name: 'sortOrder', label: 'Sort order', type: 'number' },
    ],
  },
  clients: {
    label: 'Clients & Partners',
    singular: 'Client',
    description: 'Public partner logos and names.',
    listColumns: ['name', 'slug', 'status'],
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true, maxLength: 160 },
      { name: 'slug', label: 'Slug', type: 'slug', required: true, maxLength: 120, createOnly: true, source: 'name' },
      { name: 'logoMediaId', label: 'Logo', type: 'media' },
      { name: 'websiteUrl', label: 'Website URL', type: 'text', maxLength: 500 },
      { name: 'tier', label: 'Tier', type: 'text', maxLength: 60 },
      { name: 'sortOrder', label: 'Sort order', type: 'number' },
    ],
  },
  testimonials: {
    label: 'Testimonials',
    singular: 'Testimonial',
    description: 'Moderated quotes shown publicly once published.',
    listColumns: ['authorName', 'rating', 'status'],
    fields: [
      { name: 'quote', label: 'Quote', type: 'textarea', required: true, maxLength: 2000 },
      { name: 'authorName', label: 'Author name', type: 'text', required: true, maxLength: 120 },
      { name: 'authorRole', label: 'Author role', type: 'text', maxLength: 120 },
      { name: 'authorCompany', label: 'Company', type: 'text', maxLength: 160 },
      { name: 'avatarMediaId', label: 'Avatar', type: 'media' },
      { name: 'rating', label: 'Rating (1-5)', type: 'number', min: 1, max: 5 },
      { name: 'source', label: 'Source', type: 'text', maxLength: 120 },
      { name: 'featured', label: 'Featured', type: 'boolean' },
      { name: 'sortOrder', label: 'Sort order', type: 'number' },
    ],
  },
  'faq-groups': {
    label: 'FAQ Groups',
    singular: 'FAQ group',
    description: 'Groups that organize public FAQs.',
    listColumns: ['name', 'slug', 'status'],
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true, maxLength: 120 },
      { name: 'slug', label: 'Slug', type: 'slug', required: true, maxLength: 120, createOnly: true, source: 'name' },
      { name: 'sortOrder', label: 'Sort order', type: 'number' },
    ],
  },
  faqs: {
    label: 'FAQs',
    singular: 'FAQ',
    description: 'Questions and answers grouped for public display.',
    listColumns: ['question', 'status'],
    fields: [
      { name: 'group', label: 'Group', type: 'reference', resource: 'faq-groups' },
      { name: 'question', label: 'Question', type: 'text', required: true, maxLength: 300 },
      { name: 'answer', label: 'Answer', type: 'textarea', required: true, maxLength: 5000 },
      { name: 'sortOrder', label: 'Sort order', type: 'number' },
    ],
  },
  legal: {
    label: 'Legal Documents',
    singular: 'Legal document',
    description: 'Draft until explicitly approved; publish is blocked without recorded approval.',
    listColumns: ['type', 'version', 'title', 'status'],
    legal: true,
    fields: [
      { name: 'type', label: 'Type', type: 'select', required: true, options: ['privacy', 'terms'], createOnly: true },
      { name: 'version', label: 'Version', type: 'text', required: true, maxLength: 40, createOnly: true },
      { name: 'title', label: 'Title', type: 'text', required: true, maxLength: 200 },
      { name: 'summary', label: 'Summary', type: 'textarea', maxLength: 1000 },
      { name: 'body', label: 'Body', type: 'textarea', required: true, maxLength: 200000, rows: 12 },
      { name: 'effectiveAt', label: 'Effective at', type: 'date' },
    ],
  },
};

export const RESOURCE_KEYS = Object.keys(CMS_RESOURCES);

export const RESOURCE_TAGS = {
  'home-sections': 'cms:home',
  about: 'cms:about',
  services: 'cms:services',
  categories: 'cms:blog:categories',
  articles: 'cms:articles',
  jobs: 'cms:careers',
  clients: 'cms:clients',
  testimonials: 'cms:testimonials',
  'faq-groups': 'cms:faqs',
  faqs: 'cms:faqs',
  legal: 'cms:legal',
  settings: 'cms:settings',
};

export function slugify(value) {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

export function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString();
}

export function formatBytes(value) {
  const n = Number(value || 0);
  if (!n) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(n) / Math.log(1024)));
  return `${(n / 1024 ** i).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

export function maskEmail(value) {
  const text = String(value || '');
  const [local, domain] = text.split('@');
  if (!domain) return text ? `${text.slice(0, 1)}***` : '—';
  return `${local.slice(0, 1)}***@${domain}`;
}

export function maskPhone(value) {
  const digits = String(value || '').replace(/\D/g, '');
  if (!digits) return '—';
  return digits.length <= 4 ? `****${digits}` : `****${digits.slice(-4)}`;
}

export function displayValue(item, name) {
  const value = item?.[name];
  if (name.includes('At') || name.includes('For')) return formatDate(value);
  if (value === null || value === undefined || value === '') return '—';
  if (Array.isArray(value)) return `${value.length} item${value.length === 1 ? '' : 's'}`;
  if (typeof value === 'object') return 'Configured';
  return String(value);
}

/** Convert editor state into a backend-valid payload. */
export function buildPayload(resource, state, fields, { editing = false } = {}) {
  const payload = {};
  for (const field of fields) {
    if (!(field.name in state)) continue;
    if (field.createOnly && editing) continue;
    let value = state[field.name];
    if (value === '' || value === null || value === undefined) continue;
    if (field.type === 'number' || field.type === 'seo' || field.type === 'json') {
      if (typeof value === 'string') {
        try {
          value = JSON.parse(value);
        } catch {
          payload[field.name] = value; // keep raw so validation can report it
          continue;
        }
      }
    }
    if (field.type === 'tags') value = value.split(',').map((s) => s.trim()).filter(Boolean);
    if (field.type === 'lines') value = value.split('\n').map((s) => s.trim()).filter(Boolean);
    if ((field.type === 'seo' || field.type === 'json') && value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === 0) continue;
    payload[field.name] = value;
  }
  return payload;
}

/** Initial editor state from a fetched item. */
export function initialState(fields, item = {}) {
  const state = {};
  for (const field of fields) {
    const value = item[field.name];
    if (field.type === 'json') state[field.name] = value === undefined ? '' : JSON.stringify(value, null, 2);
    else if (field.type === 'tags' || field.type === 'lines') state[field.name] = Array.isArray(value) ? value.join(field.type === 'tags' ? ', ' : '\n') : '';
    else if (field.type === 'seo') state[field.name] = JSON.stringify(value || {}, null, 2);
    else if (value === null || value === undefined) state[field.name] = '';
    else state[field.name] = value;
  }
  return state;
}

/** Client-side checks mirroring the Phase 04 Zod rules. */
export function validateCmsPayload(resource, payload, fields, { editing = false } = {}) {
  const errors = {};
  for (const field of fields) {
    if (field.createOnly && editing) continue;
    const value = payload[field.name];
    const empty = value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0);
    if (field.required && !editing && empty) {
      errors[field.name] = `${field.label} is required.`;
      continue;
    }
    if (empty) continue;
    if (field.maxLength && String(value).length > field.maxLength) {
      errors[field.name] = `Maximum ${field.maxLength} characters.`;
      continue;
    }
    if (field.pattern && !new RegExp(field.pattern).test(String(value))) {
      errors[field.name] = `Use lowercase letters, numbers and hyphens only.`;
      continue;
    }
    if (field.name === 'slug' && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(value))) {
      errors[field.name] = 'Use lowercase letters, numbers and hyphens only.';
      continue;
    }
    if (field.type === 'number') {
      const n = Number(value);
      if (!Number.isFinite(n)) errors[field.name] = 'Enter a valid number.';
      else if (field.min !== undefined && n < field.min) errors[field.name] = `Minimum ${field.min}.`;
      else if (field.max !== undefined && n > field.max) errors[field.name] = `Maximum ${field.max}.`;
    }
    if ((field.type === 'json' || field.type === 'seo') && typeof value === 'string') {
      errors[field.name] = 'Enter valid JSON.';
    }
    if ((field.type === 'json' || field.type === 'lines' || field.type === 'tags')) {
      if (!Array.isArray(value)) errors[field.name] = 'Expected a list of values.';
      else if (field.maxItems && value.length > field.maxItems) errors[field.name] = `Maximum ${field.maxItems} items.`;
    }
    if (field.type === 'seo' && typeof value !== 'object') errors[field.name] = 'Expected a JSON object.';
  }
  return errors;
}

export const cmsApi = {
  list: (resource, params = {}) => apiFetch(`/admin/cms/${resource}?${new URLSearchParams(params)}`),
  get: (resource, id, options = {}) => apiFetch(`/admin/cms/${resource}/${id}`, options).then((d) => d.item),
  create: (resource, payload) => apiFetch(`/admin/cms/${resource}`, { method: 'POST', body: JSON.stringify(payload) }).then((d) => d.item),
  update: (resource, id, payload) => apiFetch(`/admin/cms/${resource}/${id}`, { method: 'PUT', body: JSON.stringify(payload) }).then((d) => d.item),
  remove: (resource, id) => apiFetch(`/admin/cms/${resource}/${id}`, { method: 'DELETE' }),
  publish: (resource, id) => apiFetch(`/admin/cms/${resource}/${id}/publish`, { method: 'POST' }).then((d) => d.item),
  unpublish: (resource, id) => apiFetch(`/admin/cms/${resource}/${id}/unpublish`, { method: 'POST' }).then((d) => d.item),
  approveLegal: (id, payload) => apiFetch(`/admin/cms/legal/${id}/approve`, { method: 'POST', body: JSON.stringify(payload) }).then((d) => d.item),
  getSettings: () => apiFetch('/admin/cms/settings').then((d) => d.item),
  saveSettings: (payload) => apiFetch('/admin/cms/settings', { method: 'PUT', body: JSON.stringify(payload) }).then((d) => d.item),
  listMedia: (params = {}) => apiFetch(`/admin/cms/media?${new URLSearchParams(params)}`),
  listEnquiries: (params = {}) => apiFetch(`/admin/cms/enquiries?${new URLSearchParams(params)}`),
  updateEnquiry: (id, payload) => apiFetch(`/admin/cms/enquiries/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }).then((d) => d.item),
  deleteEnquiry: (id) => apiFetch(`/admin/cms/enquiries/${id}`, { method: 'DELETE' }),
  listApplications: (params = {}) => apiFetch(`/admin/cms/applications?${new URLSearchParams(params)}`),
  updateApplication: (id, payload) => apiFetch(`/admin/cms/applications/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }).then((d) => d.item),
  deleteApplication: (id) => apiFetch(`/admin/cms/applications/${id}`, { method: 'DELETE' }),
  getCvAccessUrl: (id) => apiFetch(`/admin/cms/documents/${id}/access-url`, { method: 'POST', body: JSON.stringify({}) }),
  deleteCv: (id) => apiFetch(`/admin/cms/documents/${id}`, { method: 'DELETE' }),
  revalidate: (tags) => apiFetch('/admin/cms/revalidate', { method: 'POST', body: JSON.stringify({ tags }) }),
  previewGrant: (resource, id) => apiFetch(`/admin/cms/${resource}/${id}/preview-grant`, { method: 'POST' }),
};
