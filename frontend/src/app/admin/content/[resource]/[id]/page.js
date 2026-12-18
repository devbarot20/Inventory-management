import CmsResourceEditor from '@/components/admin/cms/CmsResourceEditor';

export const instant = false;

export default async function CmsEditPage({ params }) {
  const { resource, id } = await params;
  return <CmsResourceEditor resource={resource} id={id} />;
}
