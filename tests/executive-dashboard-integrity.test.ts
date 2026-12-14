import { describe, it, expect } from 'vitest';
import {
  evaluateKpiDelta,
  resolveKpiSourceDisplay,
  computeKpiPeriodSeries,
  computeKpis,
  mapRoles,
} from '../src/analytics/engine';
import { ALL_ANALYTICS_PACKS, getPackById } from '../src/analytics/packs/registry';
import { Z_INDEX_TOKENS, DASHBOARD_THEME_PALETTES } from '../src/config/designTokens';

describe('Executive Dashboard KPI Card Integrity & View Options Tokens', () => {
  it('defines a single unified z-index scale in designTokens', () => {
    expect(Z_INDEX_TOKENS['--z-base']).toBe(0);
    expect(Z_INDEX_TOKENS['--z-page']).toBe(0);
    expect(Z_INDEX_TOKENS['--z-sticky-bar']).toBe(10);
    expect(Z_INDEX_TOKENS['--z-sticky']).toBe(10);
    expect(Z_INDEX_TOKENS['--z-sidebar']).toBe(20);
    expect(Z_INDEX_TOKENS['--z-drawer']).toBe(30);
    expect(Z_INDEX_TOKENS['--z-popover']).toBe(40);
    expect(Z_INDEX_TOKENS['--z-dropdown']).toBe(40);
    expect(Z_INDEX_TOKENS['--z-modal']).toBe(50);
    expect(Z_INDEX_TOKENS['--z-toast']).toBe(60);
    expect(Z_INDEX_TOKENS['--z-tooltip']).toBe(70);
  });

  it('uses neutral palette names with no third-party brand names', () => {
    expect(DASHBOARD_THEME_PALETTES.cyber_emerald.name).toBe('Azure');
    expect(DASHBOARD_THEME_PALETTES.wall_street.name).toBe('Wall Street');
    expect(DASHBOARD_THEME_PALETTES.power_bi.name).toBe('Classic blue');
    expect(DASHBOARD_THEME_PALETTES.sunset_royal.name).toBe('Royal');
    expect(DASHBOARD_THEME_PALETTES.nordic_light.name).toBe('Frost');

    for (const p of Object.values(DASHBOARD_THEME_PALETTES)) {
      expect(p.name.toLowerCase()).not.toContain('power bi');
    }
  });

  it('resolves exact formula input columns for every KPI in the Sales pack (never showing only GrossRevenue for composite KPIs)', () => {
    const salesPack = getPackById('sales');
    const rows = salesPack.sampleDataset.rows;
    const roleMap = mapRoles(rows, salesPack);
    const computedKpis = computeKpis(salesPack, rows, roleMap);

    for (const kpi of computedKpis) {
      const res = resolveKpiSourceDisplay(kpi, roleMap);
      const expectedColumns = Array.from(
        new Set(kpi.requiredRoles.map((role) => roleMap[role] || role))
      );

      expect(res.sourceColumns).toEqual(expectedColumns);
      expect(kpi.sourceColumns).toEqual(expectedColumns);

      if (expectedColumns.length > 1) {
        expect(res.isComposite).toBe(true);
        expect(res.cardSourceText).toBe(`Cols: ${expectedColumns.join(', ')}`);
        // Composite KPIs must never show a single "Col: GrossRevenue" label
        expect(res.cardSourceText).not.toBe('Col: GrossRevenue');
      } else if (expectedColumns.length === 1) {
        expect(res.isComposite).toBe(false);
        expect(res.cardSourceText).toBe(`Col: ${expectedColumns[0]}`);
      }
    }

    // Specifically verify the 4 primary Sales KPIs from the user screenshot
    const closedWon = computedKpis.find((k) => k.id === 'closed_won_revenue')!;
    const quotaAttainment = computedKpis.find((k) => k.id === 'quota_attainment')!;
    const winRate = computedKpis.find((k) => k.id === 'win_rate')!;
    const avgDealSize = computedKpis.find((k) => k.id === 'avg_deal_size')!;

    expect(closedWon.sourceDisplayLabel).toBe(`Col: ${roleMap.revenue}`);
    expect(quotaAttainment.sourceDisplayLabel).toBe(`Cols: ${roleMap.revenue}, ${roleMap.quota}`);
    expect(winRate.sourceDisplayLabel).toBe(`Cols: ${roleMap.deals_won}, ${roleMap.opportunities}`);
    expect(avgDealSize.sourceDisplayLabel).toBe(`Cols: ${roleMap.revenue}, ${roleMap.deals_won}`);

    // Also test with explicit dataset column names matching the Executive Dashboard default dataset (GrossRevenue, Quota, DealsWon, Opportunities)
    const execRoleMap = {
      revenue: 'GrossRevenue',
      quota: 'Quota',
      deals_won: 'DealsWon',
      opportunities: 'Opportunities',
    };
    expect(resolveKpiSourceDisplay(closedWon, execRoleMap).cardSourceText).toBe('Col: GrossRevenue');
    expect(resolveKpiSourceDisplay(quotaAttainment, execRoleMap).cardSourceText).toBe(
      'Cols: GrossRevenue, Quota'
    );
    expect(resolveKpiSourceDisplay(winRate, execRoleMap).cardSourceText).toBe(
      'Cols: DealsWon, Opportunities'
    );
    expect(resolveKpiSourceDisplay(avgDealSize, execRoleMap).cardSourceText).toBe(
      'Cols: GrossRevenue, DealsWon'
    );
  });

  it('matches shown source columns to formula requiredRoles across all 14 analytics packs', () => {
    for (const pack of ALL_ANALYTICS_PACKS) {
      const rows = pack.sampleDataset.rows;
      const roleMap = mapRoles(rows, pack);
      const kpis = computeKpis(pack, rows, roleMap);

      for (const kpi of kpis) {
        const expectedCols = Array.from(
          new Set(kpi.requiredRoles.map((r) => roleMap[r] || r))
        );
        expect(kpi.sourceColumns).toEqual(expectedCols);
        if (expectedCols.length > 1) {
          expect(kpi.isCompositeSource).toBe(true);
          expect(kpi.sourceDisplayLabel).toBe(`Cols: ${expectedCols.join(', ')}`);
        } else {
          expect(kpi.isCompositeSource).toBe(false);
          expect(kpi.sourceDisplayLabel).toBe(`Col: ${expectedCols[0]}`);
        }
      }
    }
  });

  it('caps delta display at ">999%" while preserving exact value for hover tooltip', () => {
    const hugeUp = evaluateKpiDelta(1425.64, 'up');
    expect(hugeUp.isCapped).toBe(true);
    expect(hugeUp.textLabel).toBe('up >999%');
    expect(hugeUp.signedText).toBe('+>999%');
    expect(hugeUp.exactTextLabel).toBe('up 1425.6%');
    expect(hugeUp.exactSignedText).toBe('+1425.6%');
    expect(hugeUp.state).toBe('favorable');

    const hugeDown = evaluateKpiDelta(-1200.4, 'up');
    expect(hugeDown.isCapped).toBe(true);
    expect(hugeDown.textLabel).toBe('down >999%');
    expect(hugeDown.signedText).toBe('->999%');
    expect(hugeDown.exactTextLabel).toBe('down 1200.4%');
    expect(hugeDown.exactSignedText).toBe('-1200.4%');
    expect(hugeDown.state).toBe('unfavorable');

    const normalUp = evaluateKpiDelta(169.3, 'up');
    expect(normalUp.isCapped).toBe(false);
    expect(normalUp.textLabel).toBe('up 169.3%');
    expect(normalUp.exactTextLabel).toBe('up 169.3%');
  });

  it('computes period comparison values and delta basis from a known dataset and hides sparklines when < 3 periods', () => {
    const kpiSpec = {
      formula: (subset: Record<string, any>[], rm: Record<string, string>) => {
        const col = rm.revenue || 'Revenue';
        return subset.reduce((acc, r) => acc + Number(r[col] || 0), 0);
      },
    };
    const roleMap = { date: 'Month', revenue: 'Revenue' };

    // Known 2-period dataset: 100 -> 269.3 (+169.3%), fewer than 3 periods -> sparkline must be hidden ([])
    const twoPeriodRows = [
      { Month: '2024-11', Revenue: 100 },
      { Month: '2024-12', Revenue: 269.3 },
    ];
    const res2 = computeKpiPeriodSeries(kpiSpec, twoPeriodRows, roleMap);
    expect(res2.points).toHaveLength(2);
    expect(res2.sparkline).toEqual([]); // < 3 periods -> hidden
    expect(res2.previousPeriodLabel).toBe('2024-11');
    expect(res2.currentPeriodLabel).toBe('2024-12');
    expect(res2.previousPeriodValue).toBeCloseTo(100, 2);
    expect(res2.currentPeriodValue).toBeCloseTo(269.3, 2);
    expect(res2.prevPeriodDeltaPct).toBeCloseTo(169.3, 1);

    // Known 4-period dataset with >999% jump on final period: 50 -> 80 -> 100 -> 1500 (+1400.0%)
    const fourPeriodRows = [
      { Month: '2024-09', Revenue: 50 },
      { Month: '2024-10', Revenue: 80 },
      { Month: '2024-11', Revenue: 100 },
      { Month: '2024-12', Revenue: 1500 },
    ];
    const res4 = computeKpiPeriodSeries(kpiSpec, fourPeriodRows, roleMap);
    expect(res4.sparkline).toEqual([50, 80, 100, 1500]);
    expect(res4.previousPeriodValue).toBe(100);
    expect(res4.currentPeriodValue).toBe(1500);
    expect(res4.prevPeriodDeltaPct).toBeCloseTo(1400, 1);

    const deltaEv = evaluateKpiDelta(res4.prevPeriodDeltaPct, 'up');
    expect(deltaEv.textLabel).toBe('up >999%');
    expect(deltaEv.exactTextLabel).toBe('up 1400.0%');
  });
});
