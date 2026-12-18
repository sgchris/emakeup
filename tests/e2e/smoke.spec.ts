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

const tab = (page: Page, slot: string) => page.locator(`.tab[data-slot="${slot}"]`);
const openWin = (page: Page) => page.locator('.window.open');
const DEFAULT_LOOK = ['hair-long-straight', 'body', 'underwear', 'hair-long-straight'];

test('2: ten tabs, five on each side', async ({ page }) => {
  await openDoll(page);
  await expect(page.locator('.tab-column.left .tab')).toHaveCount(5);
  await expect(page.locator('.tab-column.right .tab')).toHaveCount(5);
  for (const t of await page.locator('.tab').all()) await expect(t).toBeVisible();
});

test('3: hair window applies a new hair and it persists across reload', async ({ page }) => {
  await openDoll(page);
  await tab(page, 'hair').click();
  await expect(page.locator('.window[data-slot="hair"].open')).toBeVisible();
  const before = await page.locator('img.layer[data-item^="hair-"]').first().getAttribute('src');
  await openWin(page).locator('.arrow.next').click();
  await expect(openWin(page).locator('.apply')).not.toHaveClass(/done/);
  await openWin(page).locator('.apply').click();
  await expect(openWin(page).locator('.apply')).toHaveClass(/done/);
  await expect(page.locator('img.layer[data-item="hair-ponytail"]')).toHaveCount(2);
  const after = await page.locator('img.layer[data-item^="hair-"]').first().getAttribute('src');
  expect(after).not.toBe(before);
  await page.reload();
  await page.goto('/#/'); // a reload keeps the route; go back to the selection screen like a returning child would
  await page.locator('.doll-card').first().click();
  await expect(page.locator('img.layer[data-item="hair-ponytail"]')).toHaveCount(2);
});

test('browsing with arrows never changes the doll', async ({ page }) => {
  await openDoll(page);
  await tab(page, 'dress').click();
  await openWin(page).locator('.arrow.next').click();
  await openWin(page).locator('.arrow.next').click();
  expect(await layerItems(page)).toEqual(DEFAULT_LOOK);
});

test('4: a top takes off the dress', async ({ page }) => {
  await openDoll(page);
  await tab(page, 'dress').click();
  await openWin(page).locator('.arrow.next').click();
  await openWin(page).locator('.apply').click();
  await expect(page.locator('img.layer[data-item^="dress-"]')).toHaveCount(1);
  await tab(page, 'top').click();
  await openWin(page).locator('.arrow.next').click();
  await openWin(page).locator('.apply').click();
  await expect(page.locator('img.layer[data-item^="dress-"]')).toHaveCount(0);
  await expect(page.locator('img.layer[data-item^="top-"]')).toHaveCount(1);
});

test('5: lipstick can be removed with NONE; hair has no NONE', async ({ page }) => {
  await openDoll(page);
  await tab(page, 'lipstick').click();
  await openWin(page).locator('.arrow.next').click();
  await openWin(page).locator('.apply').click();
  await expect(page.locator('img.layer[data-item="lipstick-red"]')).toHaveCount(1);
  await openWin(page).locator('.arrow.prev').click();
  await expect(openWin(page).locator('.preview .none-entry')).toBeVisible();
  await openWin(page).locator('.apply').click();
  await expect(page.locator('img.layer[data-item^="lipstick-"]')).toHaveCount(0);
  await tab(page, 'hair').click();
  await expect(page.locator('.window[data-slot="hair"].open')).toBeVisible();
  for (let i = 0; i < 6; i++) {
    await expect(page.locator('.window[data-slot="hair"] .none-entry')).toHaveCount(0);
    await page.locator('.window[data-slot="hair"] .arrow.next').click();
  }
});

test('6: only one window is open at a time', async ({ page }) => {
  await openDoll(page);
  await tab(page, 'hair').click();
  await tab(page, 'lipstick').click();
  await expect(openWin(page)).toHaveCount(1);
  await expect(openWin(page)).toHaveAttribute('data-slot', 'lipstick');
});

test('rapid tab taps converge on the last tab', async ({ page }) => {
  await openDoll(page);
  for (const s of ['hair', 'eyeshadow', 'hair', 'nails']) await tab(page, s).click({ delay: 0, noWaitAfter: true });
  await page.waitForTimeout(450);
  await expect(openWin(page)).toHaveCount(1);
  await expect(openWin(page)).toHaveAttribute('data-slot', 'nails');
  await expect(page.locator('.tab.active')).toHaveCount(1);
  await expect(page.locator('.tab.active')).toHaveAttribute('data-slot', 'nails');
});

test('tapping the active tab or the doll closes the window', async ({ page }) => {
  await openDoll(page);
  await tab(page, 'hair').click();
  await expect(openWin(page)).toHaveCount(1);
  await tab(page, 'hair').click();
  await expect(openWin(page)).toHaveCount(0);
  await tab(page, 'top').click();
  await expect(openWin(page)).toHaveCount(1);
  await page.locator('.doll').click();
  await expect(openWin(page)).toHaveCount(0);
  await expect(page.locator('.tab.active')).toHaveCount(0);
});

