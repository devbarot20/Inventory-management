'use client';

import { useState } from 'react';
import Image from 'next/image';
import { cmsApi, formatBytes } from '@/lib/cms';
import ErrorState from './ErrorState';
import EmptyState from './EmptyState';

export default function MediaPicker({ value, onChange, label = 'Media', error }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);

  async function openLibrary() {
    setOpen(true);
    setLoading(true);
    setLoadError(null);
    try {
      const data = await cmsApi.listMedia({ limit: 100 });
      setItems(data.items || []);
      if (value) {
        const match = (data.items || []).find((asset) => (asset._id || asset.id) === value);
        if (match) setSelected(match);
      }
    } catch (err) {
      setLoadError(err.message || 'Could not load media library');
    } finally {
      setLoading(false);
    }
  }

  function choose(asset) {
    onChange(asset._id || asset.id);
    setSelected(asset);
    setOpen(false);
  }

  const filtered = items.filter((asset) => {
    const q = search.trim().toLowerCase();
    return !q || String(asset.originalName || asset.alt || '').toLowerCase().includes(q);
  });

  return (
    <div>
      <span className="block text-xs font-semibold text-slate-700 dark:text-zinc-300">{label}</span>
      <div className="mt-1 flex items-center gap-2">
        <button
          type="button"
          data-testid="cms-media-picker"
          onClick={openLibrary}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
        >
          {value ? 'Change media' : 'Choose from library'}
        </button>
        <span data-testid="cms-media-selection" className="truncate text-[11px] text-slate-500 dark:text-zinc-400">
          {selected?.originalName || (value ? `Selected: ${value}` : 'No media selected')}
        </span>
      </div>
      {value ? (
        <button type="button" onClick={() => { onChange(''); setSelected(null); }} className="mt-1 text-[11px] font-medium text-red-600 hover:underline dark:text-red-400">
          Clear selection
        </button>
      ) : null}
      {error ? <p className="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p> : null}

      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Media library">
          <div data-testid="cms-media-modal" className="flex max-h-[80vh] w-full max-w-3xl flex-col rounded-2xl bg-white p-5 shadow-xl dark:bg-zinc-900">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-50">Media library</h3>
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:border-zinc-700 dark:text-zinc-300">Close</button>
            </div>
            <p data-testid="cms-media-upload-note" className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-[11px] text-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
              Uploading new files requires the media upload endpoint, which is not enabled in this phase. Choose an existing public asset.
            </p>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search media by name or alt text"
              className="mt-3 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
            <div className="mt-3 flex-1 overflow-y-auto">
              {loading ? <p className="py-8 text-center text-xs text-slate-500">Loading library…</p> : null}
              {loadError ? <ErrorState message={loadError} onRetry={openLibrary} /> : null}
              {!loading && !loadError && filtered.length === 0 ? (
                <EmptyState title="No public media available" message="Publish assets through the media API before selecting them here." />
              ) : null}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {filtered.map((asset) => (
                  <button
                    key={asset._id || asset.id}
                    type="button"
                    data-testid="cms-media-option"
                    onClick={() => choose(asset)}
                    className="rounded-lg border border-slate-200 p-2 text-left hover:border-indigo-400 dark:border-zinc-700"
                  >
                    {asset.deliveryUrl && String(asset.mimeType || '').startsWith('image/') ? (
                      <Image src={asset.deliveryUrl} alt="" width={160} height={80} unoptimized className="h-20 w-full rounded object-cover" />
                    ) : null}
                    <p className="mt-1 truncate text-[11px] font-semibold text-slate-700 dark:text-zinc-200">{asset.originalName || asset.key}</p>
                    <p className="text-[10px] text-slate-500 dark:text-zinc-400">{formatBytes(asset.size)} · {asset.visibility}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
