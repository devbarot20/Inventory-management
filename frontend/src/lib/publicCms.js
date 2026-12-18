import { SITE_NAME, CONTACT_EMAIL, REPO_URL } from '@/lib/site';

const rawApiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api';
const cleanUrl = rawApiUrl.trim().replace(/\/+$/, '');
const API_URL = cleanUrl.endsWith('/api') ? cleanUrl : `${cleanUrl}/api`;

export const DEFAULTS = {
  siteName: SITE_NAME,
  tagline: 'Plan flash sales with confidence',
  description: 'ForecastIQ helps sellers plan flash sales, monitor stockout risk, and measure forecast accuracy.',
  contactEmail: CONTACT_EMAIL,
  repoUrl: REPO_URL,
  navigation: [
    { label: 'Home', href: '/', order: 0 },
    { label: 'About', href: '/about', order: 1 },
    { label: 'Services', href: '/services', order: 2 },
    { label: 'Blog', href: '/blog', order: 3 },
    { label: 'Careers', href: '/careers', order: 4 },
    { label: 'Clients', href: '/clients', order: 5 },
    { label: 'Testimonials', href: '/testimonials', order: 6 },
    { label: 'FAQ', href: '/faq', order: 7 },
    { label: 'Contact', href: '/contact', order: 8 },
  ],
  footerColumns: [
    { title: 'Use case', links: [{ label: 'Demand forecasting', href: '/#features' }, { label: 'Stockout risk', href: '/#features' }, { label: 'Scenario planning', href: '/#features' }, { label: 'Accuracy tracking', href: '/#features' }] },
    { title: 'Product', links: [{ label: 'Home', href: '/' }, { label: 'How it works', href: '/#how-it-works' }, { label: 'Pricing', href: '/pricing' }, { label: 'Blog', href: '/blog' }, { label: 'Services', href: '/services' }, { label: 'Log in', href: '/dashboard' }, { label: 'Sign up', href: '/dashboard' }] },
    { title: 'Company', links: [{ label: 'About us', href: '/about' }, { label: 'Contact us', href: '/contact' }, { label: 'Careers', href: '/careers' }, { label: 'Clients', href: '/clients' }, { label: 'Testimonials', href: '/testimonials' }] },
    { title: 'Utility', links: [{ label: 'FAQ', href: '/faq' }, { label: 'Privacy Policy', href: '/privacy' }, { label: 'Terms of Service', href: '/terms' }, { label: 'Source code', href: REPO_URL, external: true }] },
  ],
  contactBlock: { heading: 'Contact ForecastIQ', intro: 'Questions, feedback or a bug to report? Send us a message.', email: CONTACT_EMAIL, phone: '', address: '' },
};

export async function publicCmsFetch(path, { tags = [], revalidate = 300, query = {} } = {}) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v === undefined || v === null || v === '') continue;
    params.set(k, String(v));
  }
  const qs = params.toString();
  const normalized = path.startsWith('/') ? path : `/${path}`;
  const url = `${API_URL}${normalized}${qs ? `?${qs}` : ''}`;
  try {
    const res = await fetch(url, {
      next: { revalidate, tags },
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      if (res.status === 404) return { data: null, error: null, notFound: true };
      const body = await res.json().catch(() => null);
      return { data: null, error: body?.error?.message || `Request failed (${res.status})`, notFound: false };
    }
    return { data: await res.json(), error: null, notFound: false };
  } catch (err) {
    return { data: null, error: err?.message || 'Could not load content', notFound: false };
  }
}

export async function getPublicSiteSettings() {
  const { data } = await publicCmsFetch('/site/settings', { tags: ['cms:settings'], revalidate: 300 });
  const item = data?.item || {};
  return {
    ...DEFAULTS,
    ...item,
    navigation: Array.isArray(item.navigation) && item.navigation.length ? item.navigation : DEFAULTS.navigation,
    footerColumns: Array.isArray(item.footerColumns) && item.footerColumns.length ? item.footerColumns : DEFAULTS.footerColumns,
    contactBlock: { ...DEFAULTS.contactBlock, ...(item.contactBlock || {}) },
    socials: Array.isArray(item.socials) ? item.socials : [],
    seoDefaults: item.seoDefaults || {},
  };
}

export function safeText(value, fallback = '') {
  if (value === null || value === undefined) return fallback;
  return String(value);
}

export function formatCmsDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}
