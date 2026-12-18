import { connection } from 'next/server';
import PageHero from '@/components/PageHero';
import ContactClient from '@/components/public/ContactClient';
import { getPublicSiteSettings } from '@/lib/publicCms';
import { PublicErrorState } from '@/components/public/PublicPrimitives';
import { publicCmsFetch } from '@/lib/publicCms';

export async function generateMetadata() {
  await connection();
  const settings = await getPublicSiteSettings().catch(() => null);
  return {
    title: 'Contact us | ForecastIQ',
    description: settings?.contactBlock?.intro || 'Get in touch with the ForecastIQ team.',
    alternates: { canonical: '/contact' },
  };
}

export default async function ContactPage() {
  await connection();
  const settingsRes = await publicCmsFetch('/site/settings', { tags: ['cms:settings'], revalidate: 300 });
  const settings = settingsRes.data?.item || null;
  const contact = settings?.contactBlock || { heading: 'Contact ForecastIQ', intro: 'Questions, feedback or a bug to report? Send us a message.', email: 'hello@forecastiq.app', phone: '', address: '' };

  return (
    <main>
      <PageHero
        eyebrow="Contact us"
        title={<>Let’s talk about your <span className="text-indigo-600 dark:text-indigo-400">next sale</span></>}
        description={contact.intro || 'Questions, feedback or a bug to report? Send us a message and we’ll get back to you.'}
      />

      <section className="bg-slate-50 py-20 dark:bg-zinc-950">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-5 lg:px-8">
          <div className="lg:col-span-2">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-50">Get in touch</h2>
            <p className="mt-3 text-base leading-relaxed text-slate-600 dark:text-zinc-400">
              {contact.intro || 'Use the form and your email app will open with your message ready to send.'}
            </p>

            <div className="mt-8 space-y-5">
              <div className="flex gap-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400">
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100">Email</p>
                  <a href={`mailto:${contact.email || 'hello@forecastiq.app'}`} className="text-sm text-indigo-600 hover:underline dark:text-indigo-400">{contact.email || 'hello@forecastiq.app'}</a>
                </div>
              </div>
              {contact.phone ? (
                <div className="flex gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400">
                    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}><path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.15 10.81 19.79 19.79 0 01.1 2.14 2 2 0 012.11 0h3a2 2 0 012 1.72c.13 1 .37 1.98.72 2.92a2 2 0 01-.45 2.11L6.1 8a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.94.35 1.92.59 2.92.72A2 2 0 0122 16.92z" strokeLinecap="round" strokeLinejoin="round"/></svg>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100">Phone</p>
                    <p className="text-sm text-slate-600 dark:text-zinc-400">{contact.phone}</p>
                  </div>
                </div>
              ) : null}
              {contact.address ? (
                <div className="flex gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400">
                    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}><path d="M21 10c0 7-9 12-9 12S3 17 3 10a9 9 0 0118 0z" /><circle cx="12" cy="10" r="3" /></svg>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100">Address</p>
                    <p className="text-sm text-slate-600 dark:text-zinc-400 whitespace-pre-line">{contact.address}</p>
                  </div>
                </div>
              ) : null}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
                <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100">Quick note</p>
                <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-zinc-400">For a product question, include the page you were on and what you expected to happen. It helps us help you faster.</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-3">
            {settingsRes.error ? <div className="mb-4"><PublicErrorState message={settingsRes.error} /></div> : null}
            <ContactClient contactBlock={contact} />
          </div>
        </div>
      </section>
    </main>
  );
}
