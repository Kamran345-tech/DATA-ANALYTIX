import { test, expect, Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

async function bootstrapWorkspace(page: Page, width = 1440, height = 900) {
  await page.addInitScript(() => {
    sessionStorage.setItem('acuitybi_guest_mode', 'true');
    localStorage.setItem('dataanalytix_coach_tour_completed_v1', 'true');
  });

  await page.setViewportSize({ width, height });
  await page.goto('/', { waitUntil: 'load' });
  await page.locator('#root > *').first().waitFor({ state: 'visible', timeout: 15000 });

  const cookieBtn = page.locator(
    'button:has-text("Acknowledge & Continue"), button:has-text("Accept All Analytics")'
  );
  if (await cookieBtn.first().isVisible({ timeout: 800 }).catch(() => false)) {
    await cookieBtn.first().click().catch(() => {});
  }

  const guestBtn = page.locator(
    'button:has-text("Explore as Guest"), button:has-text("EXPLORE AS GUEST"), button:has-text("Try with sample data")'
  );
  if (await guestBtn.first().isVisible({ timeout: 800 }).catch(() => false)) {
    await guestBtn.first().click().catch(() => {});
  }
}

async function assertElementIsTopmostHit(page: Page, testId: string) {
  const loc = page.getByTestId(testId).first();
  await expect(loc).toBeVisible({ timeout: 8000 });
  await page.waitForTimeout(260);

  const hitInfo = await page.evaluate((tid) => {
    const target = document.querySelector(`[data-testid="${tid}"]`);
    if (!target) {
      return { found: false, isContained: false, coveredBySticky: false, topTag: null, topClass: null, rect: null };
    }
    const r = target.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const topEl = document.elementFromPoint(cx, cy);
    const isContained = Boolean(topEl && (target === topEl || target.contains(topEl)));
    const coveredBySticky = Boolean(topEl?.closest('.vip-sticky-filter-bar'));
    return {
      found: true,
      isContained,
      coveredBySticky,
      topTag: topEl?.tagName || null,
      topClass: topEl instanceof HTMLElement ? topEl.className : null,
      rect: { left: r.left, top: r.top, width: r.width, height: r.height },
    };
  }, testId);

  expect(hitInfo.found, `${testId} must exist in DOM`).toBe(true);
  expect(
    hitInfo.coveredBySticky,
    `${testId} must NEVER be covered by .vip-sticky-filter-bar (top hit: ${hitInfo.topTag} ${hitInfo.topClass})`
  ).toBe(false);
  expect(
    hitInfo.isContained,
    `${testId} center point must hit itself (top hit: ${hitInfo.topTag} ${hitInfo.topClass}, rect=${JSON.stringify(hitInfo.rect)})`
  ).toBe(true);
}

test.describe('Step 1 Verification: Z-Index Stacking, Part 0 Chart Fixes & Unified Design System', () => {
  test('1. Sticky slicer bar NEVER covers Theme Studio, Notifications, Visual Action Menu, Show Data Modal, or View Options Drawer after scroll', async ({
    page,
  }) => {
    test.setTimeout(90000);
    const pageErrors: string[] = [];
    page.on('pageerror', (e) => pageErrors.push(e.message));

    await bootstrapWorkspace(page, 1440, 900);

    // Go to Chart Studio (which has .vip-sticky-filter-bar)
    await page.getByTestId('topbar-tab-present').click();
    await expect(page.getByTestId('chart-studio-builder-section')).toBeVisible({ timeout: 15000 });

    // Scroll down so sticky slicer bar locks below navbar
    await page.evaluate(() => {
      const scroller = document.querySelector('main') || document.documentElement;
      scroller.scrollTop = 420;
      window.scrollTo(0, 420);
    });
    await page.waitForTimeout(250);

    // 1a. Theme Studio popover: open, verify close button is topmost, click close with mouse
    await page.getByTestId('navbar-theme-studio-btn').click();
    await expect(page.getByTestId('navbar-theme-studio-popover')).toBeVisible();
    await assertElementIsTopmostHit(page, 'theme-studio-close-btn');
    await page.getByTestId('theme-studio-close-btn').click();
    await expect(page.getByTestId('navbar-theme-studio-popover')).toHaveCount(0);

    // 1b. Notifications popover: open, verify close button is topmost, click close with mouse
    await page.getByTestId('navbar-notifications-btn').click();
    await expect(page.getByTestId('navbar-notifications-popover')).toBeVisible();
    await assertElementIsTopmostHit(page, 'navbar-notifications-close-btn');
    await page.getByTestId('navbar-notifications-close-btn').click();
    await expect(page.getByTestId('navbar-notifications-popover')).toHaveCount(0);

    // 1c. Visual Action Menu -> Show Data Modal: open, verify menu & modal sit above sticky bar, close with mouse
    const actionBtn = page.getByTestId('visual-action-menu-trigger').first();
    await actionBtn.scrollIntoViewIfNeeded();
    await actionBtn.click();
    await expect(page.getByTestId('visual-action-menu')).toBeVisible();
    await assertElementIsTopmostHit(page, 'visual-action-show-data');
    await page.getByTestId('visual-action-show-data').click();
    await expect(page.getByTestId('visual-show-data-modal')).toBeVisible();
    await assertElementIsTopmostHit(page, 'visual-show-data-close');
    await page.getByTestId('visual-show-data-close').click();
    await expect(page.getByTestId('visual-show-data-modal')).toHaveCount(0);

    // 1d. Executive Dashboard View Options Drawer after scroll
    await page.getByTestId('topbar-tab-analyze').click();
    await expect(page.getByTestId('exec-view-options-trigger')).toBeVisible({ timeout: 15000 });
    await page.evaluate(() => {
      const scroller = document.querySelector('main') || document.documentElement;
      scroller.scrollTop = 360;
      window.scrollTo(0, 360);
    });
    await page.waitForTimeout(200);
    await page.getByTestId('exec-view-options-trigger').click();
    await expect(page.getByTestId('exec-view-options-popover')).toBeVisible();
    await assertElementIsTopmostHit(page, 'exec-view-options-close');
    await page.getByTestId('exec-view-options-close').click();
    await expect(page.getByTestId('exec-view-options-popover')).toHaveCount(0);

    expect(pageErrors).toEqual([]);
  });

  test('2. Part 0 chart fixes: Funnel guard & switch, Waterfall SVG bridge, Gauge inline target, Dual-axis Combo, AA Correlation Heatmap, and all Chart Studio visual pickers', async ({
    page,
  }) => {
    test.setTimeout(120000);
    const outDir = path.resolve('test-results/step1-proof');
    fs.mkdirSync(outDir, { recursive: true });

    const pageErrors: string[] = [];
    page.on('pageerror', (e) => pageErrors.push(e.message));

    await bootstrapWorkspace(page, 1440, 900);
    await page.getByTestId('topbar-tab-present').click();
    await expect(page.getByTestId('chart-studio-builder-section')).toBeVisible({ timeout: 15000 });

    // Verify Lime default accent token is active in Dark mode
    const darkAccent = await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--accent').trim().toUpperCase()
    );
    expect(darkAccent).toBe('#A3E635');

    // A. Waterfall true floating-bar SVG bridge
    await page.getByTestId('studio-pick-waterfall').click();
    await expect(page.getByTestId('waterfall-svg-bridge')).toBeVisible();
    await expect(page.getByTestId('waterfall-total-badge')).toBeVisible();
    await page.screenshot({ path: path.join(outDir, '01-waterfall-1440-dark.png') });

    // B. Funnel stage guard on non-stage column -> 1-click Switch to Horizontal Bar
    await page.getByTestId('studio-pick-funnel').click();
    await expect(page.getByTestId('funnel-stage-guard')).toBeVisible();
    await page.getByTestId('funnel-switch-to-bar-btn').click();
    await expect(page.getByTestId('chart-studio-visual-bar')).toBeVisible();

    // C. Gauge & Bullet compact layout + working inline Set target
    await page.getByTestId('studio-pick-gauge').click();
    await expect(page.getByTestId('visual-gauge')).toBeVisible();
    await expect(page.getByTestId('gauge-status-label')).toHaveText(/No target/i);
    await page.getByTestId('gauge-set-target-btn').click();
    await expect(page.getByTestId('gauge-target-input')).toBeVisible();
    await page.getByTestId('gauge-target-input').fill('500000');
    await page.getByTestId('gauge-target-save-btn').click();
    await expect(page.getByTestId('gauge-target-badge')).toBeVisible();

    // D. Dual-axis Combo chart: distinct left & right Y axes + bars + line
    await page.getByTestId('studio-pick-combo').click();
    await expect(page.getByTestId('chart-studio-visual-combo')).toBeVisible();
    expect(await page.getByTestId('combo-left-y-axis').count()).toBeGreaterThanOrEqual(3);
    expect(await page.getByTestId('combo-right-y-axis').count()).toBeGreaterThanOrEqual(3);
    expect(await page.getByTestId('combo-bar').count()).toBeGreaterThanOrEqual(1);
    await expect(page.getByTestId('combo-line')).toBeVisible();
    await page.screenshot({ path: path.join(outDir, '02-combo-1440-dark.png') });

    // E. Correlation Heatmap: diverging legend + cell element opacity === 1 (never dimmed!)
    await page.getByTestId('studio-pick-heatmap_correlation').click();
    await expect(page.getByTestId('visual-heatmap_correlation')).toBeVisible();
    await expect(page.getByTestId('correlation-legend')).toBeVisible();
    const minCellOpacity = await page.evaluate(() => {
      const cells = Array.from(document.querySelectorAll('[data-testid="correlation-cell"]'));
      return cells.reduce((min, el) => Math.min(min, Number(getComputedStyle(el).opacity)), 1);
    });
    expect(minCellOpacity).toBe(1);
    await page.screenshot({ path: path.join(outDir, '03-heatmap-1440-dark.png') });

    // F. Cycle through EVERY remaining studio visual picker button to verify zero runtime crashes
    const allPickers = page.locator('[data-testid^="studio-pick-"]');
    const pickerCount = await allPickers.count();
    expect(pickerCount).toBeGreaterThanOrEqual(30);
    for (let i = 0; i < pickerCount; i++) {
      await allPickers.nth(i).click();
    }

    // G. Light mode & 375px mobile overflow proof
    const lightBtn = page.locator('button[aria-label="Switch to Light Mode"]:visible').first();
    if (await lightBtn.isVisible().catch(() => false)) {
      await lightBtn.click();
    }
    await page.getByTestId('studio-pick-heatmap_correlation').click();
    await expect(page.getByTestId('correlation-legend')).toBeVisible();
    await page.screenshot({ path: path.join(outDir, '04-heatmap-1440-light.png') });

    await page.setViewportSize({ width: 375, height: 812 });
    const overflow375 = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2
    );
    expect(overflow375).toBe(false);
    await page.screenshot({ path: path.join(outDir, '05-studio-375-mobile.png') });

    expect(pageErrors).toEqual([]);
  });
});
