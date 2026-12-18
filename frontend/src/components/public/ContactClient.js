'use client';

import { useState } from 'react';
import { publicApiFetch } from '@/lib/api';

const EMPTY_FORM = { name: '', email: '', subject: '', message: '', website: '' };

export default function ContactClient() {
  const [form, setForm] = useState(EMPTY_FORM);
  const [startedAt] = useState(() => String(Date.now()));
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');

  const onChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (status === 'submitting') return;
    if (!form.name.trim() || !form.email.trim() || !form.message.trim()) {
      setError('Please fill in your name, email and message.');
      return;
    }

    setError('');
    setStatus('submitting');
    try {
      await publicApiFetch('/contact/enquiries', {
        method: 'POST',
        body: JSON.stringify({ ...form, startedAt }),
      });
      setForm(EMPTY_FORM);
      setStatus('success');
    } catch (err) {
      setError(err?.message || 'We could not send your message. Please try again.');
      setStatus('error');
    }
  };

  const input = 'mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100';

  if (status === 'success') {
    return (
      <div className="rounded-3xl border border-emerald-200 bg-white p-8 shadow-xs dark:border-emerald-900/60 dark:bg-zinc-900" role="status">
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><path d="m5 13 4 4L19 7" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </div>
        <h2 className="mt-5 text-xl font-bold text-slate-900 dark:text-zinc-50">Message received</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-zinc-400">
          Thanks — your message is safely with our team. We&apos;ll reply to the email address you provided.
        </p>
        <button
          type="button"
          onClick={() => {
            setStatus('idle');
            setError('');
          }}
          className="mt-6 inline-flex items-center justify-center rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
        >
          Send another message
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="rounded-3xl border border-slate-200 bg-white p-8 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block text-sm font-medium text-slate-700 dark:text-zinc-300">
          Your name
          <input name="name" value={form.name} onChange={onChange} required maxLength={120} className={input} placeholder="Jane Smith" />
        </label>
        <label className="block text-sm font-medium text-slate-700 dark:text-zinc-300">
          Email address
          <input type="email" name="email" value={form.email} onChange={onChange} required maxLength={254} className={input} placeholder="you@example.com" />
        </label>
      </div>
      <label className="mt-5 block text-sm font-medium text-slate-700 dark:text-zinc-300">
        Subject
        <input name="subject" value={form.subject} onChange={onChange} maxLength={200} className={input} placeholder="How can we help?" />
      </label>
      <label className="mt-5 block text-sm font-medium text-slate-700 dark:text-zinc-300">
        Message
        <textarea name="message" value={form.message} onChange={onChange} required maxLength={5000} rows={6} className={input} placeholder="Tell us a bit about what you need..." />
      </label>

      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden opacity-0">
        <label htmlFor="contact-website">Website</label>
        <input id="contact-website" name="website" value={form.website} onChange={onChange} tabIndex={-1} autoComplete="off" />
      </div>

      {error ? <p role="alert" className="mt-4 text-sm font-medium text-rose-600 dark:text-rose-400">{error}</p> : null}

      <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-slate-500 dark:text-zinc-400">Your message goes straight to our team. No account needed.</p>
        <button
          type="submit"
          disabled={status === 'submitting'}
          className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {status === 'submitting' ? 'Sending…' : 'Send message'}
        </button>
      </div>
    </form>
  );
}
