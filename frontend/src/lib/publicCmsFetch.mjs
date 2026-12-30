import { cache } from 'react';

export function normalizeApiUrl(rawApiUrl = 'http://localhost:5001/api') {
  const cleanUrl = String(rawApiUrl).trim().replace(/\/+$/, '');
  return cleanUrl.endsWith('/api') ? cleanUrl : `${cleanUrl}/api`;
}

export async function readCmsResponse(res) {
  if (!res.ok) {
    if (res.status === 404) return { data: null, error: null, notFound: true };
    const body = await res.json().catch(() => null);
    return { data: null, error: body?.error?.message || `Request failed (${res.status})`, notFound: false };
  }
  return { data: await res.json(), error: null, notFound: false };
}

/**
 * Creates a per-request deduplicated public CMS fetcher.
 *
 * React.cache() keys object arguments by identity, so the fetch options are
 * normalized to primitives (url, revalidate, serialized tags) before entering
 * the cached helper. Identical CMS requests made by generateMetadata() and the
 * page render share one upstream fetch without changing tags, revalidation,
 * or error handling.
 */
export function createPublicCmsFetch({
  apiUrl = 'http://localhost:5001/api',
  fetchImpl = fetch,
  cacheImpl = cache,
} = {}) {
  const baseUrl = normalizeApiUrl(apiUrl);
  const cachedFetch = cacheImpl(async (url, revalidate, serializedTags) => {
    const res = await fetchImpl(url, {
      next: { revalidate, tags: JSON.parse(serializedTags) },
      headers: { Accept: 'application/json' },
    });
    return readCmsResponse(res);
  });

  return async function publicCmsFetch(path, { tags = [], revalidate = 900, query = {} } = {}) {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) {
      if (v === undefined || v === null || v === '') continue;
      params.set(k, String(v));
    }
    const qs = params.toString();
    const normalized = path.startsWith('/') ? path : `/${path}`;
    const url = `${baseUrl}${normalized}${qs ? `?${qs}` : ''}`;
    try {
      return await cachedFetch(url, revalidate, JSON.stringify(tags));
    } catch (err) {
      return { data: null, error: err?.message || 'Could not load content', notFound: false };
    }
  };
}
