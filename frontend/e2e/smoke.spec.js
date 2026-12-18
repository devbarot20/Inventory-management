import { test, expect } from '@playwright/test';

test.describe('E2E Smoke Tests', () => {
  test('landing page loads with navigation and hero section', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/Inventory|ForecastIQ/i);
    await expect(page.locator('text=Never run out of stock during a').first()).toBeVisible();
    await expect(page.locator('nav').first()).toBeVisible();
    await expect(page.locator('text=ForecastIQ').first()).toBeVisible();
  });

  test('pricing page displays plans and tier features', async ({ page }) => {
    await page.goto('/pricing');
    await expect(page.locator('text=Simple plans that grow with you').first()).toBeVisible();
    await expect(page.locator('text=Starter').first()).toBeVisible();
    await expect(page.locator('text=Growth').first()).toBeVisible();
    await expect(page.locator('text=Scale').first()).toBeVisible();
  });

  test('public informational pages render cleanly', async ({ page }) => {
    for (const route of ['/about', '/blog', '/contact', '/privacy', '/terms', '/services', '/careers', '/clients', '/testimonials', '/faq']) {
      await page.goto(route);
      await expect(page.locator('h1').first()).toBeVisible();
    }
  });

  test('protected pages enforce authentication guard when unauthenticated', async ({ page }) => {
    await page.context().clearCookies();
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/?(\?.*)?$/);
    await expect(page.locator('text=Sign in to open Executive Dashboard').first()).toBeVisible();
  });
});
