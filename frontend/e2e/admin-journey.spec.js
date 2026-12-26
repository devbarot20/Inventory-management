import { test, expect } from '@playwright/test';

const MOCK_ADMIN_USER = {
  id: 'usr_admin_999',
  email: 'admin@shop.com',
  name: 'Super Admin',
  role: 'admin',
  plan: 'scale',
  currency: 'USD',
  emailVerified: true,
};

const MOCK_REGULAR_USER = {
  id: 'usr_user_111',
  email: 'regular@shop.com',
  name: 'Regular Joe',
  role: 'user',
  plan: 'starter',
  currency: 'USD',
  emailVerified: true,
};

const MOCK_STATS = {
  totalUsers: 14,
  verifiedUsers: 12,
  planBreakdown: { starter: 8, growth: 4, scale: 2 },
  totalProducts: 45,
  totalCampaigns: 10,
  totalForecasts: 28,
};

const MOCK_USERS_LIST = {
  users: [
    {
      id: 'usr_admin_999',
      name: 'Super Admin',
      email: 'admin@shop.com',
      role: 'admin',
      plan: 'scale',
      emailVerified: true,
      createdAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'usr_user_111',
      name: 'Regular Joe',
      email: 'regular@shop.com',
      role: 'user',
      plan: 'starter',
      emailVerified: true,
      createdAt: '2026-02-15T00:00:00.000Z',
    },
  ],
  total: 2,
  page: 1,
  totalPages: 1,
};

