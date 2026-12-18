import Link from 'next/link';
import { connection } from 'next/server';
import PageHero from '@/components/PageHero';
import { publicCmsFetch } from '@/lib/publicCms';
import { PublicEmptyState, PublicErrorState } from '@/components/public/PublicPrimitives';

export const metadata = {
  title: 'Services | ForecastIQ',
  description: 'ForecastIQ services for flash-sale planning, demand forecasting, and inventory risk control.',
};

export default async function ServicesPage() {
  await connection();
  const { data, error } = await publicCmsFetch('/services', { tags: ['cms:services'], revalidate: 300, query: { limit: 100 } });
  const items = data?.items || [];

  return (
    <main>
      <PageHero
        eyebrow="Services"
        title={<>Tools built for <span className="text-indigo-600 dark:text-indigo-400">flash-sale planning</span></>}
        description="Each service focuses on a specific planning problem so teams can move from guesswork to confident decisions."
      />

      <section className="bg-slate-50 py-20 dark:bg-zinc-950">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          {error ? <PublicErrorState message={error} /> : null}
          {!error && items.length === 0 ? <PublicEmptyState title="No services published yet" message="Services added in the CMS will appear here once published." /> : null}
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {items.map((service) => (
              <article key={service.id || service.slug} className="rounded-3xl border border-slate-200 bg-white p-7 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900">
                <p className="text-xs font-bold uppercase tracking-[0.24em] text-indigo-600 dark:text-indigo-400">Service</p>
                <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-50">{service.name}</h2>
                <p className="mt-3 text-base leading-relaxed text-slate-600 dark:text-zinc-400">{service.summary || 'Details coming soon.'}</p>
                {Array.isArray(service.features) && service.features.length > 0 ? (
                  <ul className="mt-5 space-y-2">
                    {service.features.slice(0, 4).map((feature, idx) => (
                      <li key={idx} className="flex gap-2 text-sm text-slate-700 dark:text-zinc-300">
                        <span aria-hidden="true" className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
                <Link href={`/services/${service.slug}`} className="mt-6 inline-flex items-center text-sm font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300">
                  View details <span aria-hidden="true" className="ml-1">→</span>
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
