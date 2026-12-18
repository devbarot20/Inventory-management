import CmsPreview from '@/components/admin/cms/CmsPreview';

export const instant = false;

export const metadata = {
  title: 'CMS Preview — ForecastIQ Admin',
  robots: { index: false, follow: false, nocache: true },
};

export default async function CmsPreviewPage({ params }) {
  const { resource, id } = await params;
  return <CmsPreview resource={resource} id={id} />;
}
