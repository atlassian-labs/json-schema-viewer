import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const fixtureUrl = '/e2e-fixtures/schema.json';
const routingMode = process.env.VIEW_PATH_ROUTING_MODE || 'fragment';

async function openFixture(page: Page) {
  await page.goto('/');
  const url = new URL(fixtureUrl, 'http://127.0.0.1:4173').href;
  await page.goto(`/view/%23?url=${encodeURIComponent(url)}`);
  await expect(page.getByRole('heading', { name: 'Smoke Schema', exact: true })).toBeVisible();
  if (routingMode === 'fragment') {
    await expect.poll(() => new URL(page.url()).hash).toContain('/view/%23');
    expect(new URL(page.url()).pathname).toBe('/');
    expect(new URL(page.url()).searchParams.get('url')).toBe(url);
  } else {
    expect(new URL(page.url()).pathname).toBe('/view/%23');
    expect(new URL(page.url()).hash).toBe('');
  }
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
  if (routingMode === 'fragment') {
    expect(new URL(page.url()).pathname).toBe('/');
    expect(new URL(page.url()).hash).toBe('#/docs/introduction');
  } else {
    expect(new URL(page.url()).pathname).toBe('/docs/introduction');
  }
});

test('rewrites URLs from the other routing mode to the build-selected format', async ({ page }) => {
  const url = new URL(fixtureUrl, 'http://127.0.0.1:4173').href;
  const pathModeUrl = `/view/%23?url=${encodeURIComponent(url)}`;
  const fragmentModeUrl = `/#/view/%23?url=${encodeURIComponent(url)}`;
  await page.goto(routingMode === 'fragment' ? pathModeUrl : fragmentModeUrl);

  await expect(page.getByRole('heading', { name: 'Smoke Schema', exact: true })).toBeVisible();
  if (routingMode === 'fragment') {
    expect(new URL(page.url()).pathname).toBe('/');
    expect(new URL(page.url()).hash).toBe('#/view/%23');
    expect(new URL(page.url()).searchParams.get('url')).toBe(url);
  } else {
    expect(new URL(page.url()).pathname).toBe('/view/%23');
    expect(new URL(page.url()).hash).toBe('');
  }
});

test('loading a schema from the start page uses the configured canonical URL', async ({ page }) => {
  const url = new URL(fixtureUrl, 'http://127.0.0.1:4173').href;
  await page.goto('/');
  await page.getByRole('textbox').fill(url);
  await page.getByRole('button', { name: 'Load Schema' }).click();
  await expect(page.getByRole('heading', { name: 'Smoke Schema', exact: true })).toBeVisible();

  const finalUrl = new URL(page.url());
  if (routingMode === 'fragment') {
    expect(finalUrl.pathname).toBe('/');
    expect(finalUrl.search).toBe('');
    expect(finalUrl.hash).toBe(`#/view/%23?schema-url=${encodeURIComponent(url)}`);
  } else {
    expect(finalUrl.pathname).toBe('/view/%23');
    expect(finalUrl.search).toBe('');
    expect(finalUrl.hash).toBe(`#schema-url=${encodeURIComponent(url)}`);
  }
});

test('renders the schema journey on a compact viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openFixture(page);

  await expect(page.getByText('A local smoke schema with Markdown.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Smoke Schema', exact: true })).toBeVisible();
});
