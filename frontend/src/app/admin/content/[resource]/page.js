import CmsResourceList from '@/components/admin/cms/CmsResourceList';

// Admin layout and Navbar read usePathname(); allow this dynamic route to block
// instead of requiring a static shell under Cache Components.
export const instant = false;

export default async function CmsResourceListPage({ params }) {
  const { resource } = await params;
  return <CmsResourceList resource={resource} />;
}
