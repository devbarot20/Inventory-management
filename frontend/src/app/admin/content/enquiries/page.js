'use client';

import CmsInbox from '@/components/admin/cms/CmsInbox';

export default function CmsEnquiriesPage() {
  return (
    <CmsInbox
      kind="enquiries"
      title="Contact Enquiries"
      description="Inbound contact requests. Contact details are masked by default."
      statuses={['new', 'read', 'replied', 'archived']}
    />
  );
}
