'use client';

import Link from 'next/link';

export default function EmptyState({ title = 'Nothing here yet', message, href, actionLabel }) {
  return (
    <div data-testid="cms-empty" className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center dark:border-zinc-700 dark:bg-zinc-900">
      <p className="text-sm font-semibold text-slate-800 dark:text-zinc-100">{title}</p>
      {message ? <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">{message}</p> : null}
      {href && actionLabel ? (
        <Link href={href} className="mt-4 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700">
          {actionLabel}
        </Link>
      ) : null}
    </div>
  );
}
