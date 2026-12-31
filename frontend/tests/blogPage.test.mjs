import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { buildBlogHref, estimateReadingTime, selectFeaturedAndGrid } from '../src/lib/blog.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const page = readFileSync(join(root, 'src/app/blog/page.js'), 'utf8');

test('buildBlogHref preserves search/category and omits default page', () => {
  assert.equal(buildBlogHref({}), '/blog');
  assert.equal(buildBlogHref({ category: 'planning' }), '/blog?category=planning');
  assert.equal(buildBlogHref({ search: 'stockout risk' }), '/blog?search=stockout+risk');
  assert.equal(buildBlogHref({ category: 'planning', search: 'stockout', page: 2 }), '/blog?category=planning&search=stockout&page=2');
  assert.equal(buildBlogHref({ category: 'planning', page: 1 }), '/blog?category=planning');
});

test('featured article is selected only for the default first page view', () => {
  const items = [{ slug: 'a' }, { slug: 'b' }, { slug: 'c' }];
  const selected = selectFeaturedAndGrid(items, { page: '1', category: '', search: '' });
  assert.deepEqual(selected.featured, { slug: 'a' });
  assert.deepEqual(selected.gridItems, [{ slug: 'b' }, { slug: 'c' }]);
});

test('search and category filters disable featured treatment and keep results in grid', () => {
  const items = [{ slug: 'a' }, { slug: 'b' }];
  assert.equal(selectFeaturedAndGrid(items, { page: '1', category: 'ops', search: '' }).featured, null);
  assert.deepEqual(selectFeaturedAndGrid(items, { page: '1', category: 'ops', search: '' }).gridItems, items);
  assert.equal(selectFeaturedAndGrid(items, { page: '1', category: '', search: 'demand' }).featured, null);
  assert.equal(selectFeaturedAndGrid(items, { page: '2', category: '', search: '' }).featured, null);
});

test('empty CMS response does not produce a featured article', () => {
  const selected = selectFeaturedAndGrid([], { page: '1', category: '', search: '' });
  assert.equal(selected.featured, null);
  assert.deepEqual(selected.gridItems, []);
});

test('reading time is shown only when there is meaningful text', () => {
  assert.equal(estimateReadingTime({ excerpt: 'Short teaser' }), null);
  assert.equal(estimateReadingTime({ excerpt: Array(80).fill('word').join(' ') }), 1);
  assert.equal(estimateReadingTime({ body: Array(440).fill('word').join(' ') }), 2);
});

test('blog page preserves CMS wiring, navigation-safe links, and key UI states', () => {
  assert.match(page, /publicCmsFetch\('\/articles'/);
  assert.match(page, /publicCmsFetch\('\/blog\/categories'/);
  assert.match(page, /tags: \['cms:blog', 'cms:articles'\], revalidate: 900/);
  assert.match(page, /tags: \['cms:blog', 'cms:blog:categories'\], revalidate: 900/);
  assert.match(page, /export const metadata/);
  assert.match(page, /alternates: \{ canonical: '\/blog' \}/);
  assert.match(page, /FORECASTIQ INSIGHTS/);
  assert.match(page, /Smarter Inventory\./);
  assert.match(page, /All Articles/);
  assert.match(page, /Search articles/);
  assert.match(page, /Clear/);
  assert.match(page, /No articles match your filters/);
  assert.match(page, /No articles published yet/);
  assert.match(page, /Ready to Take Control of Your Inventory\?/);
  assert.match(page, /href="\/dashboard"/);
  assert.match(page, /href=\{postHref\(post\)\}/);
  assert.match(page, /selectFeaturedAndGrid/);
  assert.doesNotMatch(page, /href="\/signup"|href="\/register"/);
});
