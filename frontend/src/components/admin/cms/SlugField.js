'use client';

import { slugify } from '@/lib/cms';

export default function SlugField({ value, onChange, sourceValue, disabled = false, error, id = 'cms-slug' }) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-semibold text-slate-700 dark:text-zinc-300">Slug</label>
      <div className="mt-1 flex gap-2">
        <input
          id={id}
          data-testid="cms-slug-input"
          type="text"
          value={value || ''}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value.toLowerCase())}
          placeholder="my-entry"
          className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-100 disabled:text-slate-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:disabled:bg-zinc-800"
        />
        {!disabled && sourceValue ? (
          <button
            type="button"
            data-testid="cms-slug-generate"
            onClick={() => onChange(slugify(sourceValue))}
            className="shrink-0 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            Generate
          </button>
        ) : null}
      </div>
      {disabled ? <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">Slug is fixed after creation to preserve public URLs.</p> : null}
      {error ? <p className="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p> : null}
    </div>
  );
}
