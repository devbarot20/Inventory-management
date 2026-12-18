import { Suspense } from 'react';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import Navbar from '@/components/Navbar';
import CursorFollower from '@/components/CursorFollower';
import Footer from '@/components/Footer';
import AuthModal from '@/components/AuthModal';
import { AuthProvider } from '@/context/AuthContext';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata = {
  title: 'Inventory Demand Forecaster for Flash Sales | ForecastIQ',
  description:
    'All-in-one demand forecasting, stockout risk mitigation, and scenario planning for high-velocity flash sales and seasonal promotions.',
  icons: {
    icon: '/icon.svg',
    shortcut: '/icon.svg',
    apple: '/icon.svg',
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body suppressHydrationWarning className="flex min-h-full w-full max-w-full overflow-x-hidden flex-col bg-slate-50 text-slate-900 antialiased dark:bg-zinc-950 dark:text-zinc-50">
        <AuthProvider>
          <Suspense fallback={<div className="h-16 border-b border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-950" />}>
            <Navbar />
          </Suspense>
          <main className="flex-1"><Suspense fallback={<div className="min-h-[50vh]" aria-busy="true" />}>{children}</Suspense></main>
          <Footer />
          <AuthModal />
          <CursorFollower />
        </AuthProvider>
      </body>
    </html>
  );
}
