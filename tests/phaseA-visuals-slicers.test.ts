import { describe, it, expect } from 'vitest';
import {
  computeHistogramBins,
  computeParetoSeries,
  computeBoxPlotStats,
  computeCorrelationMatrix,
  computeCohortRetentionMatrix,
  computeCalendarOrTimeHeatmap,
  recommendVisualForColumns,
} from '../src/engine/chartStudioEngine';
import { DESIGN_TOKENS } from '../src/config/designTokens';
import { buildPresentationSlides } from '../src/engine/pptxGenerator';

describe('Phase A: Design System & Advanced Visual Engines', () => {
  it('documents 8-pt spacing scale, 12-column grid, 1.75px icon stroke, and white print surface in DESIGN_TOKENS', () => {
    expect(DESIGN_TOKENS.scales.spacing8ptPx).toEqual([4, 8, 16, 24, 32, 48, 64]);
    expect(DESIGN_TOKENS.scales.grid['--grid-columns']).toBe('12');
    expect(DESIGN_TOKENS.scales.grid['--content-max-width']).toBe('1440px');
    expect(DESIGN_TOKENS.scales.iconStyle.strokeWidth).toBe(1.75);
    expect(DESIGN_TOKENS.printLayout.paperBackground).toBe('#FFFFFF');
    expect(DESIGN_TOKENS.printLayout.inkColor).toBe('#0F172A');
  });

  it('computes true numeric histogram bins with accurate counts, mean, and median', () => {
    const values = [10, 12, 15, 22, 24, 25, 30, 31, 45, 50, 52, 80, 95, 100];
    const hist = computeHistogramBins(values, 8);
    expect(hist.sampleCount).toBe(values.length);
    expect(hist.bins.length).toBeGreaterThanOrEqual(4);
    expect(hist.bins.length).toBeLessThanOrEqual(8);
    const totalCount = hist.bins.reduce((acc, b) => acc + b.count, 0);
    expect(totalCount).toBe(values.length);
    expect(hist.min).toBe(10);
    expect(hist.max).toBe(100);
    expect(hist.median).toBe(30.5);
  });

  it('computes Pareto 80/20 descending ranking with cumulative percentage and vital-few cutoff', () => {
    const res = computeParetoSeries([
      { category: 'Small', value: 50 },
      { category: 'Top A', value: 500 },
      { category: 'Top B', value: 300 },
      { category: 'Mid C', value: 100 },
      { category: 'Tail D', value: 50 },
    ]);
    expect(res.total).toBe(1000);
    expect(res.points[0].category).toBe('Top A');
    expect(res.points[0].cumulativePct).toBe(50);
    expect(res.points[1].category).toBe('Top B');
    expect(res.points[1].cumulativePct).toBe(80);
    expect(res.vitalFewCount).toBe(2);
    expect(res.vitalFewSharePct).toBe(80);
    expect(res.points[4].cumulativePct).toBe(100);
  });

  it('computes Tukey box-and-whisker quartiles and identifies outliers accurately', () => {
    const stats = computeBoxPlotStats([
      { category: 'North', values: [10, 12, 14, 15, 16, 18, 20, 95] },
      { category: 'South', values: [30, 32, 34, 36, 38] },
    ]);
    expect(stats).toHaveLength(2);
    expect(stats[0].category).toBe('North');
    expect(stats[0].median).toBe(15.5);
    expect(stats[0].outliers).toContain(95);
    expect(stats[1].outliers).toHaveLength(0);
  });

  it('computes Pearson correlation matrix accurately', () => {
    const rows = [
      { revenue: 100, cost: 50, churn: 20 },
      { revenue: 200, cost: 100, churn: 15 },
      { revenue: 300, cost: 150, churn: 10 },
      { revenue: 400, cost: 200, churn: 5 },
    ];
    const corr = computeCorrelationMatrix(rows, ['revenue', 'cost', 'churn']);
    expect(corr.columns).toEqual(['revenue', 'cost', 'churn']);
    expect(corr.matrix[0][1]).toBe(1);
    expect(corr.matrix[0][2]).toBe(-1);
    expect(corr.strongestPair).not.toBeNull();
  });

  it('computes honest M0..M5 cohort retention matrix from multi-month customer rows', () => {
    const rows = [
      { date: '2025-01-10', customer: 'Acme', revenue: 100 },
      { date: '2025-01-12', customer: 'Beta', revenue: 200 },
      { date: '2025-02-08', customer: 'Acme', revenue: 120 },
      { date: '2025-02-15', customer: 'Gamma', revenue: 150 },
      { date: '2025-03-04', customer: 'Acme', revenue: 140 },
    ];
    const cohort = computeCohortRetentionMatrix(rows, 'date', 'customer');
    expect(cohort.insufficientReason).toBeUndefined();
    expect(cohort.cohorts).toHaveLength(2);
    // Jan 25 cohort has 2 customers (Acme, Beta): M0=100%, M1=50% (Acme), M2=50% (Acme)
    expect(cohort.cohorts[0].size).toBe(2);
    expect(cohort.cohorts[0].retentionPcts[0]).toBe(100);
    expect(cohort.cohorts[0].retentionPcts[1]).toBe(50);
    expect(cohort.cohorts[0].retentionPcts[2]).toBe(50);
    expect(cohort.cohorts[0].retentionPcts[3]).toBeNull();
  });

  it('computes calendar and time heatmaps from dated records', () => {
    const rows = [
      { date: '2025-01-03 09:00', revenue: 400 },
      { date: '2025-01-15 14:30', revenue: 600 },
      { date: '2025-02-05 09:15', revenue: 500 },
    ];
    const cal = computeCalendarOrTimeHeatmap(rows, 'date', 'revenue', 'calendar');
    expect(cal.rowLabels).toHaveLength(2);
    expect(cal.colLabels).toEqual(['Wk 1', 'Wk 2', 'Wk 3', 'Wk 4', 'Wk 5']);
    expect(cal.max).toBe(600);

    const time = computeCalendarOrTimeHeatmap(rows, 'date', 'revenue', 'time');
    expect(time.rowLabels).toHaveLength(7);
    expect(time.colLabels).toHaveLength(6);
  });

  it('Smart Insights recommends the right visual with plain-language reasoning for selected columns', () => {
    const cols = [
      { name: 'date', dataType: 'date', distinctCount: 12 },
      { name: 'region', dataType: 'string', distinctCount: 8 },
      { name: 'category', dataType: 'string', distinctCount: 8 },
      { name: 'revenue', dataType: 'number', distinctCount: 50 },
      { name: 'cost', dataType: 'number', distinctCount: 50 },
      { name: 'margin', dataType: 'number', distinctCount: 50 },
    ];

    expect(recommendVisualForColumns(cols, ['region', 'revenue']).visualType).toBe('map_choropleth');
    expect(recommendVisualForColumns(cols, ['date', 'revenue']).visualType).toBe('line');
    expect(recommendVisualForColumns(cols, ['date', 'revenue', 'cost']).visualType).toBe('combo');
    expect(recommendVisualForColumns(cols, ['revenue', 'cost', 'margin']).visualType).toBe('heatmap_correlation');
    expect(recommendVisualForColumns(cols, ['revenue']).visualType).toBe('histogram');
    expect(recommendVisualForColumns(cols, ['category', 'revenue']).visualType).toBe('pareto');
  });

  it('reflects active slicer state on Slide 1 cover scope metadata for PPTX/PDF exports', () => {
    const rows = [
      { date: '2025-01-01', region: 'North', revenue: 120000, cogs: 50000 },
      { date: '2025-02-01', region: 'North', revenue: 145000, cogs: 58000 },
    ];
    const slides = buildPresentationSlides({
      datasetName: 'Q1 Telemetry',
      scope: 'pack',
      packId: 'finance',
      rows,
      columns: [],
      activeFiltersSummary: 'region: North · Date: 90D',
    });
    const cover = slides.find((s) => s.kind === 'cover');
    expect(cover).toBeDefined();
    expect(cover?.coverMeta?.scopeLabel).toContain('region: North');
    expect(cover?.bullets.some((b) => b.includes('Active Filters: region: North'))).toBe(true);
  });
});
