'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { CMS_RESOURCES, cmsApi, displayValue } from '@/lib/cms';
import StatusBadge from './StatusBadge';
import ContentTable from './ContentTable';
import ConfirmModal from './ConfirmModal';
import EmptyState from './EmptyState';
import ErrorState from './ErrorState';
import Skeleton from './Skeleton';

const STATUS_FILTERS = ['', 'draft', 'in_review', 'published', 'archived'];

export default function CmsResourceList({ resource }) {
  const cfg = CMS_RESOURCES[resource];
  const [items, setItems] = useState(null);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [toast, setToast] = useState(null);
  const searchTimer = useRef(null);

  const fetchData = useCallback(async () => {
    const query = { page: String(page), limit: '20' };
    if (status) query.status = status;
    if (search) query.search = search;
    try {
      const data = await cmsApi.list(resource, query);
      setItems(data.items || []);
      setTotal(data.total || 0);
      setTotalPages(data.totalPages || 1);
      setError(null);
    } catch (err) {
      setItems([]);
      setError(err.message || 'Could not load content');
    }
  }, [resource, page, status, search]);

  useEffect(() => {
    queueMicrotask(() => { fetchData(); });
  }, [fetchData]);
  useEffect(() => () => clearTimeout(searchTimer.current), []);

  useEffect(() => {
    if (!toast) return undefined;
    const id = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(id);
  }, [toast]);

  const columns = useMemo(() => {
    if (!cfg) return [];
    return cfg.listColumns.map((name) => ({
      name,
      label: name.replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase()),
      render: (item) => (name === 'status'
        ? <StatusBadge status={item.status} />
        : displayValue(item, name)),
    }));
  }, [cfg]);

  if (!cfg) return <ErrorState message={`Unknown CMS resource: ${resource}`} />;

  const loading = items === null;

  function onSearchChange(event) {
    const value = event.target.value;
    setSearchInput(value);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => {
      setPage(1);
      setItems(null);
      setSearch(value);
    }, 350);
  }

  async function runAction(id, action) {
    setBusyId(id);
    try {
      await action();
      await fetchData();
    } catch (err) {
      setToast(err.message || 'Action failed');
    } finally {
      setBusyId(null);
    }
  }

  function requestDelete(item) {
    setConfirm({
      message: `Delete "${item.title || item.name || item.question || item._id}"? This archives the record and keeps an audit entry.`,
      confirmLabel: 'Delete',
      onConfirm: async () => {
        const target = item;
        setConfirm(null);
        await runAction(target._id, () => cmsApi.remove(resource, target._id));
        setToast('Content archived');
      },
    });
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 data-testid="cms-page-title" className="text-2xl font-bold text-slate-900 dark:text-zinc-50">{cfg.label}</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">{cfg.description}</p>
        </div>
        {(!cfg.singleton || items?.length === 0) ? (
          <Link data-testid="cms-new" href={`/admin/content/${resource}/new`} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
            New {cfg.singular.toLowerCase()}
          </Link>
        ) : null}
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <input
          data-testid="cms-search"
          type="search"
          value={searchInput}
          onChange={onSearchChange}
          placeholder="Search title, name, slug or question"
          className="min-w-[220px] flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
        />
        <select
          data-testid="cms-status-filter"
          value={status}
          onChange={(e) => { setPage(1); setItems(null); setStatus(e.target.value); }}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
        >
          {STATUS_FILTERS.map((value) => (
            <option key={value || 'all'} value={value}>{value ? value.replace(/_/g, ' ') : 'All statuses'}</option>
          ))}
        </select>
        <span data-testid="cms-total" className="text-xs text-slate-500 dark:text-zinc-400">{total} record{total === 1 ? '' : 's'}</span>
      </div>

      {toast ? <p role="status" className="rounded-lg bg-indigo-50 px-3 py-2 text-xs text-indigo-700 dark:bg-indigo-950/30 dark:text-indigo-300">{toast}</p> : null}
      {error ? <ErrorState message={error} onRetry={fetchData} /> : null}
      {loading ? <Skeleton /> : null}

      {!loading && !error && items.length === 0 ? (
        <EmptyState title={`No ${cfg.label.toLowerCase()} found`} message="Create a draft to get started, or adjust the filters above." />
      ) : null}

      {!loading && !error && items.length > 0 ? (
        <div data-testid="cms-list">
          <ContentTable
            columns={columns}
            items={items}
            renderActions={(item) => {
              const id = item._id || item.id;
              const busy = busyId === id;
              return (
                <div className="flex flex-wrap justify-end gap-1.5">
                  <Link href={`/admin/content/${resource}/${id}`} data-testid="cms-action-edit" className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800">Edit</Link>
                  <Link href={`/admin/content/preview/${resource}/${id}`} data-testid="cms-action-preview" className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800">Preview</Link>
                  {item.status === 'published' ? (
                    <button type="button" data-testid="cms-action-unpublish" disabled={busy} onClick={() => runAction(id, () => cmsApi.unpublish(resource, id))} className="rounded-lg border border-amber-200 px-2 py-1 text-[11px] font-semibold text-amber-700 hover:bg-amber-50 disabled:opacity-50 dark:border-amber-900/50 dark:text-amber-300">Unpublish</button>
                  ) : (
                    <button type="button" data-testid="cms-action-publish" disabled={busy} onClick={() => runAction(id, () => cmsApi.publish(resource, id))} className="rounded-lg bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">Publish</button>
                  )}
                  {!cfg.singleton ? (
                    <button type="button" data-testid="cms-action-delete" disabled={busy} onClick={() => requestDelete(item)} className="rounded-lg border border-red-200 px-2 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50 dark:border-red-900/50 dark:text-red-400">Delete</button>
                  ) : null}
                </div>
              );
            }}
          />
          {totalPages > 1 ? (
            <div className="mt-3 flex items-center justify-end gap-2">
              <button type="button" disabled={page <= 1} onClick={() => { setItems(null); setPage((p) => p - 1); }} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold disabled:opacity-40 dark:border-zinc-700">Previous</button>
              <span className="text-xs text-slate-500 dark:text-zinc-400">Page {page} of {totalPages}</span>
              <button type="button" disabled={page >= totalPages} onClick={() => { setItems(null); setPage((p) => p + 1); }} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold disabled:opacity-40 dark:border-zinc-700">Next</button>
            </div>
          ) : null}
        </div>
      ) : null}

      {confirm ? (
        <ConfirmModal message={confirm.message} confirmLabel={confirm.confirmLabel} onCancel={() => setConfirm(null)} onConfirm={confirm.onConfirm} />
      ) : null}
    </div>
  );
}
