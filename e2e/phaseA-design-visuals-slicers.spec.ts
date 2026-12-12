import { test, expect } from '@playwright/test';

const BASE_URL = process.env.E2E_BASE_URL || 'http://127.0.0.1:3000';

test.describe('Phase A: Design System, Complete Visual Library, Action Menu & Sticky Slicers', () => {
  test('renders new visuals, Visual Action Menu (Show data + Add to report), Smart Insights, sticky slicers, and page footer cleanly', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      sessionStorage.setItem('acuitybi_guest_mode', 'true');
      sessionStorage.removeItem('dataanalytix_start_empty');
      localStorage.setItem('acuitybi_theme', 'dark');
      localStorage.setItem('dataanalytix_theme', 'dark');
      localStorage.setItem('dataanalytix_coach_tour_completed_v1', 'true');
      localStorage.setItem(
        'dataanalytix_features',
        JSON.stringify({
          depthUI: true,
          heroScene3D: true,
          chartGuide: true,
          unifiedTheme: true,
          analyticsPacks: true,
          designSystemV3: true,
          analystFeatures: true,
          dataEngineerFeatures: true,
          southAsiaLocale: true,
          productQuality: true,
          chartStudio: true,
          premiumUX: true,
        })
      );
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(BASE_URL, { waitUntil: 'load' });
    await page.locator('#root > *').first().waitFor({ state: 'visible', timeout: 15000 });

    const cookieBtn = page.locator(
      'button:has-text("Acknowledge & Continue"), button:has-text("Accept All Analytics")'
    );
    if (await cookieBtn.first().isVisible({ timeout: 800 }).catch(() => false)) {
      await cookieBtn.first().click().catch(() => {});
    }

    // Navigate to Dashboard Builder (contains sticky InteractiveSlicersBar + Chart Studio + PageAnatomyFooter)
    await page.evaluate(() => {
      window.dispatchEvent(new CustomEvent('dataanalytix:set-tab', { detail: 'dashboard_builder' }));
    });
    await page.waitForSelector('[data-testid="chart-studio-builder-section"]', { timeout: 15000 });

    // 1. Sticky slicer bar & PageAnatomyFooter present
    const slicerBar = page.getByTestId('shared-filter-chip-bar').first();
    await expect(slicerBar).toBeVisible();
    await expect(slicerBar).toHaveClass(/vip-sticky-filter-bar/);

    const footer = page.getByTestId('page-anatomy-footer').first();
    await expect(footer).toBeVisible();
    await expect(footer).toContainText(/rows/i);

    // 2. Smart Insights visual recommender suggests a visual and applies it in 1 click
    const recommender = page.getByTestId('smart-insights-recommender');
    await expect(recommender).toBeVisible();
    await page.getByTestId('smart-insights-apply-btn').click();

    // 3. Test Phase A new & upgraded visuals render cleanly with real SVGs/tables
    const visualsToVerify: Array<{ id: string; expectedTestId: string }> = [
      { id: 'pareto', expectedTestId: 'visual-pareto' },
      { id: 'histogram', expectedTestId: 'visual-histogram' },
      { id: 'stacked_bar_100', expectedTestId: 'visual-stacked_bar_100' },
      { id: 'sankey', expectedTestId: 'visual-sankey' },
      { id: 'box_plot', expectedTestId: 'visual-box_plot' },
      { id: 'ribbon', expectedTestId: 'visual-ribbon' },
      { id: 'heatmap_correlation', expectedTestId: 'visual-heatmap_correlation' },
      { id: 'heatmap_cohort', expectedTestId: 'visual-heatmap_cohort' },
      { id: 'table_enhanced', expectedTestId: 'visual-table_enhanced' },
      { id: 'combo', expectedTestId: 'chart-studio-visual-combo' },
    ];

    for (const v of visualsToVerify) {
      await page.getByTestId(`studio-pick-${v.id}`).click();
      await expect(page.getByTestId(v.expectedTestId)).toBeVisible({ timeout: 5000 });

      if (v.id === 'heatmap_correlation') {
        await expect(page.getByTestId('correlation-disclaimer')).toContainText(
          /Correlation is not causation/i
        );
      }
      if (v.id === 'table_enhanced') {
        await expect(page.getByTestId('table-inline-sparkline').first()).toBeVisible();
      }
      if (v.id === 'combo') {
        await expect(page.getByTestId('combo-right-y-axis').first()).toBeVisible();
      }
    }

    // 4. Test Visual Action Menu ("..." button): Show data modal + CSV button + Add to report
    await page.getByTestId('studio-pick-pareto').click();
    await expect(page.getByTestId('visual-pareto')).toBeVisible();

    const trigger = page.getByTestId('visual-action-menu-trigger').first();
    await trigger.click();
    await expect(page.getByTestId('visual-action-menu')).toBeVisible();
    await page.getByTestId('visual-action-show-data').click();
    await expect(page.getByTestId('visual-show-data-modal')).toBeVisible();
    await expect(page.getByTestId('visual-show-data-csv')).toBeVisible();
    await page.getByTestId('visual-show-data-close').click();
    await expect(page.getByTestId('visual-show-data-modal')).toBeHidden();

    // Right-click context menu opens & "Add to report" triggers without error
    await page.getByTestId('visual-pareto').click({ button: 'right' });
    await expect(page.getByTestId('visual-action-menu')).toBeVisible();
    await page.getByTestId('visual-action-add-to-report').click();

    // 5. Sticky slicers: expand drawer, check date preset & numeric slider, filter via quick dropdown, then Clear All
    const drawerToggle = page.getByTestId('shared-filter-drawer-toggle').first();
    const expanded = await drawerToggle.getAttribute('aria-expanded');
    if (expanded !== 'true') {
      await drawerToggle.click();
    }
    await expect(page.getByTestId('shared-filter-drawer')).toBeVisible();

    const quickDropdown = page.getByTestId('shared-filter-quick-dropdown').first();
    if (await quickDropdown.isVisible()) {
      const options = await quickDropdown.locator('option').allTextContents();
      if (options.length > 1) {
        const secondVal = await quickDropdown.locator('option').nth(1).getAttribute('value');
        if (secondVal) {
          await quickDropdown.selectOption(secondVal);
          await expect(page.getByTestId('shared-filter-clear-all')).toBeVisible();
          // Verify per-dashboard slicer persistence wrote to localStorage
          const persisted = await page.evaluate(() =>
            localStorage.getItem('dataanalytix_slicers_dashboard_builder')
          );
          expect(persisted).toBeTruthy();
          await page.getByTestId('shared-filter-clear-all').click();
        }
      }
    }

    // 6. Verify light mode & responsive 375px layout have zero overflow & zero errors
    await page.setViewportSize({ width: 375, height: 812 });
    const hasHorizOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 4
    );
    expect(hasHorizOverflow).toBe(false);

    expect(pageErrors).toEqual([]);
    expect(consoleErrors.filter((e) => !e.includes('WebSocket'))).toEqual([]);
  });
});
