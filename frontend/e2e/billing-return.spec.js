import { test, expect } from '@playwright/test';

const MOCK_USER = {
  id: 'user_e2e_1',
  name: 'Settings Tester',
  email: 'settings@forecastiq.test',
  plan: 'growth',
  currency: 'INR',
  emailVerificationRequired: true,
  emailVerified: true,
};

const MOCK_USAGE = {
  plan: {
    id: 'growth',
    name: 'Growth',
    maxProducts: 250,
    maxCampaigns: 25,
    csvImport: true,
  },
  usage: { products: 12, campaigns: 3 },
};

test.describe('Settings quotas and billing return verification', () => {
  let verificationCalls;

  test.beforeEach(async ({ page }) => {
    verificationCalls = [];

    await page.route(/\/api\/auth\/me/, async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ user: MOCK_USER }) });
    });
    await page.route(/\/api\/auth\/usage/, async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(MOCK_USAGE) });
    });
    await page.route(/\/api\/billing\/payment-status/, async (route) => {
      verificationCalls.push(route.request().url());
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          verified: false,
          paymentConnected: false,
          message: 'Payment verification is unavailable because payments are not connected yet.',
        }),
      });
    });
    await page.addInitScript(() => {
      window.localStorage.setItem('ifc_auth_token', 'mock_jwt_token_for_e2e_tests');
    });
  });

  test('settings displays authoritative plan quotas and CSV entitlement', async ({ page }) => {
    await page.goto('/settings');

    await expect(page.locator('h1')).toContainText('Account Settings & Preferences');
    await expect(page.getByText('Growth Plan', { exact: true })).toBeVisible();
    await expect(page.locator('text=12 / 250')).toBeVisible();
    await expect(page.locator('text=3 / 25')).toBeVisible();
    await expect(page.locator('text=✓ Included in Plan')).toBeVisible();
    expect(verificationCalls).toHaveLength(0);
  });

  test('manually entered payment=success URL shows a neutral unverified notice', async ({ page }) => {
    await page.goto('/settings?payment=success&plan=scale');

    await expect(page.locator('text=Payment not verified')).toBeVisible();
    await expect(page.locator('text=payments are not connected yet')).toBeVisible();
    await expect(page.locator('text=Subscription Payment Completed!')).toHaveCount(0);
    await expect(page).not.toHaveURL(/payment=success/);
    expect(verificationCalls).toHaveLength(1);
    expect(verificationCalls[0]).not.toContain('session_id=');
  });

  test('failed payment redirect shows neutral notice without verifying success', async ({ page }) => {
    await page.goto('/settings?payment=failed&plan=scale');

    await expect(page.locator('text=Payment not completed')).toBeVisible();
    await expect(page.locator('text=Your plan has not changed.')).toBeVisible();
    await expect(page.locator('text=Payment verified')).toHaveCount(0);
    expect(verificationCalls).toHaveLength(0);
  });

  test('a properly verified payment result shows a success notice', async ({ page }) => {
    await page.route(/\/api\/billing\/payment-status/, async (route) => {
      verificationCalls.push(route.request().url());
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          verified: true,
          paymentConnected: true,
          plan: 'scale',
          message: 'Payment verified. Your subscription plan is active.',
        }),
      });
    });

    await page.goto('/settings?session_id=cs_test_ABC123');

    await expect(page.getByText('Payment verified', { exact: true })).toBeVisible();
    await expect(page.locator('text=Your subscription plan is active.')).toBeVisible();
    expect(verificationCalls).toHaveLength(1);
    expect(verificationCalls[0]).toContain('session_id=cs_test_ABC123');
    await expect(page).not.toHaveURL(/session_id=/);
  });

  test('pricing page preserves INR prices and the D-5 payments-not-connected notice', async ({ page }) => {
    await page.goto('/pricing');

    await expect(page.getByText('₹0', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('₹999', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('₹2,499', { exact: true }).first()).toBeVisible();
    await expect(page.locator('text=Payments are not connected yet').first()).toBeVisible();
  });
});
