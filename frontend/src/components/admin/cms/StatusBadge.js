'use client';

const STYLES = {
  published: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
  draft: 'bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300',
  in_review: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
  archived: 'bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400',
  new: 'bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300',
  read: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300',
  replied: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
  reviewing: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
  rejected: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
  hired: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
};

export default function StatusBadge({ status }) {
  const value = status || 'draft';
  return (
    <span
      data-testid="cms-status"
      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${STYLES[value] || STYLES.draft}`}
    >
      {value.replace(/_/g, ' ')}
    </span>
  );
}
