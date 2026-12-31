export function estimateReadingTime(post) {
  const source = String(post?.body || '').trim() || String(post?.excerpt || '').trim();
  const words = source ? source.split(/\s+/).filter(Boolean).length : 0;
  // Only show reading time when we have enough text to estimate meaningfully (body or a long excerpt).
  if (!words || (!post?.body && words < 60)) return null;
  return Math.max(1, Math.round(words / 220));
}

export function coverImage(post) {
  return (
    post?.coverMedia?.deliveryUrl ||
    post?.cover?.deliveryUrl ||
    post?.coverImage?.url ||
    post?.coverImageUrl ||
    post?.image?.url ||
    post?.imageUrl ||
    null
  );
}

export function postHref(post) {
  return `/blog/${encodeURIComponent(post?.slug || '')}`;
}

export function buildBlogHref({ category = '', search = '', page = '1' } = {}) {
  const params = new URLSearchParams();
  if (category) params.set('category', category);
  if (search) params.set('search', search);
  const pageStr = String(page || '1');
  if (pageStr !== '1') params.set('page', pageStr);
  const qs = params.toString();
  return qs ? `/blog?${qs}` : '/blog';
}

export function selectFeaturedAndGrid(items = [], { page = '1', category = '', search = '' } = {}) {
  const isFirstPage = String(page || '1') === '1';
  const hasFilters = Boolean(String(category || '').trim() || String(search || '').trim());
  const featured = isFirstPage && !hasFilters && items.length > 0 ? items[0] : null;
  const gridItems = featured ? items.slice(1) : items;
  return { featured, gridItems, isFirstPage, hasFilters };
}
