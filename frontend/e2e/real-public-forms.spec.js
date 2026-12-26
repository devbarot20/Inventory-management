import { test, expect } from '@playwright/test';

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'e2e-admin@forecastiq.test';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || 'E2EAdminPass123!';

test.describe('Unmocked public forms (frontend -> backend -> real test DB)', () => {
  test('contact enquiry is submitted through real API and stored for admin review', async ({ page, request }) => {
    const unique = Date.now();
    const name = `E2E Contact ${unique}`;
    const email = `e2e.contact.${unique}@example.com`;
    const subject = `E2E subject ${unique}`;
    const message = `Real end-to-end contact message ${unique}.`;

    await page.goto('/contact');
    await expect(page.locator('h1').first()).toBeVisible();

    const form = page.locator('form').filter({ has: page.getByRole('button', { name: 'Send message' }) });
    await form.locator('input[name="name"]').fill(name);
    await form.locator('input[name="email"]').fill(email);
    await form.locator('input[name="subject"]').fill(subject);
    await form.locator('textarea[name="message"]').fill(message);
    // Public forms enforce a 1s minimum human fill time; automated fills are faster.
    await page.waitForTimeout(1200);
    await form.getByRole('button', { name: 'Send message' }).click();

    await expect(page.getByRole('status')).toContainText('Message received');

    const login = await request.post('http://localhost:5001/api/auth/login', {
      data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
    });
    expect(login.ok()).toBeTruthy();
    const loginBody = await login.json();
    const token = loginBody.token;
    expect(token).toBeTruthy();

    const enquiriesRes = await request.get(`http://localhost:5001/api/admin/cms/enquiries?search=${encodeURIComponent(email)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(enquiriesRes.ok()).toBeTruthy();
    const enquiriesBody = await enquiriesRes.json();
    const match = (enquiriesBody.items || []).find((item) => item.email === email && item.subject === subject);
    expect(match).toBeTruthy();
    expect(match.name).toBe(name);
    expect(match.message).toBe(message);
  });

  test('public pages render and pricing shows approved INR values', async ({ page }) => {
    await page.goto('/pricing');
    await expect(page.getByRole('heading', { name: /Simple plans that grow with you/i })).toBeVisible();
    await expect(page.locator('text=₹999').first()).toBeVisible();
    await expect(page.locator('text=₹2,499').first()).toBeVisible();
    await expect(page.locator('text=Prices in INR. Exclusive of applicable GST.').first()).toBeVisible();
    await expect(page.locator('text=Payments are not connected yet, so plan changes are free while the project is in development.').first()).toBeVisible();
  });
});
