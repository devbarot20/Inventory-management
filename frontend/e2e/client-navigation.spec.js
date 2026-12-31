import { test, expect } from '@playwright/test';
import http from 'http';
import net from 'net';
import { spawn } from 'child_process';

const BLOG_HERO = /Smarter Inventory\.\s*Better Business Decisions\./;
const ABOUT_HERO = 'We make flash-sale planning less of a gamble';
const ARTICLE_TITLE = 'Forecasting Demand Before a Flash Sale';

const ARTICLE = {
  _id: 'article_1',
  title: ARTICLE_TITLE,
  slug: 'forecasting-demand-before-a-flash-sale',
  excerpt: 'How to build a dependable baseline forecast before promotional traffic changes your demand curve.',
  body: 'Start with historical sell-through, separate promotion lift from baseline demand, and validate scenarios before locking purchase orders.',
  category: { _id: 'category_1', name: 'Demand Forecasting', slug: 'demand-forecasting', description: '' },
  authorLabel: 'ForecastIQ Editorial',
  tags: [],
  seo: {},
  publishedAt: '2026-12-20T10:00:00.000Z',
  updatedAt: '2026-12-20T10:00:00.000Z',
};

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

async function waitForServer(url) {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // Server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

let cmsServer;
let nextServer;
let baseURL;

test.beforeAll(async () => {
  const cmsPort = await getFreePort();
  const appPort = await getFreePort();

  cmsServer = http.createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    const { pathname } = new URL(req.url, 'http://127.0.0.1');
    if (pathname === '/api/articles') {
      res.end(JSON.stringify({ items: [ARTICLE], total: 1, page: 1, totalPages: 1 }));
    } else if (pathname === `/api/articles/${ARTICLE.slug}`) {
      res.end(JSON.stringify({ item: ARTICLE }));
    } else if (pathname === '/api/blog/categories') {
      res.end(JSON.stringify({ items: [ARTICLE.category] }));
    } else {
      res.statusCode = 404;
      res.end(JSON.stringify({ error: { message: 'Not found' } }));
    }
  });
  await new Promise((resolve) => cmsServer.listen(cmsPort, '127.0.0.1', resolve));

  nextServer = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(appPort)], {
    cwd: process.cwd(),
    env: { ...process.env, NEXT_PUBLIC_API_URL: `http://127.0.0.1:${cmsPort}/api` },
    stdio: 'ignore',
  });
  baseURL = `http://127.0.0.1:${appPort}`;
  await waitForServer(`${baseURL}/pricing`);
});

test.afterAll(async () => {
  if (nextServer) nextServer.kill('SIGTERM');
  if (cmsServer) await new Promise((resolve) => cmsServer.close(resolve));
});

/**
 * With Cache Components enabled, Next.js keeps prior route segments mounted in
 * hidden React <Activity> boundaries (display: none) for back/forward state
 * restoration. Visibility-aware assertions (getByRole / :visible) verify that
 * only the active page is rendered to users, with no visible stale DOM.
 */
async function expectSingleVisiblePage(page, expectedHeading) {
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(expectedHeading);
  await expect(page.locator('body > main.flex-1 > main:visible')).toHaveCount(1);
  await expect(page.locator('nav').first()).toBeVisible();
  await expect(page.locator('footer').first()).toBeVisible();
}

test.describe('Client-side navigation renders only the active page', () => {
  test('navigates /blog -> /blog/[slug] without visible stale blog content', async ({ page }) => {
    await page.goto(`${baseURL}/blog`);
    await expectSingleVisiblePage(page, BLOG_HERO);
    await expect(page.getByRole('heading', { name: ARTICLE_TITLE })).toBeVisible();

    await page.getByRole('heading', { name: ARTICLE_TITLE }).click();
    await expect(page).toHaveURL(new RegExp(`/blog/${ARTICLE.slug}$`));
    await expectSingleVisiblePage(page, ARTICLE_TITLE);
    await expect(page.getByRole('heading', { name: BLOG_HERO })).toHaveCount(0);
    await expect(page.getByRole('link', { name: /Back to blog/i })).toBeVisible();
  });

  test('navigates /about -> /blog and preserves global layout state', async ({ page }) => {
    await page.goto(`${baseURL}/about`);
    await expectSingleVisiblePage(page, ABOUT_HERO);

    await page.getByRole('button', { name: 'Toggle theme' }).click();
    await expect(page.locator('html')).toHaveClass(/dark/);

    await page.getByRole('link', { name: 'Blog', exact: true }).first().click();
    await expect(page).toHaveURL(/\/blog$/);
    await expectSingleVisiblePage(page, BLOG_HERO);
    await expect(page.getByRole('heading', { name: ABOUT_HERO })).toHaveCount(0);
    await expect(page.locator('html')).toHaveClass(/dark/);
    await expect(page.locator('#blog-search:visible')).toHaveCount(1);
  });

  test('navigates /blog -> /about without visible stale blog content', async ({ page }) => {
    await page.goto(`${baseURL}/blog`);
    await expectSingleVisiblePage(page, BLOG_HERO);

    await page.getByRole('link', { name: 'About', exact: true }).first().click();
    await expect(page).toHaveURL(/\/about$/);
    await expectSingleVisiblePage(page, ABOUT_HERO);
    await expect(page.getByRole('heading', { name: BLOG_HERO })).toHaveCount(0);
    await expect(page.locator('#blog-search:visible')).toHaveCount(0);
  });

  test('browser back and forward restore exactly one visible page', async ({ page }) => {
    await page.goto(`${baseURL}/about`);
    await expectSingleVisiblePage(page, ABOUT_HERO);

    await page.getByRole('link', { name: 'Blog', exact: true }).first().click();
    await expect(page).toHaveURL(/\/blog$/);
    await expectSingleVisiblePage(page, BLOG_HERO);

    await page.goBack();
    await expect(page).toHaveURL(/\/about$/);
    await expectSingleVisiblePage(page, ABOUT_HERO);

    await page.goForward();
    await expect(page).toHaveURL(/\/blog$/);
    await expectSingleVisiblePage(page, BLOG_HERO);

    await page.getByRole('heading', { name: ARTICLE_TITLE }).click();
    await expect(page).toHaveURL(new RegExp(`/blog/${ARTICLE.slug}$`));
    await expectSingleVisiblePage(page, ARTICLE_TITLE);

    await page.goBack();
    await expect(page).toHaveURL(/\/blog$/);
    await expectSingleVisiblePage(page, BLOG_HERO);

    await page.goForward();
    await expect(page).toHaveURL(new RegExp(`/blog/${ARTICLE.slug}$`));
    await expectSingleVisiblePage(page, ARTICLE_TITLE);
  });

  test('direct loads and refreshes render exactly one visible page', async ({ page }) => {
    for (const [path, heading] of [
      ['/about', ABOUT_HERO],
      ['/blog', BLOG_HERO],
      [`/blog/${ARTICLE.slug}`, ARTICLE_TITLE],
    ]) {
      await page.goto(`${baseURL}${path}`);
      await expectSingleVisiblePage(page, heading);
      await page.reload();
      await expectSingleVisiblePage(page, heading);
    }
  });
});
