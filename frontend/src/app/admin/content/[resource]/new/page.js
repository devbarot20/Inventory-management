import CmsResourceEditor from '@/components/admin/cms/CmsResourceEditor';

export const instant = false;

export default async function CmsNewPage({ params }) {
  const { resource } = await params;
  return <CmsResourceEditor resource={resource} id={null} />;
}
