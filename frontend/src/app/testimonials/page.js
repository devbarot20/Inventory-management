import { connection } from 'next/server';
import PageHero from '@/components/PageHero';
import { publicCmsFetch } from '@/lib/publicCms';
import { PublicEmptyState, PublicErrorState } from '@/components/public/PublicPrimitives';

export const metadata = {
  title: 'Testimonials | ForecastIQ',
  description: 'What teams say about planning flash sales with ForecastIQ.',
};

function Stars({ rating }) {
  const n = Math.max(0, Math.min(5, Number(rating) || 0));
  if (!n) return null;
  return <div className="flex gap-1 text-amber-500" aria-label={`${n} out of 5 stars`}>{Array.from({ length: n }).map((_, i) => <span key={i}>★</span>)}</div>;
}

export default async function TestimonialsPage() {
  await connection();
  const { data, error } = await publicCmsFetch('/testimonials', { tags: ['cms:testimonials'], revalidate: 300, query: { limit: 100 } });
  const items = data?.items || [];

  return (
    <main>
      <PageHero
        eyebrow="Testimonials"
        title={<>Teams plan with <span className="text-indigo-600 dark:text-indigo-400">more confidence</span></>}
        description="Real feedback from people using ForecastIQ to make stock decisions before the sale goes live."
      />
      <section className="bg-slate-50 py-20 dark:bg-zinc-950">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          {error ? <PublicErrorState message={error} /> : null}
          {!error && items.length === 0 ? <PublicEmptyState title="No testimonials published yet" message="Published testimonials will appear here." /> : null}
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {items.map((t) => (
              <blockquote key={t.id} className="rounded-3xl border border-slate-200 bg-white p-7 dark:border-zinc-800 dark:bg-zinc-900">
                <Stars rating={t.rating} />
                <p className="mt-4 text-base leading-8 text-slate-700 dark:text-zinc-300">“{t.quote}”</p>
                <footer className="mt-6 border-t border-slate-100 pt-4 dark:border-zinc-800">
                  <p className="font-semibold text-slate-900 dark:text-zinc-100">{t.authorName}</p>
                  <p className="text-sm text-slate-500 dark:text-zinc-400">{[t.authorRole, t.authorCompany].filter(Boolean).join(', ')}</p>
                </footer>
              </blockquote>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