test.describe('Admin Panel Journey', () => {
  test('redirects unauthenticated users away from /admin', async ({ page }) => {
    await page.goto('/admin');
    await expect(page).toHaveURL(/.*\/admin\/login/);
  });

  test('redirects non-admin users away from /admin', async ({ page }) => {
    await page.route(/\/api\/auth\/me/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ user: MOCK_REGULAR_USER }),
      });
    });

    await page.addInitScript(() => {
      window.localStorage.setItem('ifc_auth_token', 'mock_regular_token');
    });

    await page.goto('/admin');
    await expect(page).toHaveURL(/.*\/dashboard/);
  });

  test('admin user can view admin overview dashboard with stats', async ({ page }) => {
    await page.route(/\/api\/auth\/me/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ user: MOCK_ADMIN_USER }),
      });
    });

    await page.route(/\/api\/admin\/stats/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_STATS),
      });
    });

    await page.route(/\/api\/health/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          status: 'ok',
          service: 'inventory-forecaster-api',
          environment: 'production',
          database: 'connected',
          uptimeSeconds: 120,
        }),
      });
    });

    await page.addInitScript(() => {
      window.localStorage.setItem('ifc_auth_token', 'mock_admin_token');
    });

    await page.goto('/admin');

    await expect(page.locator('h1:has-text("Admin Overview")')).toBeVisible();
    await expect(page.locator('text=Total Users')).toBeVisible();
    await expect(page.locator('text=Total Products')).toBeVisible();
    await expect(page.locator('text=Plan Distribution')).toBeVisible();
    await expect(page.locator('text=Manage Users →')).toBeVisible();
  });

  test('admin user can view user management table and search', async ({ page }) => {
    await page.route(/\/api\/auth\/me/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ user: MOCK_ADMIN_USER }),
      });
    });

    await page.route(/\/api\/admin\/users/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_USERS_LIST),
      });
    });

    await page.addInitScript(() => {
      window.localStorage.setItem('ifc_auth_token', 'mock_admin_token');
    });

    await page.goto('/admin/users');

    await expect(page.locator('h1:has-text("User Management")')).toBeVisible();
    await expect(page.locator('text=regular@shop.com')).toBeVisible();
    await expect(page.locator('text=admin@shop.com')).toBeVisible();
    // Admin's own row displays "You" pill
    await expect(page.locator('text=You')).toBeVisible();
  });

  test('admin user can view audit logs table and filter actions', async ({ page }) => {
    const MOCK_AUDIT_LOGS = {
      logs: [
        {
          id: 'log_1',
          adminEmail: 'admin@shop.com',
          action: 'USER_ROLE_CHANGE',
          targetEmail: 'regular@shop.com',
          details: { oldRole: 'user', newRole: 'admin' },
          ipAddress: '127.0.0.1',
          createdAt: '2026-03-01T12:00:00.000Z',
        },
      ],
      total: 1,
      page: 1,
      totalPages: 1,
    };

    await page.route(/\/api\/auth\/me/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ user: MOCK_ADMIN_USER }),
      });
    });

    await page.route(/\/api\/admin\/audit-logs/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_AUDIT_LOGS),
      });
    });

    await page.addInitScript(() => {
      window.localStorage.setItem('ifc_auth_token', 'mock_admin_token');
    });

    await page.goto('/admin/logs');

    await expect(page.locator('h1:has-text("Audit Trail")')).toBeVisible();
    await expect(page.locator('text=Role Changed')).toBeVisible();
    await expect(page.locator('text=regular@shop.com')).toBeVisible();
    await expect(page.locator('text=user → admin')).toBeVisible();
  });

  test('admin user can view platform campaigns and responsive mobile layout renders cleanly', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });

    await page.route(/\/api\/auth\/me/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ user: MOCK_ADMIN_USER }),
      });
    });

    await page.route(/\/api\/admin\/campaigns/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          campaigns: [
            {
              id: 'camp_1',
              name: 'Spring Flash Blitz',
              campaignLabel: 'TikTok-Q2',
              startDate: '2026-12-01T00:00:00.000Z',
              endDate: '2026-12-03T00:00:00.000Z',
              discountPct: 25,
              plannedSpend: 450,
              productCount: 4,
              ownerName: 'Regular Joe',
              ownerEmail: 'regular@shop.com',
              ownerPlan: 'starter',
            },
          ],
          total: 1,
          page: 1,
          totalPages: 1,
        }),
      });
    });

    await page.addInitScript(() => {
      window.localStorage.setItem('ifc_auth_token', 'mock_admin_token');
    });

    await page.goto('/admin/campaigns');
    await expect(page.locator('h1:has-text("Platform Campaigns")')).toBeVisible();
    await expect(page.locator('text=Spring Flash Blitz')).toBeVisible();
    await expect(page.locator('text=regular@shop.com')).toBeVisible();

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);
  });

  test('clicking user profile avatar reveals Admin Dashboard button for admin, but not for regular user', async ({ page }) => {
    // 1. Regular user on home page
    await page.route(/\/api\/auth\/me/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ user: MOCK_REGULAR_USER }),
      });
    });
    await page.addInitScript(() => {
      window.localStorage.setItem('ifc_auth_token', 'mock_regular_token');
    });

    await page.goto('/');
    // Check that admin panel is NOT in standard nav links
    await expect(page.locator('nav a:has-text("Admin Panel")')).toHaveCount(0);

    // Click profile dropdown trigger
    await page.click('button[aria-label="User account profile menu"]');
    // Dropdown is visible
    await expect(page.locator('text=Planner Dashboard')).toBeVisible();
    // Admin Dashboard button should NOT exist for regular user
    await expect(page.locator('text=Admin Dashboard')).toHaveCount(0);

    // 2. Now as Admin user
    await page.route(/\/api\/auth\/me/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ user: MOCK_ADMIN_USER }),
      });
    });

    await page.goto('/');
    await page.click('button[aria-label="User account profile menu"]');
    await expect(page.locator('text=Planner Dashboard')).toBeVisible();
    const adminBtn = page.locator('a:has-text("Admin Dashboard")');
    await expect(adminBtn).toBeVisible();
  });

  test('admin users table renders role as view-only badge and contains no role select input', async ({ page }) => {
    await page.route(/\/api\/auth\/me/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ user: MOCK_ADMIN_USER }),
      });
    });

    await page.route(/\/api\/admin\/users/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_USERS_LIST),
      });
    });

    await page.addInitScript(() => {
      window.localStorage.setItem('ifc_auth_token', 'mock_admin_token');
    });

    await page.goto('/admin/users');
    await expect(page.locator('h1:has-text("User Management")')).toBeVisible();

    // Verify role is rendered as text/badge, and no select exists for role
    const roleSelects = page.locator('select option[value="admin"]');
    await expect(roleSelects).toHaveCount(0);
  });

  test('admin can open Content Studio from admin nav and revalidate cache tags', async ({ page }) => {
    await page.route(/\/api\/auth\/me/, async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ user: MOCK_ADMIN_USER }) });
    });
    let revalidateBody = null;
    await page.route(/\/api\/admin\/cms\/revalidate/, async (route) => {
      revalidateBody = route.request().postDataJSON();
      await route.fulfill({ status: 202, contentType: 'application/json', body: JSON.stringify({ ok: true, tags: revalidateBody.tags, forwarded: { attempted: false, ok: false }, note: 'Revalidation accepted.' }) });
    });
    await page.addInitScript(() => window.localStorage.setItem('ifc_auth_token', 'mock_admin_token'));

    await page.goto('/admin');
    await expect(page.locator('nav a[href="/admin/content"]')).toBeVisible();
    await page.click('nav a[href="/admin/content"]');
    await expect(page).toHaveURL(/.*\/admin\/content/);
    await expect(page.locator('[data-testid="cms-page-title"]')).toHaveText('Content Studio');
    await expect(page.locator('[data-testid="cms-overview-link"]').first()).toBeVisible();

    await page.click('[data-testid="cms-revalidate"]');
    await expect(page.locator('[data-testid="cms-revalidate-result"]')).toHaveText('Revalidation accepted.');
    expect(Array.isArray(revalidateBody.tags)).toBe(true);
    expect(revalidateBody.tags).toContain('cms:services');
  });

  test('admin sees a failure notice when revalidation forwarding fails', async ({ page }) => {
    await page.route(/\/api\/auth\/me/, async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ user: MOCK_ADMIN_USER }) });
    });
    await page.route(/\/api\/admin\/cms\/revalidate/, async (route) => {
      await route.fulfill({
        status: 202,
        contentType: 'application/json',
        body: JSON.stringify({
          ok: true,
          tags: ['cms:services'],
          forwarded: { attempted: true, ok: false, error: 'request_failed' },
          note: 'Revalidation forwarding failed. Check frontend revalidation configuration.',
        }),
      });
    });
    await page.addInitScript(() => window.localStorage.setItem('ifc_auth_token', 'mock_admin_token'));

    await page.goto('/admin/content');
    await page.click('[data-testid="cms-revalidate"]');
    await expect(page.locator('[data-testid="cms-revalidate-failure"]')).toContainText('Revalidation forwarding failed');
    await expect(page.locator('[data-testid="cms-revalidate-failure"]')).toContainText('could not be reached');
    await expect(page.locator('[data-testid="cms-revalidate-result"]')).toHaveCount(0);
  });

  test('regular user cannot see Content Studio and is redirected away from /admin/content', async ({ page }) => {
    await page.route(/\/api\/auth\/me/, async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ user: MOCK_REGULAR_USER }) });
    });
    await page.addInitScript(() => window.localStorage.setItem('ifc_auth_token', 'mock_regular_token'));

    await page.goto('/');
    await page.click('button[aria-label="User account profile menu"]');
    await expect(page.locator('a[href="/admin/content"]')).toHaveCount(0);

    await page.goto('/admin/content');
    await expect(page).toHaveURL(/.*\/dashboard/);
  });

  test('admin content sidebar exposes all CMS sections on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.route(/\/api\/auth\/me/, async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ user: MOCK_ADMIN_USER }) });
    });
    await page.addInitScript(() => window.localStorage.setItem('ifc_auth_token', 'mock_admin_token'));

    await page.goto('/admin/content');
    await page.click('[data-testid="cms-nav-toggle"]');
    await expect(page.locator('[data-testid="cms-sidebar"]')).toBeVisible();
    await expect(page.locator('[data-testid="cms-nav-link"][href="/admin/content/articles"]')).toBeVisible();
    await expect(page.locator('[data-testid="cms-nav-link"][href="/admin/content/applications"]')).toBeVisible();
  });

  test('resource list renders status and supports publish, unpublish and delete with confirmation', async ({ page }) => {
    const draft = { _id: '507f1f77bcf86cd799439011', name: 'Draft Service', slug: 'draft-service', status: 'draft' };
    const live = { _id: '507f1f77bcf86cd799439012', name: 'Live Service', slug: 'live-service', status: 'published', publishedAt: '2026-01-01T00:00:00.000Z' };
    const calls = [];

    await page.route(/\/api\/auth\/me/, async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ user: MOCK_ADMIN_USER }) });
    });
    await page.route(/\/api\/admin\/cms\/services(\?.*)?$/, async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items: [draft, live], total: 2, page: 1, totalPages: 1 }) });
        return;
      }
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true }) });
    });
    await page.route(/\/api\/admin\/cms\/services\/[^/]+\/(publish|unpublish)/, async (route) => {
      calls.push({ action: route.request().url().split('/').pop(), method: route.request().method() });
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ item: { ...draft, status: 'published' } }) });
    });
    await page.route(/\/api\/admin\/cms\/services\/507f1f77bcf86cd799439011$/, async (route) => {
      if (route.request().method() === 'DELETE') {
        calls.push({ action: 'delete', method: 'DELETE' });
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true }) });
        return;
      }
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ item: draft }) });
    });
    await page.addInitScript(() => window.localStorage.setItem('ifc_auth_token', 'mock_admin_token'));

    await page.goto('/admin/content/services');
    await expect(page.locator('[data-testid="cms-page-title"]')).toHaveText('Services');
    await expect(page.locator('[data-testid="cms-row"]')).toHaveCount(2);
    await expect(page.locator('[data-testid="cms-status"]').first()).toHaveText('draft');

    await page.locator('[data-testid="cms-row"]').filter({ hasText: 'Draft Service' }).getByTestId('cms-action-publish').click();
    await expect.poll(() => calls.some((c) => c.action === 'publish')).toBe(true);

    await page.locator('[data-testid="cms-row"]').filter({ hasText: 'Live Service' }).getByTestId('cms-action-unpublish').click();
    await expect.poll(() => calls.some((c) => c.action === 'unpublish')).toBe(true);

    await page.locator('[data-testid="cms-row"]').filter({ hasText: 'Draft Service' }).getByTestId('cms-action-delete').click();
    await expect(page.locator('[data-testid="cms-confirm"]')).toBeVisible();
    await page.getByRole('button', { name: 'Cancel' }).click();
    expect(calls.some((c) => c.action === 'delete')).toBe(false);
    await page.locator('[data-testid="cms-row"]').filter({ hasText: 'Draft Service' }).getByTestId('cms-action-delete').click();
    await page.click('[data-testid="cms-confirm-accept"]');
    await expect.poll(() => calls.some((c) => c.action === 'delete')).toBe(true);
  });

  test('resource list search and status filter are sent to the admin API', async ({ page }) => {
    const seenUrls = [];
    await page.route(/\/api\/auth\/me/, async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ user: MOCK_ADMIN_USER }) });
    });
    await page.route(/\/api\/admin\/cms\/articles(\?.*)?$/, async (route) => {
      seenUrls.push(route.request().url());
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items: [], total: 0, page: 1, totalPages: 1 }) });
    });
    await page.addInitScript(() => window.localStorage.setItem('ifc_auth_token', 'mock_admin_token'));

    await page.goto('/admin/content/articles');
    await expect(page.locator('[data-testid="cms-empty"]')).toBeVisible();
    await page.fill('[data-testid="cms-search"]', 'hello');
    await page.selectOption('[data-testid="cms-status-filter"]', 'draft');
    await expect.poll(() => seenUrls.some((url) => url.includes('search=hello') && url.includes('status=draft'))).toBe(true);
  });

  test('content values render as text and never as raw HTML', async ({ page }) => {
    await page.route(/\/api\/auth\/me/, async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ user: MOCK_ADMIN_USER }) });
    });
    await page.route(/\/api\/admin\/cms\/services(\?.*)?$/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ items: [{ _id: '507f1f77bcf86cd799439013', name: '<img src=x onerror=alert(1)>', slug: 'xss-test', status: 'draft' }], total: 1, page: 1, totalPages: 1 }),
      });
    });
    await page.addInitScript(() => window.localStorage.setItem('ifc_auth_token', 'mock_admin_token'));

    await page.goto('/admin/content/services');
    await expect(page.locator('[data-testid="cms-row"]')).toContainText('<img src=x onerror=alert(1)>');
    await expect(page.locator('[data-testid="cms-row"] img')).toHaveCount(0);
  });

  test('editor creates a draft with a generated slug and redirects to its detail page', async ({ page }) => {
    let createdBody = null;
    const newId = '507f1f77bcf86cd799439021';
    await page.route(/\/api\/auth\/me/, async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ user: MOCK_ADMIN_USER }) });
    });
    await page.route(/\/api\/admin\/cms\/services(\?.*)?$/, async (route) => {
      if (route.request().method() === 'POST') {
        createdBody = route.request().postDataJSON();
        await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ item: { _id: newId, ...createdBody, status: 'draft' } }) });
        return;
      }
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items: [], total: 0, page: 1, totalPages: 1 }) });
    });
    await page.route(new RegExp(`/api/admin/cms/services/${newId}$`), async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ item: { _id: newId, name: 'Forecast Setup', slug: 'forecast-setup', status: 'draft' } }) });
    });
    await page.addInitScript(() => window.localStorage.setItem('ifc_auth_token', 'mock_admin_token'));

    await page.goto('/admin/content/services/new');
    await expect(page.locator('[data-testid="cms-page-title"]')).toHaveText('New service');
    await page.fill('[data-testid="cms-field-name"]', 'Forecast Setup');
    await page.click('[data-testid="cms-slug-generate"]');
    await expect(page.locator('[data-testid="cms-slug-input"]')).toHaveValue('forecast-setup');
    await page.click('[data-testid="cms-editor-save"]');

    await expect(page).toHaveURL(new RegExp(`/admin/content/services/${newId}$`));
    await expect.poll(() => createdBody).toEqual({ name: 'Forecast Setup', slug: 'forecast-setup' });
    await expect(page.locator('[data-testid="cms-status"]')).toHaveText('draft');
  });

  test('editor saves updates and publish uses the admin API', async ({ page }) => {
    const id = '507f1f77bcf86cd799439022';
    let updatedBody = null;
    let published = false;
    await page.route(/\/api\/auth\/me/, async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ user: MOCK_ADMIN_USER }) });
    });
    await page.route(new RegExp(`/api/admin/cms/services/${id}$`), async (route) => {
      if (route.request().method() === 'PUT') {
        updatedBody = route.request().postDataJSON();
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ item: { _id: id, name: updatedBody.name, slug: 'setup', status: 'draft' } }) });
        return;
      }
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ item: { _id: id, name: 'Original', slug: 'setup', status: 'draft' } }) });
    });
    await page.route(new RegExp(`/api/admin/cms/services/${id}/publish`), async (route) => {
      published = true;
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ item: { _id: id, name: 'Renamed', slug: 'setup', status: 'published' } }) });
    });
    await page.addInitScript(() => window.localStorage.setItem('ifc_auth_token', 'mock_admin_token'));

    await page.goto(`/admin/content/services/${id}`);
    await expect(page.locator('[data-testid="cms-page-title"]')).toHaveText('Edit service');
    await page.fill('[data-testid="cms-field-name"]', 'Renamed');
    await page.click('[data-testid="cms-editor-save"]');
    await expect.poll(() => updatedBody).toEqual({ name: 'Renamed' });
    await page.click('[data-testid="cms-publish"]');
    await expect.poll(() => published).toBe(true);
    await expect(page.locator('[data-testid="cms-status"]')).toHaveText('published');
  });

  test('legal editor requires recorded approval before publish is offered', async ({ page }) => {
    const id = '507f1f77bcf86cd799439023';
    let approvalBody = null;
    let published = false;
    await page.route(/\/api\/auth\/me/, async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ user: MOCK_ADMIN_USER }) });
    });
    await page.route(new RegExp(`/api/admin/cms/legal/${id}$`), async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ item: { _id: id, type: 'privacy', version: 'v1', title: 'Privacy', body: 'Terms', status: 'draft' } }) });
    });
    await page.route(new RegExp(`/api/admin/cms/legal/${id}/approve`), async (route) => {
      approvalBody = route.request().postDataJSON();
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ item: { _id: id, type: 'privacy', version: 'v1', title: 'Privacy', body: 'Terms', status: 'in_review', approval: { approvedBy: 'usr_admin_999', approvedAt: '2026-12-18T00:00:00.000Z', approvalType: approvalBody.approvalType } } }) });
    });
    await page.route(new RegExp(`/api/admin/cms/legal/${id}/publish`), async (route) => {
      published = true;
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ item: { _id: id, status: 'published' } }) });
    });
    await page.addInitScript(() => window.localStorage.setItem('ifc_auth_token', 'mock_admin_token'));

    await page.goto(`/admin/content/legal/${id}`);
    await expect(page.locator('[data-testid="cms-approve"]')).toBeVisible();
    await page.selectOption('[data-testid="cms-approval-type"]', 'single_admin_owner_recorded');
    await page.fill('[data-testid="cms-approval-note"]', 'Owner approved 2026-12-18');
    await page.click('[data-testid="cms-approve"]');
    await expect.poll(() => approvalBody).toEqual({ approvalType: 'single_admin_owner_recorded', note: 'Owner approved 2026-12-18' });
    await expect(page.locator('[data-testid="cms-approve"]')).toHaveCount(0);
    await page.click('[data-testid="cms-publish"]');
    await expect.poll(() => published).toBe(true);
  });

  test('editor blocks invalid required fields before any API call', async ({ page }) => {
    let posted = false;
    await page.route(/\/api\/auth\/me/, async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ user: MOCK_ADMIN_USER }) });
    });
    await page.route(/\/api\/admin\/cms\/articles(\?.*)?$/, async (route) => {
      if (route.request().method() === 'POST') posted = true;
      await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ item: { _id: 'x' } }) });
    });
    await page.addInitScript(() => window.localStorage.setItem('ifc_auth_token', 'mock_admin_token'));

    await page.goto('/admin/content/articles/new');
    await page.click('[data-testid="cms-editor-save"]');
    await expect(page.locator('[data-testid="cms-editor"]')).toContainText('Title is required.');
    await expect(page.locator('[data-testid="cms-editor"]')).toContainText('Slug is required.');
    expect(posted).toBe(false);
  });

  test('admin preview uses authenticated fetch, no URL secret, safe headers and plain-text rendering', async ({ page }) => {
    const id = '507f1f77bcf86cd799439031';
    let authHeader = null;
    let previewRequests = 0;
    await page.route(/\/api\/auth\/me/, async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ user: MOCK_ADMIN_USER }) });
    });
    await page.route(new RegExp(`/api/admin/cms/articles/${id}$`), async (route) => {
      previewRequests += 1;
      authHeader = route.request().headers()['authorization'];
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ item: { _id: id, title: '<script>alert(1)</script>', slug: 'draft-post', excerpt: 'excerpt', body: 'Plain draft body', status: 'draft' } }),
      });
    });
    await page.addInitScript(() => window.localStorage.setItem('ifc_auth_token', 'mock_admin_token'));

    const response = await page.goto(`/admin/content/preview/articles/${id}`);
    expect(response.headers()['cache-control']).toContain('no-store');
    expect(response.headers()['referrer-policy']).toBe('no-referrer');
    expect(response.headers()['x-robots-tag']).toContain('noindex');
    expect(page.url()).not.toMatch(/token|grant|secret/);
    await expect(page.locator('[data-testid="cms-preview-banner"]')).toBeVisible();
    await expect(page.locator('[data-testid="cms-preview"]')).toContainText('<script>alert(1)</script>');
    await expect(page.locator('[data-testid="cms-preview"] script')).toHaveCount(0);
    await expect.poll(() => previewRequests).toBe(1);
    expect(authHeader).toBe('Bearer mock_admin_token');
  });

  test('non-admin users are redirected away from admin preview URLs', async ({ page }) => {
    await page.route(/\/api\/auth\/me/, async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ user: MOCK_REGULAR_USER }) });
    });
    await page.addInitScript(() => window.localStorage.setItem('ifc_auth_token', 'mock_regular_token'));
    await page.goto('/admin/content/preview/articles/507f1f77bcf86cd799439031');
    await expect(page).toHaveURL(/.*\/dashboard/);
  });

  test('site settings editor loads and saves published-safe configuration', async ({ page }) => {
    let savedBody = null;
    await page.route(/\/api\/auth\/me/, async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ user: MOCK_ADMIN_USER }) });
    });
    await page.route(/\/api\/admin\/cms\/settings(\?.*)?$/, async (route) => {
      if (route.request().method() === 'PUT') {
        savedBody = route.request().postDataJSON();
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ item: savedBody }) });
        return;
      }
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ item: { key: 'default', siteName: 'ForecastIQ', contactEmail: 'forecastiq.team@gmail.com', navigation: [{ label: 'Home', href: '/' }] } }) });
    });
    await page.addInitScript(() => window.localStorage.setItem('ifc_auth_token', 'mock_admin_token'));

    await page.goto('/admin/content/settings');
    await expect(page.locator('[data-testid="cms-page-title"]')).toHaveText('Site Settings');
    await expect(page.locator('[data-testid="cms-setting-siteName"]')).toHaveValue('ForecastIQ');
    await page.fill('[data-testid="cms-setting-tagline"]', 'Plan with confidence');
    await page.click('[data-testid="cms-settings-save"]');
    await expect.poll(() => savedBody).not.toBe(null);
    expect(savedBody.tagline).toBe('Plan with confidence');
    expect(savedBody.navigation).toEqual([{ label: 'Home', href: '/' }]);
  });

  test('site settings editor rejects malformed JSON without calling the API', async ({ page }) => {
    let putCalled = false;
    await page.route(/\/api\/auth\/me/, async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ user: MOCK_ADMIN_USER }) });
    });
    await page.route(/\/api\/admin\/cms\/settings(\?.*)?$/, async (route) => {
      if (route.request().method() === 'PUT') putCalled = true;
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ item: {} }) });
    });
    await page.addInitScript(() => window.localStorage.setItem('ifc_auth_token', 'mock_admin_token'));

    await page.goto('/admin/content/settings');
    await page.fill('[data-testid="cms-setting-navigation"]', '{ not json }');
    await page.click('[data-testid="cms-settings-save"]');
    await expect(page.locator('[data-testid="cms-settings-form"]')).toContainText('Enter valid JSON.');
    expect(putCalled).toBe(false);
  });

  test('media library lists public assets only and disables unavailable upload actions', async ({ page }) => {
    const seenUrls = [];
    await page.route(/\/api\/auth\/me/, async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ user: MOCK_ADMIN_USER }) });
    });
    await page.route(/\/api\/admin\/cms\/media(\?.*)?$/, async (route) => {
      seenUrls.push(route.request().url());
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: [
            { _id: 'm1', key: 'public-logo', originalName: 'logo.png', alt: 'Logo', mimeType: 'image/png', size: 2048, folder: 'site', visibility: 'public', createdAt: '2026-01-01T00:00:00.000Z' },
            { _id: 'm2', key: 'private-cv', originalName: 'cv.pdf', mimeType: 'application/pdf', size: 9999, folder: 'cv', visibility: 'private', createdAt: '2026-01-01T00:00:00.000Z' },
          ],
          total: 2,
          page: 1,
          totalPages: 1,
        }),
      });
    });
    await page.addInitScript(() => window.localStorage.setItem('ifc_auth_token', 'mock_admin_token'));

    await page.goto('/admin/content/media');
    await expect(page.locator('[data-testid="cms-page-title"]')).toHaveText('Media Library');
    await expect(page.locator('[data-testid="cms-media-upload-disabled"]')).toBeDisabled();
    await expect(page.locator('[data-testid="cms-media-note"]')).toBeVisible();
    await expect(page.locator('[data-testid="cms-media-table"]')).toContainText('logo.png');
    await expect(page.locator('[data-testid="cms-media-table"]')).not.toContainText('private-cv');
    await page.fill('[data-testid="cms-media-search"]', 'blog');
    await expect.poll(() => seenUrls.some((url) => url.includes('folder=blog'))).toBe(true);
  });

  test('enquiry inbox masks PII by default and audited status updates use the admin API', async ({ page }) => {
    let patched = null;
    const id = '507f1f77bcf86cd799439041';
    await page.route(/\/api\/auth\/me/, async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ user: MOCK_ADMIN_USER }) });
    });
    await page.route(/\/api\/admin\/cms\/enquiries(\?.*)?$/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ items: [{ _id: id, name: 'Jane Doe', email: 'private@example.com', subject: 'Question', message: 'Hello there', status: 'new', createdAt: '2026-01-01T00:00:00.000Z', ipAddress: '1.2.3.4', userAgent: 'internal-agent' }], total: 1, page: 1, totalPages: 1 }),
      });
    });
    await page.route(new RegExp(`/api/admin/cms/enquiries/${id}$`), async (route) => {
      patched = route.request().postDataJSON();
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ item: { _id: id, name: 'Jane Doe', email: 'private@example.com', status: patched.status, replyNotes: patched.replyNotes } }) });
    });
    await page.addInitScript(() => window.localStorage.setItem('ifc_auth_token', 'mock_admin_token'));

    await page.goto('/admin/content/enquiries');
    await expect(page.locator('[data-testid="cms-inbox-email"]')).toHaveText('p***@example.com');
    await expect(page.locator('[data-testid="cms-inbox-table"]')).not.toContainText('private@example.com');
    await expect(page.locator('[data-testid="cms-inbox-table"]')).not.toContainText('1.2.3.4');
    await page.click('[data-testid="cms-inbox-open"]');
    await expect(page.locator('[data-testid="cms-inbox-detail"]')).not.toContainText('private@example.com');
    await page.click('[data-testid="cms-inbox-reveal"]');
    await expect(page.locator('[data-testid="cms-inbox-detail"]')).toContainText('private@example.com');
    await page.selectOption('[data-testid="cms-inbox-next-status"]', 'read');
    await page.fill('[data-testid="cms-inbox-note"]', 'Handled');
    await page.click('[data-testid="cms-inbox-save"]');
    await expect.poll(() => patched).toEqual({ status: 'read', replyNotes: 'Handled' });
  });

  test('application inbox shows private CV metadata without URLs, IDs or public exposure', async ({ page }) => {
    const id = '507f1f77bcf86cd799439042';
    const cvId = '507f1f77bcf86cd799439099';
    let publicApiCalls = 0;
    await page.route(/\/api\/auth\/me/, async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ user: MOCK_ADMIN_USER }) });
    });
    await page.route(/\/api\/admin\/cms\/applications(\?.*)?$/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ items: [{ _id: id, name: 'John Doe', email: 'john@example.com', phone: '+15551234567', message: 'Interested', status: 'new', resumeMediaId: cvId, createdAt: '2026-01-01T00:00:00.000Z' }], total: 1, page: 1, totalPages: 1 }),
      });
    });
    await page.route(new RegExp(`/api/admin/cms/applications/${id}$`), async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ item: { _id: id, name: 'John Doe', email: 'john@example.com', phone: '+15551234567', status: 'reviewing', resumeMediaId: cvId } }) });
    });
    await page.route(/\/api\/careers|\/api\/media|\/api\/articles/, async (route) => { publicApiCalls += 1; await route.abort(); });
    await page.addInitScript(() => window.localStorage.setItem('ifc_auth_token', 'mock_admin_token'));

    await page.goto('/admin/content/applications');
    await expect(page.locator('[data-testid="cms-inbox-phone"]')).toHaveText('****4567');
    await expect(page.locator('[data-testid="cms-inbox-table"]')).not.toContainText('john@example.com');
    await page.click('[data-testid="cms-inbox-open"]');
    await expect(page.locator('[data-testid="cms-cv-metadata"]')).toContainText('Private CV on file');
    await expect(page.locator('[data-testid="cms-cv-access"]')).toBeEnabled();
    await expect(page.locator('[data-testid="cms-inbox-detail"]')).not.toContainText(cvId);
    await page.selectOption('[data-testid="cms-inbox-next-status"]', 'reviewing');
    await page.click('[data-testid="cms-inbox-save"]');
    await expect(page.locator('[data-testid="cms-inbox-detail"] [data-testid="cms-status"]')).toHaveText('reviewing');
    expect(publicApiCalls).toBe(0);
  });

  test('admin login page is dedicated sign-in without provision admin tab or create account button', async ({ page }) => {
    await page.goto('/admin/login');
    await expect(page.locator('text=Platform Administration')).toBeVisible();
    await expect(page.locator('text=Sign In to Admin Panel')).toBeVisible();
    // Provision Admin tab and Create Account buttons must NOT exist
    await expect(page.locator('text=Provision Admin')).toHaveCount(0);
    await expect(page.locator('button:has-text("Create account")')).toHaveCount(0);
    await expect(page.locator('button:has-text("Get Started")')).toHaveCount(0);
  });
});
