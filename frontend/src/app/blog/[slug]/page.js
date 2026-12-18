import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import PageHero from '@/components/PageHero';
import { publicCmsFetch, formatCmsDate } from '@/lib/publicCms';
import { PublicErrorState } from '@/components/public/PublicPrimitives';

export async function generateMetadata({ params }) {
  await connection();
  const { slug } = await params;
  const { data } = await publicCmsFetch(`/articles/${slug}`, { tags: ['cms:blog', `cms:article:${slug}`], revalidate: 300 });
  const item = data?.item;
  if (!item) return { title: 'Blog | ForecastIQ' };
  return {
    title: item.seo?.metaTitle || `${item.title} | ForecastIQ`,
    description: item.seo?.metaDescription || item.excerpt || 'ForecastIQ blog article.',
    alternates: { canonical: item.seo?.canonicalPath || `/blog/${slug}` },
    openGraph: {
      title: item.seo?.ogTitle || item.seo?.metaTitle || item.title,
      description: item.seo?.ogDescription || item.seo?.metaDescription || item.excerpt || '',
      type: 'article',
    },
    robots: item.seo?.noindex ? { index: false, follow: false } : undefined,
  };
}

export default async function BlogDetailPage({ params }) {
  await connection();
  const { slug } = await params;
  const { data, error, notFound: missing } = await publicCmsFetch(`/articles/${slug}`, { tags: ['cms:blog', `cms:article:${slug}`], revalidate: 300 });
  if (missing) notFound();
  const item = data?.item;
  if (!item && error) return <main className="mx-auto max-w-4xl px-4 py-20"><PublicErrorState message={error} /></main>;
  if (!item) notFound();

  return (
    <main>
      <PageHero
        eyebrow={item.category?.name || 'Blog'}
        title={<>{item.title}</>}
        description={item.excerpt || ''}
      />
      <section className="bg-slate-50 py-20 dark:bg-zinc-950">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <Link href="/blog" className="text-sm font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400">← Back to blog</Link>
          <div className="mt-6 flex flex-wrap gap-3 text-sm text-slate-500 dark:text-zinc-400">
            {item.authorLabel ? <span>By {item.authorLabel}</span> : null}
            {item.publishedAt ? <span>{formatCmsDate(item.publishedAt)}</span> : null}
          </div>
          <article className="mt-8 rounded-3xl border border-slate-200 bg-white p-8 dark:border-zinc-800 dark:bg-zinc-900">
            {item.body ? <div className="whitespace-pre-line text-base leading-8 text-slate-700 dark:text-zinc-300">{item.body}</div> : <p className="text-slate-600 dark:text-zinc-400">This article has no body content yet.</p>}
            {Array.isArray(item.tags) && item.tags.length > 0 ? (
              <div className="mt-8 flex flex-wrap gap-2" aria-label="Tags">
                {item.tags.map((tag) => <span key={tag} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600 dark:bg-zinc-800 dark:text-zinc-300">#{tag}</span>)}
              </div>
            ) : null}
          </article>
        </div>
      </section>
    </main>
  );
}
