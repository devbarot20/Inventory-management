import { connection } from 'next/server';
import PageHero from '@/components/PageHero';
import { publicCmsFetch } from '@/lib/publicCms';
import { PublicEmptyState, PublicErrorState } from '@/components/public/PublicPrimitives';

export const metadata = {
  title: 'FAQ | ForecastIQ',
  description: 'Answers to common questions about ForecastIQ, forecasting, and flash-sale planning.',
};

export default async function FaqPage() {
  await connection();
  const { data, error } = await publicCmsFetch('/faqs', { tags: ['cms:faqs'], revalidate: 300 });
  const groups = data?.groups || [];
  const hasItems = groups.some((g) => Array.isArray(g.items) && g.items.length > 0);

  return (
    <main>
      <PageHero
        eyebrow="FAQ"
        title={<>Questions, <span className="text-indigo-600 dark:text-indigo-400">answered</span></>}
        description="Clear answers about how ForecastIQ helps you plan inventory for flash sales."
      />
      <section className="bg-slate-50 py-20 dark:bg-zinc-950">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          {error ? <PublicErrorState message={error} /> : null}
          {!error && !hasItems ? <PublicEmptyState title="No FAQs published yet" message="Published FAQs will appear here." /> : null}
          <div className="space-y-10">
            {groups.map((group) => (
              (group.items || []).length > 0 ? (
                <div key={group.id || group.slug}>
                  <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-50">{group.name}</h2>
                  <div className="mt-5 space-y-4">
                    {group.items.map((item) => (
                      <details key={item.id} className="group rounded-2xl border border-slate-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
                        <summary className="cursor-pointer list-none pr-8 text-base font-semibold text-slate-900 marker:content-none dark:text-zinc-100">
                          <span className="flex items-start justify-between gap-4">
                            <span>{item.question}</span>
                            <span aria-hidden="true" className="mt-0.5 text-slate-400 group-open:rotate-45">+</span>
                          </span>
                        </summary>
                        <div className="mt-4 whitespace-pre-line text-sm leading-7 text-slate-600 dark:text-zinc-400">{item.answer}</div>
                      </details>
                    ))}
                  </div>
                </div>
              ) : null
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
