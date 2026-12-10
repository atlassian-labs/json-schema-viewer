import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const fixtureUrl = '/e2e-fixtures/schema.json';

async function openFixture(page: Page) {
  await page.goto('/');
  const url = new URL(fixtureUrl, page.url()).href;
  await page.goto(`/view/%23?url=${encodeURIComponent(url)}`);
  await expect(page.getByRole('heading', { name: 'Smoke Schema', exact: true })).toBeVisible();
}

test('loads a local schema, follows a reference, and renders an example', async ({ page }) => {
  const workerUrls: string[] = [];
  const externalRequests: string[] = [];
  page.on('request', request => {
    const requestUrl = new URL(request.url());
    if (requestUrl.pathname.endsWith('.worker.js')) workerUrls.push(request.url());
    if (requestUrl.origin !== 'http://127.0.0.1:4173') externalRequests.push(request.url());
  });
  await openFixture(page);

  await expect(page.locator('.monaco-editor')).toBeVisible();
  await expect.poll(() => workerUrls.some(url => url.includes('json.worker.js'))).toBe(true);
  expect(workerUrls.every(url => new URL(url).origin === new URL(page.url()).origin)).toBe(true);
  expect(externalRequests).toEqual([]);

  await expect(page.getByText('A local smoke schema with Markdown.')).toBeVisible();
  await expect(page.locator('script').filter({ hasText: 'window.__smokeXss' })).toHaveCount(0);
  expect(await page.evaluate(() => Boolean((window as Window & { __smokeXss?: boolean }).__smokeXss))).toBe(false);

  await page.getByRole('link', { name: 'Address', exact: true }).first().click();
  await expect(page.getByRole('heading', { name: 'Address', exact: true })).toBeVisible();
  await expect(page.getByText('City name.')).toBeVisible();

  await page.getByRole('tab', { name: 'Example (JSON)' }).click();
  await expect(page.locator('code.language-json')).toContainText('"city"');

  await page.goto('/docs/introduction');
  await expect(page.getByRole('heading', { name: 'Introduction', exact: true })).toBeVisible();
});

test('renders the schema journey on a compact viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openFixture(page);

  await expect(page.getByText('A local smoke schema with Markdown.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Smoke Schema', exact: true })).toBeVisible();
});
