'use client';

export default function ErrorState({ message, onRetry }) {
  return (
    <div data-testid="cms-error" role="alert" className="rounded-xl border border-red-200 bg-red-50 px-5 py-4 dark:border-red-900/50 dark:bg-red-950/30">
      <p className="text-sm font-semibold text-red-800 dark:text-red-300">Could not load content</p>
      <p className="mt-1 text-xs text-red-700 dark:text-red-400">{message || 'An unexpected error occurred.'}</p>
      {onRetry ? (
        <button type="button" onClick={onRetry} className="mt-3 rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-800 dark:text-red-300">
          Retry
        </button>
      ) : null}
    </div>
  );
}
