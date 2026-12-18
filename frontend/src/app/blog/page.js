import Link from 'next/link';
import { connection } from 'next/server';
import PageHero from '@/components/PageHero';
import { publicCmsFetch, formatCmsDate } from '@/lib/publicCms';
import { PublicEmptyState, PublicErrorState } from '@/components/public/PublicPrimitives';

export const metadata = {
  title: 'Blog | ForecastIQ',
  description: 'Practical guides on flash-sale planning, demand forecasting and stock decisions.',
};

export default async function BlogPage({ searchParams }) {
  await connection();
  const params = await searchParams;
  const category = typeof params?.category === 'string' ? params.category : '';
  const search = typeof params?.search === 'string' ? params.search : '';
  const page = typeof params?.page === 'string' ? params.page : '1';

  const [postsRes, catsRes] = await Promise.all([
    publicCmsFetch('/articles', { tags: ['cms:blog', 'cms:articles'], revalidate: 300, query: { category, search, page, limit: 12 } }),
    publicCmsFetch('/blog/categories', { tags: ['cms:blog', 'cms:blog:categories'], revalidate: 300 }),
  ]);

  const items = postsRes.data?.items || [];
  const categories = catsRes.data?.items || [];
  const error = postsRes.error || catsRes.error;
  const totalPages = postsRes.data?.totalPages || 0;
  const currentPage = postsRes.data?.page || 1;

  return (
    <main>
      <PageHero
        eyebrow="Blog"
        title={<>Practical guides for <span className="text-indigo-600 dark:text-indigo-400">smarter planning</span></>}
        description="Short, useful reads on forecasting demand, avoiding stockouts and running better flash sales."
      />

      <section className="bg-slate-50 py-20 dark:bg-zinc-950">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <form className="mb-8 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900 sm:flex-row sm:items-end">
            <label className="block flex-1 text-sm">
              <span className="mb-1 block font-medium text-slate-700 dark:text-zinc-300">Search</span>
              <input name="search" defaultValue={search} placeholder="Search articles" className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100" />
            </label>
            <label className="block text-sm sm:w-56">
              <span className="mb-1 block font-medium text-slate-700 dark:text-zinc-300">Category</span>
              <select name="category" defaultValue={category} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100">
                <option value="">All categories</option>
                {categories.map((c) => <option key={c.id || c.slug} value={c.slug}>{c.name}</option>)}
              </select>
            </label>
            <button type="submit" className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">Filter</button>
          </form>

          {error ? <PublicErrorState message={error} /> : null}
          {!error && items.length === 0 ? <PublicEmptyState title="No articles published yet" message="Published blog posts will appear here." /> : null}

          <div className="grid gap-6 md:grid-cols-2">
            {items.map((post) => (
              <article key={post.id || post.slug} className="rounded-3xl border border-slate-200 bg-white p-7 transition hover:-translate-y-0.5 hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900">
                <div className="flex flex-wrap items-center gap-3 text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600 dark:text-indigo-400">
                  <span>{post.category?.name || 'Insight'}</span>
                  {post.publishedAt ? <span className="text-slate-400 dark:text-zinc-500">{formatCmsDate(post.publishedAt)}</span> : null}
                </div>
                <h2 className="mt-4 text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-50">
                  <Link href={`/blog/${post.slug}`} className="hover:text-indigo-600 dark:hover:text-indigo-400">{post.title}</Link>
                </h2>
                <p className="mt-3 text-base leading-relaxed text-slate-600 dark:text-zinc-400">{post.excerpt || ''}</p>
                <div className="mt-5 flex items-center justify-between gap-4 text-sm">
                  <span className="text-slate-500 dark:text-zinc-400">{post.authorLabel || 'ForecastIQ'}</span>
                  <Link href={`/blog/${post.slug}`} className="font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400">Read article →</Link>
                </div>
              </article>
            ))}
          </div>

          {totalPages > 1 ? (
            <nav className="mt-10 flex items-center justify-center gap-3" aria-label="Pagination">
              <Link href={`/blog?${new URLSearchParams({ ...(category ? { category } : {}), ...(search ? { search } : {}), page: String(Math.max(1, currentPage - 1)) }).toString()}`} className={`rounded-xl border px-4 py-2 text-sm font-medium ${currentPage <= 1 ? 'pointer-events-none border-slate-200 text-slate-400 dark:border-zinc-800 dark:text-zinc-600' : 'border-slate-300 text-slate-700 hover:bg-slate-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800'}`}>Previous</Link>
              <span className="text-sm text-slate-600 dark:text-zinc-400">Page {currentPage} of {totalPages}</span>
              <Link href={`/blog?${new URLSearchParams({ ...(category ? { category } : {}), ...(search ? { search } : {}), page: String(Math.min(totalPages, currentPage + 1)) }).toString()}`} className={`rounded-xl border px-4 py-2 text-sm font-medium ${currentPage >= totalPages ? 'pointer-events-none border-slate-200 text-slate-400 dark:border-zinc-800 dark:text-zinc-600' : 'border-slate-300 text-slate-700 hover:bg-slate-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800'}`}>Next</Link>
            </nav>
          ) : null}
        </div>
      </section>
    </main>
  );
}
