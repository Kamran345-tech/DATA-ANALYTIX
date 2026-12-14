import { describe, it, expect } from 'vitest';
import { Z_INDEX_TOKENS, DARK_TOKENS, LIGHT_TOKENS } from '../src/config/designTokens';
import {
  computeRealSparklineSeries,
  detectFunnelStageColumn,
  computeWaterfallBridge,
  recommendVisualForColumns,
} from '../src/engine/chartStudioEngine';
import {
  ACCENT_PRESETS,
  DEFAULT_THEME_STUDIO_CONFIG,
  generateThemeTokens,
  contrastRatio,
} from '../src/utils/themeStudio';

describe('Step 1 — Part 0 Fixes & Part 1 Unified Design System', () => {
  describe('1. Z-index stacking scale tokens', () => {
    it('defines a strict monotonic scale: base < sticky-bar < sidebar < drawer < popover < modal < toast < tooltip', () => {
      const z = (key: keyof typeof Z_INDEX_TOKENS) => Number(Z_INDEX_TOKENS[key]);
      expect(z('--z-base')).toBeLessThan(z('--z-sticky-bar'));
      expect(z('--z-sticky-bar')).toBeLessThan(z('--z-sidebar'));
      expect(z('--z-sidebar')).toBeLessThan(z('--z-drawer'));
      expect(z('--z-drawer')).toBeLessThan(z('--z-popover'));
      expect(z('--z-popover')).toBeLessThan(z('--z-modal'));
      expect(z('--z-modal')).toBeLessThan(z('--z-toast'));
      expect(z('--z-toast')).toBeLessThan(z('--z-tooltip'));
    });
  });

  describe('2. Real sparklines only (no fabricated [value*0.85, value] points)', () => {
    it('returns null when dataset has no date column', () => {
      const rows = [
        { region: 'North', revenue: 1200 },
        { region: 'North', revenue: 1400 },
        { region: 'North', revenue: 1600 },
      ];
      expect(computeRealSparklineSeries(rows, 'region', 'North', 'revenue')).toBeNull();
    });

    it('returns null when fewer than 3 chronological points exist for a category', () => {
      const rows = [
        { date: '2025-01-01', region: 'North', revenue: 1200 },
        { date: '2025-02-01', region: 'North', revenue: 1500 },
        { date: '2025-01-01', region: 'South', revenue: 900 },
      ];
      expect(computeRealSparklineSeries(rows, 'region', 'North', 'revenue')).toBeNull();
      expect(computeRealSparklineSeries(rows, 'region', 'South', 'revenue')).toBeNull();
    });

    it('returns chronologically sorted real aggregated values when 3+ dated periods exist', () => {
      const rows = [
        { date: '2025-03-01', region: 'North', revenue: 300 },
        { date: '2025-01-01', region: 'North', revenue: 100 },
        { date: '2025-02-01', region: 'North', revenue: 150 },
        { date: '2025-02-01', region: 'North', revenue: 50 },
        { date: '2025-04-01', region: 'North', revenue: 450 },
      ];
      expect(computeRealSparklineSeries(rows, 'region', 'North', 'revenue')).toEqual([
        100, 200, 300, 450,
      ]);
    });
  });

  describe('3. Funnel stage-column guard', () => {
    it('rejects plain non-stage category columns like region, category, or product', () => {
      const rows = [
        { region: 'North', category: 'Hardware', product: 'Router', revenue: 500 },
        { region: 'South', category: 'Software', product: 'Suite', revenue: 700 },
        { region: 'West', category: 'Services', product: 'Audit', revenue: 300 },
      ];
      expect(detectFunnelStageColumn(rows, 'region').isStageColumn).toBe(false);
      expect(detectFunnelStageColumn(rows, 'category').isStageColumn).toBe(false);
      expect(detectFunnelStageColumn(rows, 'product').isStageColumn).toBe(false);

      const rec = recommendVisualForColumns(
        [
          { name: 'region', dataType: 'string', distinctCount: 3 },
          { name: 'revenue', dataType: 'number', distinctCount: 3 },
        ],
        ['region', 'revenue']
      );
      expect(rec.visualType).not.toBe('funnel');
    });

    it('accepts genuine ordered stage columns by name or stage-like values', () => {
      const stageRows = [
        { pipeline_stage: 'Lead', deals: 500 },
        { pipeline_stage: 'Qualified', deals: 280 },
        { pipeline_stage: 'Proposal', deals: 120 },
        { pipeline_stage: 'Closed Won', deals: 55 },
      ];
      expect(detectFunnelStageColumn(stageRows, 'pipeline_stage').isStageColumn).toBe(true);

      const valueMatchedRows = [
        { bucket: 'Visitor', users: 1000 },
        { bucket: 'Signup', users: 420 },
        { bucket: 'Trial', users: 190 },
        { bucket: 'Converted', users: 72 },
      ];
      expect(detectFunnelStageColumn(valueMatchedRows, 'bucket').isStageColumn).toBe(true);
    });
  });

  describe('4. Waterfall bridge math invariant (Start + Contributions === End)', () => {
    it('maintains exact Start + Contributions === End for additive positive segments', () => {
      const bridge = computeWaterfallBridge([
        { label: 'North', value: 400 },
        { label: 'South', value: 250 },
        { label: 'East', value: 150 },
        { label: 'West', value: 200 },
      ]);
      expect(bridge.invariantHolds).toBe(true);
      expect(bridge.start + bridge.contributionsSum).toBeCloseTo(bridge.end, 6);
      expect(bridge.end).toBeCloseTo(1000, 6);
      expect(bridge.steps[bridge.steps.length - 1].kind).toBe('total');
      expect(bridge.steps[bridge.steps.length - 1].to).toBeCloseTo(1000, 6);
    });

    it('maintains exact Start + Contributions === End for signed positive/negative variances', () => {
      const bridge = computeWaterfallBridge([
        { label: 'Starting Cash', value: 1200 },
        { label: 'New Sales', value: 450 },
        { label: 'COGS', value: -300 },
        { label: 'OpEx', value: -250 },
        { label: 'Tax', value: -100 },
      ]);
      expect(bridge.invariantHolds).toBe(true);
      expect(bridge.start).toBe(0);
      expect(bridge.contributionsSum).toBe(1000);
      expect(bridge.end).toBe(1000);
      expect(bridge.start + bridge.contributionsSum).toBeCloseTo(bridge.end, 6);
    });
  });

  describe('5. Unified Design Language tokens & Theme Studio Lime default + WCAG AA', () => {
    it('defaults to Lime accent preset with near-black dark and warm-white light canvases', () => {
      expect(DEFAULT_THEME_STUDIO_CONFIG.accentPreset).toBe('lime');
      expect(DARK_TOKENS['--bg-app']).toBe('#0B0C0E');
      expect(DARK_TOKENS['--accent']).toBe('#A3E635');
      expect(LIGHT_TOKENS['--bg-app']).toBe('#F6F6F3');
      expect(LIGHT_TOKENS['--accent']).toBe('#3F6212');
    });

    it('guarantees WCAG AA >= 4.5:1 contrast for all 6 presets in both dark and light modes', () => {
      for (const preset of ACCENT_PRESETS) {
        for (const mode of ['dark', 'light'] as const) {
          const tokens = generateThemeTokens(
            { ...DEFAULT_THEME_STUDIO_CONFIG, accentPreset: preset.id, mode },
            mode
          );
          expect(
            contrastRatio(tokens.accent, tokens.bgCard),
            `${preset.id} (${mode}) accent on bgCard`
          ).toBeGreaterThanOrEqual(4.5);
          expect(
            contrastRatio(tokens.accent, tokens.bgApp),
            `${preset.id} (${mode}) accent on bgApp`
          ).toBeGreaterThanOrEqual(4.5);
          expect(
            contrastRatio(tokens.textOnAccent, tokens.accent),
            `${preset.id} (${mode}) textOnAccent on accent`
          ).toBeGreaterThanOrEqual(4.5);
        }
      }
    });
  });
});
