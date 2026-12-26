'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CMS_RESOURCES, RESOURCE_KEYS, RESOURCE_TAGS, cmsApi } from '@/lib/cms';

const EXTRA_LINKS = [
  { href: '/admin/content/settings', label: 'Site Settings', description: 'Navigation, footer, SEO defaults and contact details.' },
  { href: '/admin/content/media', label: 'Media Library', description: 'Browse public assets available to content editors.' },
  { href: '/admin/content/enquiries', label: 'Contact Enquiries', description: 'Review and update inbound contact requests.' },
  { href: '/admin/content/applications', label: 'Job Applications', description: 'Review applicants and private CV metadata.' },
];

export default function ContentOverviewPage() {
  const [tags, setTags] = useState(() => RESOURCE_KEYS.map((key) => RESOURCE_TAGS[key]).filter(Boolean));
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  function toggle(tag) {
    setTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  }

  async function revalidate() {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const data = await cmsApi.revalidate(tags);
      setResult(data);
    } catch (err) {
      setError(err.message || 'Revalidation request failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 data-testid="cms-page-title" className="text-2xl font-bold text-slate-900 dark:text-zinc-50">Content Studio</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
          Manage published site content without editing source code. Drafts stay admin-only.
        </p>
      </header>

      <section aria-labelledby="cms-sections-heading">
        <h2 id="cms-sections-heading" className="mb-3 text-sm font-bold text-slate-800 dark:text-zinc-100">Content sections</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {RESOURCE_KEYS.map((key) => {
            const cfg = CMS_RESOURCES[key];
            return (
              <Link key={key} href={`/admin/content/${key}`} data-testid="cms-overview-link" className="rounded-xl border border-slate-200 bg-white p-4 transition hover:border-indigo-300 hover:shadow-sm dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-indigo-700">
                <p className="text-sm font-bold text-slate-900 dark:text-zinc-50">{cfg.label}</p>
                <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">{cfg.description}</p>
              </Link>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="cms-tools-heading">
        <h2 id="cms-tools-heading" className="mb-3 text-sm font-bold text-slate-800 dark:text-zinc-100">Site &amp; inbox</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {EXTRA_LINKS.map((link) => (
            <Link key={link.href} href={link.href} data-testid="cms-overview-link" className="rounded-xl border border-slate-200 bg-white p-4 transition hover:border-indigo-300 hover:shadow-sm dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-indigo-700">
              <p className="text-sm font-bold text-slate-900 dark:text-zinc-50">{link.label}</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">{link.description}</p>
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="cms-revalidate-heading" className="rounded-xl border border-slate-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 id="cms-revalidate-heading" className="text-sm font-bold text-slate-900 dark:text-zinc-50">Revalidation</h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Forward cache tags to the configured frontend revalidation endpoint. No secrets are displayed.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {RESOURCE_KEYS.map((key) => (
            <label key={key} className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 dark:border-zinc-700 dark:text-zinc-300">
              <input type="checkbox" checked={tags.includes(RESOURCE_TAGS[key])} onChange={() => toggle(RESOURCE_TAGS[key])} />
              {CMS_RESOURCES[key].label}
            </label>
          ))}
        </div>
        <button type="button" data-testid="cms-revalidate" disabled={busy || tags.length === 0} onClick={revalidate} className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
          {busy ? 'Sending…' : 'Revalidate selected tags'}
        </button>
        {result && !(result.forwarded?.attempted && result.forwarded.ok === false) ? (
          <p data-testid="cms-revalidate-result" className="mt-2 text-xs text-emerald-700 dark:text-emerald-400">{result.note}</p>
        ) : null}
        {result && result.forwarded?.attempted && result.forwarded.ok === false ? (
          <p role="alert" data-testid="cms-revalidate-failure" className="mt-2 text-xs text-red-600 dark:text-red-400">
            {result.note || 'Revalidation forwarding failed.'}
            {result.forwarded.error === 'request_failed'
              ? ' The frontend revalidation endpoint could not be reached.'
              : result.forwarded.status
                ? ` Frontend responded with HTTP ${result.forwarded.status}.`
                : ''}
          </p>
        ) : null}
        {error ? <p role="alert" className="mt-2 text-xs text-red-600 dark:text-red-400">{error}</p> : null}
      </section>
    </div>
  );
}
