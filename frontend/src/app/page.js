import { connection } from 'next/server';
import { publicCmsFetch, getPublicSiteSettings } from '@/lib/publicCms';
import HomeClient from '@/components/public/HomeClient';

export const metadata = {
  title: 'Inventory Demand Forecaster for Flash Sales | ForecastIQ',
  description: 'All-in-one demand forecasting, stockout risk mitigation, and scenario planning for high-velocity flash sales and seasonal promotions.',
};

export default async function Home() {
  await connection();
  const [settingsRes, homeRes, testimonialsRes, faqsRes] = await Promise.all([
    publicCmsFetch('/site/settings', { tags: ['cms:settings'], revalidate: 300 }),
    publicCmsFetch('/home/sections', { tags: ['cms:home'], revalidate: 300 }),
    publicCmsFetch('/testimonials', { tags: ['cms:testimonials'], revalidate: 300, query: { featured: 'true', limit: 3 } }),
    publicCmsFetch('/faqs', { tags: ['cms:faqs'], revalidate: 300 }),
  ]);

  const settings = settingsRes.data?.item || await getPublicSiteSettings().catch(() => null);
  const sections = homeRes.data?.items || [];
  const testimonials = testimonialsRes.data?.items || [];
  const faqGroups = faqsRes.data?.groups || [];
  const faqItems = faqGroups.flatMap((g) => (g.items || []).map((item) => ({ ...item, groupName: g.name }))).slice(0, 3);

  return (
    <HomeClient
      settings={settings}
      sections={sections}
      testimonials={testimonials}
      faqs={faqItems}
      cmsError={settingsRes.error || homeRes.error || null}
    />
  );
}
