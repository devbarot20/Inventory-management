import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import PageHero from '@/components/PageHero';
import { publicCmsFetch } from '@/lib/publicCms';
import { PublicErrorState } from '@/components/public/PublicPrimitives';

export async function generateMetadata({ params }) {
  await connection();
  const { slug } = await params;
  const { data } = await publicCmsFetch(`/services/${slug}`, { tags: ['cms:services', `cms:service:${slug}`], revalidate: 300 });
  const item = data?.item;
  if (!item) return { title: 'Service | ForecastIQ' };
  return {
    title: item.seo?.metaTitle || `${item.name} | ForecastIQ`,
    description: item.seo?.metaDescription || item.summary || 'ForecastIQ service details.',
    alternates: { canonical: item.seo?.canonicalPath || `/services/${slug}` },
    openGraph: {
      title: item.seo?.ogTitle || item.seo?.metaTitle || item.name,
      description: item.seo?.ogDescription || item.seo?.metaDescription || item.summary || '',
    },
    robots: item.seo?.noindex ? { index: false, follow: false } : undefined,
  };
}

export default async function ServiceDetailPage({ params }) {
  await connection();
  const { slug } = await params;
  const { data, error, notFound: missing } = await publicCmsFetch(`/services/${slug}`, { tags: ['cms:services', `cms:service:${slug}`], revalidate: 300 });
  if (missing) notFound();
  const item = data?.item;
  if (!item && error) {
    return <main className="mx-auto max-w-4xl px-4 py-20"><PublicErrorState message={error} /></main>;
  }
  if (!item) notFound();

  return (
    <main>
      <PageHero
        eyebrow="Service"
        title={<>{item.name}</>}
        description={item.summary || 'Details for this service.'}
      />
      <section className="bg-slate-50 py-20 dark:bg-zinc-950">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <Link href="/services" className="text-sm font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400">← Back to services</Link>
          <div className="mt-8 rounded-3xl border border-slate-200 bg-white p-8 dark:border-zinc-800 dark:bg-zinc-900">
            {item.body ? <div className="whitespace-pre-line text-base leading-8 text-slate-700 dark:text-zinc-300">{item.body}</div> : <p className="text-slate-600 dark:text-zinc-400">More details will be published soon.</p>}
            {Array.isArray(item.features) && item.features.length > 0 ? (
              <div className="mt-10">
                <h2 className="text-xl font-bold text-slate-900 dark:text-zinc-50">What this includes</h2>
                <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                  {item.features.map((feature, idx) => (
                    <li key={idx} className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300">{feature}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </div>
      </section>
    </main>
  );
}
