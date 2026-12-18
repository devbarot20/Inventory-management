import Link from 'next/link';
import { connection } from 'next/server';
import PageHero from '@/components/PageHero';
import { publicCmsFetch, formatCmsDate } from '@/lib/publicCms';
import { PublicEmptyState, PublicErrorState } from '@/components/public/PublicPrimitives';

export const metadata = {
  title: 'Careers | ForecastIQ',
  description: 'Open roles at ForecastIQ. Help build better planning tools for flash-sale teams.',
};

export default async function CareersPage() {
  await connection();
  const { data, error } = await publicCmsFetch('/careers', { tags: ['cms:careers'], revalidate: 300, query: { limit: 100 } });
  const items = data?.items || [];

  return (
    <main>
      <PageHero
        eyebrow="Careers"
        title={<>Build tools sellers <span className="text-indigo-600 dark:text-indigo-400">actually rely on</span></>}
        description="We’re building ForecastIQ to make flash-sale planning clear and dependable. Open roles are listed below."
      />
      <section className="bg-slate-50 py-20 dark:bg-zinc-950">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          {error ? <PublicErrorState message={error} /> : null}
          {!error && items.length === 0 ? <PublicEmptyState title="No open roles right now" message="Published job openings will appear here when they are available." actionHref="/contact" actionLabel="Contact us" /> : null}
          <div className="space-y-4">
            {items.map((job) => (
              <article key={job.id || job.slug} className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900 sm:p-7">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.2em] text-indigo-600 dark:text-indigo-400">{job.team || 'ForecastIQ'}</p>
                    <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-50">
                      <Link href={`/careers/${job.slug}`} className="hover:text-indigo-600 dark:hover:text-indigo-400">{job.title}</Link>
                    </h2>
                    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm text-slate-600 dark:text-zinc-400">
                      {job.location ? <span>{job.location}</span> : null}
                      {job.employmentType ? <span>{job.employmentType}</span> : null}
                      {job.closesAt ? <span>Closes {formatCmsDate(job.closesAt)}</span> : null}
                    </div>
                    {job.description ? <p className="mt-4 max-w-3xl text-base leading-relaxed text-slate-600 dark:text-zinc-400">{job.description}</p> : null}
                  </div>
                  <Link href={`/careers/${job.slug}`} className="inline-flex shrink-0 items-center rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">View role</Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
