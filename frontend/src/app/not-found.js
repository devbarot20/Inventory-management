import Link from 'next/link';

export default async function NotFound() {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-2xl flex-col items-center justify-center px-4 py-20 text-center">
      <p className="text-sm font-semibold uppercase tracking-[0.24em] text-indigo-600 dark:text-indigo-400">404</p>
      <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-slate-900 dark:text-zinc-50">Page not found</h1>
      <p className="mt-4 text-base text-slate-600 dark:text-zinc-400">The page you requested does not exist or is no longer available.</p>
      <Link href="/" className="mt-8 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-700">Go home</Link>
    </main>
  );
}

export const dynamic = 'force-dynamic';
