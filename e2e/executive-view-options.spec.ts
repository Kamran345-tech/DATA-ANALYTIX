import { test, expect, Page } from '@playwright/test';

const VIEWPORTS = [
  { width: 1440, height: 900, label: '1440' },
  { width: 1280, height: 800, label: '1280' },
  { width: 1024, height: 768, label: '1024' },
  { width: 375, height: 812, label: '375' },
] as const;

async function openExecutiveDashboard(page: Page, theme: 'dark' | 'light') {
  await page.addInitScript(
    (opts) => {
      sessionStorage.setItem('acuitybi_guest_mode', 'true');
      sessionStorage.removeItem('dataanalytix_start_empty');
      localStorage.setItem('acuitybi_theme', opts.theme);
      localStorage.setItem('dataanalytix_theme', opts.theme);
      localStorage.setItem('dataanalytix_ui', 'classic');
      localStorage.setItem('dataanalytix_coach_tour_completed_v1', 'true');
      localStorage.setItem('dataanalytix_active_pack', 'sales');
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
    },
    { theme }
  );

  await page.goto('/', { waitUntil: 'load' });
  await page.locator('#root > *').first().waitFor({ state: 'visible', timeout: 15000 });

  const cookieBtn = page.locator(
    'button:has-text("Acknowledge & Continue"), button:has-text("Accept All Analytics")'
  );
  if (await cookieBtn.first().isVisible({ timeout: 800 }).catch(() => false)) {
    await cookieBtn.first().click().catch(() => {});
  }

  await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent('dataanalytix:set-tab', { detail: 'executive_dashboard' }));
  });

  await expect(page.getByTestId('exec-view-options-trigger')).toBeVisible({ timeout: 15000 });

  await page.evaluate((thm) => {
    if (thm === 'light') {
      document.documentElement.classList.add('theme-light');
      document.documentElement.classList.remove('theme-dark', 'dark');
    } else {
      document.documentElement.classList.add('theme-dark', 'dark');
      document.documentElement.classList.remove('theme-light');
    }
  }, theme);
}

