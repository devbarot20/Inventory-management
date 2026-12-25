import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { handleRevalidateRequest, methodNotAllowed } from '../src/lib/revalidation.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const secret = 'super-secret-cms-revalidation-value';

function makeRequest(body, options = {}) {
  const method = options.method || 'POST';
  const headerSecret = 'headerSecret' in options ? options.headerSecret : secret;
  return new Request('http://localhost:3000/api/revalidate', {
    method,
    headers: {
      'content-type': 'application/json',
      ...(headerSecret ? { 'x-cms-revalidate-secret': headerSecret } : {}),
    },
    body: method === 'POST' || method === 'PUT' || method === 'PATCH' ? JSON.stringify(body) : undefined,
  });
}

function makeDeps(overrides = {}) {
  const calls = { tags: [], paths: [] };
  return {
    calls,
    deps: {
      secret,
      revalidateTag: (tag, profile) => calls.tags.push([tag, profile]),
      revalidatePath: (path) => calls.paths.push(path),
      ...overrides,
    },
  };
}

async function readJson(res) {
  const text = await res.text();
  return { status: res.status, headers: res.headers, body: JSON.parse(text), text };
}

test('valid authorized revalidation invalidates only permitted tags and paths', async () => {
  const { calls, deps } = makeDeps();
  const res = await handleRevalidateRequest(
    makeRequest({ tags: ['cms:settings', 'cms:article:summer-sale'], paths: ['/blog'] }),
    deps,
  );
  const out = await readJson(res);
  assert.equal(out.status, 200);
  assert.deepEqual(out.body, {
    ok: true,
    revalidated: { tags: ['cms:settings', 'cms:article:summer-sale'], paths: ['/blog'] },
    count: 3,
  });
  assert.deepEqual(calls.tags, [
    ['cms:settings', { expire: 0 }],
    ['cms:article:summer-sale', { expire: 0 }],
  ]);
  assert.deepEqual(calls.paths, ['/blog']);
  assert.equal(out.text.includes(secret), false);
});

test('missing secret on the server returns 503 and never reports success', async () => {
  const { calls, deps } = makeDeps({ secret: undefined });
  const res = await handleRevalidateRequest(makeRequest({ tags: ['cms:settings'] }), deps);
  const out = await readJson(res);
  assert.equal(out.status, 503);
  assert.equal(out.body.ok, false);
  assert.equal(out.body.error, 'revalidation_not_configured');
  assert.equal(calls.tags.length, 0);
  assert.equal(calls.paths.length, 0);
});

test('invalid or missing client secret returns 401 without revalidating', async () => {
  for (const headerSecret of [undefined, '', 'wrong-secret', `${secret}x`]) {
    const { calls, deps } = makeDeps();
    const res = await handleRevalidateRequest(makeRequest({ tags: ['cms:settings'] }, { headerSecret }), deps);
    const out = await readJson(res);
    assert.equal(out.status, 401);
    assert.equal(out.body.ok, false);
    assert.equal(out.body.error, 'unauthorized');
    assert.equal(calls.tags.length, 0);
    assert.equal(out.text.includes(secret), false);
  }
});

test('invalid tags are rejected with 400 and no cache invalidation', async () => {
  const invalidTags = [
    '*',
    'anything',
    'cms:unknown',
    'cms:settings;drop',
    'cms:service:../../admin',
    'cms:settings?x=1',
    'cms:service:UPPERCASE',
    `cms:${'a'.repeat(80)}`,
    42,
    null,
  ];
  for (const tag of invalidTags) {
    const { calls, deps } = makeDeps();
    const res = await handleRevalidateRequest(makeRequest({ tags: ['cms:settings', tag] }), deps);
    const out = await readJson(res);
    assert.equal(out.status, 400, `tag ${String(tag)}`);
    assert.equal(out.body.error, 'invalid_tag');
    assert.equal(calls.tags.length, 0);
  }
});

