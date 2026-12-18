'use client';

import { useMemo, useState } from 'react';
import { CONTACT_EMAIL } from '@/lib/site';

function buildMailto({ name, email, subject, message, contactEmail }) {
  const to = contactEmail || CONTACT_EMAIL;
  const body = [`Name: ${name}`, `Email: ${email}`, '', message].join('\n');
  const params = new URLSearchParams({ subject: subject || `ForecastIQ message from ${name || 'visitor'}`, body });
  return `mailto:${to}?${params.toString()}`;
}

export default function ContactClient({ contactBlock }) {
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [error, setError] = useState('');

  const mailto = useMemo(() => buildMailto({ ...form, contactEmail: contactBlock?.email || CONTACT_EMAIL }), [form, contactBlock]);

  const onChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
  };

  const onSubmit = (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.message.trim()) {
      setError('Please fill in your name, email and message.');
      return;
    }
    setError('');
    window.location.href = mailto;
  };

  const input = 'mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100';

  return (
    <form onSubmit={onSubmit} className="rounded-3xl border border-slate-200 bg-white p-8 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block text-sm font-medium text-slate-700 dark:text-zinc-300">
          Your name
          <input name="name" value={form.name} onChange={onChange} required className={input} placeholder="Jane Smith" />
        </label>
        <label className="block text-sm font-medium text-slate-700 dark:text-zinc-300">
          Email address
          <input type="email" name="email" value={form.email} onChange={onChange} required className={input} placeholder="you@example.com" />
        </label>
      </div>
      <label className="mt-5 block text-sm font-medium text-slate-700 dark:text-zinc-300">
        Subject
        <input name="subject" value={form.subject} onChange={onChange} className={input} placeholder="How can we help?" />
      </label>
      <label className="mt-5 block text-sm font-medium text-slate-700 dark:text-zinc-300">
        Message
        <textarea name="message" value={form.message} onChange={onChange} required rows={6} className={input} placeholder="Tell us a bit about what you need..." />
      </label>

      {error ? <p role="alert" className="mt-4 text-sm font-medium text-rose-600 dark:text-rose-400">{error}</p> : null}

      <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-slate-500 dark:text-zinc-400">This opens your email app. No account needed.</p>
        <button type="submit" className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-700">
          Send message
        </button>
      </div>
    </form>
  );
}
