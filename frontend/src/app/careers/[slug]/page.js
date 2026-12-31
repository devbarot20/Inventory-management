import Link from 'next/link';
import { notFound } from 'next/navigation';
import PageHero from '@/components/PageHero';
import { publicCmsFetch, formatCmsDate } from '@/lib/publicCms';
import { PublicErrorState } from '@/components/public/PublicPrimitives';
import ApplicationClient from '@/components/public/ApplicationClient';


export async function generateMetadata({ params }) {
  const { slug } = await params;
  const { data } = await publicCmsFetch(`/careers/${slug}`, { tags: ['cms:careers', `cms:career:${slug}`], revalidate: 900 });
  const item = data?.item;
  if (!item) return { title: 'Careers | ForecastIQ' };
  return {
    title: `${item.title} | Careers | ForecastIQ`,
    description: item.description || `Open role at ForecastIQ: ${item.title}.`,
    alternates: { canonical: `/careers/${slug}` },
  };
}

export default async function CareerDetailPage({ params }) {
  const { slug } = await params;
  const { data, error, notFound: missing } = await publicCmsFetch(`/careers/${slug}`, { tags: ['cms:careers', `cms:career:${slug}`], revalidate: 900 });
  if (missing) notFound();
  const item = data?.item;
  if (!item && error) return <main className="mx-auto max-w-4xl px-4 py-20"><PublicErrorState message={error} /></main>;
  if (!item) notFound();

  return (
    <main>
      <PageHero eyebrow={item.team || 'Careers'} title={<>{item.title}</>} description={item.description || 'Role details'} />
      <section className="bg-slate-50 py-20 dark:bg-zinc-950">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <Link href="/careers" className="text-sm font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400">← Back to careers</Link>
          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
            <article className="rounded-3xl border border-slate-200 bg-white p-8 dark:border-zinc-800 dark:bg-zinc-900">
              <h2 className="text-xl font-bold text-slate-900 dark:text-zinc-50">About the role</h2>
              <p className="mt-4 whitespace-pre-line text-base leading-8 text-slate-700 dark:text-zinc-300">{item.description || 'More details will be shared soon.'}</p>
              {Array.isArray(item.requirements) && item.requirements.length > 0 ? (
                <div className="mt-8">
                  <h3 className="text-lg font-semibold text-slate-900 dark:text-zinc-50">Requirements</h3>
                  <ul className="mt-4 space-y-3">
                    {item.requirements.map((req, idx) => (
                      <li key={idx} className="flex gap-3 text-sm leading-6 text-slate-700 dark:text-zinc-300">
                        <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                        <span>{req}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {item.applicationMode !== 'external' ? <ApplicationClient slug={item.slug} roleTitle={item.title} /> : null}
            </article>
            <aside className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
              <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-50">Role details</h2>
              <dl className="mt-4 space-y-3 text-sm">
                {item.location ? <div><dt className="text-slate-500 dark:text-zinc-400">Location</dt><dd className="font-medium text-slate-900 dark:text-zinc-100">{item.location}</dd></div> : null}
                {item.employmentType ? <div><dt className="text-slate-500 dark:text-zinc-400">Type</dt><dd className="font-medium text-slate-900 dark:text-zinc-100">{item.employmentType}</dd></div> : null}
                {item.closesAt ? <div><dt className="text-slate-500 dark:text-zinc-400">Closes</dt><dd className="font-medium text-slate-900 dark:text-zinc-100">{formatCmsDate(item.closesAt)}</dd></div> : null}
              </dl>
              <div className="mt-6 rounded-2xl bg-slate-50 p-4 text-sm text-slate-600 dark:bg-zinc-950 dark:text-zinc-400">
                <p className="font-medium text-slate-900 dark:text-zinc-100">How to apply</p>
                {item.applicationMode === 'external' && item.externalUrl ? (
                  <>
                    <p className="mt-2">This role is handled on our careers partner site.</p>
                    <a href={item.externalUrl} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">Apply externally</a>
                  </>
                ) : (
                  <p className="mt-2">Use the secure form below to send your details and CV directly to our team.</p>
                )}
              </div>
            </aside>
          </div>
        </div>
      </section>
    </main>
  );
}
