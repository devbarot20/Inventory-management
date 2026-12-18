import { connection } from 'next/server';
import PageHero from '@/components/PageHero';
import { publicCmsFetch } from '@/lib/publicCms';
import { PublicEmptyState, PublicErrorState } from '@/components/public/PublicPrimitives';

export const metadata = {
  title: 'Clients & Partners | ForecastIQ',
  description: 'Organizations and partners using ForecastIQ for smarter flash-sale planning.',
};

export default async function ClientsPage() {
  await connection();
  const { data, error } = await publicCmsFetch('/clients', { tags: ['cms:clients'], revalidate: 300, query: { limit: 100 } });
  const items = data?.items || [];

  return (
    <main>
      <PageHero
        eyebrow="Clients & partners"
        title={<>Trusted by teams planning <span className="text-indigo-600 dark:text-indigo-400">high-velocity sales</span></>}
        description="A growing set of teams using ForecastIQ to plan inventory with confidence."
      />
      <section className="bg-slate-50 py-20 dark:bg-zinc-950">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          {error ? <PublicErrorState message={error} /> : null}
          {!error && items.length === 0 ? <PublicEmptyState title="Client stories coming soon" message="Published client and partner profiles will appear here." /> : null}
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((client) => {
              const CardTag = client.websiteUrl ? 'a' : 'div';
              const props = client.websiteUrl ? { href: client.websiteUrl, target: '_blank', rel: 'noopener noreferrer' } : {};
              return (
                <CardTag key={client.id || client.slug} {...props} className="rounded-3xl border border-slate-200 bg-white p-7 dark:border-zinc-800 dark:bg-zinc-900">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-lg font-bold text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300">
                    {(client.name || '?').slice(0, 1).toUpperCase()}
                  </div>
                  <h2 className="mt-5 text-xl font-bold text-slate-900 dark:text-zinc-50">{client.name}</h2>
                  {client.tier ? <p className="mt-2 text-sm capitalize text-slate-500 dark:text-zinc-400">{client.tier}</p> : null}
                  {client.websiteUrl ? <p className="mt-4 text-sm font-medium text-indigo-600 dark:text-indigo-400">Visit website →</p> : null}
                </CardTag>
              );
            })}
          </div>
        </div>
      </section>
    </main>
  );
}
