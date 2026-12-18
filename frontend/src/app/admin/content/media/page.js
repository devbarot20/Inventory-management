'use client';

import { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { cmsApi, formatBytes, formatDate } from '@/lib/cms';
import ContentTable from '@/components/admin/cms/ContentTable';
import EmptyState from '@/components/admin/cms/EmptyState';
import ErrorState from '@/components/admin/cms/ErrorState';
import Skeleton from '@/components/admin/cms/Skeleton';

export default function CmsMediaPage() {
  const [items, setItems] = useState(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [folder, setFolder] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    const params = { page: String(page), limit: '20' };
    if (search || folder) params.folder = search || folder;
    try {
      const data = await cmsApi.listMedia(params);
      setItems((data.items || []).filter((asset) => asset.visibility === 'public'));
      setTotal(data.total || 0);
      setTotalPages(data.totalPages || 1);
      setError(null);
    } catch (err) {
      setItems([]);
      setError(err.message || 'Could not load media library');
    }
  }, [page, folder, search]);

  useEffect(() => {
    queueMicrotask(() => { load(); });
  }, [load]);

  const columns = [
    { name: 'originalName', label: 'Asset', render: (asset) => (
      <div className="flex items-center gap-2">
        {asset.deliveryUrl && String(asset.mimeType || '').startsWith('image/') ? (
          <Image src={asset.deliveryUrl} alt="" width={40} height={40} unoptimized className="h-10 w-10 rounded object-cover" />
        ) : <span className="flex h-10 w-10 items-center justify-center rounded bg-slate-100 text-[10px] text-slate-500 dark:bg-zinc-800">FILE</span>}
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold">{asset.originalName || asset.key}</p>
          <p className="text-[10px] text-slate-500 dark:text-zinc-400">{asset.alt || 'No alt text'}</p>
        </div>
      </div>
    ) },
    { name: 'folder', label: 'Folder' },
    { name: 'mimeType', label: 'Type' },
    { name: 'size', label: 'Size', render: (asset) => formatBytes(asset.size) },
    { name: 'visibility', label: 'Visibility' },
    { name: 'createdAt', label: 'Added', render: (asset) => formatDate(asset.createdAt) },
  ];

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/admin/content" className="text-[11px] font-semibold text-indigo-600 hover:underline dark:text-indigo-400">← Content Studio</Link>
          <h1 data-testid="cms-page-title" className="mt-1 text-2xl font-bold text-slate-900 dark:text-zinc-50">Media Library</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">Public assets available to content editors. Private documents are never listed here.</p>
        </div>
        <button type="button" data-testid="cms-media-upload-disabled" disabled className="cursor-not-allowed rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-400 dark:border-zinc-700 dark:text-zinc-500">
          Upload (endpoint pending)
        </button>
      </header>

      <p data-testid="cms-media-note" className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
        Upload, replace and delete actions require the media API, which is not enabled in this phase. Editors can select existing public assets through the media picker.
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <input
          data-testid="cms-media-search"
          type="search"
          value={searchInput}
          onChange={(e) => { setSearchInput(e.target.value); setPage(1); setSearch(e.target.value); }}
          placeholder="Filter by folder"
          className="min-w-[220px] flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
        />
        <select data-testid="cms-media-folder" value={folder} onChange={(e) => { setPage(1); setFolder(e.target.value); }} className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100">
          <option value="">All folders</option>
          <option value="general">general</option>
          <option value="site">site</option>
          <option value="blog">blog</option>
        </select>
        <span className="text-xs text-slate-500 dark:text-zinc-400">{total} public asset{total === 1 ? '' : 's'}</span>
      </div>

      {error ? <ErrorState message={error} onRetry={load} /> : null}
      {items === null && !error ? <Skeleton /> : null}
      {items && !error && items.length === 0 ? <EmptyState title="No public media yet" message="Add assets through the media API to make them selectable." /> : null}
      {items && !error && items.length > 0 ? (
        <div data-testid="cms-media-table">
          <ContentTable columns={columns} items={items} />
          {totalPages > 1 ? (
            <div className="mt-3 flex items-center justify-end gap-2">
              <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold disabled:opacity-40 dark:border-zinc-700">Previous</button>
              <span className="text-xs text-slate-500 dark:text-zinc-400">Page {page} of {totalPages}</span>
              <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold disabled:opacity-40 dark:border-zinc-700">Next</button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