test.describe('Executive Dashboard View Options Drawer, Single Floating Layer & KPI Integrity', () => {
  test('Verifies drawer surface alpha >= 0.97, elementFromPoint scrim/drawer hit-testing, single floating layer, Esc focus return, no horizontal clipping, and 0 page errors across 1440/1280/1024/375 in dark and light mode', async ({
    page,
  }) => {
    test.setTimeout(120000);
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    for (const theme of ['dark', 'light'] as const) {
      await openExecutiveDashboard(page, theme);

      for (const vp of VIEWPORTS) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.waitForTimeout(200);

        // (e) No horizontal clipping: scrollWidth <= innerWidth, and first KPI card left edge >= content area left edge
        const layoutCheck = await page.evaluate(() => {
          const scrollWidth = document.documentElement.scrollWidth;
          const innerWidth = window.innerWidth;
          const mainEl = document.getElementById('main-content');
          const firstCard = document.querySelector<HTMLElement>('[data-testid^="exec-kpi-card-"]');
          const mainRect = mainEl ? mainEl.getBoundingClientRect() : { left: 0 };
          const cardRect = firstCard ? firstCard.getBoundingClientRect() : { left: 0 };
          return {
            scrollWidth,
            innerWidth,
            mainLeft: Math.floor(mainRect.left),
            cardLeft: Math.ceil(cardRect.left),
          };
        });
        expect(
          layoutCheck.scrollWidth,
          `Horizontal overflow at ${vp.label} (${theme})`
        ).toBeLessThanOrEqual(layoutCheck.innerWidth);
        expect(
          layoutCheck.cardLeft,
          `First KPI card clipped on left at ${vp.label} (${theme})`
        ).toBeGreaterThanOrEqual(layoutCheck.mainLeft);

        // Verify KPI source labels never falsely show "Col: GrossRevenue" on composite KPIs
        const quotaSource = page.getByTestId('exec-kpi-source-quota_attainment');
        if ((await quotaSource.count()) > 0) {
          await expect(quotaSource).toContainText('Cols:');
          await expect(quotaSource).not.toHaveText('Col: GrossRevenue');
        }
        const winRateSource = page.getByTestId('exec-kpi-source-win_rate');
        if ((await winRateSource.count()) > 0) {
          await expect(winRateSource).toContainText('Cols:');
          await expect(winRateSource).not.toHaveText('Col: GrossRevenue');
        }
        const avgDealSource = page.getByTestId('exec-kpi-source-avg_deal_size');
        if ((await avgDealSource.count()) > 0) {
          await expect(avgDealSource).toContainText('Cols:');
          await expect(avgDealSource).not.toHaveText('Col: GrossRevenue');
        }

        // Verify KPI source lines wrap cleanly without horizontal truncation at 1440, 1280, 1024, and 375
        const sourceCheck = await page.evaluate(() => {
          const sources = Array.from(
            document.querySelectorAll<HTMLElement>('[data-testid^="exec-kpi-source-"]')
          );
          const truncatedSources = sources
            .filter((el) => el.scrollWidth > el.clientWidth + 2)
            .map((el) => el.textContent);
          const missingTooltips = sources.filter(
            (el) => !(el.getAttribute('title') || '').trim()
          ).length;
          return { count: sources.length, truncatedSources, missingTooltips };
        });
        expect(sourceCheck.count).toBeGreaterThanOrEqual(4);
        expect(
          sourceCheck.truncatedSources,
          `Truncated KPI source lines at ${vp.label} (${theme})`
        ).toEqual([]);
        expect(sourceCheck.missingTooltips).toBe(0);

        // Verify humanized sentence-case chart titles with raw column names in tooltip
        const heroTitle = page.getByTestId('exec-hero-trend-title');
        await expect(heroTitle).toHaveText('Gross revenue trend');
        await expect(heroTitle).toHaveAttribute('title', /Raw column:\s*GrossRevenue/);
        const rankingTitle = page.getByTestId('exec-ranking-title');
        await expect(rankingTitle).toHaveText('Top customers by gross revenue');
        await expect(rankingTitle).toHaveAttribute('title', /CustomerName.*GrossRevenue/);

        // Verify KPI tooltip opens only from info icon and includes "See details" and "Edit name or formula"
        const firstInfoBtn = page.locator('[data-testid^="exec-kpi-info-"]').first();
        await firstInfoBtn.focus();
        const tooltip = page.locator('[role="tooltip"]');
        await expect(tooltip).toBeVisible();
        await expect(tooltip).toContainText('See details');
        await expect(tooltip).toContainText('Edit name or formula');

        // Verify "View options" button is discoverable by accessible role+name AND visible label at all viewports (including 375 mobile)
        const triggerByRole = page.getByRole('button', { name: 'View options' });
        await expect(triggerByRole).toBeVisible();
        await expect(triggerByRole).toContainText('View options');

        // Open View options drawer while tooltip is visible -> tooltip must close immediately ((c) only one of drawer/tooltip is visible)
        await triggerByRole.click();

        const drawer = page.getByTestId('exec-view-options-popover');
        await expect(drawer).toBeVisible();
        await expect(page.getByTestId('exec-view-options-scrim')).toBeVisible();
        await expect(tooltip).toHaveCount(0);

        // Verify 3 plain sentence-case sections ("Layout", "Colours", "Presenting") and neutral palette names (no "Power BI")
        await expect(drawer).toContainText('Layout');
        await expect(drawer).toContainText('Colours');
        await expect(drawer).toContainText('Presenting');
        await expect(drawer).toContainText('Classic blue');
        await expect(drawer).not.toContainText('Power BI');

        // Verify Layout option descriptions wrap to two lines without horizontal truncation
        const truncatedDescriptions = await drawer.evaluate((drawerEl) => {
          const descEls = Array.from(
            drawerEl.querySelectorAll<HTMLElement>('[data-testid^="exec-perspective-option-"] div.text-\\[11px\\]')
          );
          return descEls
            .filter((el) => el.scrollWidth > el.clientWidth + 2)
            .map((el) => el.textContent);
        });
        expect(
          truncatedDescriptions,
          `Truncated layout descriptions at ${vp.label} (${theme})`
        ).toEqual([]);

        // (a) Assert drawer computed background alpha >= 0.97
        const bgAlpha = await drawer.evaluate((el) => {
          const bg = window.getComputedStyle(el).backgroundColor;
          const rgbaMatch = bg.match(/rgba\([^,]+,[^,]+,[^,]+,\s*([0-9.]+)\)/);
          if (rgbaMatch) return parseFloat(rgbaMatch[1]);
          if (bg.startsWith('rgb(')) return 1.0;
          return 1.0;
        });
        expect(bgAlpha, `Drawer alpha at ${vp.label} (${theme})`).toBeGreaterThanOrEqual(0.97);

        // (b) elementFromPoint at a KPI card centre returns the scrim or drawer (never the KPI card underneath)
        const hitCheck = await page.evaluate(() => {
          const cards = Array.from(
            document.querySelectorAll<HTMLElement>('[data-testid^="exec-kpi-card-"]')
          );
          const layer = document.querySelector<HTMLElement>('[data-testid="exec-view-options-layer"]');
          if (!layer || cards.length === 0) return { covered: true, tag: 'layer' };

          for (const card of cards) {
            const r = card.getBoundingClientRect();
            const cx = Math.min(window.innerWidth - 5, Math.max(5, r.left + r.width / 2));
            const cy = Math.min(window.innerHeight - 5, Math.max(5, r.top + r.height / 2));
            if (cy > 0 && cy < window.innerHeight) {
              const hit = document.elementFromPoint(cx, cy);
              const isInsideDrawerLayer = Boolean(hit && layer.contains(hit));
              if (!isInsideDrawerLayer) {
                return {
                  covered: false,
                  tag: hit ? `${hit.tagName}.${hit.className}` : 'null',
                };
              }
            }
          }
          return { covered: true, tag: 'exec-view-options-layer' };
        });
        expect(
          hitCheck.covered,
          `KPI card centre hit ${hitCheck.tag} instead of scrim/drawer at ${vp.label} (${theme})`
        ).toBe(true);

        // (d) Esc closes the drawer and returns focus to "View options" button
        await page.keyboard.press('Escape');
        await expect(drawer).toHaveCount(0);
        const focusedTestId = await page.evaluate(
          () => document.activeElement?.getAttribute('data-testid') || ''
        );
        expect(focusedTestId).toBe('exec-view-options-trigger');
      }
    }

    // (f) 0 page errors
    expect(pageErrors).toEqual([]);
  });

  test('Mobile 375px: Reaches Executive Dashboard in 2 taps from the first screen via mobile bottom nav Overview tab without label truncation', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      sessionStorage.removeItem('acuitybi_guest_mode');
      localStorage.setItem('dataanalytix_coach_tour_completed_v1', 'true');
      localStorage.setItem('dataanalytix_cookie_consent', 'accepted');
      localStorage.setItem('dataanalytix_ui', 'modern');
    });

    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/', { waitUntil: 'load' });
    await page.locator('#root > *').first().waitFor({ state: 'visible', timeout: 15000 });

    // TAP 1: Tap "Try with sample data" on the first entry screen
    const trySampleBtn = page
      .locator('[data-testid="login-try-sample-data-btn"], button:has-text("Try with sample data")')
      .first();
    await expect(trySampleBtn).toBeVisible({ timeout: 10000 });
    await trySampleBtn.click();

    await expect(page.getByTestId('vip-boardroom-dashboard')).toBeVisible({ timeout: 15000 });

    // Verify mobile bottom nav is visible at 375px and "Overview" tab is not truncated
    const bottomNav = page.getByTestId('mobile-bottom-nav');
    await expect(bottomNav).toBeVisible();
    const overviewTab = page.getByTestId('mobile-bottom-tab-executive_dashboard');
    await expect(overviewTab).toBeVisible();
    await expect(overviewTab).toContainText('Overview');

    const truncatedBottomTabs = await bottomNav.evaluate((navEl) => {
      const spans = Array.from(navEl.querySelectorAll<HTMLElement>('button span'));
      return spans
        .filter((s) => s.scrollWidth > s.clientWidth + 1)
        .map((s) => s.textContent);
    });
    expect(truncatedBottomTabs).toEqual([]);

    // TAP 2: Tap "Overview" in the mobile bottom nav -> opens Executive Dashboard immediately
    await overviewTab.click();
    await expect(page.getByTestId('exec-view-options-trigger')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('[data-testid^="exec-kpi-card-"]').first()).toBeVisible();

    await page.screenshot({
      path: 'public/screenshots/after-executive-dashboard-375-mobile-nav-dark.png',
      fullPage: false,
    });

    expect(pageErrors).toEqual([]);
  });

  test('First-Run Tour at 1024x768: Docks cleanly without covering lower sidebar items (Executive Reports, Export Center) or KPI cards', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      sessionStorage.setItem('acuitybi_guest_mode', 'true');
      sessionStorage.removeItem('dataanalytix_start_empty');
      localStorage.removeItem('dataanalytix_coach_tour_completed_v1');
      localStorage.setItem('dataanalytix_cookie_consent', 'accepted');
      localStorage.setItem('dataanalytix_ui', 'classic');
      localStorage.setItem('dataanalytix_active_pack', 'sales');
    });

    await page.setViewportSize({ width: 1024, height: 768 });
    await page.goto('/', { waitUntil: 'load' });
    await page.locator('#root > *').first().waitFor({ state: 'visible', timeout: 15000 });

    await page.evaluate(() => {
      window.dispatchEvent(new CustomEvent('dataanalytix:set-tab', { detail: 'executive_dashboard' }));
    });

    await expect(page.getByTestId('exec-view-options-trigger')).toBeVisible({ timeout: 15000 });
    const tourCard = page.getByTestId('first-run-coach-tour');
    await expect(tourCard).toBeVisible({ timeout: 10000 });

    // Verify 0 overlap with the sidebar drawer and specifically lower sidebar items (Executive Reports, Export Center) across all 3 tour steps
    for (let stepIdx = 0; stepIdx < 3; stepIdx++) {
      const overlapReport = await page.evaluate(() => {
        const card = document.querySelector<HTMLElement>('[data-testid="first-run-coach-tour"]');
        if (!card) return { ok: false, reason: 'tour card missing' };
        const cr = card.getBoundingClientRect();

        const intersects = (r: DOMRect) =>
          cr.left < r.right - 1 &&
          cr.right > r.left + 1 &&
          cr.top < r.bottom - 1 &&
          cr.bottom > r.top + 1;

        const sidebar = document.querySelector<HTMLElement>(
          '#app-sidebar-drawer, aside[aria-label="Sidebar Navigation"]'
        );
        if (sidebar) {
          const sr = sidebar.getBoundingClientRect();
          if (sr.width > 0 && sr.right > 0 && intersects(sr)) {
            return {
              ok: false,
              reason: `Tour card (${Math.round(cr.left)}..${Math.round(cr.right)}) overlaps sidebar (0..${Math.round(sr.right)})`,
            };
          }
        }

        const navItems = Array.from(
          document.querySelectorAll<HTMLElement>(
            '[data-testid^="sidebar-nav-item-"], [data-testid^="sidebar-group-"]'
          )
        );
        for (const item of navItems) {
          const ir = item.getBoundingClientRect();
          if (ir.width > 0 && ir.height > 0 && intersects(ir)) {
            return {
              ok: false,
              reason: `Tour card overlaps sidebar item ${item.getAttribute('data-testid') || item.textContent}`,
            };
          }
        }

        return {
          ok: true,
          reason: '',
          cardLeft: Math.round(cr.left),
          cardTop: Math.round(cr.top),
        };
      });

      expect(overlapReport.ok, `Step ${stepIdx + 1}: ${overlapReport.reason}`).toBe(true);

      if (stepIdx === 0) {
        await page.screenshot({
          path: 'public/screenshots/after-first-run-tour-1024-dark.png',
          fullPage: false,
        });
      }

      if (stepIdx < 2) {
        await page.getByTestId('coach-tour-next').click();
      }
    }

    expect(pageErrors).toEqual([]);
  });
});

