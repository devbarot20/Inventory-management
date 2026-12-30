import { SITE_NAME, CONTACT_EMAIL, REPO_URL } from '@/lib/site';
import { createPublicCmsFetch } from './publicCmsFetch.mjs';

export const publicCmsFetch = createPublicCmsFetch({
  apiUrl: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api',
});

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

export function buildPublicSiteSettings(item) {
  const data = item || {};
  return {
    ...DEFAULTS,
    ...data,
    navigation: Array.isArray(data.navigation) && data.navigation.length ? data.navigation : DEFAULTS.navigation,
    footerColumns: Array.isArray(data.footerColumns) && data.footerColumns.length ? data.footerColumns : DEFAULTS.footerColumns,
    contactBlock: { ...DEFAULTS.contactBlock, ...(data.contactBlock || {}) },
    socials: Array.isArray(data.socials) ? data.socials : [],
    seoDefaults: data.seoDefaults || {},
  };
}

export function defaultPublicSiteSettings() {
  return buildPublicSiteSettings(null);
}

export async function getPublicSiteSettings() {
  const { data } = await publicCmsFetch('/site/settings', { tags: ['cms:settings'], revalidate: 300 });
  return buildPublicSiteSettings(data?.item);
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
