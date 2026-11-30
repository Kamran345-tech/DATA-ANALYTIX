import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const OUT_DIR = path.resolve(process.cwd(), 'public/screenshots/view-options-polish');
const fallbackExecutable = '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell';
const executablePath =
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ||
  (fs.existsSync(fallbackExecutable) ? fallbackExecutable : undefined);

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const browser = await chromium.launch({
    headless: true,
    ...(executablePath ? { executablePath } : {}),
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  const viewports = [
    { width: 1440, height: 900, label: '1440' },
    { width: 1280, height: 900, label: '1280' },
    { width: 1024, height: 768, label: '1024' },
    { width: 375, height: 812, label: '375' },
  ] as const;

  for (const theme of ['dark', 'light'] as const) {
    for (const vp of viewports) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
      });
      const page = await context.newPage();

      await page.addInitScript(
        (opts) => {
          sessionStorage.setItem('acuitybi_guest_mode', 'true');
          sessionStorage.removeItem('dataanalytix_start_empty');
          localStorage.setItem('acuitybi_theme', opts.theme);
          localStorage.setItem('dataanalytix_theme', opts.theme);
          localStorage.setItem('dataanalytix_ui', 'classic');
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
        },
        { theme }
      );

      await page.goto('http://127.0.0.1:3000/', { waitUntil: 'load' });
      await page.locator('#root > *').first().waitFor({ state: 'visible', timeout: 15000 });

      const cookieBtn = page.locator(
        'button:has-text("Acknowledge & Continue"), button:has-text("Accept All Analytics")'
      );
      if (await cookieBtn.first().isVisible({ timeout: 800 }).catch(() => false)) {
        await cookieBtn.first().click().catch(() => {});
      }

      // Ensure we are on Executive Dashboard
      await page.evaluate(() => {
        window.dispatchEvent(new CustomEvent('dataanalytix:set-tab', { detail: 'executive_dashboard' }));
      });
      await page.locator('[data-testid^="exec-kpi-card-"]').first().waitFor({ state: 'visible', timeout: 15000 });
      await page.waitForTimeout(300);

      // 1. Focus/hover first KPI info icon to show tooltip beside KPI card
      const firstInfoBtn = page.locator('[data-testid^="exec-kpi-info-"]').first();
      await firstInfoBtn.hover();
      await page.waitForTimeout(280);
      await page.screenshot({
        path: path.join(OUT_DIR, `after-kpi-tooltip-${vp.label}-${theme}.png`),
        fullPage: false,
      });

      // 2. Open View options drawer
      const viewTrigger = page.getByTestId('exec-view-options-trigger');
      await viewTrigger.click();
      await page.waitForTimeout(280);
      await page.screenshot({
        path: path.join(OUT_DIR, `after-view-options-${vp.label}-${theme}.png`),
        fullPage: false,
      });

      await context.close();
      console.log(`Captured AFTER screenshots for ${vp.label} ${theme}`);
    }
  }

  await browser.close();
  console.log('Captured AFTER screenshots to', OUT_DIR);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
