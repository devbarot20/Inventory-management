import Link from 'next/link';

export function PublicEmptyState({ title = 'Nothing published yet', message = 'Check back soon for new content.', actionHref, actionLabel }) {
  return (
    <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center dark:border-zinc-700 dark:bg-zinc-900">
      <p className="text-lg font-semibold text-slate-900 dark:text-zinc-50">{title}</p>
      <p className="mt-2 text-sm text-slate-600 dark:text-zinc-400">{message}</p>
      {actionHref && actionLabel ? <Link href={actionHref} className="mt-5 inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">{actionLabel}</Link> : null}
    </div>
  );
}

export function PublicErrorState({ message = 'Content could not be loaded right now.' }) {
  return (
    <div role="alert" className="rounded-3xl border border-red-200 bg-red-50 px-6 py-8 text-center dark:border-red-900/40 dark:bg-red-950/20">
      <p className="text-lg font-semibold text-red-800 dark:text-red-300">Could not load content</p>
      <p className="mt-2 text-sm text-red-700 dark:text-red-400">{message}</p>
    </div>
  );
}

export function PublicLoading({ lines = 4 }) {
  return (
    <div aria-busy="true" className="space-y-3">
      {Array.from({ length: lines }).map((_, i) => <div key={i} className="h-10 animate-pulse rounded-xl bg-slate-100 dark:bg-zinc-800" />)}
    </div>
  );
}
