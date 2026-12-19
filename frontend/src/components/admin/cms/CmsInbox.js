'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { cmsApi, formatDate, maskEmail, maskPhone } from '@/lib/cms';
import StatusBadge from './StatusBadge';
import ContentTable from './ContentTable';
import ConfirmModal from './ConfirmModal';
import EmptyState from './EmptyState';
import ErrorState from './ErrorState';
import Skeleton from './Skeleton';

export default function CmsInbox({ kind, title, description, statuses, isApplication = false }) {
  const [items, setItems] = useState(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [status, setStatus] = useState('');
  const [error, setError] = useState(null);
  const [selected, setSelected] = useState(null);
  const [revealed, setRevealed] = useState(false);
  const [note, setNote] = useState('');
  const [nextStatus, setNextStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const listFn = isApplication ? cmsApi.listApplications : cmsApi.listEnquiries;
  const updateFn = isApplication ? cmsApi.updateApplication : cmsApi.updateEnquiry;
  const deleteFn = isApplication ? cmsApi.deleteApplication : cmsApi.deleteEnquiry;

  const load = useCallback(async () => {
    const params = { page: String(page), limit: '20' };
    if (status) params.status = status;
    try {
      const data = await listFn(params);
      setItems(data.items || []);
      setTotal(data.total || 0);
      setTotalPages(data.totalPages || 1);
      setError(null);
    } catch (err) {
      setItems([]);
      setError(err.message || `Could not load ${title}`);
    }
  }, [listFn, page, status, title]);

  useEffect(() => {
    queueMicrotask(() => { load(); });
  }, [load]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  function open(item) {
    setSelected(item);
    setRevealed(false);
    setNote(item.replyNotes || '');
    setNextStatus(item.status || statuses[0]);
  }

  async function save() {
    setBusy(true);
    try {
      const patch = {};
      if (nextStatus && nextStatus !== selected.status) patch.status = nextStatus;
      if (note !== (selected.replyNotes || '')) patch.replyNotes = note;
      if (!Object.keys(patch).length) {
        setToast('No changes to save.');
        setBusy(false);
        return;
      }
      const updated = await updateFn(selected._id || selected.id, patch);
      setSelected(updated);
      setToast('Inbox item updated and audited.');
      await load();
    } catch (err) {
      setToast(err.message || 'Could not update inbox item');
    } finally {
      setBusy(false);
    }
  }

  async function removeRecord() {
    if (!selected) return;
    setBusy(true);
    try {
      await deleteFn(selected._id || selected.id);
      setConfirmDelete(false);
      setSelected(null);
      setToast('Record deleted and audited.');
      await load();
    } catch (err) {
      setToast(err.message || 'Could not delete record');
    } finally {
      setBusy(false);
    }
  }

  async function openCv() {
    if (!selected?.resumeMediaId) return;
    setBusy(true);
    try {
      const data = await cmsApi.getCvAccessUrl(selected.resumeMediaId);
      if (!data?.url) throw new Error('Signed CV access was not available.');
      window.open(data.url, '_blank', 'noopener,noreferrer');
      setToast('Short-lived CV access link opened.');
    } catch (err) {
      setToast(err.message || 'Could not open CV');
    } finally {
      setBusy(false);
    }
  }

  function exportCsv() {
    const selectedId = selected?._id || selected?.id;
    const rows = (items || []).map((item) => {
      const rowId = item?._id || item?.id;
      const isRevealedRow = revealed && selectedId && rowId === selectedId;
      return {
        name: item.name || '',
        email: isRevealedRow ? (item.email || '') : maskEmail(item.email),
        phone: isApplication ? (isRevealedRow ? (item.phone || '') : maskPhone(item.phone)) : undefined,
        subject: !isApplication ? (item.subject || '') : undefined,
        status: item.status || '',
        received: item.createdAt || '',
        message: item.message || '',
      };
    });
    const headers = Object.keys(rows[0] || { name: '', email: '', status: '', received: '', message: '' });
    const escape = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const csv = [headers.join(','), ...rows.map((row) => headers.map((h) => escape(row[h])).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${kind}-inbox.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const columns = [
    { name: 'name', label: 'Name' },
    { name: 'email', label: 'Email', render: (item) => <span data-testid="cms-inbox-email">{maskEmail(item.email)}</span> },
    isApplication
      ? { name: 'phone', label: 'Phone', render: (item) => <span data-testid="cms-inbox-phone">{maskPhone(item.phone)}</span> }
      : { name: 'subject', label: 'Subject' },
    { name: 'status', label: 'Status', render: (item) => <StatusBadge status={item.status} /> },
    { name: 'createdAt', label: 'Received', render: (item) => formatDate(item.createdAt) },
    { name: 'message', label: 'Message', render: (item) => <span className="line-clamp-1 text-xs text-slate-500">{String(item.message || '').slice(0, 100)}</span> },
  ];

  return (
    <div className="space-y-5">
      <header>
        <Link href="/admin/content" className="text-[11px] font-semibold text-indigo-600 hover:underline dark:text-indigo-400">← Content Studio</Link>
        <h1 data-testid="cms-page-title" className="mt-1 text-2xl font-bold text-slate-900 dark:text-zinc-50">{title}</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">{description}</p>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <select data-testid="cms-inbox-status" value={status} onChange={(e) => { setPage(1); setStatus(e.target.value); }} className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100">
          <option value="">All statuses</option>
          {statuses.map((value) => <option key={value} value={value}>{value.replace(/_/g, ' ')}</option>)}
        </select>
        <span data-testid="cms-inbox-total" className="text-xs text-slate-500 dark:text-zinc-400">{total} record{total === 1 ? '' : 's'}</span>
        <button type="button" data-testid="cms-inbox-export" onClick={exportCsv} disabled={!items || items.length === 0} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800">Export CSV</button>
        <span className="text-[11px] text-slate-500 dark:text-zinc-400">Contact details are masked until you open a record. Exports omit CV links.</span>
      </div>

      {toast ? <p role="status" className="rounded-lg bg-indigo-50 px-3 py-2 text-xs text-indigo-700 dark:bg-indigo-950/30 dark:text-indigo-300">{toast}</p> : null}
      {error ? <ErrorState message={error} onRetry={load} /> : null}
      {items === null && !error ? <Skeleton /> : null}
      {items && !error && items.length === 0 ? <EmptyState title={`No ${title.toLowerCase()} found`} message="Adjust the status filter to see more records." /> : null}
      {items && !error && items.length > 0 ? (
        <div data-testid="cms-inbox-table">
          <ContentTable
            columns={columns}
            items={items}
            renderActions={(item) => (
              <button type="button" data-testid="cms-inbox-open" onClick={() => open(item)} className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-indigo-600 hover:bg-indigo-50 dark:border-zinc-700 dark:text-indigo-300">Review</button>
            )}
          />
          {totalPages > 1 ? (
            <div className="mt-3 flex items-center justify-end gap-2">
              <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold disabled:opacity-40 dark:border-zinc-700">Previous</button>
              <span className="text-xs text-slate-500 dark:text-zinc-400">Page {page} of {totalPages}</span>
              <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold disabled:opacity-40 dark:border-zinc-700">Next</button>
            </div>
          ) : null}
        </div>
      ) : null}

      {selected ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50" role="dialog" aria-modal="true" aria-label="Review record">
          <aside data-testid="cms-inbox-detail" className="h-full w-full max-w-lg overflow-y-auto bg-white p-6 shadow-xl dark:bg-zinc-900">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-slate-400">Record</p>
                <h2 className="text-lg font-bold text-slate-900 dark:text-zinc-50">{selected.name}</h2>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold dark:border-zinc-700 dark:text-zinc-200">Close</button>
            </div>

            <div className="mt-4 space-y-3 rounded-xl border border-slate-200 p-4 text-sm dark:border-zinc-800">
              <p><span className="font-semibold">Email:</span> {revealed ? selected.email : maskEmail(selected.email)}</p>
              {isApplication ? <p><span className="font-semibold">Phone:</span> {revealed ? (selected.phone || '—') : maskPhone(selected.phone)}</p> : <p><span className="font-semibold">Subject:</span> {selected.subject || '—'}</p>}
              <p><span className="font-semibold">Status:</span> <StatusBadge status={selected.status} /></p>
              <p className="whitespace-pre-wrap break-words"><span className="font-semibold">Message:</span> {selected.message || '—'}</p>
              {isApplication ? (
                <div data-testid="cms-cv-metadata" className="rounded-lg bg-slate-50 p-3 dark:bg-zinc-950">
                  <p className="text-xs font-semibold text-slate-700 dark:text-zinc-200">CV document</p>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">
                    {selected.resumeMediaId ? 'Private CV on file. Access is authorised and time-limited; no public URL or document ID is shown.' : 'No CV submitted.'}
                  </p>
                  <button
                    type="button"
                    data-testid="cms-cv-access"
                    onClick={openCv}
                    disabled={!selected.resumeMediaId || busy}
                    className="mt-2 rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-semibold text-indigo-600 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:text-indigo-300 dark:hover:bg-indigo-500/10"
                  >
                    {busy ? 'Working…' : 'Access CV'}
                  </button>
                </div>
              ) : null}
              <button type="button" data-testid="cms-inbox-reveal" onClick={() => setRevealed((v) => !v)} className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
                {revealed ? 'Hide contact details' : 'Reveal contact details'}
              </button>
            </div>

            <div className="mt-5 space-y-3">
              <label className="block">
                <span className="block text-xs font-semibold text-slate-700 dark:text-zinc-300">Status</span>
                <select data-testid="cms-inbox-next-status" value={nextStatus} onChange={(e) => setNextStatus(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100">
                  {statuses.map((value) => <option key={value} value={value}>{value.replace(/_/g, ' ')}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="block text-xs font-semibold text-slate-700 dark:text-zinc-300">Internal note (admin only)</span>
                <textarea data-testid="cms-inbox-note" rows={4} maxLength={5000} value={note} onChange={(e) => setNote(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100" />
              </label>
              <div className="flex flex-wrap gap-2">
                <button type="button" data-testid="cms-inbox-save" disabled={busy} onClick={save} className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">Save update</button>
                <button type="button" onClick={() => setConfirmClear(true)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 dark:border-zinc-700 dark:text-zinc-300">Clear note</button>
                <button type="button" data-testid="cms-inbox-delete" onClick={() => setConfirmDelete(true)} className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-300 dark:hover:bg-rose-950/30">Delete record</button>
              </div>
            </div>
          </aside>
        </div>
      ) : null}

      {confirmClear ? (
        <ConfirmModal
          message="Clear the internal note in this editor? Nothing is saved until you click Save update."
          confirmLabel="Clear note"
          tone="secondary"
          onCancel={() => setConfirmClear(false)}
          onConfirm={() => { setNote(''); setConfirmClear(false); }}
        />
      ) : null}
      {confirmDelete ? (
        <ConfirmModal
          message="Delete this inbox record? The record is removed from the active inbox. CV deletion is handled separately from the CV action when needed."
          confirmLabel={busy ? 'Deleting…' : 'Delete record'}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={removeRecord}
        />
      ) : null}
    </div>
  );
}
