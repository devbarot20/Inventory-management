'use client';

export default function Skeleton({ rows = 5, label = 'Loading content…' }) {
  return (
    <div data-testid="cms-skeleton" aria-busy="true" aria-label={label} className="space-y-2">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-12 animate-pulse rounded-lg bg-slate-100 dark:bg-zinc-800" />
      ))}
    </div>
  );
}
