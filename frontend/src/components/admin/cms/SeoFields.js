'use client';

import MediaPicker from './MediaPicker';

/** Structured SEO editor. Values are plain strings/booleans — never HTML. */
export default function SeoFields({ value, onChange, error }) {
  let data = value;
  if (typeof data === 'string') {
    try {
      data = JSON.parse(data || '{}');
    } catch {
      data = {};
    }
  }
  data = data && typeof data === 'object' && !Array.isArray(data) ? data : {};
  const set = (name, next) => onChange({ ...data, [name]: next });

  return (
    <fieldset data-testid="cms-seo-fields" className="rounded-xl border border-slate-200 p-4 dark:border-zinc-800">
      <legend className="px-1 text-xs font-bold text-slate-700 dark:text-zinc-200">SEO</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="block text-xs font-semibold text-slate-700 dark:text-zinc-300">Meta title</span>
          <input type="text" maxLength={160} value={data.metaTitle || ''} onChange={(e) => set('metaTitle', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100" />
        </label>
        <label className="block">
          <span className="block text-xs font-semibold text-slate-700 dark:text-zinc-300">Canonical path</span>
          <input type="text" maxLength={300} value={data.canonicalPath || ''} onChange={(e) => set('canonicalPath', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100" />
        </label>
        <label className="block sm:col-span-2">
          <span className="block text-xs font-semibold text-slate-700 dark:text-zinc-300">Meta description</span>
          <textarea maxLength={320} rows={2} value={data.metaDescription || ''} onChange={(e) => set('metaDescription', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100" />
        </label>
        <label className="block">
          <span className="block text-xs font-semibold text-slate-700 dark:text-zinc-300">Open Graph title</span>
          <input type="text" maxLength={160} value={data.ogTitle || ''} onChange={(e) => set('ogTitle', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100" />
        </label>
        <label className="block">
          <span className="block text-xs font-semibold text-slate-700 dark:text-zinc-300">Open Graph description</span>
          <input type="text" maxLength={320} value={data.ogDescription || ''} onChange={(e) => set('ogDescription', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100" />
        </label>
        <div className="sm:col-span-2">
          <MediaPicker label="Open Graph image" value={data.ogImageMediaId || ''} onChange={(id) => set('ogImageMediaId', id || undefined)} />
        </div>
        <label className="flex items-center gap-2 sm:col-span-2">
          <input type="checkbox" checked={Boolean(data.noindex)} onChange={(e) => set('noindex', e.target.checked)} className="h-4 w-4" />
          <span className="text-xs font-semibold text-slate-700 dark:text-zinc-300">Do not index this page</span>
        </label>
      </div>
      {error ? <p className="mt-2 text-xs text-red-600 dark:text-red-400">{error}</p> : null}
    </fieldset>
  );
}
