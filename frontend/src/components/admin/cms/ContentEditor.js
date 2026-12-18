'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  CMS_RESOURCES,
  buildPayload,
  cmsApi,
  initialState,
  validateCmsPayload,
} from '@/lib/cms';
import SlugField from './SlugField';
import SeoFields from './SeoFields';
import MediaPicker from './MediaPicker';

function toLocalInput(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 16);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function toIso(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toISOString();
}

export default function ContentEditor({ resource, item, onSaved, onCancel }) {
  const cfg = CMS_RESOURCES[resource];
  const fields = useMemo(() => cfg?.fields || [], [cfg]);
  const editing = Boolean(item?._id || item?.id);
  const [state, setState] = useState(() => initialState(fields, item || {}));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [options, setOptions] = useState({});

  useEffect(() => {
    const referenceFields = fields.filter((f) => f.type === 'reference');
    if (!referenceFields.length) return undefined;
    let ignore = false;
    Promise.all(referenceFields.map(async (field) => {
      try {
        const data = await cmsApi.list(field.resource, { limit: 100 });
        return [field.resource, data.items || []];
      } catch {
        return [field.resource, []];
      }
    })).then((entries) => {
      if (!ignore) setOptions(Object.fromEntries(entries));
    });
    return () => { ignore = true; };
  }, [fields]);

  if (!cfg) return <p className="text-sm text-red-600">Unknown CMS resource.</p>;

  const set = (name, value) => {
    setState((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitError(null);
    const payload = buildPayload(resource, state, fields, { editing });
    const found = validateCmsPayload(resource, payload, fields, { editing });
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const id = item?._id || item?.id;
      const saved = editing
        ? await cmsApi.update(resource, id, payload)
        : await cmsApi.create(resource, payload);
      onSaved?.(saved);
    } catch (err) {
      setSubmitError(err.message || 'Could not save content');
    } finally {
      setBusy(false);
    }
  }

  function renderField(field) {
    const disabled = field.createOnly && editing;
    const error = errors[field.name];
    const common = {
      'data-testid': `cms-field-${field.name}`,
      disabled: disabled || busy,
      value: field.type === 'datetime' ? toLocalInput(state[field.name]) : (state[field.name] ?? ''),
      onChange: (e) => set(field.name, field.type === 'datetime' ? toIso(e.target.value) : e.target.value),
    };
    if (field.type === 'slug') {
      return (
        <SlugField
          key={field.name}
          id={`cms-field-${field.name}`}
          value={state[field.name]}
          sourceValue={state[field.source]}
          disabled={disabled || busy}
          error={error}
          onChange={(v) => set(field.name, v)}
        />
      );
    }
    if (field.type === 'seo') {
      return <SeoFields key={field.name} value={state[field.name]} error={error} onChange={(v) => set(field.name, v)} />;
    }
    if (field.type === 'media') {
      return <MediaPicker key={field.name} label={field.label} value={state[field.name]} error={error} onChange={(v) => set(field.name, v)} />;
    }
    if (field.type === 'boolean') {
      return (
        <label key={field.name} className="flex items-center gap-2">
          <input type="checkbox" checked={Boolean(state[field.name])} disabled={disabled || busy} onChange={(e) => set(field.name, e.target.checked)} data-testid={`cms-field-${field.name}`} className="h-4 w-4" />
          <span className="text-xs font-semibold text-slate-700 dark:text-zinc-300">{field.label}</span>
        </label>
      );
    }
    if (field.type === 'select') {
      return (
        <label key={field.name} className="block">
          <span className="block text-xs font-semibold text-slate-700 dark:text-zinc-300">{field.label}{field.required ? ' *' : ''}</span>
          <select {...common} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100">
            <option value="">— Select —</option>
            {field.options.map((option) => <option key={option} value={option}>{option.replace(/_/g, ' ')}</option>)}
          </select>
          {error ? <span className="mt-1 block text-xs text-red-600 dark:text-red-400">{error}</span> : null}
        </label>
      );
    }
    if (field.type === 'reference') {
      const list = options[field.resource] || [];
      return (
        <label key={field.name} className="block">
          <span className="block text-xs font-semibold text-slate-700 dark:text-zinc-300">{field.label}</span>
          <select {...common} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100">
            <option value="">— None —</option>
            {list.map((opt) => (
              <option key={opt._id || opt.id} value={opt._id || opt.id}>{opt.name || opt.title || opt.question || (opt._id || opt.id)}</option>
            ))}
          </select>
          {error ? <span className="mt-1 block text-xs text-red-600 dark:text-red-400">{error}</span> : null}
        </label>
      );
    }
    if (['textarea', 'json', 'tags', 'lines'].includes(field.type)) {
      return (
        <label key={field.name} className="block">
          <span className="block text-xs font-semibold text-slate-700 dark:text-zinc-300">{field.label}{field.required ? ' *' : ''}</span>
          <textarea
            {...common}
            rows={field.rows || (field.type === 'json' ? 4 : 5)}
            maxLength={field.maxLength}
            placeholder={field.type === 'json' ? '[] or {}' : undefined}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          />
          {field.help ? <span className="mt-1 block text-[11px] text-slate-500 dark:text-zinc-400">{field.help}</span> : null}
          {error ? <span className="mt-1 block text-xs text-red-600 dark:text-red-400">{error}</span> : null}
        </label>
      );
    }
    return (
      <label key={field.name} className="block">
        <span className="block text-xs font-semibold text-slate-700 dark:text-zinc-300">{field.label}{field.required ? ' *' : ''}</span>
        <input
          {...common}
          type={field.type === 'number' ? 'number' : field.type === 'datetime' ? 'datetime-local' : field.type === 'date' ? 'date' : 'text'}
          min={field.min}
          max={field.max !== undefined && field.type === 'number' ? field.max : undefined}
          maxLength={field.maxLength}
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 disabled:bg-slate-100 disabled:text-slate-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:disabled:bg-zinc-800"
        />
        {field.help ? <span className="mt-1 block text-[11px] text-slate-500 dark:text-zinc-400">{field.help}</span> : null}
        {error ? <span className="mt-1 block text-xs text-red-600 dark:text-red-400">{error}</span> : null}
      </label>
    );
  }

  return (
    <form data-testid="cms-editor" onSubmit={handleSubmit} className="space-y-5" noValidate>
      <div className="grid gap-4 md:grid-cols-2">
        {fields.map(renderField)}
      </div>
      {submitError ? <p data-testid="cms-editor-error" role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950/30 dark:text-red-300">{submitError}</p> : null}
      <div className="flex flex-wrap gap-2">
        <button type="submit" data-testid="cms-editor-save" disabled={busy} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
          {busy ? 'Saving…' : editing ? 'Save changes' : `Create ${cfg.singular.toLowerCase()}`}
        </button>
        <button type="button" data-testid="cms-editor-cancel" onClick={onCancel} disabled={busy} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800">
          Cancel
        </button>
      </div>
    </form>
  );
}
