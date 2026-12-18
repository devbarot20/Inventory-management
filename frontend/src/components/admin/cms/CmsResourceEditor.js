'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CMS_RESOURCES, cmsApi, formatDate } from '@/lib/cms';
import ContentEditor from './ContentEditor';
import PublishControls from './PublishControls';
import ConfirmModal from './ConfirmModal';
import EmptyState from './EmptyState';
import ErrorState from './ErrorState';
import Skeleton from './Skeleton';

export default function CmsResourceEditor({ resource, id }) {
  const router = useRouter();
  const cfg = CMS_RESOURCES[resource];
  const editing = Boolean(id && id !== 'new');
  const [item, setItem] = useState(editing ? undefined : null);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!editing) return;
    try {
      setItem(await cmsApi.get(resource, id));
      setError(null);
    } catch (err) {
      setError(err.message || 'Could not load content');
    }
  }, [editing, resource, id]);

  useEffect(() => {
    queueMicrotask(() => { load(); });
  }, [load]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  if (!cfg) return <ErrorState message={`Unknown CMS resource: ${resource}`} />;

  async function handleSaved(saved) {
    setToast('Content saved as a draft.');
    if (!editing) {
      router.push(`/admin/content/${resource}/${saved._id || saved.id}`);
      return;
    }
    setItem(saved);
  }

  async function publish() {
    setBusy(true);
    try { setItem(await cmsApi.publish(resource, id)); setToast('Content published.'); }
    catch (err) { setToast(err.message || 'Publish failed'); }
    finally { setBusy(false); }
  }

  async function unpublish() {
    setBusy(true);
    try { setItem(await cmsApi.unpublish(resource, id)); setToast('Content moved back to draft.'); }
    catch (err) { setToast(err.message || 'Unpublish failed'); }
    finally { setBusy(false); }
  }

  async function approve(payload) {
    setBusy(true);
    try { setItem(await cmsApi.approveLegal(id, payload)); setToast('Approval recorded. Publish is still a separate action.'); }
    catch (err) { setToast(err.message || 'Approval failed'); }
    finally { setBusy(false); }
  }

  async function remove() {
    setConfirmDelete(false);
    setBusy(true);
    try {
      await cmsApi.remove(resource, id);
      router.push(`/admin/content/${resource}`);
    } catch (err) {
      setToast(err.message || 'Delete failed');
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href={`/admin/content/${resource}`} className="text-[11px] font-semibold text-indigo-600 hover:underline dark:text-indigo-400">← Back to {cfg.label}</Link>
          <h1 data-testid="cms-page-title" className="mt-1 text-2xl font-bold text-slate-900 dark:text-zinc-50">
            {editing ? `Edit ${cfg.singular.toLowerCase()}` : `New ${cfg.singular.toLowerCase()}`}
          </h1>
          {item ? <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Last updated {formatDate(item.updatedAt)}</p> : null}
        </div>
        {editing ? (
          <Link data-testid="cms-editor-preview" href={`/admin/content/preview/${resource}/${id}`} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800">
            Preview draft
          </Link>
        ) : null}
      </header>

      {toast ? <p role="status" className="rounded-lg bg-indigo-50 px-3 py-2 text-xs text-indigo-700 dark:bg-indigo-950/30 dark:text-indigo-300">{toast}</p> : null}
      {error ? <ErrorState message={error} onRetry={load} /> : null}
      {editing && item === undefined && !error ? <Skeleton rows={6} /> : null}
      {editing && item === null && !error ? <EmptyState title="Content not found" message="It may have been archived." href={`/admin/content/${resource}`} actionLabel="Back to list" /> : null}

      {(!editing || item) ? (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_280px]">
          <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <ContentEditor key={`${resource}-${id || 'new'}`} resource={resource} item={item} onSaved={handleSaved} onCancel={() => router.push(`/admin/content/${resource}`)} />
          </section>
          {editing ? (
            <PublishControls
              resource={resource}
              item={item}
              busy={busy}
              onPublish={publish}
              onUnpublish={unpublish}
              onDelete={() => setConfirmDelete(true)}
              onApprove={approve}
            />
          ) : (
            <aside className="rounded-xl border border-slate-200 bg-white p-5 text-xs text-slate-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
              <p className="font-bold text-slate-800 dark:text-zinc-100">Draft first</p>
              <p className="mt-2">New content is saved as a draft. Publish it from the editor after reviewing the preview.</p>
            </aside>
          )}
        </div>
      ) : null}

      {confirmDelete ? (
        <ConfirmModal
          message="Delete this record? It will be archived and its unique slug/key freed for reuse. This is audited."
          confirmLabel="Delete"
          busy={busy}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={remove}
        />
      ) : null}
    </div>
  );
}
