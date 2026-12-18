import { connection } from 'next/server';
import PageHero from '@/components/PageHero';
import { publicCmsFetch, formatCmsDate } from '@/lib/publicCms';
import { PublicErrorState, PublicEmptyState } from '@/components/public/PublicPrimitives';

export async function generateMetadata() {
  await connection();
  const { data } = await publicCmsFetch('/legal/privacy', { tags: ['cms:legal', 'cms:legal:privacy'], revalidate: 300 });
  const item = data?.item;
  return {
    title: item ? `${item.title} | ForecastIQ` : 'Privacy Policy | ForecastIQ',
    description: item?.summary || 'How ForecastIQ handles your data and privacy.',
    alternates: { canonical: '/privacy' },
  };
}

export default async function PrivacyPage() {
  await connection();
  const { data, error, notFound } = await publicCmsFetch('/legal/privacy', { tags: ['cms:legal', 'cms:legal:privacy'], revalidate: 300 });
  const item = data?.item;

  return (
    <main>
      <PageHero
        eyebrow="Privacy Policy"
        title={<>Your data, <span className="text-indigo-600 dark:text-indigo-400">handled with care</span></>}
        description={item?.summary || 'This page explains what data ForecastIQ collects and how it is used.'}
      />
      <section className="bg-slate-50 py-20 dark:bg-zinc-950">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          {error ? <PublicErrorState message={error} /> : null}
          {!error && (notFound || !item) ? <PublicEmptyState title="Privacy policy not published yet" message="The published privacy policy will appear here." /> : null}
          {item ? (
            <article className="rounded-3xl border border-slate-200 bg-white p-8 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex flex-wrap gap-4 text-sm text-slate-500 dark:text-zinc-400">
                {item.version ? <span>Version: {item.version}</span> : null}
                {item.effectiveAt ? <span>Effective: {formatCmsDate(item.effectiveAt)}</span> : null}
                {item.publishedAt ? <span>Published: {formatCmsDate(item.publishedAt)}</span> : null}
              </div>
              <div className="mt-6 whitespace-pre-line text-base leading-8 text-slate-700 dark:text-zinc-300">{item.body}</div>
            </article>
          ) : null}
        </div>
      </section>
    </main>
  );
}
