import { describe, it, expect } from 'vitest';
import {
  ANALYTICS_PACKS,
  computeKpis,
  evaluateUnifiedKpiStatus,
  resolveRealKpiTarget,
  mapRoles,
} from '../src/analytics';
import { generateSmartNarrative } from '../src/engine/chartStudioEngine';
import { buildPresentationSlides, estimateSlideOverflow } from '../src/engine/pptxGenerator';

describe('VIP KPI Data Integrity & Cross-Component Consistency', () => {
  const finPack = ANALYTICS_PACKS.find((p) => p.id === 'financial')!;

  it('1. No target -> returns targetValue=null, attainmentPct=null, and uses Improving / Stable / Declining (never On track)', () => {
    const rows = finPack.sampleDataset();
    const roleMapping = mapRoles(rows, finPack);
    const revenueKpiDef = finPack.kpis.find((k) => k.id === 'fin_revenue')!;
    expect(revenueKpiDef.target).toBeUndefined();

    const computed = computeKpis(finPack, rows, roleMapping);
    const revKpi = computed.find((k) => k.id === 'fin_revenue')!;
    expect(revKpi).toBeDefined();

    // No user target, no pack target, no mapped target column -> must NOT invent a target
    const targetRes = resolveRealKpiTarget({
      kpiId: revKpi.id,
      actualValue: revKpi.value,
      favorableDirection: revKpi.goodDirection,
      packTarget: revenueKpiDef.target,
      userTargets: {},
      rows,
      roleMapping,
    });

    expect(targetRes.targetValue).toBeNull();
    expect(targetRes.attainmentPct).toBeNull();
    expect(targetRes.targetSource).toBeNull();
    expect(targetRes.targetSourceLabel).toBeNull();

    // When no target AND no comparison delta exist, no status badge is shown
    const noTargetNoComparison = evaluateUnifiedKpiStatus({
      kpiId: revKpi.id,
      actualValue: revKpi.value,
      favorableDirection: revKpi.goodDirection,
      packTarget: undefined,
      comparisonMode: 'prev_period',
      prevPeriodDeltaPct: null,
      priorYearDeltaPct: null,
    });
    expect(noTargetNoComparison.hasTarget).toBe(false);
    expect(noTargetNoComparison.attainmentPct).toBeNull();
    expect(noTargetNoComparison.hasStatus).toBe(false);
    expect(noTargetNoComparison.statusLabel).toBeNull();

    // When no target exists ("No target set"), status must be Improving / Stable / Declining based ONLY on comparison
    const noTargetFavorable = evaluateUnifiedKpiStatus({
      kpiId: revKpi.id,
      actualValue: revKpi.value,
      favorableDirection: 'up',
      packTarget: undefined,
      comparisonMode: 'prev_period',
      prevPeriodDeltaPct: 12.2,
    });
    expect(noTargetFavorable.hasTarget).toBe(false);
    expect(noTargetFavorable.statusLabel).toBe('Improving');
    expect(noTargetFavorable.statusLabel).not.toBe('On track');

    const noTargetStable = evaluateUnifiedKpiStatus({
      kpiId: revKpi.id,
      actualValue: revKpi.value,
      favorableDirection: 'up',
      packTarget: undefined,
      comparisonMode: 'prev_period',
      prevPeriodDeltaPct: 0.2,
    });
    expect(noTargetStable.statusLabel).toBe('Stable');

    const noTargetDeclining = evaluateUnifiedKpiStatus({
      kpiId: revKpi.id,
      actualValue: revKpi.value,
      favorableDirection: 'up',
      packTarget: undefined,
      comparisonMode: 'prev_period',
      prevPeriodDeltaPct: -8.5,
    });
    expect(noTargetDeclining.statusLabel).toBe('Declining');
  });

  it('2. Target present & Target Source Labels -> labels Your target (user), Target column (column), Industry benchmark (pack), and flags >150% attainment', () => {
    const rows = finPack.sampleDataset();
    const roleMapping = mapRoles(rows, finPack);
    const gmDef = finPack.kpis.find((k) => k.id === 'fin_gross_margin_pct')!;
    expect(gmDef.target).toBe(60);

    const computed = computeKpis(finPack, rows, roleMapping);
    const gmKpi = computed.find((k) => k.id === 'fin_gross_margin_pct')!;
    expect(gmKpi.value).not.toBeNull();

    // 2a. Pack benchmark -> labeled "Industry benchmark" and uses On track / Watch / Action needed
    const evalPackTarget = evaluateUnifiedKpiStatus({
      kpiId: gmKpi.id,
      actualValue: gmKpi.value,
      favorableDirection: gmKpi.goodDirection,
      packTarget: gmDef.target,
      comparisonMode: 'target',
      prevPeriodDeltaPct: gmKpi.deltaPct,
      priorYearDeltaPct: gmKpi.priorYearDeltaPct,
    });

    const expectedAttainment = Number((((gmKpi.value as number) / 60) * 100).toFixed(1));
    expect(evalPackTarget.hasTarget).toBe(true);
    expect(evalPackTarget.targetValue).toBe(60);
    expect(evalPackTarget.targetSource).toBe('pack');
    expect(evalPackTarget.targetSourceLabel).toBe('Industry benchmark');
    expect(evalPackTarget.attainmentPct).toBe(expectedAttainment);
    expect(evalPackTarget.statusLabel).toBe('On track');
    expect(evalPackTarget.benchmarkTooLowHint).toBeNull();

    // 2b. User target set via KPI target editor -> labeled "Your target"
    const userTargetEval = evaluateUnifiedKpiStatus({
      kpiId: 'fin_revenue',
      actualValue: 8160000,
      favorableDirection: 'up',
      packTarget: undefined,
      userTargets: { fin_revenue: 10000000 },
      comparisonMode: 'target',
    });
    expect(userTargetEval.targetValue).toBe(10000000);
    expect(userTargetEval.targetSource).toBe('user');
    expect(userTargetEval.targetSourceLabel).toBe('Your target');
    expect(userTargetEval.attainmentPct).toBeCloseTo(81.6, 1);
    expect(userTargetEval.statusLabel).toBe('Watch');

    // 2c. Mapped budget/target column -> labeled "Target column"
    const rowsWithBudget = rows.map((r) => ({ ...r, Budget: 1300000 }));
    const colTargetEval = evaluateUnifiedKpiStatus({
      kpiId: 'fin_revenue',
      actualValue: 8160000,
      favorableDirection: 'up',
      packTarget: undefined,
      requiredRoles: ['revenue'],
      measureType: 'additive',
      rows: rowsWithBudget,
      roleMapping: { ...roleMapping, budget: 'Budget' },
      allowMappedBudgetColumn: true,
      comparisonMode: 'target',
    });
    expect(colTargetEval.targetSource).toBe('column');
    expect(colTargetEval.targetSourceLabel).toBe('Target column');
    expect(colTargetEval.statusLabel).toBe('On track');

    // 2d. Attainment > 150% -> shows hint "Benchmark may be too low"
    const highAttainmentEval = evaluateUnifiedKpiStatus({
      kpiId: 'fin_current_ratio',
      actualValue: 2.9115,
      favorableDirection: 'up',
      packTarget: 1.5,
      comparisonMode: 'target',
    });
    expect(highAttainmentEval.attainmentPct).toBeCloseTo(194.1, 1);
    expect(highAttainmentEval.benchmarkTooLowHint).toBe('Benchmark may be too low');
    expect(highAttainmentEval.statusLabel).toBe('On track');

    // 2e. Lower-is-better KPI (e.g. Churn or DSO): attainment = target / actual * 100
    const downTargetEval = evaluateUnifiedKpiStatus({
      kpiId: 'fin_dso',
      actualValue: 4.0,
      favorableDirection: 'down',
      packTarget: 3.0,
      comparisonMode: 'target',
    });
    expect(downTargetEval.hasTarget).toBe(true);
    expect(downTargetEval.attainmentPct).toBe(75.0);
    expect(downTargetEval.statusLabel).toBe('Action needed');
  });

  it('3. Fewer than 3 distinct time periods -> sparkline is empty (hidden)', () => {
    const allRows = finPack.sampleDataset();
    const roleMapping = mapRoles(allRows, finPack);
    const dateCol = roleMapping.date;
    const distinctPeriods = Array.from(new Set(allRows.map((r) => String(r[dateCol])))).sort();
    const twoPeriods = distinctPeriods.slice(0, 2);
    const twoPeriodRows = allRows.filter((r) => twoPeriods.includes(String(r[dateCol])));
    const computed = computeKpis(finPack, twoPeriodRows, roleMapping);

    const availableKpis = computed.filter((k) => k.status === 'available');
    expect(availableKpis.length).toBeGreaterThan(0);
    for (const kpi of availableKpis) {
      expect(kpi.sparkline).toEqual([]);
      expect(kpi.periodSeries?.length).toBe(2);
    }
  });

  it('4. 3+ distinct time periods -> sparkline values equal the exact per-period KPI formula values and distinct KPIs have distinct sparklines', () => {
    const rows = finPack.sampleDataset();
    const roleMapping = mapRoles(rows, finPack);
    const dateCol = roleMapping.date;
    const distinctPeriods = Array.from(new Set(rows.map((r) => String(r[dateCol])))).sort();
    expect(distinctPeriods.length).toBeGreaterThanOrEqual(3);

    const computed = computeKpis(finPack, rows, roleMapping);

    const revKpi = computed.find((k) => k.id === 'fin_revenue')!;
    const gmKpi = computed.find((k) => k.id === 'fin_gross_margin_pct')!;
    const revDef = finPack.kpis.find((k) => k.id === 'fin_revenue')!;
    const gmDef = finPack.kpis.find((k) => k.id === 'fin_gross_margin_pct')!;

    const expectedRevSeries = distinctPeriods.map((p) =>
      Number((revDef.formula(rows.filter((r) => String(r[dateCol]) === p), roleMapping) as number).toFixed(2))
    );
    const expectedGmSeries = distinctPeriods.map((p) =>
      Number((gmDef.formula(rows.filter((r) => String(r[dateCol]) === p), roleMapping) as number).toFixed(2))
    );

    expect(revKpi.sparkline).toEqual(expectedRevSeries);
    expect(gmKpi.sparkline).toEqual(expectedGmSeries);
    expect(revKpi.sparkline.length).toBe(distinctPeriods.length);
    expect(revKpi.sparkline).not.toEqual(gmKpi.sparkline);
  });

  it('5. Unified Page Consistency -> KPI card, Gauge, Story Line, and PPTX slide all report the exact same status words and target labels with 0 slide overflow', () => {
    const rows = finPack.sampleDataset();
    const roleMapping = mapRoles(rows, finPack);
    const computed = computeKpis(finPack, rows, roleMapping);
    const primaryKpi = computed[0]; // Total Revenue (fin_revenue) — has no default target
    const primaryDef = finPack.kpis.find((k) => k.id === primaryKpi.id)!;

    // Case A: No target set on primary KPI -> all 4 report 'Improving' (never 'On track')
    const kpiCardEval = evaluateUnifiedKpiStatus({
      kpiId: primaryKpi.id,
      actualValue: primaryKpi.value,
      favorableDirection: primaryKpi.goodDirection,
      packTarget: primaryDef.target ?? null,
      comparisonMode: 'prev_period',
      prevPeriodDeltaPct: primaryKpi.deltaPct,
      priorYearDeltaPct: primaryKpi.priorYearDeltaPct,
    });

    const gaugeEval = evaluateUnifiedKpiStatus({
      kpiId: primaryKpi.id,
      actualValue: primaryKpi.value,
      favorableDirection: primaryKpi.goodDirection,
      packTarget: kpiCardEval.targetValue,
      explicitTargetSource: kpiCardEval.targetSource,
      comparisonMode: 'prev_period',
      prevPeriodDeltaPct: primaryKpi.deltaPct,
      priorYearDeltaPct: null,
    });

    const storyLine = generateSmartNarrative(
      rows,
      roleMapping.region || 'Region',
      roleMapping.revenue || 'Revenue',
      finPack.name,
      {
        dateCol: roleMapping.date,
        favorableDirection: primaryKpi.goodDirection,
        targetValue: kpiCardEval.targetValue,
        targetSourceLabel: kpiCardEval.targetSourceLabel,
        attainmentPct: kpiCardEval.attainmentPct,
        benchmarkTooLowHint: kpiCardEval.benchmarkTooLowHint,
        statusLabel: kpiCardEval.statusLabel,
      }
    );

    const slides = buildPresentationSlides({
      datasetName: `${finPack.name} Board View`,
      scope: 'pack',
      packId: finPack.id,
      rows,
      columns: [],
      themeMode: 'dark',
    });
    const kpiSlide = slides.find((s) => s.kind === 'kpis')!;
    const pptxPrimaryMetric = kpiSlide.kpis?.[0];
    const pptxGmMetric = kpiSlide.kpis?.find((k) => k.id === 'fin_gross_margin_pct');

    expect(kpiCardEval.statusLabel).toBe('Improving');
    expect(kpiCardEval.deltaEv.direction).toBe('up');
    expect(kpiCardEval.activeDeltaPct).toBeCloseTo(12.2, 1);

    expect(gaugeEval.statusLabel).toBe('Improving');
    expect(gaugeEval.deltaEv.direction).toBe(kpiCardEval.deltaEv.direction);
    expect(gaugeEval.activeDeltaPct).toBe(kpiCardEval.activeDeltaPct);

    expect(storyLine.statusLabel).toBe('Improving');
    expect(storyLine.direction).toBe(kpiCardEval.deltaEv.direction);
    expect(storyLine.trendDeltaPct).toBeCloseTo(kpiCardEval.activeDeltaPct!, 1);
    expect(storyLine.headline).toContain('[Improving]');

    expect(pptxPrimaryMetric).toBeDefined();
    expect(pptxPrimaryMetric?.statusLabel).toBe('Improving');
    expect(pptxPrimaryMetric?.targetSummaryText).toBe('No target set');

    // Gross Margin % has a pack benchmark (60%) -> PPTX slide reports 'On track' and 'Industry benchmark (60.0%)'
    expect(pptxGmMetric).toBeDefined();
    expect(pptxGmMetric?.statusLabel).toBe('On track');
    expect(pptxGmMetric?.targetSourceLabel).toBe('Industry benchmark');
    expect(pptxGmMetric?.targetSummaryText).toContain('Industry benchmark (60.0%)');

    // Verify 0 slide overflows across the entire generated deck
    for (const slide of slides) {
      const ov = estimateSlideOverflow(slide);
      expect(ov.overflowCount, `Slide ${slide.slideNumber} overflow: ${ov.details.join('; ')}`).toBe(0);
    }
  });
});