test('invalid paths are rejected with 400 and no cache invalidation', async () => {
  const invalidPaths = [
    '/admin/settings',
    '/api/revalidate',
    '/blog/../../admin',
    '/blog?draft=true',
    '/services/[slug]',
    'https://evil.test/',
    '//evil.test',
    7,
  ];
  for (const path of invalidPaths) {
    const { calls, deps } = makeDeps();
    const res = await handleRevalidateRequest(makeRequest({ tags: ['cms:settings'], paths: [path] }), deps);
    const out = await readJson(res);
    assert.equal(out.status, 400, `path ${String(path)}`);
    assert.equal(out.body.error, 'invalid_path');
    assert.equal(calls.tags.length, 0);
    assert.equal(calls.paths.length, 0);
  }
});

test('unsupported HTTP methods return structured 405', async () => {
  const { calls, deps } = makeDeps();
  for (const method of ['GET', 'PUT', 'PATCH', 'DELETE']) {
    const res = await handleRevalidateRequest(makeRequest({ tags: ['cms:settings'] }, { method }), deps);
    const out = await readJson(res);
    assert.equal(out.status, 405, method);
    assert.equal(out.body.ok, false);
    assert.equal(out.body.error, 'method_not_allowed');
    assert.equal(out.headers.get('allow'), 'POST');
  }
  const direct = await readJson(methodNotAllowed());
  assert.equal(direct.status, 405);
  assert.equal(calls.tags.length, 0);
});

test('malformed body, empty selection, and too many tags fail safely', async () => {
  const cases = [
    [{ tags: 'cms:settings' }, 'invalid_body'],
    [{}, 'empty_selection'],
    [{ tags: [] }, 'empty_selection'],
    [{ tags: Array.from({ length: 51 }, (_, i) => `cms:service:s${i}`) }, 'too_many_items'],
    [null, 'invalid_body'],
  ];
  for (const [body, error] of cases) {
    const { deps } = makeDeps();
    const res = await handleRevalidateRequest(makeRequest(body), deps);
    const out = await readJson(res);
    assert.equal(out.status, 400);
    assert.equal(out.body.error, error);
    assert.equal(out.text.includes(secret), false);
  }
});

test('failure in the revalidation API returns safe 502 without secret or upstream details', async () => {
  const { deps } = makeDeps({
    revalidateTag: () => {
      throw new Error(`boom with ${secret} and internal config`);
    },
  });
  const res = await handleRevalidateRequest(makeRequest({ tags: ['cms:settings'] }), deps);
  const out = await readJson(res);
  assert.equal(out.status, 502);
  assert.equal(out.body.ok, false);
  assert.equal(out.body.error, 'revalidation_failed');
  assert.equal(out.text.includes(secret), false);
  assert.equal(out.text.includes('boom'), false);
});

test('frontend route and backend forwarding contract match exactly', () => {
  const route = readFileSync(join(here, '../src/app/api/revalidate/route.js'), 'utf8');
  const backend = readFileSync(
    join(here, '../../backend/src/controllers/cms/cms.extras.controller.js'),
    'utf8',
  );
  const forwarding = backend.slice(backend.indexOf('exports.revalidate'));

  assert.match(forwarding, /new URL\('\/api\/revalidate', nextUrl\)/);
  assert.match(forwarding, /method: 'POST'/);
  assert.match(forwarding, /'x-cms-revalidate-secret': secret/);
  assert.match(forwarding, /body: JSON\.stringify\(\{ tags \}\)/);
  assert.match(forwarding, /process\.env\.CMS_REVALIDATE_SECRET/);

  assert.doesNotMatch(route, /export const (runtime|dynamic)\s*=/);
  assert.match(route, /process\.env\.CMS_REVALIDATE_SECRET/);
  assert.doesNotMatch(route, /NEXT_PUBLIC_/);
  assert.match(route, /revalidateTag/);
  assert.match(route, /revalidatePath/);
});
