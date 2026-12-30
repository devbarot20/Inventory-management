import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  createPublicCmsFetch,
  normalizeApiUrl,
  readCmsResponse,
} from '../src/lib/publicCmsFetch.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');

/**
 * Mirrors React.cache() argument-keying semantics (by identity for objects,
 * by value for primitives) with a fresh per-request scope.
 */
function createPrimitiveRequestCache() {
  return (fn) => {
    const rootNode = { children: new Map(), objectChildren: new WeakMap(), status: 0, value: undefined };
    return (...args) => {
      let node = rootNode;
      for (const arg of args) {
        const cache = arg !== null && typeof arg === 'object'
          ? node.objectChildren
          : node.children;
        let next = cache.get(arg);
        if (!next) {
          next = { children: new Map(), objectChildren: new WeakMap(), status: 0, value: undefined };
          cache.set(arg, next);
        }
        node = next;
      }
      if (node.status === 1) return node.value;
      node.status = 1;
      node.value = fn(...args);
      return node.value;
    };
  };
}

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

function makeFetcher(handler) {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    return handler(url, options, calls.length);
  };
  const publicCmsFetch = createPublicCmsFetch({
    apiUrl: 'https://cms.example/api/',
    fetchImpl,
    cacheImpl: createPrimitiveRequestCache(),
  });
  return { calls, publicCmsFetch };
}

test('normalizeApiUrl accepts base URLs with or without /api and trailing slashes', () => {
  assert.equal(normalizeApiUrl('https://cms.example/api'), 'https://cms.example/api');
  assert.equal(normalizeApiUrl('https://cms.example/api//'), 'https://cms.example/api');
  assert.equal(normalizeApiUrl('https://cms.example'), 'https://cms.example/api');
  assert.equal(normalizeApiUrl('http://localhost:5001'), 'http://localhost:5001/api');
});

test('identical CMS requests with distinct option objects share one upstream fetch', async () => {
  const { calls, publicCmsFetch } = makeFetcher(() => jsonResponse({ item: { title: 'About' } }));

  // Simulates generateMetadata() and the page render calling with fresh inline options.
  const [metadata, page] = await Promise.all([
    publicCmsFetch('/about', { tags: ['cms:about'], revalidate: 300 }),
    publicCmsFetch('/about', { tags: ['cms:about'], revalidate: 300 }),
  ]);

  assert.deepEqual(metadata, { data: { item: { title: 'About' } }, error: null, notFound: false });
  assert.deepEqual(page, metadata);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://cms.example/api/about');
  assert.deepEqual(calls[0].options, {
    next: { revalidate: 300, tags: ['cms:about'] },
    headers: { Accept: 'application/json' },
  });
});

test('different paths, queries, tags, and revalidate windows do not collide', async () => {
  const { calls, publicCmsFetch } = makeFetcher((url) => jsonResponse({ url }));

  await publicCmsFetch('/about', { tags: ['cms:about'], revalidate: 300 });
  await publicCmsFetch('/about', { tags: ['cms:about'], revalidate: 600 });
  await publicCmsFetch('/about', { tags: ['cms:other'], revalidate: 300 });
  await publicCmsFetch('/articles', { tags: ['cms:blog'], revalidate: 300, query: { page: 1 } });
  await publicCmsFetch('/articles', { tags: ['cms:blog'], revalidate: 300, query: { page: 2 } });

  assert.equal(calls.length, 5);
  assert.deepEqual(calls.map((c) => c.url), [
    'https://cms.example/api/about',
    'https://cms.example/api/about',
    'https://cms.example/api/about',
    'https://cms.example/api/articles?page=1',
    'https://cms.example/api/articles?page=2',
  ]);
  assert.equal(calls[1].options.next.revalidate, 600);
  assert.deepEqual(calls[2].options.next.tags, ['cms:other']);
});

test('response and error handling preserve existing public CMS semantics', async () => {
  assert.deepEqual(await readCmsResponse(jsonResponse({ error: { message: 'Not here' } }, 404)), {
    data: null,
    error: null,
    notFound: true,
  });
  assert.deepEqual(
    await readCmsResponse(jsonResponse({ error: { message: 'Too Many Requests' } }, 429)),
    { data: null, error: 'Too Many Requests', notFound: false },
  );
  assert.deepEqual(
    await readCmsResponse({ ok: false, status: 503, json: async () => null }),
    { data: null, error: 'Request failed (503)', notFound: false },
  );

  const { publicCmsFetch } = makeFetcher(() => {
    throw new Error('fetch failed');
  });
  assert.deepEqual(await publicCmsFetch('/site/settings'), {
    data: null,
    error: 'fetch failed',
    notFound: false,
  });
});

test('homepage no longer retries site settings on the backend after a failed fetch', () => {
  const home = readFileSync(join(root, 'src/app/page.js'), 'utf8');
  const lib = readFileSync(join(root, 'src/lib/publicCms.js'), 'utf8');

  assert.match(lib, /createPublicCmsFetch\(/);
  assert.match(lib, /export function defaultPublicSiteSettings/);
  assert.match(lib, /export async function getPublicSiteSettings/);
  assert.match(lib, /tags: \['cms:settings'\], revalidate: 300/);
  assert.match(home, /settingsRes\.data\?\.item \|\| defaultPublicSiteSettings\(\)/);
  assert.doesNotMatch(home, /getPublicSiteSettings/);
});

test('duplicate generateMetadata and page fetch sites retain tags and revalidation', () => {
  const pages = [
    'src/app/about/page.js',
    'src/app/contact/page.js',
    'src/app/privacy/page.js',
    'src/app/terms/page.js',
    'src/app/blog/[slug]/page.js',
    'src/app/careers/[slug]/page.js',
    'src/app/services/[slug]/page.js',
  ];
  for (const relPath of pages) {
    const source = readFileSync(join(root, relPath), 'utf8');
    assert.match(source, /export async function generateMetadata/, relPath);
    assert.match(source, /revalidate: 300/, relPath);
    assert.match(source, /publicCmsFetch/, relPath);
  }
});
