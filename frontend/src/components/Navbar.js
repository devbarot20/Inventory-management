'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';
import Logo from '@/components/Logo';

export default function Navbar() {
  const pathname = usePathname();
  const {
    user,
    loading,
    logout,
    openAuthModal,
    theme,
    toggleTheme,
  } = useAuth();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [alerts, setAlerts] = useState([]);
  const alertsRef = useRef(null);
  const profileMenuRef = useRef(null);

  const isAdminPath = pathname.startsWith('/admin');
  const isAdminRoute = Boolean(user?.role === 'admin' && isAdminPath);

  useEffect(() => {
    if (!user || user.emailVerified === false) {
      queueMicrotask(() => setAlerts([]));
      return undefined;
    }
    let ignore = false;
    apiFetch('/forecast/alerts')
      .then((res) => {
        if (!ignore) setAlerts(res.alerts || []);
      })
      .catch(() => {});
    return () => {
      ignore = true;
    };
  }, [user, pathname]);

  useEffect(() => {
    if (!alertsOpen && !profileMenuOpen) return undefined;
    const onDocClick = (e) => {
      if (alertsOpen && alertsRef.current && !alertsRef.current.contains(e.target)) {
        setAlertsOpen(false);
      }
      if (profileMenuOpen && profileMenuRef.current && !profileMenuRef.current.contains(e.target)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [alertsOpen, profileMenuOpen]);

  // Dedicated Admin navigation links when in the admin section
  const adminLinks = [
    { href: '/admin', label: 'Overview' },
    { href: '/admin/content', label: 'Content' },
    { href: '/admin/users', label: 'Users' },
    { href: '/admin/campaigns', label: 'Campaigns' },
    { href: '/admin/logs', label: 'Audit Logs' },
  ];

  // Standard application links for the regular planner views
  const appLinks = [
    { href: '/dashboard', label: 'Dashboard' },
    { href: '/products', label: 'Products & Stock' },
    { href: '/sales', label: 'Flash Sales' },
    { href: '/actuals', label: 'Actuals & MAPE' },
    { href: '/import', label: 'Import' },
    { href: '/settings', label: 'Settings' },
  ];

  const publicLinks = [
    { href: '/#features', label: 'Features' },
    { href: '/services', label: 'Services' },
    { href: '/pricing', label: 'Pricing' },
    { href: '/blog', label: 'Blog' },
    { href: '/careers', label: 'Careers' },
    { href: '/about', label: 'About' },
    { href: '/contact', label: 'Contact' },
  ];

  const navLinks = isAdminRoute ? adminLinks : isAdminPath ? [] : user ? appLinks : publicLinks;
  const highCount = alerts.filter((a) => a.riskLevel === 'high').length;

  return (
    <header className="sticky top-0 z-50 w-full border-b border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
      <div className="mx-auto w-full max-w-7xl px-3 sm:px-6 lg:px-8">
        <nav className="relative flex h-16 items-center justify-between">
        {/* Left: Brand Logo */}
        <div className="flex shrink-0 items-center gap-2">
          <Logo
            href={isAdminPath ? '/admin' : user ? '/dashboard' : '/'}
            adminBadge={isAdminPath}
            versionBadge="v1.2"
          />
        </div>

        {/* Center: Navigation Links (Desktop) */}
        <div className="hidden items-center gap-1 lg:flex">
          {navLinks.map((item) => {
            const isActive =
              item.href === '/admin'
                ? pathname === '/admin'
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-xs dark:bg-indigo-500 dark:text-white'
                    : 'text-slate-600 hover:bg-indigo-50 hover:text-indigo-700 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>

        {/* Right: Theme, Alerts & User Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Quick Switch to App button when in Admin view */}
          {isAdminRoute && (
            <Link
              href="/dashboard"
              className="hidden items-center gap-1 rounded-lg border border-slate-200/80 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-indigo-600 dark:border-zinc-800 dark:bg-zinc-900/80 dark:text-zinc-300 dark:hover:text-indigo-400 sm:inline-flex"
              title="Return to Planner Dashboard"
            >
              <span>← App</span>
            </Link>
          )}

          {/* Stockout Alerts Bell (Signed-in users) */}
          {user && (
            <div ref={alertsRef} className="relative">
              <button
                type="button"
                onClick={() => setAlertsOpen((o) => !o)}
                className="relative rounded-lg border border-slate-200/80 p-1.5 text-slate-500 hover:bg-slate-100 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800"
                title="Stockout risk alerts"
                aria-label="Stockout risk alerts"
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                  />
                </svg>
                {alerts.length > 0 && (
                  <span
                    className={`absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-extrabold text-white ${
                      highCount > 0 ? 'bg-rose-600' : 'bg-amber-500'
                    }`}
                  >
                    {alerts.length}
                  </span>
                )}
              </button>

              {alertsOpen && (
                <div className="absolute right-0 mt-2 w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900 sm:w-96">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-zinc-800">
                    <span className="text-sm font-bold text-slate-900 dark:text-zinc-100">
                      Stockout Risk Alerts
                    </span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600 dark:bg-zinc-800 dark:text-zinc-300">
                      {alerts.length} active
                    </span>
                  </div>

                  {alerts.length === 0 ? (
                    <p className="py-6 text-center text-sm text-slate-500 dark:text-zinc-400">
                      No high or medium stockout alerts across your campaigns.
                    </p>
                  ) : (
                    <ul className="mt-2 max-h-72 divide-y divide-slate-100 overflow-y-auto dark:divide-zinc-800">
                      {alerts.slice(0, 8).map((a) => (
                        <li key={a.id} className="py-2.5 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-bold text-slate-900 dark:text-zinc-100">
                              {a.sku}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                a.riskLevel === 'high'
                                  ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                                  : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                              }`}
                            >
                              {a.riskLevel} risk
                            </span>
                          </div>
                          <div className="mt-1 text-slate-600 dark:text-zinc-400">
                            {a.saleName} • Stock: <strong>{a.unitsAvailable ?? '—'}</strong> vs High:{' '}
                            <strong>{a.high}</strong>
                            {a.reorderUnits > 0 ? ` (+${a.reorderUnits} reorder)` : ''}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="mt-3 border-t border-slate-100 pt-2.5 text-right dark:border-zinc-800">
                    <Link
                      href="/dashboard"
                      onClick={() => setAlertsOpen(false)}
                      className="text-xs font-bold text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      Open Dashboard →
                    </Link>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Theme Switcher */}
          <button
            type="button"
            onClick={toggleTheme}
            className="rounded-lg border border-slate-200/80 p-1.5 text-slate-500 hover:bg-slate-100 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800"
            title={`Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`}
            aria-label="Toggle theme"
          >
            {theme === 'light' ? (
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
            ) : (
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
              </svg>
            )}
          </button>

          {/* User Session */}
          {loading ? (
            <span className="text-xs text-slate-400">…</span>
          ) : user ? (
            <div className="flex items-center gap-2">
              {/* Profile Dropdown Trigger */}
              <div ref={profileMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((o) => !o)}
                  className="flex items-center gap-2 rounded-xl border border-slate-200/90 bg-slate-50/80 py-1 pl-1.5 pr-2.5 transition hover:border-slate-300 hover:bg-slate-100 dark:border-zinc-800 dark:bg-zinc-900/80 dark:hover:border-zinc-700 dark:hover:bg-zinc-800"
                  aria-label="User account profile menu"
                  aria-expanded={profileMenuOpen}
                >
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white shadow-xs">
                    {user.name ? user.name.charAt(0).toUpperCase() : 'U'}
                  </div>
                  <div className="hidden flex-col items-start text-left sm:flex">
                    <span className="max-w-[110px] truncate text-xs font-bold text-slate-900 dark:text-zinc-100">
                      {user.name}
                    </span>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                      {user.role === 'admin' ? 'Admin' : `${user.plan || 'starter'} plan`}
                    </span>
                  </div>
                  <svg
                    className={`h-3.5 w-3.5 text-slate-400 transition-transform duration-200 ${
                      profileMenuOpen ? 'rotate-180' : ''
                    }`}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {/* Profile Dropdown Menu */}
                {profileMenuOpen && (
                  <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl backdrop-blur-xl dark:border-zinc-800 dark:bg-zinc-900">
                    {/* User Info Header */}
                    <div className="border-b border-slate-100 px-3 py-2.5 dark:border-zinc-800">
                      <div className="flex items-center justify-between">
                        <span className="truncate text-xs font-bold text-slate-900 dark:text-zinc-100">
                          {user.name}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                            user.role === 'admin'
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                              : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                          }`}
                        >
                          {user.role === 'admin' ? 'Admin' : user.plan || 'Free'}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-zinc-400">
                        {user.email}
                      </p>
                    </div>

                    {/* Admin Dashboard Option Button (Visible only to Admin users) */}
                    {user.role === 'admin' && (
                      <div className="p-1.5">
                        <Link
                          href="/admin"
                          onClick={() => setProfileMenuOpen(false)}
                          className="flex items-center justify-between rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-indigo-700"
                        >
                          <div className="flex items-center gap-2">
                            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                            </svg>
                            <span>Admin Dashboard</span>
                          </div>
                          <span className="text-[11px] font-semibold text-indigo-200">Open →</span>
                        </Link>
                        <Link
                          href="/admin/content"
                          onClick={() => setProfileMenuOpen(false)}
                          className="mt-1.5 flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                        >
                          <span>Content Studio</span>
                          <span className="text-[11px] font-semibold text-slate-400">Open →</span>
                        </Link>
                      </div>
                    )}

                    {/* Quick navigation */}
                    <div className="space-y-0.5 py-1">
                      <Link
                        href="/dashboard"
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                      >
                        <svg className="h-4 w-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                        </svg>
                        <span>Planner Dashboard</span>
                      </Link>

                      <Link
                        href="/settings"
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                      >
                        <svg className="h-4 w-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                          <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                        <span>Account Settings & Quotas</span>
                      </Link>
                    </div>

                    {/* Sign out */}
                    <div className="border-t border-slate-100 pt-1 dark:border-zinc-800">
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          logout();
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
                      >
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                        </svg>
                        <span>Sign out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : isAdminPath ? (
            <div className="flex items-center gap-1.5">
              <Link
                href="/admin/login"
                className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700"
              >
                Admin Sign In
              </Link>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => openAuthModal('register')}
                className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700"
              >
                Get Started
              </button>
            </div>
          )}

          {/* Mobile Menu Toggle Button */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden dark:text-zinc-400 dark:hover:bg-zinc-800"
            aria-label="Toggle mobile menu"
          >
            {mobileMenuOpen ? (
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : (
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </button>
        </div>
        </nav>

        {/* Mobile Dropdown Panel */}
        {mobileMenuOpen && (
          <div className="mb-3 flex flex-col gap-1 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl lg:hidden dark:border-zinc-800 dark:bg-zinc-950">
          {user?.role === 'admin' && (
            <Link
              href="/admin"
              onClick={() => setMobileMenuOpen(false)}
              className="mb-1 flex items-center justify-between rounded-xl bg-indigo-600 px-3.5 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-indigo-700"
            >
              <span className="flex items-center gap-2">
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
                Admin Dashboard
              </span>
              <span className="text-xs text-indigo-200">Open →</span>
            </Link>
          )}

          {user?.role === 'admin' && (
            <Link
              href="/admin/content"
              onClick={() => setMobileMenuOpen(false)}
              className="mb-1 flex items-center justify-between rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2.5 text-sm font-bold text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-300"
            >
              <span>Content Studio</span>
              <span className="text-xs text-indigo-400">Open →</span>
            </Link>
          )}

          {navLinks.map((item) => {
            const isActive =
              item.href === '/admin'
                ? pathname === '/admin'
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`rounded-lg px-3 py-2 text-sm font-semibold ${
                  isActive
                    ? 'bg-indigo-600 text-white dark:bg-indigo-500 dark:text-white'
                    : 'text-slate-600 hover:bg-indigo-50 hover:text-indigo-700 dark:text-zinc-400 dark:hover:bg-zinc-800'
                }`}
              >
                {item.label}
              </Link>
            );
          })}

          {isAdminRoute && (
            <Link
              href="/dashboard"
              onClick={() => setMobileMenuOpen(false)}
              className="mt-1 rounded-lg border border-slate-200/80 bg-slate-50 px-3 py-2 text-sm font-semibold text-indigo-600 transition hover:bg-slate-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-indigo-400"
            >
              ← Back to App (Dashboard)
            </Link>
          )}

          {user && (
            <div className="mt-2 border-t border-slate-100 pt-2 dark:border-zinc-800">
              <Link
                href="/settings"
                onClick={() => setMobileMenuOpen(false)}
                className="block rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
              >
                Settings & Preferences
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  logout();
                }}
                className="mt-1 w-full rounded-lg px-3 py-2 text-left text-sm font-semibold text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
              >
                Sign out
              </button>
            </div>
          )}
          </div>
        )}
      </div>
    </header>
  );
}