test('7: holding reset 2.1 s restores the default look', async ({ page }) => {
  await openDoll(page);
  await tab(page, 'dress').click();
  await openWin(page).locator('.arrow.next').click();
  await openWin(page).locator('.apply').click();
  await expect(page.locator('img.layer[data-item^="dress-"]')).toHaveCount(1);
  await page.locator('.hold').hover();
  await page.mouse.down();
  await page.waitForTimeout(2100);
  await page.mouse.up();
  await expect(page.locator('img.layer')).toHaveCount(4);
  expect(await layerItems(page)).toEqual(DEFAULT_LOOK);
  await expect(openWin(page)).toHaveCount(0);
});

test('releasing reset before 2 s keeps the look', async ({ page }) => {
  await openDoll(page);
  await tab(page, 'dress').click();
  await openWin(page).locator('.arrow.next').click();
  await openWin(page).locator('.apply').click();
  await page.locator('.hold').hover();
  await page.mouse.down();
  await page.waitForTimeout(1000);
  await page.mouse.up();
  await page.waitForTimeout(1300);
  await expect(page.locator('img.layer[data-item^="dress-"]')).toHaveCount(1);
});

test('8: home returns to selection; small viewport scrolls', async ({ page }) => {
  await openDoll(page);
  await page.locator('.btn-home').click();
  await expect(page.locator('.doll-card')).toHaveCount(2);
  await page.setViewportSize({ width: 800, height: 600 });
  const scrolls = await page.evaluate(() => {
    const el = document.scrollingElement!;
    return el.scrollWidth > innerWidth && el.scrollHeight > innerHeight;
  });
  expect(scrolls).toBe(true);
});

async function playSession(page: Page) {
  await page.locator('.doll-card').first().click();
  await expect(page.locator('.doll:not(.loading)')).toHaveCount(1);
  for (const s of ['hair', 'top', 'earrings']) {
    await tab(page, s).click();
    await openWin(page).locator('.arrow.next').click();
    await openWin(page).locator('.apply').click();
  }
  await page.locator('.hold').hover();
  await page.mouse.down();
  await page.waitForTimeout(2100);
  await page.mouse.up();
  await page.locator('.btn-home').click();
  await expect(page.locator('.doll-card')).toHaveCount(2);
}

test('9: no requests to other origins', async ({ page }) => {
  const urls: string[] = [];
  page.on('request', (r) => urls.push(r.url()));
  await fresh(page);
  await playSession(page);
  expect(urls.length).toBeGreaterThan(10);
  for (const u of urls) expect(u.startsWith('http://localhost:4173/') || u.startsWith('data:'), u).toBe(true);
});

test('normal session logs no console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await fresh(page);
  await playSession(page);
  await page.waitForTimeout(500);
  expect(errors).toEqual([]);
});

test('child safety: no links, context menu prevented, images not draggable', async ({ page }) => {
  expect(await page.locator('a').count()).toBe(0);
  await page.locator('.doll-card').first().click();
  await expect(page.locator('.doll:not(.loading)')).toHaveCount(1);
  expect(await page.locator('a').count()).toBe(0);
  await tab(page, 'hair').click();
  const notPrevented = await page.evaluate(() => document.querySelector('.doll')!.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })));
  expect(notPrevented).toBe(false);
  const draggable = await page.evaluate(() => [...document.querySelectorAll('img')].every((i) => i.getAttribute('draggable') === 'false'));
  expect(draggable).toBe(true);
});

test('interactive controls are at least 56x56', async ({ page }) => {
  const size = async (sel: string) => {
    for (const el of await page.locator(sel).all()) {
      const box = (await el.boundingBox())!;
      expect(box.width, sel).toBeGreaterThanOrEqual(56);
      expect(box.height, sel).toBeGreaterThanOrEqual(56);
    }
  };
  await size('.doll-card');
  await page.locator('.doll-card').first().click();
  await expect(page.locator('.doll:not(.loading)')).toHaveCount(1);
  await tab(page, 'hair').click();
  await expect(page.locator('.window.open')).toBeVisible();
  await page.waitForTimeout(400);
  for (const sel of ['.tab', '.btn-home', '.btn-reset', '.window.open .arrow', '.window.open .apply']) await size(sel);
});

test('both dolls load with 54 items each', async ({ page }) => {
  for (const id of ['doll-light', 'doll-tan']) {
    await page.goto('/#/');
    await page.locator(`.doll-card[data-doll-id="${id}"]`).click();
    await expect(page.locator('.doll:not(.loading)')).toHaveCount(1);
    let total = 0;
    for (const t of await page.locator('.tab').all()) {
      const slot = (await t.getAttribute('data-slot'))!;
      total += await page.locator(`.window[data-slot="${slot}"] .dot`).count();
      total -= await page.evaluate((s) => {
        // the NONE entry is a dot but not an item: it exists for every optional category
        const w = document.querySelector(`.window[data-slot="${s}"]`)!;
        return w.dataset.slot === 'hair' ? 0 : 1;
      }, slot);
    }
    expect(total, id).toBe(54);
  }
});
