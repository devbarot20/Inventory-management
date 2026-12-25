import { createHash, timingSafeEqual } from 'node:crypto';

/**
 * Secure shared-secret CMS cache revalidation contract.
 * Backend calls POST /api/revalidate with header `x-cms-revalidate-secret`
 * and JSON body `{ tags }` (subset of the CMS cache tags used by frontend pages).
 */

export const MAX_TAGS = 50;
export const MAX_TAG_LENGTH = 64;

// Strict allowlist: only CMS cache tags declared by public frontend fetches/backend CMS cache headers.
const TAG_PATTERN =
  /^cms:(?:home|about|services|service:[a-z0-9-]{1,48}|blog|blog:categories|articles|article:[a-z0-9-]{1,48}|careers|career:[a-z0-9-]{1,48}|clients|testimonials|faqs|legal|legal:(?:privacy|terms)|settings)$/;

// Only literal public page paths may be revalidated by path; no dynamic segments, query strings, or traversal.
const ALLOWED_PATHS = new Set([
  '/',
  '/about',
  '/services',
  '/blog',
  '/careers',
  '/clients',
  '/testimonials',
  '/faq',
  '/privacy',
  '/terms',
  '/contact',
]);

function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers },
  });
}

export function methodNotAllowed() {
  return json({ ok: false, error: 'method_not_allowed' }, 405, { allow: 'POST' });
}

export function isValidRevalidateSecret(provided, expected) {
  if (typeof provided !== 'string' || !provided || typeof expected !== 'string' || !expected) {
    return false;
  }
  const a = createHash('sha256').update(provided).digest();
  const b = createHash('sha256').update(expected).digest();
  return timingSafeEqual(a, b);
}

export function validateRevalidationPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'invalid_body' };
  }

  const tags = body.tags === undefined ? [] : body.tags;
  const paths = body.paths === undefined ? [] : body.paths;
  if (!Array.isArray(tags) || !Array.isArray(paths)) {
    return { error: 'invalid_body' };
  }
  if (tags.length > MAX_TAGS || paths.length > MAX_TAGS) {
    return { error: 'too_many_items' };
  }

  const cleanTags = [];
  for (const tag of tags) {
    if (
      typeof tag !== 'string' ||
      tag.length > MAX_TAG_LENGTH ||
      tag !== tag.trim() ||
      !TAG_PATTERN.test(tag)
    ) {
      return { error: 'invalid_tag' };
    }
    cleanTags.push(tag);
  }

  const cleanPaths = [];
  for (const path of paths) {
    if (typeof path !== 'string' || !ALLOWED_PATHS.has(path)) {
      return { error: 'invalid_path' };
    }
    cleanPaths.push(path);
  }

  if (cleanTags.length === 0 && cleanPaths.length === 0) {
    return { error: 'empty_selection' };
  }

  return { tags: [...new Set(cleanTags)], paths: [...new Set(cleanPaths)] };
}

async function handleRevalidate(request, { secret, revalidateTag, revalidatePath }) {
  if (request.method !== 'POST') return methodNotAllowed();

  // Missing secret must never be reported as a successful revalidation.
  if (!secret) {
    return json({ ok: false, error: 'revalidation_not_configured' }, 503);
  }

  const provided = request.headers?.get?.('x-cms-revalidate-secret');
  if (!isValidRevalidateSecret(provided, secret)) {
    return json({ ok: false, error: 'unauthorized' }, 401);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: 'invalid_json' }, 400);
  }

  const validated = validateRevalidationPayload(body);
  if (validated.error) {
    return json({ ok: false, error: validated.error }, 400);
  }

  try {
    // `{ expire: 0 }` is the Next.js 16 Route Handler profile for immediate invalidation.
    for (const tag of validated.tags) revalidateTag(tag, { expire: 0 });
    for (const path of validated.paths) revalidatePath(path);
  } catch {
    // Never echo upstream error messages (they may contain secret/config details).
    return json({ ok: false, error: 'revalidation_failed' }, 502);
  }

  return json({
    ok: true,
    revalidated: { tags: validated.tags, paths: validated.paths },
    count: validated.tags.length + validated.paths.length,
  });
}

export { handleRevalidate as handleRevalidateRequest };
