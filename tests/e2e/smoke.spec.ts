import { test, expect, type Page } from '@playwright/test';

async function fresh(page: Page) {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.goto('/#/');
}

test.beforeEach(async ({ page }) => { await fresh(page); });

test('1: selection shows two doll cards and opens the doll', async ({ page }) => {
  await expect(page.locator('.doll-card')).toHaveCount(2);
  await page.locator('.doll-card').first().click();
  await expect(page).toHaveURL(/#\/play\/doll-light$/);
  await expect(page.locator('.game-screen')).toBeVisible();
});

test('unknown doll id redirects to selection', async ({ page }) => {
  await page.goto('/#/play/nope');
  await expect(page.locator('.doll-card')).toHaveCount(2);
  await expect(page).toHaveURL(/#\/$/);
});

test('selection screen has no visible text', async ({ page }) => {
  await expect(page.locator('.doll-card')).toHaveCount(2);
  await expect(page.locator('main')).toHaveText('');
});

test('error screen on broken data', async ({ page }) => {
  await page.route('**/data/categories.json', (r) => r.fulfill({ body: '{', contentType: 'application/json' }));
  await page.goto('/');
  await expect(page.locator('.error-screen')).toContainText('Could not load game data');
  await expect(page.locator('.error-screen .reload')).toBeVisible();
});
