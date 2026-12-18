'use client';

import CmsInbox from '@/components/admin/cms/CmsInbox';

export default function CmsApplicationsPage() {
  return (
    <CmsInbox
      kind="applications"
      title="Job Applications"
      description="Applicant records and private CV metadata. No public CV URLs are exposed."
      statuses={['new', 'reviewing', 'rejected', 'hired']}
      isApplication
    />
  );
}
