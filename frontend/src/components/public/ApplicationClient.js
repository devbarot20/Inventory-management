'use client';

import { useRef, useState } from 'react';
import { publicApiFetch } from '@/lib/api';

const MAX_CV_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['pdf', 'docx'];
const MIME_BY_EXTENSION = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

const EMPTY_FORM = {
  name: '',
  email: '',
  phone: '',
  portfolio: '',
  message: '',
  website: '',
};

export default function ApplicationClient({ slug, roleTitle }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [file, setFile] = useState(null);
  const [startedAt] = useState(() => String(Date.now()));
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const fileInputRef = useRef(null);

  const onChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
  };

  const onFileChange = (e) => {
    setFile(e.target.files?.[0] || null);
  };

  const validate = () => {
    if (!form.name.trim() || !form.email.trim()) {
      return 'Please add your name and email address.';
    }
    if (!file) {
      return 'Please attach your CV as a PDF or DOCX file.';
    }
    const extension = (file.name.split('.').pop() || '').toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(extension) || file.type !== MIME_BY_EXTENSION[extension]) {
      return 'Only PDF and DOCX CV files are accepted.';
    }
    if (!file.size || file.size > MAX_CV_BYTES) {
      return 'Your CV must be smaller than 10 MB.';
    }
    return '';
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (status === 'submitting') return;

    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    setError('');
    setStatus('submitting');
    const body = new FormData();
    for (const [key, value] of Object.entries(form)) body.append(key, value);
    body.append('startedAt', startedAt);
    body.append('resumeFile', file);

    try {
      await publicApiFetch(`/careers/${encodeURIComponent(slug)}/applications`, {
        method: 'POST',
        body,
      });
      setForm(EMPTY_FORM);
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setStatus('success');
    } catch (err) {
      setError(err?.message || 'We could not send your application. Please try again.');
      setStatus('error');
    }
  };

  const input = 'mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100';

  if (status === 'success') {
    return (
      <section className="mt-8 rounded-3xl border border-emerald-200 bg-white p-8 dark:border-emerald-900/60 dark:bg-zinc-900" role="status">
        <h2 className="text-xl font-bold text-slate-900 dark:text-zinc-50">Application received</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-zinc-400">
          Thanks for applying for {roleTitle}. Our team will review your details and get in touch.
        </p>
      </section>
    );
  }

  return (
    <section className="mt-8 rounded-3xl border border-slate-200 bg-white p-8 dark:border-zinc-800 dark:bg-zinc-900">
      <h2 className="text-xl font-bold text-slate-900 dark:text-zinc-50">Apply for this role</h2>
      <p className="mt-2 text-sm text-slate-600 dark:text-zinc-400">
        Send your details and CV in one secure submission. PDF or DOCX, up to 10 MB.
      </p>

      <form onSubmit={onSubmit} className="mt-6">
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="block text-sm font-medium text-slate-700 dark:text-zinc-300">
            Your name
            <input name="name" value={form.name} onChange={onChange} required maxLength={120} className={input} placeholder="Jane Smith" />
          </label>
          <label className="block text-sm font-medium text-slate-700 dark:text-zinc-300">
            Email address
            <input type="email" name="email" value={form.email} onChange={onChange} required maxLength={254} className={input} placeholder="you@example.com" />
          </label>
          <label className="block text-sm font-medium text-slate-700 dark:text-zinc-300">
            Phone <span className="font-normal text-slate-400">(optional)</span>
            <input name="phone" value={form.phone} onChange={onChange} maxLength={60} className={input} placeholder="+1 555 0100" />
          </label>
          <label className="block text-sm font-medium text-slate-700 dark:text-zinc-300">
            Portfolio <span className="font-normal text-slate-400">(optional)</span>
            <input type="url" name="portfolio" value={form.portfolio} onChange={onChange} maxLength={500} className={input} placeholder="https://" />
          </label>
        </div>

        <label className="mt-5 block text-sm font-medium text-slate-700 dark:text-zinc-300">
          CV
          <input
            ref={fileInputRef}
            type="file"
            name="resumeFile"
            onChange={onFileChange}
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            required
            className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 file:mr-4 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-indigo-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          />
        </label>
        <label className="mt-5 block text-sm font-medium text-slate-700 dark:text-zinc-300">
          Message <span className="font-normal text-slate-400">(optional)</span>
          <textarea name="message" value={form.message} onChange={onChange} maxLength={5000} rows={4} className={input} placeholder="Anything else we should know?" />
        </label>

        <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden opacity-0">
          <label htmlFor="application-website">Website</label>
          <input id="application-website" name="website" value={form.website} onChange={onChange} tabIndex={-1} autoComplete="off" />
        </div>

        {error ? <p role="alert" className="mt-4 text-sm font-medium text-rose-600 dark:text-rose-400">{error}</p> : null}

        <button
          type="submit"
          disabled={status === 'submitting'}
          className="mt-6 inline-flex items-center justify-center rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {status === 'submitting' ? 'Submitting…' : 'Submit application'}
        </button>
      </form>
    </section>
  );
}
