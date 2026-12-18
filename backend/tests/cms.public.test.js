'use strict';

const request = require('supertest');
const createApp = require('../src/app');
const { startTestDB, clearTestDB, stopTestDB } = require('./helpers/db');
const { User } = require('../src/models');

const app = createApp();

async function registerAdmin(email = 'admin@example.com') {
  await request(app).post('/api/auth/register').send({ name: 'Admin', email, password: 'Password123!' });
  await User.updateOne({ email: email.toLowerCase() }, { $set: { role: 'admin' } });
  const login = await request(app).post('/api/auth/login').send({ email, password: 'Password123!' });
  return login.body.token;
}

beforeAll(startTestDB);
afterEach(clearTestDB);
afterAll(stopTestDB);

describe('CMS public read APIs (Phase 05)', () => {
  test('public endpoints expose only published content and set cache headers', async () => {
    const admin = await registerAdmin();

    const draft = await request(app).post('/api/admin/cms/services').set('Authorization', `Bearer ${admin}`).send({ name: 'Draft Svc', slug: 'draft-svc', summary: 'draft' });
    expect(draft.status).toBe(201);

    const published = await request(app).post('/api/admin/cms/services').set('Authorization', `Bearer ${admin}`).send({ name: 'Live Svc', slug: 'live-svc', summary: 'live' });
    expect(published.status).toBe(201);
    const pub = await request(app).post(`/api/admin/cms/services/${published.body.item.id}/publish`).set('Authorization', `Bearer ${admin}`);
    expect(pub.status).toBe(200);

    const list = await request(app).get('/api/services');
    expect(list.status).toBe(200);
    expect(list.headers['cache-control']).toMatch(/public/);
    expect(list.headers['cache-tag']).toMatch(/cms:services/);
    expect(list.body.total).toBe(1);
    expect(list.body.items[0].slug).toBe('live-svc');
    expect(list.body.items[0].status).toBeUndefined();
    expect(list.body.items[0].deletedAt).toBeUndefined();
    expect(list.body.items[0].createdBy).toBeUndefined();

    const draftSlug = await request(app).get('/api/services/draft-svc');
    expect(draftSlug.status).toBe(404);

    const liveSlug = await request(app).get('/api/services/live-svc');
    expect(liveSlug.status).toBe(200);
    expect(liveSlug.body.item.name).toBe('Live Svc');
  });

  test('public blog/articles endpoints support pagination/filtering and hide unpublished', async () => {
    const admin = await registerAdmin();
    const cat = await request(app).post('/api/admin/cms/categories').set('Authorization', `Bearer ${admin}`).send({ name: 'News', slug: 'news' });
    const catId = cat.body.item.id;
    await request(app).post(`/api/admin/cms/categories/${catId}/publish`).set('Authorization', `Bearer ${admin}`);

    const a1 = await request(app).post('/api/admin/cms/articles').set('Authorization', `Bearer ${admin}`).send({ title: 'Hello', slug: 'hello', excerpt: 'x', category: catId, tags: ['ops'], body: 'secret-body' });
    await request(app).post(`/api/admin/cms/articles/${a1.body.item.id}/publish`).set('Authorization', `Bearer ${admin}`);
    await request(app).post('/api/admin/cms/articles').set('Authorization', `Bearer ${admin}`).send({ title: 'Draft', slug: 'draft', excerpt: 'x', category: catId, body: 'draft-body' });

    const list = await request(app).get('/api/articles?category=news&page=1&limit=10');
    expect(list.status).toBe(200);
    expect(list.body.total).toBe(1);
    expect(list.body.items[0].slug).toBe('hello');
    expect(list.body.items[0].body).toBeUndefined(); // list should not expose body
    expect(list.headers['cache-tag']).toMatch(/cms:articles/);

    const detail = await request(app).get('/api/articles/hello');
    expect(detail.status).toBe(200);
    expect(detail.body.item.body).toBe('secret-body');
    expect(detail.body.item.category.slug).toBe('news');

    const draft = await request(app).get('/api/articles/draft');
    expect(draft.status).toBe(404);
  });

  test('public careers hide closed/draft jobs and never expose applications/PII endpoints', async () => {
    const admin = await registerAdmin();
    const open = await request(app).post('/api/admin/cms/jobs').set('Authorization', `Bearer ${admin}`).send({ title: 'Engineer', slug: 'engineer', description: 'Build' });
    await request(app).post(`/api/admin/cms/jobs/${open.body.item.id}/publish`).set('Authorization', `Bearer ${admin}`);
    await request(app).post('/api/admin/cms/jobs').set('Authorization', `Bearer ${admin}`).send({ title: 'Hidden', slug: 'hidden', description: 'Nope' });

    const list = await request(app).get('/api/careers');
    expect(list.status).toBe(200);
    expect(list.body.total).toBe(1);
    expect(list.body.items[0].slug).toBe('engineer');

    const detail = await request(app).get('/api/careers/engineer');
    expect(detail.status).toBe(200);
    expect(detail.body.item.title).toBe('Engineer');

    const hidden = await request(app).get('/api/careers/hidden');
    expect(hidden.status).toBe(404);

    // public should not be able to read admin applications inbox
    const apps = await request(app).get('/api/admin/cms/applications');
    expect(apps.status).toBe(401);
  });

  test('public settings/home/about/clients/testimonials/faqs/legal return safe published content only', async () => {
    const admin = await registerAdmin();

    await request(app).put('/api/admin/cms/settings').set('Authorization', `Bearer ${admin}`).send({ siteName: 'ForecastIQ', contactEmail: 'forecastiq.team@gmail.com', navigation: [{ label: 'Home', href: '/' }] });

    const home = await request(app).post('/api/admin/cms/home-sections').set('Authorization', `Bearer ${admin}`).send({ key: 'hero', type: 'hero', title: 'Hi', status: 'in_review' });
    await request(app).post(`/api/admin/cms/home-sections/${home.body.item.id}/publish`).set('Authorization', `Bearer ${admin}`);
    await request(app).post('/api/admin/cms/home-sections').set('Authorization', `Bearer ${admin}`).send({ key: 'draft-hero', type: 'hero', title: 'Draft' });

    const about = await request(app).post('/api/admin/cms/about').set('Authorization', `Bearer ${admin}`).send({ heading: 'About us', story: 'Story' });
    await request(app).post(`/api/admin/cms/about/${about.body.item.id}/publish`).set('Authorization', `Bearer ${admin}`);

    const client = await request(app).post('/api/admin/cms/clients').set('Authorization', `Bearer ${admin}`).send({ name: 'Acme', slug: 'acme' });
    await request(app).post(`/api/admin/cms/clients/${client.body.item.id}/publish`).set('Authorization', `Bearer ${admin}`);

    const testimonial = await request(app).post('/api/admin/cms/testimonials').set('Authorization', `Bearer ${admin}`).send({ quote: 'Great', authorName: 'A' });
    await request(app).post(`/api/admin/cms/testimonials/${testimonial.body.item.id}/publish`).set('Authorization', `Bearer ${admin}`);

    const group = await request(app).post('/api/admin/cms/faq-groups').set('Authorization', `Bearer ${admin}`).send({ name: 'General', slug: 'general' });
    await request(app).post(`/api/admin/cms/faq-groups/${group.body.item.id}/publish`).set('Authorization', `Bearer ${admin}`);
    const faq = await request(app).post('/api/admin/cms/faqs').set('Authorization', `Bearer ${admin}`).send({ group: group.body.item.id, question: 'Q?', answer: 'A' });
    await request(app).post(`/api/admin/cms/faqs/${faq.body.item.id}/publish`).set('Authorization', `Bearer ${admin}`);

    const legal = await request(app).post('/api/admin/cms/legal').set('Authorization', `Bearer ${admin}`).send({ type: 'privacy', version: 'v1', title: 'Privacy', body: 'Legal body' });
    await request(app).post(`/api/admin/cms/legal/${legal.body.item.id}/approve`).set('Authorization', `Bearer ${admin}`).send({ approvalType: 'owner_fallback', note: 'ok' });
    await request(app).post(`/api/admin/cms/legal/${legal.body.item.id}/publish`).set('Authorization', `Bearer ${admin}`);
    await request(app).post('/api/admin/cms/legal').set('Authorization', `Bearer ${admin}`).send({ type: 'terms', version: 'v1', title: 'Terms', body: 'Draft terms' });

    const settings = await request(app).get('/api/site/settings');
    expect(settings.status).toBe(200);
    expect(settings.body.item.siteName).toBe('ForecastIQ');
    expect(settings.body.item.key).toBeUndefined();

    const homeRes = await request(app).get('/api/home/sections');
    expect(homeRes.status).toBe(200);
    expect(homeRes.body.items).toHaveLength(1);
    expect(homeRes.body.items[0].key).toBe('hero');

    const aboutRes = await request(app).get('/api/about');
    expect(aboutRes.status).toBe(200);
    expect(aboutRes.body.item.heading).toBe('About us');

    const clients = await request(app).get('/api/clients');
    expect(clients.status).toBe(200);
    expect(clients.body.items[0].name).toBe('Acme');

    const testimonials = await request(app).get('/api/testimonials');
    expect(testimonials.status).toBe(200);
    expect(testimonials.body.items[0].authorName).toBe('A');

    const faqs = await request(app).get('/api/faqs');
    expect(faqs.status).toBe(200);
    expect(faqs.body.groups[0].name).toBe('General');
    expect(faqs.body.groups[0].items[0].question).toBe('Q?');

    const privacy = await request(app).get('/api/legal/privacy');
    expect(privacy.status).toBe(200);
    expect(privacy.body.item.version).toBe('v1');

    const terms = await request(app).get('/api/legal/terms');
    expect(terms.status).toBe(404); // draft/unapproved not exposed
  });
});
