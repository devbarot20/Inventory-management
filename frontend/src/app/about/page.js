import { connection } from 'next/server';
import PageHero from '@/components/PageHero';
import { publicCmsFetch } from '@/lib/publicCms';
import { PublicErrorState } from '@/components/public/PublicPrimitives';

export async function generateMetadata() {
  await connection();
  const { data } = await publicCmsFetch('/about', { tags: ['cms:about'], revalidate: 300 });
  const item = data?.item;
  return {
    title: item?.seo?.metaTitle || 'About us | ForecastIQ',
    description: item?.seo?.metaDescription || 'Learn what ForecastIQ does and why it was built for flash-sale planning.',
    alternates: { canonical: item?.seo?.canonicalPath || '/about' },
  };
}

const FALLBACK = {
  heading: 'We make flash-sale planning less of a gamble',
  story: 'ForecastIQ was built for a simple problem: during a flash sale, demand jumps fast and a rough guess is not enough. We help sellers plan stock with a clear range of outcomes instead of a single shaky number.',
  values: [
    { title: 'Clear numbers', text: 'Every forecast shows a range, not a single guess, so you can plan for the safe case and the busy case.' },
    { title: 'Built for real sellers', text: 'The product is shaped around real flash-sale work: limited stock, short sale windows, and no room for confusion.' },
    { title: 'Simple on purpose', text: 'You should not need a data team to answer a basic question like “how many units should I keep ready?”' },
  ],
  stack: ['Next.js', 'Express.js', 'MongoDB', 'JWT authentication', 'Zod validation', 'CSV import & export', 'Docker'],
};

export default async function AboutPage() {
  await connection();
  const { data, error } = await publicCmsFetch('/about', { tags: ['cms:about'], revalidate: 300 });
  const item = data?.item || FALLBACK;
  const values = Array.isArray(item.values) && item.values.length ? item.values : FALLBACK.values;
  const stack = Array.isArray(item.stack) && item.stack.length ? item.stack : FALLBACK.stack;

  return (
    <main>
      <PageHero
        eyebrow="About us"
        title={<>We make flash-sale planning <span className="text-indigo-600 dark:text-indigo-400">less of a gamble</span></>}
        description={item.heading || FALLBACK.heading}
      />

      {error ? <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6 lg:px-8"><PublicErrorState message={error} /></div> : null}

      <section className="bg-slate-50 py-20 dark:bg-zinc-950">
        <div className="mx-auto grid max-w-6xl gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-indigo-600 dark:text-indigo-400">Why we built this</p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-zinc-50">The right stock level should not be a guess</h2>
            <p className="mt-5 text-lg leading-8 text-slate-600 dark:text-zinc-400">{item.story || FALLBACK.story}</p>
            <p className="mt-4 text-lg leading-8 text-slate-600 dark:text-zinc-400">ForecastIQ keeps the full picture in one place: your products, your sale plans, and a clear result you can act on before the sale goes live.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-3xl border border-slate-200 bg-white p-7 dark:border-zinc-800 dark:bg-zinc-900">
              <p className="text-4xl font-extrabold text-indigo-600 dark:text-indigo-400">3</p>
              <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-zinc-100">planning scenarios</p>
              <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">Low, likely and high, so you see the full range.</p>
            </div>
            <div className="rounded-3xl border border-slate-200 bg-white p-7 dark:border-zinc-800 dark:bg-zinc-900">
              <p className="text-4xl font-extrabold text-indigo-600 dark:text-indigo-400">1</p>
              <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-zinc-100">clear stock answer</p>
              <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">How many units to keep ready for the sale.</p>
            </div>
            <div className="rounded-3xl border border-slate-200 bg-white p-7 sm:col-span-2 dark:border-zinc-800 dark:bg-zinc-900">
              <p className="text-4xl font-extrabold text-indigo-600 dark:text-indigo-400">0</p>
              <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-zinc-100">spreadsheet formulas needed</p>
              <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">The plan is worked out for you and ready to share with your team.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-white py-20 dark:bg-zinc-900">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-indigo-600 dark:text-indigo-400">What we care about</p>
          <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-zinc-50">Built to be useful, not complicated</h2>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {values.map((v, idx) => (
              <div key={idx} className="rounded-3xl border border-slate-200 bg-slate-50 p-7 dark:border-zinc-800 dark:bg-zinc-950">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-sm font-bold text-white">{idx + 1}</div>
                <h3 className="mt-5 text-xl font-bold text-slate-900 dark:text-zinc-50">{v.title}</h3>
                <p className="mt-2 text-base leading-relaxed text-slate-600 dark:text-zinc-400">{v.text || v.description || ''}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-slate-200 bg-slate-50 py-20 dark:border-zinc-800 dark:bg-zinc-950">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-indigo-600 dark:text-indigo-400">Built with care</p>
          <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-zinc-50">A solid, reliable foundation</h2>
          <p className="mt-4 max-w-2xl text-lg text-slate-600 dark:text-zinc-400">ForecastIQ is built with dependable, well-known tools so it stays fast, secure and easy to improve over time.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            {stack.map((t) => (
              <span key={t} className="rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200">{t}</span>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
