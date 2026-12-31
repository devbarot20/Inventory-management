import Link from 'next/link';
import { publicCmsFetch, formatCmsDate } from '@/lib/publicCms';
import { PublicEmptyState, PublicErrorState } from '@/components/public/PublicPrimitives';
import { buildBlogHref, coverImage, estimateReadingTime, postHref, selectFeaturedAndGrid } from '@/lib/blog';

export const metadata = {
  title: 'Blog | ForecastIQ',
  description: 'Practical guides on flash-sale planning, demand forecasting and stock decisions.',
  alternates: { canonical: '/blog' },
};

function CategoryPill({ href, active, children }) {
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={[
        'inline-flex shrink-0 items-center rounded-full border px-4 py-2 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-950',
        active
          ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm shadow-indigo-600/20 dark:border-indigo-500 dark:bg-indigo-500'
          : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-indigo-500/40 dark:hover:bg-indigo-500/10 dark:hover:text-indigo-300',
      ].join(' ')}
    >
      {children}
    </Link>
  );
}

function ArticleMeta({ post, className = '' }) {
  const minutes = estimateReadingTime(post);
  return (
    <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500 dark:text-zinc-400 ${className}`}>
      {post?.publishedAt ? <time dateTime={post.publishedAt}>{formatCmsDate(post.publishedAt)}</time> : <span>ForecastIQ Editorial</span>}
      {minutes ? (
        <>
          <span aria-hidden="true" className="h-1 w-1 rounded-full bg-slate-300 dark:bg-zinc-600" />
          <span>{minutes} min read</span>
        </>
      ) : null}
    </div>
  );
}

function CoverArt({ post, className = '', priority = false }) {
  const src = coverImage(post);
  const label = post?.category?.name || 'FORECASTIQ INSIGHTS';
  return (
    <div className={`relative overflow-hidden bg-slate-100 dark:bg-zinc-800 ${className}`}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- CMS cover URLs may come from configured public media hosts.
        <img
          src={src}
          alt={post?.title ? `Cover image for ${post.title}` : 'Article cover image'}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-[1.02]"
        />
      ) : (
        <div className="absolute inset-0">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(99,102,241,0.35),transparent_38%),radial-gradient(circle_at_80%_30%,rgba(14,165,233,0.28),transparent_34%),linear-gradient(135deg,#0f172a_0%,#1e1b4b_45%,#312e81_100%)]" />
          <div className="absolute inset-0 opacity-30 [background-image:linear-gradient(rgba(255,255,255,0.08)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.08)_1px,transparent_1px)] [background-size:32px_32px]" />
          <div className="absolute inset-0 flex items-end p-6 sm:p-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.28em] text-indigo-200/90">{label}</p>
              <p className="mt-3 max-w-md text-2xl font-semibold leading-tight text-white/95 sm:text-3xl">
                {post?.title || 'ForecastIQ Insight'}
              </p>
            </div>
          </div>
        </div>
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/25 via-transparent to-transparent" />
    </div>
  );
}

function FeaturedArticle({ post }) {
  return (
    <section aria-labelledby="featured-article" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <div className="flex items-end justify-between gap-6 border-b border-slate-200 pb-6 dark:border-zinc-800">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.22em] text-indigo-600 dark:text-indigo-400">Featured article</p>
          <h2 id="featured-article" className="mt-3 text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-50 sm:text-3xl">
            A closer look at smarter inventory planning
          </h2>
        </div>
      </div>

      <Link
        href={postHref(post)}
        className="group mt-8 grid overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-sm shadow-slate-200/60 transition duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-slate-200/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 dark:border-zinc-800 dark:bg-zinc-900 dark:shadow-none dark:hover:border-zinc-700 dark:focus-visible:ring-offset-zinc-950 lg:grid-cols-12"
      >
        <CoverArt post={post} priority className="min-h-[280px] sm:min-h-[380px] lg:col-span-7 lg:min-h-[480px]" />
        <div className="flex flex-col justify-center p-7 sm:p-9 lg:col-span-5 lg:p-10">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300">
              {post?.category?.name || 'Insight'}
            </span>
            <span className="text-xs font-medium uppercase tracking-[0.16em] text-slate-400 dark:text-zinc-500">Editor&apos;s pick</span>
          </div>
          <h3 className="mt-5 text-3xl font-bold tracking-tight text-slate-900 transition group-hover:text-indigo-700 dark:text-zinc-50 dark:group-hover:text-indigo-300 sm:text-4xl sm:leading-[1.1]">
            {post?.title}
          </h3>
          <p className="mt-5 text-base leading-7 text-slate-600 dark:text-zinc-400 sm:text-lg">
            {post?.excerpt || 'Explore practical guidance on forecasting, planning, and inventory decisions from the ForecastIQ team.'}
          </p>
          <ArticleMeta post={post} className="mt-7" />
          <div className="mt-8 flex items-center gap-2 text-sm font-semibold text-indigo-600 dark:text-indigo-400">
            <span>Read article</span>
            <span aria-hidden="true" className="transition duration-300 group-hover:translate-x-1">→</span>
          </div>
        </div>
      </Link>
    </section>
  );
}

function ArticleCard({ post }) {
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm shadow-slate-200/50 transition duration-300 hover:-translate-y-1 hover:shadow-lg hover:shadow-slate-200/70 dark:border-zinc-800 dark:bg-zinc-900 dark:shadow-none dark:hover:border-zinc-700">
      <Link href={postHref(post)} className="relative block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-900">
        <CoverArt post={post} className="aspect-[16/10]" />
      </Link>
      <div className="flex flex-1 flex-col p-6">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-700 dark:bg-zinc-800 dark:text-zinc-300">
            {post?.category?.name || 'Insight'}
          </span>
          <ArticleMeta post={post} className="text-xs" />
        </div>
        <h3 className="mt-4 text-xl font-bold tracking-tight text-slate-900 dark:text-zinc-50">
          <Link href={postHref(post)} className="transition hover:text-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:hover:text-indigo-300">
            {post?.title}
          </Link>
        </h3>
        <p className="mt-3 line-clamp-3 text-sm leading-7 text-slate-600 dark:text-zinc-400">
          {post?.excerpt || 'Read the latest ForecastIQ perspective on planning, forecasting, and inventory performance.'}
        </p>
        <div className="mt-6 flex items-center justify-between gap-4 border-t border-slate-100 pt-4 dark:border-zinc-800">
          <span className="text-sm text-slate-500 dark:text-zinc-400">{post?.authorLabel || 'ForecastIQ Team'}</span>
          <Link
            href={postHref(post)}
            className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-600 transition hover:text-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-indigo-400 dark:hover:text-indigo-300"
            aria-label={`Read article: ${post?.title || 'article'}`}
          >
            <span>Read article</span>
            <span aria-hidden="true" className="transition duration-300 group-hover:translate-x-1">→</span>
          </Link>
        </div>
      </div>
    </article>
  );
}
export default async function BlogPage({ searchParams }) {
  const params = await searchParams;
  const category = typeof params?.category === 'string' ? params.category.trim() : '';
  const search = typeof params?.search === 'string' ? params.search.trim() : '';
  const page = typeof params?.page === 'string' ? params.page : '1';

  const [postsRes, catsRes] = await Promise.all([
    publicCmsFetch('/articles', { tags: ['cms:blog', 'cms:articles'], revalidate: 900, query: { category, search, page, limit: 12 } }),
    publicCmsFetch('/blog/categories', { tags: ['cms:blog', 'cms:blog:categories'], revalidate: 900 }),
  ]);

  const items = postsRes.data?.items || [];
  const categories = catsRes.data?.items || [];
  const error = postsRes.error || catsRes.error;
  const totalPages = postsRes.data?.totalPages || 0;
  const currentPage = postsRes.data?.page || 1;
  const activeCategory = categories.find((c) => c.slug === category);

  // Use the first article on the default unfiltered view as the featured story.
  // This preserves CMS order and avoids backend schema changes.
  const { featured, gridItems, isFirstPage, hasFilters } = selectFeaturedAndGrid(items, { page: currentPage, category, search });
  const showFeatured = Boolean(featured);

  return (
    <main className="bg-slate-50 dark:bg-zinc-950">
      <section className="relative overflow-hidden border-b border-slate-200/80 bg-white dark:border-zinc-800 dark:bg-zinc-950">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="absolute inset-x-0 top-0 h-40 bg-[linear-gradient(180deg,rgba(238,242,255,0.9)_0%,rgba(255,255,255,0)_100%)] dark:bg-[linear-gradient(180deg,rgba(30,27,75,0.35)_0%,rgba(9,9,11,0)_100%)]" />
          <div className="absolute -left-24 top-10 h-56 w-56 rounded-full bg-indigo-200/40 blur-3xl dark:bg-indigo-500/10" />
          <div className="absolute right-0 top-0 h-72 w-72 rounded-full bg-sky-100/70 blur-3xl dark:bg-sky-500/10" />
          <div className="absolute inset-0 opacity-[0.35] [background-image:linear-gradient(to_right,rgba(148,163,184,0.12)_1px,transparent_1px),linear-gradient(to_bottom,rgba(148,163,184,0.12)_1px,transparent_1px)] [background-size:72px_72px] dark:opacity-[0.12]" />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 pb-14 pt-16 sm:px-6 sm:pb-18 sm:pt-20 lg:px-8 lg:pb-20 lg:pt-24">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-8">
              <p className="inline-flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.28em] text-indigo-700 dark:text-indigo-300">
                <span className="h-px w-8 bg-indigo-500/70" aria-hidden="true" />
                FORECASTIQ INSIGHTS
              </p>
              <h1 className="mt-6 max-w-4xl text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl lg:text-6xl lg:leading-[1.04] dark:text-zinc-50">
                Smarter Inventory.
                <span className="block text-slate-700 dark:text-zinc-300">Better Business Decisions.</span>
              </h1>
              <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-600 dark:text-zinc-400">
                Explore practical perspectives on demand forecasting, stockout prevention, and flash-sale planning—built for teams that need clarity before every inventory decision.
              </p>
            </div>

            <div className="lg:col-span-4 lg:pb-2">
              <div className="rounded-3xl border border-slate-200/80 bg-white/80 p-6 shadow-sm backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/70">
                <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100">In this publication</p>
                <ul className="mt-4 space-y-3 text-sm leading-6 text-slate-600 dark:text-zinc-400">
                  <li className="flex gap-3"><span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />Forecasting methods for real operating conditions</li>
                  <li className="flex gap-3"><span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />Practical playbooks for flash-sale inventory risk</li>
                  <li className="flex gap-3"><span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />Decision frameworks your team can apply quickly</li>
                </ul>
              </div>
            </div>
          </div>

          <div className="mt-12 rounded-[2rem] border border-slate-200 bg-white/90 p-5 shadow-sm backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/90 sm:p-6">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
              <form action="/blog" method="get" className="w-full lg:max-w-xl">
                {category ? <input type="hidden" name="category" value={category} /> : null}
                <label htmlFor="blog-search" className="block text-sm font-semibold text-slate-900 dark:text-zinc-100">
                  Search articles
                </label>
                <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">Find guidance by topic, title, or keyword.</p>
                <div className="mt-3 flex flex-col gap-3 sm:flex-row">
                  <div className="relative flex-1">
                    <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-slate-400 dark:text-zinc-500">
                      <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5">
                        <path fillRule="evenodd" d="M9 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11ZM2 9a7 7 0 1 1 12.452 4.391l3.328 3.329a.75.75 0 1 1-1.06 1.06l-3.329-3.328A7 7 0 0 1 2 9Z" clipRule="evenodd" />
                      </svg>
                    </span>
                    <input
                      id="blog-search"
                      name="search"
                      type="search"
                      defaultValue={search}
                      placeholder="Search forecasting, stockouts, planning..."
                      className="w-full rounded-2xl border border-slate-300 bg-white py-3 pl-11 pr-4 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                    />
                  </div>
                  <div className="flex gap-3">
                    <button type="submit" className="inline-flex items-center justify-center rounded-2xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-900">
                      Search
                    </button>
                    {search ? (
                      <Link
                        href={buildBlogHref({ category, page: '1' })}
                        className="inline-flex items-center justify-center rounded-2xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800 dark:focus-visible:ring-offset-zinc-900"
                      >
                        Clear
                      </Link>
                    ) : null}
                  </div>
                </div>
              </form>

              <div className="min-w-0 lg:max-w-[52%]">
                <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100">Browse by category</p>
                <div className="mt-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:thin]">
                  <CategoryPill href={buildBlogHref({ search, page: '1' })} active={!category}>
                    All Articles
                  </CategoryPill>
                  {categories.map((c) => (
                    <CategoryPill key={c.id || c.slug} href={buildBlogHref({ category: c.slug, search, page: '1' })} active={category === c.slug}>
                      {c.name}
                    </CategoryPill>
                  ))}
                </div>
              </div>
            </div>

            {(category || search) ? (
              <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-4 text-sm text-slate-600 dark:border-zinc-800 dark:text-zinc-400">
                <span className="font-medium text-slate-700 dark:text-zinc-300">Active filters:</span>
                {category ? <span className="rounded-full bg-slate-100 px-3 py-1 dark:bg-zinc-800">Category: {activeCategory?.name || category}</span> : null}
                {search ? <span className="rounded-full bg-slate-100 px-3 py-1 dark:bg-zinc-800">Search: “{search}”</span> : null}
                <Link href="/blog" className="ml-auto font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300">
                  Reset all
                </Link>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {showFeatured ? <div className="pt-14 sm:pt-16"><FeaturedArticle post={featured} /></div> : null}

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
        <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 dark:border-zinc-800 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.22em] text-indigo-600 dark:text-indigo-400">
              {hasFilters || !isFirstPage ? 'Articles' : 'Latest insights'}
            </p>
            <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-50 sm:text-3xl">
              {hasFilters ? 'Results tailored to your search' : 'Practical thinking for inventory leaders'}
            </h2>
            <p className="mt-3 max-w-2xl text-base leading-7 text-slate-600 dark:text-zinc-400">
              {hasFilters
                ? `Showing ${items.length} article${items.length === 1 ? '' : 's'}${totalPages > 1 ? ` on page ${currentPage} of ${totalPages}` : ''}.`
                : 'Actionable reads on forecasting, planning, and operational confidence.'}
            </p>
          </div>
          {totalPages > 1 ? (
            <p className="text-sm font-medium text-slate-500 dark:text-zinc-400">Page {currentPage} of {totalPages}</p>
          ) : null}
        </div>

        {error ? <div className="mt-8"><PublicErrorState message={error} /></div> : null}

        {!error && items.length === 0 ? (
          <div className="mt-8">
            <PublicEmptyState
              title={hasFilters ? 'No articles match your filters' : 'No articles published yet'}
              message={
                hasFilters
                  ? 'Try a different keyword, choose another category, or clear filters to see all published insights.'
                  : 'Published blog posts will appear here when they are available.'
              }
              actionHref={hasFilters ? '/blog' : undefined}
              actionLabel={hasFilters ? 'Clear filters' : undefined}
            />
          </div>
        ) : null}

        {!error && items.length > 0 && gridItems.length === 0 && showFeatured ? (
          <div className="mt-8 rounded-3xl border border-slate-200 bg-white px-6 py-10 text-center dark:border-zinc-800 dark:bg-zinc-900">
            <p className="text-lg font-semibold text-slate-900 dark:text-zinc-50">You&apos;re all caught up</p>
            <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-zinc-400">The featured story is the latest published article right now. More insights will appear here as they&apos;re published.</p>
          </div>
        ) : null}

        {gridItems.length > 0 ? (
          <div className="mt-8 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {gridItems.map((post) => (
              <ArticleCard key={post.id || post.slug || post.title} post={post} />
            ))}
          </div>
        ) : null}

        {totalPages > 1 ? (
          <nav className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-slate-200 pt-8 dark:border-zinc-800 sm:flex-row" aria-label="Pagination">
            <Link
              href={buildBlogHref({ category, search, page: String(Math.max(1, currentPage - 1)) })}
              aria-disabled={currentPage <= 1}
              tabIndex={currentPage <= 1 ? -1 : undefined}
              className={`inline-flex items-center gap-2 rounded-2xl border px-5 py-3 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                currentPage <= 1
                  ? 'pointer-events-none border-slate-200 text-slate-400 dark:border-zinc-800 dark:text-zinc-600'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'
              }`}
            >
              <span aria-hidden="true">←</span>
              <span>Previous</span>
            </Link>
            <p className="text-sm text-slate-600 dark:text-zinc-400">
              Showing page <span className="font-semibold text-slate-900 dark:text-zinc-100">{currentPage}</span> of{' '}
              <span className="font-semibold text-slate-900 dark:text-zinc-100">{totalPages}</span>
            </p>
            <Link
              href={buildBlogHref({ category, search, page: String(Math.min(totalPages, currentPage + 1)) })}
              aria-disabled={currentPage >= totalPages}
              tabIndex={currentPage >= totalPages ? -1 : undefined}
              className={`inline-flex items-center gap-2 rounded-2xl border px-5 py-3 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                currentPage >= totalPages
                  ? 'pointer-events-none border-slate-200 text-slate-400 dark:border-zinc-800 dark:text-zinc-600'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'
              }`}
            >
              <span>Next</span>
              <span aria-hidden="true">→</span>
            </Link>
          </nav>
        ) : null}
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 sm:pb-20 lg:px-8 lg:pb-24">
        <div className="relative overflow-hidden rounded-[2rem] border border-indigo-200/60 bg-gradient-to-br from-indigo-700 via-indigo-600 to-sky-700 px-8 py-12 shadow-xl shadow-indigo-900/10 dark:border-indigo-500/20 sm:px-10 sm:py-14 lg:px-14">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <div className="absolute -right-10 -top-10 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
            <div className="absolute bottom-0 left-1/3 h-40 w-40 rounded-full bg-sky-300/20 blur-3xl" />
            <div className="absolute inset-0 opacity-20 [background-image:linear-gradient(to_right,rgba(255,255,255,0.16)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.16)_1px,transparent_1px)] [background-size:36px_36px]" />
          </div>
          <div className="relative grid gap-8 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-8">
              <p className="text-sm font-semibold uppercase tracking-[0.22em] text-indigo-100">Built for confident planning</p>
              <h2 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
                Ready to Take Control of Your Inventory?
              </h2>
              <p className="mt-4 max-w-2xl text-base leading-7 text-indigo-50/90 sm:text-lg">
                Make smarter inventory decisions with better demand forecasting and operational visibility.
              </p>
            </div>
            <div className="lg:col-span-4 lg:flex lg:justify-end">
              <Link
                href="/dashboard"
                className="inline-flex items-center justify-center rounded-2xl bg-white px-6 py-3.5 text-sm font-semibold text-indigo-700 shadow-sm transition hover:bg-indigo-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-indigo-700"
              >
                Go to Dashboard
                <span aria-hidden="true" className="ml-2">→</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
