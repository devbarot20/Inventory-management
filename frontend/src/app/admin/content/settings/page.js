'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { cmsApi } from '@/lib/cms';
import SeoFields from '@/components/admin/cms/SeoFields';
import ErrorState from '@/components/admin/cms/ErrorState';
import Skeleton from '@/components/admin/cms/Skeleton';

const JSON_FIELDS = [
  { name: 'socials', label: 'Social links', help: 'Array of { label, url }' },
  { name: 'navigation', label: 'Navigation links', help: 'Array of { label, href, order?, isExternal? }' },
  { name: 'footerColumns', label: 'Footer columns', help: 'Array of { title, links?, order? }' },
  { name: 'contactBlock', label: 'Contact block', help: 'Object with heading, intro, email, phone, address' },
  { name: 'hero', label: 'Home hero defaults', help: 'Object with eyebrow, title, subtitle and CTA fields' },
];

const TEXT_FIELDS = [
  { name: 'siteName', label: 'Site name', maxLength: 120 },
  { name: 'tagline', label: 'Tagline', maxLength: 200 },
  { name: 'description', label: 'Description', maxLength: 500, textarea: true },
  { name: 'contactEmail', label: 'Contact email', type: 'email', maxLength: 254 },
  { name: 'repoUrl', label: 'Repository URL', maxLength: 300 },
];

function toText(value) {
  return value === undefined || value === null ? '' : typeof value === 'string' ? value : JSON.stringify(value, null, 2);
}

export default function CmsSettingsPage() {
  const [form, setForm] = useState(null);
  const [error, setError] = useState(null);
  const [saveError, setSaveError] = useState(null);
  const [errors, setErrors] = useState({});
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const item = await cmsApi.getSettings();
      const next = {};
      for (const field of TEXT_FIELDS) next[field.name] = item[field.name] || '';
      for (const field of JSON_FIELDS) next[field.name] = item[field.name] === undefined ? '' : JSON.stringify(item[field.name], null, 2);
      next.seoDefaults = item.seoDefaults || {};
      setForm(next);
      setError(null);
    } catch (err) {
      setError(err.message || 'Could not load site settings');
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => { load(); });
  }, [load]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  const set = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  async function save(event) {
    event.preventDefault();
    const payload = {};
    const found = {};
    for (const field of TEXT_FIELDS) {
      const value = String(form[field.name] || '').trim();
      if (!value) continue;
      if (field.maxLength && value.length > field.maxLength) found[field.name] = `Maximum ${field.maxLength} characters.`;
      if (field.type === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)) found[field.name] = 'Enter a valid email address.';
      payload[field.name] = value;
    }
    for (const field of JSON_FIELDS) {
      const raw = String(form[field.name] || '').trim();
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw);
        const expected = ['contactBlock', 'hero'].includes(field.name) ? 'object' : 'array';
        const valid = expected === 'array' ? Array.isArray(parsed) : parsed && typeof parsed === 'object' && !Array.isArray(parsed);
        if (!valid) found[field.name] = `Expected a JSON ${expected}.`;
        else payload[field.name] = parsed;
      } catch {
        found[field.name] = 'Enter valid JSON.';
      }
    }
    if (form.seoDefaults && Object.keys(form.seoDefaults).length) payload.seoDefaults = form.seoDefaults;
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    setSaveError(null);
    try {
      await cmsApi.saveSettings(payload);
      setToast('Site settings saved.');
    } catch (err) {
      setSaveError(err.message || 'Could not save settings');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <header>
        <Link href="/admin/content" className="text-[11px] font-semibold text-indigo-600 hover:underline dark:text-indigo-400">← Content Studio</Link>
        <h1 data-testid="cms-page-title" className="mt-1 text-2xl font-bold text-slate-900 dark:text-zinc-50">Site Settings</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">Navigation, footer, hero defaults and contact details used by the public site.</p>
      </header>

      {error ? <ErrorState message={error} onRetry={load} /> : null}
      {!form && !error ? <Skeleton rows={7} /> : null}
      {toast ? <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300">{toast}</p> : null}

      {form ? (
        <form data-testid="cms-settings-form" onSubmit={save} className="space-y-5" noValidate>
          <section className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 md:grid-cols-2 dark:border-zinc-800 dark:bg-zinc-900">
            {TEXT_FIELDS.map((field) => (
              <label key={field.name} className={field.textarea ? 'md:col-span-2' : ''}>
                <span className="block text-xs font-semibold text-slate-700 dark:text-zinc-300">{field.label}</span>
                {field.textarea ? (
                  <textarea data-testid={`cms-setting-${field.name}`} rows={3} maxLength={field.maxLength} value={form[field.name] || ''} onChange={(e) => set(field.name, e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100" />
                ) : (
                  <input data-testid={`cms-setting-${field.name}`} type={field.type || 'text'} maxLength={field.maxLength} value={form[field.name] || ''} onChange={(e) => set(field.name, e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100" />
                )}
                {errors[field.name] ? <span className="mt-1 block text-xs text-red-600">{errors[field.name]}</span> : null}
              </label>
            ))}
          </section>

          <section className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 lg:grid-cols-2 dark:border-zinc-800 dark:bg-zinc-900">
            {JSON_FIELDS.map((field) => (
              <label key={field.name}>
                <span className="block text-xs font-semibold text-slate-700 dark:text-zinc-300">{field.label}</span>
                <span className="block text-[10px] text-slate-500 dark:text-zinc-400">{field.help}</span>
                <textarea data-testid={`cms-setting-${field.name}`} rows={6} value={toText(form[field.name])} onChange={(e) => set(field.name, e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100" />
                {errors[field.name] ? <span className="mt-1 block text-xs text-red-600">{errors[field.name]}</span> : null}
              </label>
            ))}
          </section>

          <SeoFields value={form.seoDefaults} onChange={(value) => set('seoDefaults', value)} />

          {saveError ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950/30 dark:text-red-300">{saveError}</p> : null}

          <button type="submit" data-testid="cms-settings-save" disabled={busy} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
            {busy ? 'Saving…' : 'Save site settings'}
          </button>
        </form>
      ) : null}
    </div>
  );
}
