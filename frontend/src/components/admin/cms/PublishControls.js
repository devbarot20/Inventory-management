'use client';

import { useState } from 'react';
import StatusBadge from './StatusBadge';

const APPROVAL_TYPES = ['second_admin', 'owner_fallback', 'single_admin_owner_recorded'];

export default function PublishControls({ resource, item, busy, onPublish, onUnpublish, onDelete, onApprove }) {
  const [approvalType, setApprovalType] = useState(APPROVAL_TYPES[0]);
  const [note, setNote] = useState('');
  const status = item?.status || 'draft';
  const isLegal = resource === 'legal';
  const approved = Boolean(item?.approval?.approvedAt && item?.approval?.approvedBy && item?.approval?.approvalType);

  return (
    <section data-testid="cms-publish-controls" className="rounded-xl border border-slate-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-zinc-50">Lifecycle</h2>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-zinc-400">Drafts are never visible on public pages.</p>
        </div>
        <StatusBadge status={status} />
      </div>

      {isLegal ? (
        <div className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
          {approved
            ? `Approved by ${item.approval.approvedBy} on ${new Date(item.approval.approvedAt).toLocaleString()} (${item.approval.approvalType}).`
            : 'Legal documents must be explicitly approved before they can be published.'}
        </div>
      ) : null}

      {isLegal && !approved ? (
        <div className="mt-4 space-y-3 border-t border-slate-200 pt-4 dark:border-zinc-800">
          <p className="text-xs font-semibold text-slate-700 dark:text-zinc-200">Record approval</p>
          <label className="block">
            <span className="block text-[11px] font-semibold text-slate-600 dark:text-zinc-400">Approval type</span>
            <select data-testid="cms-approval-type" value={approvalType} onChange={(e) => setApprovalType(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100">
              {APPROVAL_TYPES.map((type) => <option key={type} value={type}>{type.replace(/_/g, ' ')}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="block text-[11px] font-semibold text-slate-600 dark:text-zinc-400">Note (approval evidence)</span>
            <textarea data-testid="cms-approval-note" rows={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100" />
          </label>
          <button type="button" data-testid="cms-approve" disabled={Boolean(busy)} onClick={() => onApprove?.({ approvalType, note })} className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
            Record approval
          </button>
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" data-testid="cms-publish" disabled={Boolean(busy) || status === 'published'} onClick={() => onPublish?.()} className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
          Publish
        </button>
        <button type="button" data-testid="cms-unpublish" disabled={Boolean(busy) || status !== 'published'} onClick={() => onUnpublish?.()} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800">
          Unpublish
        </button>
        <button type="button" data-testid="cms-delete" disabled={Boolean(busy)} onClick={() => onDelete?.()} className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50 dark:border-red-900/50 dark:text-red-400 dark:hover:bg-red-950/30">
          Delete
        </button>
      </div>
    </section>
  );
}
