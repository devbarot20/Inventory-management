'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { CMS_RESOURCES, cmsApi } from '@/lib/cms';
import StatusBadge from './StatusBadge';
import ErrorState from './ErrorState';
import Skeleton from './Skeleton';

function renderValue(field, value) {
  if (value === null || value === undefined || value === '') return <span className="text-slate-400">—</span>;
  if (typeof value === 'object') return <pre className="whitespace-pre-wrap break-words text-xs">{JSON.stringify(value, null, 2)}</pre>;
  if (field.type === 'textarea' || field.type === 'json' || field.type === 'lines' || field.type === 'tags') {
    return <pre className="whitespace-pre-wrap break-words text-xs">{String(value)}</pre>;
  }
  return <span className="break-words">{String(value)}</span>;
}

/**
 * Admin-only draft preview. Uses the authenticated admin API on every request;
 * no token, grant or session value is placed in the URL, query or fragment.
 * Public read APIs are never called from this route.
 */
export default function CmsPreview({ resource, id }) {
  const cfg = CMS_RESOURCES[resource];
  const [item, setItem] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      setItem(await cmsApi.get(resource, id, { cache: 'no-store' }));
      setError(null);
    } catch (err) {
      setError(err.message || 'Could not load preview');
    }
  }, [resource, id]);

  useEffect(() => {
    queueMicrotask(() => { load(); });
  }, [load]);

  if (!cfg) return <ErrorState message={`Unknown CMS resource: ${resource}`} />;

  return (
    <div className="space-y-5">
      <div data-testid="cms-preview-banner" className="sticky top-16 z-10 rounded-xl border border-amber-300 bg-amber-100 px-4 py-3 text-xs font-semibold text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200">
        Preview only — this content is admin-only until published. Not indexed, not cached.
      </div>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href={`/admin/content/${resource}/${id}`} className="text-[11px] font-semibold text-indigo-600 hover:underline dark:text-indigo-400">← Back to editor</Link>
          <h1 data-testid="cms-page-title" className="mt-1 text-2xl font-bold text-slate-900 dark:text-zinc-50">{cfg.singular} preview</h1>
        </div>
        {item ? <StatusBadge status={item.status} /> : null}
      </header>
      {error ? <ErrorState message={error} onRetry={load} /> : null}
      {!item && !error ? <Skeleton rows={5} /> : null}
      {item ? (
        <article data-testid="cms-preview" className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
          {cfg.fields.map((field) => (
            <div key={field.name} className="border-b border-slate-100 pb-3 last:border-0 dark:border-zinc-800">
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400 dark:text-zinc-500">{field.label}</p>
              <div data-testid={`cms-preview-field-${field.name}`} className="mt-1 text-sm text-slate-800 dark:text-zinc-100">
                {renderValue(field, item[field.name])}
              </div>
            </div>
          ))}
        </article>
      ) : null}
    </div>
  );
}
