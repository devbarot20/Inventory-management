'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CMS_RESOURCES } from '@/lib/cms';

const GROUPS = [
  {
    title: 'Content',
    links: [
      ...Object.entries(CMS_RESOURCES).map(([key, cfg]) => ({ href: `/admin/content/${key}`, label: cfg.label })),
    ],
  },
  { title: 'Site', links: [
    { href: '/admin/content/settings', label: 'Site Settings' },
    { href: '/admin/content/media', label: 'Media Library' },
  ] },
  { title: 'Inbox', links: [
    { href: '/admin/content/enquiries', label: 'Contact Enquiries' },
    { href: '/admin/content/applications', label: 'Job Applications' },
  ] },
];

export default function ContentLayout({ children }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const nav = (
    <nav data-testid="cms-sidebar" aria-label="Content management" className="space-y-5">
      {GROUPS.map((group) => (
        <div key={group.title}>
          <p className="mb-1 px-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">{group.title}</p>
          <div className="space-y-0.5">
            {group.links.map((link) => {
              const active = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  data-testid="cms-nav-link"
                  onClick={() => setOpen(false)}
                  className={`block rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 hover:bg-indigo-50 hover:text-indigo-700 dark:text-zinc-300 dark:hover:bg-zinc-800'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
      <div className="min-w-0">
        <button
          type="button"
          data-testid="cms-nav-toggle"
          onClick={() => setOpen((value) => !value)}
          className="mb-3 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-xs font-semibold text-slate-700 lg:hidden dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
          aria-expanded={open}
        >
          {open ? 'Hide content menu' : 'Show content menu'}
        </button>
        <div className={`${open ? 'block' : 'hidden'} rounded-xl border border-slate-200 bg-white p-3 lg:block lg:border-0 lg:bg-transparent lg:p-0 dark:border-zinc-800 dark:bg-zinc-900 lg:dark:bg-transparent`}>
          {nav}
        </div>
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
