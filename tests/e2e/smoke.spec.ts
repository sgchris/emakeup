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

async function openDoll(page: Page, id = 'doll-light') {
  await page.locator(`.doll-card[data-doll-id="${id}"]`).click();
  await expect(page.locator('.doll')).toBeVisible();
  await expect(page.locator('.doll:not(.loading)')).toHaveCount(1);
}
const layerItems = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLImageElement>('img.layer')]
      .sort((a, b) => Number(a.style.zIndex) - Number(b.style.zIndex))
      .map((i) => i.dataset.item));

test('doll renders default look in layer order', async ({ page }) => {
  await openDoll(page);
  await expect(page.locator('img.layer')).toHaveCount(4);
  expect(await layerItems(page)).toEqual(['hair-long-straight', 'body', 'underwear', 'hair-long-straight']);
});

test('missing layer image is removed silently', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/hair-long-straight-front.svg', (r) => r.fulfill({ status: 404 }));
  await openDoll(page);
  await expect(page.locator('img.layer')).toHaveCount(3);
  expect(errors).toEqual([]);
});
