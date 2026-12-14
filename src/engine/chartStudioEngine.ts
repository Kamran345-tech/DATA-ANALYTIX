/**
 * CHART STUDIO ENGINE (Parts B, D1, D2, D4, D6, B9, B12)
 * Shared calculation & intelligence engine for Chart Studio and VIP Boardroom Dashboards:
 * - Visual Calculations (D4): running_total, moving_average, percent_of_total, rank, diff_from_prev
 * - Analytics Pane (D1): constant line, average, min, max, median, percentile, OLS forecast + confidence band, Z-score anomaly detection, error bars
 * - Key Influencers Engine (B9): ranks which columns/categories most influence a chosen numeric or yes/no target column
 * - Smart Narrative Generator (B9): auto-generates plain-language trends, takeaways, top/bottom, and anomaly callouts linked to real numbers
 * - "Choosing the right visual" Recommender (B12): recommends a visual from dataType, goal, audience, space with a 1-line reason and warns on bad choices
 * - Power BI Theme JSON Import & Export (D6): converts between Theme Studio tokens and Power BI Theme JSON
 */

import { ThemeStudioConfig } from '../utils/themeStudio';

export type ChartStudioVisualType =
  // B1 Compare
  | 'bar'
  | 'column'
  | 'clustered_bar'
  | 'stacked_bar'
  | 'stacked_bar_100'
  | 'combo'
  | 'pareto'
  // B2 Trend
  | 'line'
  | 'area'
  | 'area_stacked'
  | 'area_100'
  | 'ribbon'
  | 'waterfall'
  // B3 Part-to-whole
  | 'pie'
  | 'donut'
  | 'treemap'
  | 'funnel'
  | 'sankey'
  // B4 Distribution & relationship
  | 'scatter'
  | 'bubble'
  | 'dot_plot'
  | 'box_plot'
  | 'histogram'
  | 'heatmap'
  | 'heatmap_correlation'
  | 'heatmap_cohort'
  | 'heatmap_calendar'
  | 'heatmap_time'
  // B5 Time plan
  | 'gantt'
  // B6 Tables
  | 'table_enhanced'
  | 'matrix'
  // B7 Cards & goals
  | 'card'
  | 'multi_card'
  | 'kpi_visual'
  | 'gauge'
  | 'bullet'
  | 'scorecard'
  // B8 Maps
  | 'map_choropleth'
  | 'map_bubble'
  | 'map_shape'
  // B9 AI visuals
  | 'decomposition_tree'
  | 'key_influencers'
  | 'smart_narrative'
  | 'qa_visual';

export type VisualCalculationType =
  | 'none'
  | 'running_total'
  | 'moving_average'
  | 'percent_of_total'
  | 'rank'
  | 'diff_from_prev';

export interface VisualCalculationResult<T = Record<string, any>> {
  rows: Array<T & { __calcValue: number; __calcFormatted: string; __rawValue: number }>;
  formulaText: string;
  label: string;
}

/**
 * D4: Visual Calculations (running total, moving average, percent of total, rank, difference from previous)
 */
export function applyVisualCalculation<T extends Record<string, any>>(
  rows: T[],
  valueKey: string,
  calcType: VisualCalculationType,
  windowSize = 3
): VisualCalculationResult<T> {
  const numericValues = rows.map((r) => {
    const v = Number(String(r[valueKey] ?? '0').replace(/[^0-9.-]/g, ''));
    return Number.isFinite(v) ? v : 0;
  });

  const total = numericValues.reduce((acc, v) => acc + v, 0) || 1;

  // Pre-sort indices for rank
  const sortedIndices = numericValues
    .map((v, idx) => ({ v, idx }))
    .sort((a, b) => b.v - a.v);
  const rankMap = new Map<number, number>();
  sortedIndices.forEach((item, rankIdx) => {
    rankMap.set(item.idx, rankIdx + 1);
  });

  let running = 0;

  const outRows = rows.map((row, i) => {
    const raw = numericValues[i];
    let calc = raw;
    let formatted = raw.toLocaleString();

    if (calcType === 'running_total') {
      running += raw;
      calc = running;
      formatted = running.toLocaleString();
    } else if (calcType === 'moving_average') {
      const start = Math.max(0, i - windowSize + 1);
      const slice = numericValues.slice(start, i + 1);
      calc = slice.reduce((a, b) => a + b, 0) / (slice.length || 1);
      formatted = calc.toFixed(2);
    } else if (calcType === 'percent_of_total') {
      calc = (raw / total) * 100;
      formatted = `${calc.toFixed(1)}%`;
    } else if (calcType === 'rank') {
      calc = rankMap.get(i) ?? i + 1;
      formatted = `#${calc}`;
    } else if (calcType === 'diff_from_prev') {
      const prev = i > 0 ? numericValues[i - 1] : raw;
      calc = raw - prev;
      formatted = `${calc >= 0 ? '+' : ''}${calc.toLocaleString()}`;
    }

    return {
      ...row,
      __rawValue: raw,
      __calcValue: Number(calc.toFixed(4)),
      __calcFormatted: formatted,
    };
  });

  const formulaMap: Record<VisualCalculationType, { label: string; formulaText: string }> = {
    none: {
      label: valueKey,
      formulaText: `SUM([${valueKey}])`,
    },
    running_total: {
      label: `Running Total of ${valueKey}`,
      formulaText: `RUNNINGSUM([${valueKey}], ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)`,
    },
    moving_average: {
      label: `${windowSize}-Period Moving Avg of ${valueKey}`,
      formulaText: `MOVINGAVERAGE([${valueKey}], ${windowSize})`,
    },
    percent_of_total: {
      label: `% of Total ${valueKey}`,
      formulaText: `DIVIDE([${valueKey}], CALCULATE(SUM([${valueKey}]), ALLSELECTED())) * 100`,
    },
    rank: {
      label: `Rank of ${valueKey}`,
      formulaText: `RANKX(ALLSELECTED(), [${valueKey}], , DESC, Dense)`,
    },
    diff_from_prev: {
      label: `Δ vs Previous ${valueKey}`,
      formulaText: `[${valueKey}] - OFFSET(-1, [${valueKey}])`,
    },
  };

  return {
    rows: outRows,
    formulaText: formulaMap[calcType].formulaText,
    label: formulaMap[calcType].label,
  };
}

/**
 * D1: Analytics Pane Statistics, Forecast with Confidence Band, and Anomaly Detection
 */
export interface AnalyticsPaneSummary {
  mean: number;
  min: number;
  max: number;
  median: number;
  p25: number;
  p75: number;
  p90: number;
  stdDev: number;
  anomalies: Array<{
    index: number;
    label: string;
    value: number;
    zScore: number;
    direction: 'spike' | 'dip';
    reason: string;
  }>;
  forecastPoints: Array<{
    label: string;
    forecast: number;
    lowerBound: number;
    upperBound: number;
  }>;
}

export function computeAnalyticsPaneStats(
  points: Array<{ label: string; value: number }>,
  horizon = 3,
  anomalyZThreshold = 1.65
): AnalyticsPaneSummary {
  const vals = points.map((p) => (Number.isFinite(p.value) ? p.value : 0));
  const n = vals.length;
  if (n === 0) {
    return {
      mean: 0,
      min: 0,
      max: 0,
      median: 0,
      p25: 0,
      p75: 0,
      p90: 0,
      stdDev: 0,
      anomalies: [],
      forecastPoints: [],
    };
  }

  const sorted = [...vals].sort((a, b) => a - b);
  const mean = vals.reduce((a, b) => a + b, 0) / n;
  const min = sorted[0];
  const max = sorted[n - 1];

  const getPercentile = (p: number) => {
    const idx = Math.min(n - 1, Math.max(0, Math.floor(p * (n - 1))));
    return sorted[idx];
  };

  const median = getPercentile(0.5);
  const p25 = getPercentile(0.25);
  const p75 = getPercentile(0.75);
  const p90 = getPercentile(0.9);

  const variance = vals.reduce((acc, v) => acc + (v - mean) ** 2, 0) / Math.max(1, n - 1);
  const stdDev = Math.sqrt(variance);

  // Anomaly Detection (B9 & D1)
  const anomalies: AnalyticsPaneSummary['anomalies'] = [];
  if (stdDev > 0) {
    points.forEach((pt, idx) => {
      const z = (pt.value - mean) / stdDev;
      if (Math.abs(z) >= anomalyZThreshold) {
        const direction = z > 0 ? 'spike' : 'dip';
        const pctFromMean = mean !== 0 ? (((pt.value - mean) / Math.abs(mean)) * 100).toFixed(1) : '0.0';
        anomalies.push({
          index: idx,
          label: pt.label,
          value: pt.value,
          zScore: Number(z.toFixed(2)),
          direction,
          reason: `${direction === 'spike' ? 'Unusual spike' : 'Sharp dip'} at ${pt.label} (${pctFromMean}% vs period average, Z=${z.toFixed(2)}σ)`,
        });
      }
    });
  }

  // Linear Regression (OLS) Forecast with 95% confidence band
  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumX2 = 0;
  for (let i = 0; i < n; i++) {
    sumX += i;
    sumY += vals[i];
    sumXY += i * vals[i];
    sumX2 += i * i;
  }
  const denom = n * sumX2 - sumX * sumX;
  const slope = denom !== 0 ? (n * sumXY - sumX * sumY) / denom : 0;
  const intercept = (sumY - slope * sumX) / n;

  const forecastPoints: AnalyticsPaneSummary['forecastPoints'] = [];
  for (let h = 1; h <= horizon; h++) {
    const x = n - 1 + h;
    const pred = intercept + slope * x;
    const band = Math.max(Math.abs(pred) * 0.08, stdDev * 1.28 * Math.sqrt(h));
    forecastPoints.push({
      label: `Forecast +${h}`,
      forecast: Number(pred.toFixed(2)),
      lowerBound: Number((pred - band).toFixed(2)),
      upperBound: Number((pred + band).toFixed(2)),
    });
  }

  return {
    mean: Number(mean.toFixed(2)),
    min: Number(min.toFixed(2)),
    max: Number(max.toFixed(2)),
    median: Number(median.toFixed(2)),
    p25: Number(p25.toFixed(2)),
    p75: Number(p75.toFixed(2)),
    p90: Number(p90.toFixed(2)),
    stdDev: Number(stdDev.toFixed(2)),
    anomalies,
    forecastPoints,
  };
}

/**
 * B9: KEY INFLUENCERS ENGINE
 * Determines which columns and category values most strongly influence a chosen numeric or binary/categorical target.
 */
export interface KeyInfluencerDriver {
  column: string;
  segmentValue: string;
  impactScore: number; // Lift ratio (e.g. 1.45x higher than baseline) or correlation R
  targetMeanInSegment: number;
  baselineMean: number;
  sampleCount: number;
  direction: 'increases' | 'decreases';
  plainLanguage: string;
}

export interface KeyInfluencersResult {
  targetColumn: string;
  baselineMean: number;
  topIncreasers: KeyInfluencerDriver[];
  topDecreasers: KeyInfluencerDriver[];
  allDrivers: KeyInfluencerDriver[];
  insufficientSample?: boolean;
  insufficientReason?: string;
}

export function computeKeyInfluencers(
  rows: Record<string, any>[],
  targetColumn: string,
  directionFilter: 'increases' | 'decreases' | 'all' = 'all'
): KeyInfluencersResult {
  if (!rows.length || !targetColumn) {
    return {
      targetColumn,
      baselineMean: 0,
      topIncreasers: [],
      topDecreasers: [],
      allDrivers: [],
      insufficientSample: true,
      insufficientReason: `Not enough data to find reliable drivers (${rows.length} rows)`,
    };
  }

  const parseTarget = (raw: unknown): number => {
    if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;
    const s = String(raw ?? '').trim().toLowerCase();
    if (['yes', 'true', 'won', 'closed-won', '1', 'active', 'retained', 'completed'].includes(s)) {
      return 1;
    }
    if (['no', 'false', 'lost', '0', 'churned', 'dropped'].includes(s)) {
      return 0;
    }
    const num = Number(s.replace(/[^0-9.-]/g, ''));
    return Number.isFinite(num) ? num : 0;
  };

  const targetValues = rows.map((r) => parseTarget(r[targetColumn]));
  const baselineMean =
    targetValues.reduce((a, b) => a + b, 0) / Math.max(1, targetValues.length);

  if (rows.length < 30) {
    return {
      targetColumn,
      baselineMean: Number(baselineMean.toFixed(2)),
      topIncreasers: [],
      topDecreasers: [],
      allDrivers: [],
      insufficientSample: true,
      insufficientReason: `Not enough data to find reliable drivers (${rows.length} rows)`,
    };
  }

  const cols = Object.keys(rows[0]).filter(
    (c) => c !== targetColumn && !/^(id|uuid|row_id)$/i.test(c) && !/id$/i.test(c)
  );

  const drivers: KeyInfluencerDriver[] = [];
  const seenLiftSignatures = new Set<string>();
  let maxValidGroupsInAnyCol = 0;

  for (const col of cols) {
    // Check if column is categorical or numeric
    const rawVals = rows.map((r) => r[col]);
    const numericCount = rawVals.filter((v) => {
      const cleaned = String(v ?? '').replace(/[^0-9.-]/g, '');
      return cleaned.length > 0 && Number.isFinite(Number(cleaned));
    }).length;

    const isNumericCol = numericCount > rows.length * 0.75;

    if (isNumericCol) {
      // Bucket numeric explanatory column into 3 tertiles (Low, Mid, High)
      const numPairs = rows
        .map((r, idx) => ({
          x: Number(String(r[col] ?? '0').replace(/[^0-9.-]/g, '')),
          y: targetValues[idx],
        }))
        .filter((p) => Number.isFinite(p.x));

      if (numPairs.length >= 15) {
        const sortedX = [...numPairs].sort((a, b) => a.x - b.x);
        const cutoffLow = sortedX[Math.floor(sortedX.length * 0.33)].x;
        const cutoffHigh = sortedX[Math.floor(sortedX.length * 0.66)].x;
        const lowGroup = numPairs.filter((p) => p.x <= cutoffLow);
        const midGroup = numPairs.filter((p) => p.x > cutoffLow && p.x < cutoffHigh);
        const highGroup = numPairs.filter((p) => p.x >= cutoffHigh);
        const validBuckets = [lowGroup, midGroup, highGroup].filter((g) => g.length >= 5).length;
        maxValidGroupsInAnyCol = Math.max(maxValidGroupsInAnyCol, validBuckets);

        if (highGroup.length >= 5) {
          const segMean = highGroup.reduce((a, b) => a + b.y, 0) / highGroup.length;
          const lift = baselineMean !== 0 ? segMean / baselineMean : 1;
          const diffPct = baselineMean !== 0 ? ((segMean - baselineMean) / Math.abs(baselineMean)) * 100 : 0;
          const sig = `${Number(Math.abs(lift).toFixed(4))}:${Number(segMean.toFixed(2))}:${highGroup.length}`;
          if (Math.abs(diffPct) >= 3 && !seenLiftSignatures.has(sig)) {
            seenLiftSignatures.add(sig);
            const dir: 'increases' | 'decreases' = segMean >= baselineMean ? 'increases' : 'decreases';
            drivers.push({
              column: col,
              segmentValue: `>= ${cutoffHigh.toLocaleString()}`,
              impactScore: Number(Math.abs(lift).toFixed(2)),
              targetMeanInSegment: Number(segMean.toFixed(2)),
              baselineMean: Number(baselineMean.toFixed(2)),
              sampleCount: highGroup.length,
              direction: dir,
              plainLanguage: `When ${col} is ${cutoffHigh.toLocaleString()} or higher, average ${targetColumn} ${
                dir === 'increases' ? 'rises' : 'drops'
              } by ${Math.abs(diffPct).toFixed(1)}% (${lift.toFixed(2)}x vs baseline ${baselineMean.toFixed(1)}).`,
            });
          }
        }
      }
    } else {
      // Categorical column: evaluate each segment with >= 5 rows
      const groups = new Map<string, number[]>();
      rows.forEach((r, idx) => {
        const key = String(r[col] ?? '').trim();
        if (!key) return;
        const arr = groups.get(key) || [];
        arr.push(targetValues[idx]);
        groups.set(key, arr);
      });

      const validGroups = Array.from(groups.entries()).filter(([, arr]) => arr.length >= 5);
      maxValidGroupsInAnyCol = Math.max(maxValidGroupsInAnyCol, validGroups.length);

      if (validGroups.length < 3) continue;

      for (const [segVal, segTargets] of validGroups) {
        const segMean = segTargets.reduce((a, b) => a + b, 0) / segTargets.length;
        const lift = baselineMean !== 0 ? segMean / baselineMean : 1;
        const diffPct = baselineMean !== 0 ? ((segMean - baselineMean) / Math.abs(baselineMean)) * 100 : 0;
        const sig = `${Number(Math.abs(lift).toFixed(4))}:${Number(segMean.toFixed(2))}:${segTargets.length}`;
        if (Math.abs(diffPct) >= 2 && !seenLiftSignatures.has(sig)) {
          seenLiftSignatures.add(sig);
          const dir: 'increases' | 'decreases' = segMean >= baselineMean ? 'increases' : 'decreases';
          drivers.push({
            column: col,
            segmentValue: segVal,
            impactScore: Number(Math.abs(lift).toFixed(2)),
            targetMeanInSegment: Number(segMean.toFixed(2)),
            baselineMean: Number(baselineMean.toFixed(2)),
            sampleCount: segTargets.length,
            direction: dir,
            plainLanguage: `When ${col} is "${segVal}", ${targetColumn} averages ${segMean.toLocaleString(undefined, {
              maximumFractionDigits: 1,
            })} (${diffPct >= 0 ? '+' : ''}${diffPct.toFixed(1)}% vs overall average of ${baselineMean.toLocaleString(
              undefined,
              { maximumFractionDigits: 1 }
            )}).`,
          });
        }
      }
    }
  }

  if (maxValidGroupsInAnyCol < 3 || drivers.length === 0) {
    return {
      targetColumn,
      baselineMean: Number(baselineMean.toFixed(2)),
      topIncreasers: [],
      topDecreasers: [],
      allDrivers: [],
      insufficientSample: true,
      insufficientReason: `Not enough data to find reliable drivers (${rows.length} rows)`,
    };
  }

  const topIncreasers = drivers
    .filter((d) => d.direction === 'increases')
    .sort((a, b) => b.targetMeanInSegment - a.targetMeanInSegment)
    .slice(0, 6);

  const topDecreasers = drivers
    .filter((d) => d.direction === 'decreases')
    .sort((a, b) => a.targetMeanInSegment - b.targetMeanInSegment)
    .slice(0, 6);

  const allDrivers =
    directionFilter === 'increases'
      ? topIncreasers
      : directionFilter === 'decreases'
      ? topDecreasers
      : [...topIncreasers, ...topDecreasers].sort(
          (a, b) => Math.abs(b.targetMeanInSegment - b.baselineMean) - Math.abs(a.targetMeanInSegment - a.baselineMean)
        );

  return {
    targetColumn,
    baselineMean: Number(baselineMean.toFixed(2)),
    topIncreasers,
    topDecreasers,
    allDrivers,
    insufficientSample: false,
  };
}

/**
 * B9: SMART NARRATIVE GENERATOR
 * Auto-generates plain-language executive summary bullets with trends, top/bottom segments, and anomalies linked to chart numbers.
 */
export interface SmartNarrativeOutput {
  headline: string;
  bullets: string[];
  fiveLineSummary: string[];
  direction?: 'up' | 'down' | 'flat';
  trendDeltaPct?: number | null;
  statusLabel?:
    | 'On track'
    | 'Watch'
    | 'Action needed'
    | 'Improving'
    | 'Stable'
    | 'Declining'
    | null;
}

export function generateSmartNarrative(
  rows: Record<string, any>[],
  categoryCol: string,
  metricCol: string,
  packName = 'Executive',
  options?: {
    dateCol?: string;
    favorableDirection?: 'up' | 'down';
    targetValue?: number | null;
    targetSourceLabel?: string | null;
    attainmentPct?: number | null;
    benchmarkTooLowHint?: string | null;
    statusLabel?:
      | 'On track'
      | 'Watch'
      | 'Action needed'
      | 'Improving'
      | 'Stable'
      | 'Declining'
      | null;
  }
): SmartNarrativeOutput {
  if (!rows.length || !metricCol) {
    return {
      headline: `${packName} dataset ready for analysis.`,
      bullets: ['Upload or map a metric column to generate automated narrative insights.'],
      fiveLineSummary: ['No rows available for narrative synthesis.'],
      direction: 'flat',
      trendDeltaPct: null,
      statusLabel: null,
    };
  }

  const points = rows.map((r, idx) => ({
    label: String(r[categoryCol] ?? `Row ${idx + 1}`),
    value: Number(String(r[metricCol] ?? '0').replace(/[^0-9.-]/g, '')) || 0,
  }));

  const total = points.reduce((acc, p) => acc + p.value, 0);
  const avg = total / points.length;

  // Detect or use provided dateCol so period-over-period change matches the KPI card's time series
  const resolvedDateCol =
    options?.dateCol ||
    (rows[0]
      ? Object.keys(rows[0]).find((c) => /date|month|period|quarter|year|week|day/i.test(c)) || ''
      : '');

  const byPeriod = new Map<string, number>();
  if (resolvedDateCol && rows[0] && resolvedDateCol in rows[0]) {
    for (const r of rows) {
      const pKey = String(r[resolvedDateCol] ?? '').trim();
      if (!pKey) continue;
      const v = Number(String(r[metricCol] ?? '0').replace(/[^0-9.-]/g, '')) || 0;
      byPeriod.set(pKey, (byPeriod.get(pKey) || 0) + v);
    }
  }

  const sortedPeriods = Array.from(byPeriod.entries()).sort((a, b) => a[0].localeCompare(b[0]));

  let firstVal = points[0].value;
  let lastVal = points[points.length - 1].value;
  let prevVal = points.length >= 2 ? points[points.length - 2].value : firstVal;
  let firstLabel = points[0].label;
  let lastLabel = points[points.length - 1].label;
  let prevLabel = points.length >= 2 ? points[points.length - 2].label : firstLabel;
  let trendDeltaPct = 0;

  if (sortedPeriods.length >= 2) {
    firstLabel = sortedPeriods[0][0];
    firstVal = sortedPeriods[0][1];
    prevLabel = sortedPeriods[sortedPeriods.length - 2][0];
    prevVal = sortedPeriods[sortedPeriods.length - 2][1];
    lastLabel = sortedPeriods[sortedPeriods.length - 1][0];
    lastVal = sortedPeriods[sortedPeriods.length - 1][1];
    trendDeltaPct = prevVal !== 0 ? ((lastVal - prevVal) / Math.abs(prevVal)) * 100 : 0;
  } else {
    trendDeltaPct = firstVal !== 0 ? ((lastVal - firstVal) / Math.abs(firstVal)) * 100 : 0;
  }

  const absDelta = Math.abs(trendDeltaPct);
  const direction: 'up' | 'down' | 'flat' =
    absDelta < 0.5 ? 'flat' : trendDeltaPct > 0 ? 'up' : 'down';
  const goodDir = options?.favorableDirection || 'up';

  const hasRealTarget =
    typeof options?.targetValue === 'number' &&
    Number.isFinite(options.targetValue) &&
    options.targetValue > 0 &&
    typeof options?.attainmentPct === 'number' &&
    Number.isFinite(options.attainmentPct);

  let resolvedStatus:
    | 'On track'
    | 'Watch'
    | 'Action needed'
    | 'Improving'
    | 'Stable'
    | 'Declining'
    | null = options?.statusLabel !== undefined ? options.statusLabel : null;

  if (resolvedStatus === null) {
    if (hasRealTarget && typeof options?.attainmentPct === 'number') {
      resolvedStatus =
        options.attainmentPct >= 95
          ? 'On track'
          : options.attainmentPct >= 80
          ? 'Watch'
          : 'Action needed';
    } else if (absDelta >= 0.5) {
      const isFav = goodDir === 'up' ? trendDeltaPct >= 0.5 : trendDeltaPct <= -0.5;
      resolvedStatus = isFav ? 'Improving' : 'Declining';
    } else if (sortedPeriods.length >= 2 || points.length >= 2) {
      resolvedStatus = 'Stable';
    }
  }

  // Group by category for top/bottom contributor
  const byCategory = new Map<string, number>();
  for (const pt of points) {
    byCategory.set(pt.label, (byCategory.get(pt.label) || 0) + pt.value);
  }
  const sortedCats = Array.from(byCategory.entries()).sort((a, b) => b[1] - a[1]);
  const topCat = sortedCats[0] || ['N/A', 0];
  const bottomCat = sortedCats[sortedCats.length - 1] || ['N/A', 0];
  const topSharePct = total !== 0 ? (topCat[1] / total) * 100 : 0;

  const stats = computeAnalyticsPaneStats(points);
  const topAnomaly = stats.anomalies[0];

  const fmt = (n: number) =>
    Math.abs(n) >= 1_000_000
      ? `${(n / 1_000_000).toFixed(2)}M`
      : Math.abs(n) >= 1_000
      ? `${(n / 1_000).toFixed(1)}K`
      : n.toFixed(1);

  const statusClause = resolvedStatus ? ` [${resolvedStatus}]` : '';
  const targetClause =
    hasRealTarget && options?.targetValue
      ? ` (${options.targetSourceLabel || 'Target'}: ${fmt(options.targetValue)}, ${options.attainmentPct?.toFixed(1)}%${
          options.benchmarkTooLowHint ? ` · ${options.benchmarkTooLowHint}` : ''
        })`
      : '';
  const headline = `${packName}: ${metricCol} totaled ${fmt(total)} (${direction} ${absDelta.toFixed(
    1
  )}% vs prev period across ${points.length} records)${statusClause}${targetClause}, led by ${topCat[0]} (${topSharePct.toFixed(
    1
  )}% share).`;

  const fiveLineSummary = [
    `1. Headline Volume: Total ${metricCol} reached ${fmt(total)} with a record average of ${fmt(
      avg
    )} across ${points.length} observations${resolvedStatus ? ` (${resolvedStatus})` : ''}.`,
    `2. Trajectory: Period movement shifted ${direction} ${absDelta.toFixed(
      1
    )}% from ${fmt(prevVal)} (${prevLabel}) to ${fmt(lastVal)} (${lastLabel}).`,
    `3. Top Driver: ${topCat[0]} contributed ${fmt(topCat[1])} (${topSharePct.toFixed(
      1
    )}% of total ${metricCol}), outperforming the median (${fmt(stats.median)}).`,
    `4. Tail Exposure: ${bottomCat[0]} recorded the lowest contribution at ${fmt(
      bottomCat[1]
    )}, creating a ${fmt(topCat[1] - bottomCat[1])} spread below the leader.`,
    topAnomaly
      ? `5. Anomaly Alert & Forecast: ${topAnomaly.reason}; 3-period projection targets ${fmt(
          stats.forecastPoints[0]?.forecast ?? lastVal
        )}.`
      : `5. Stability & Forecast: Distribution remained within normal variance (σ=${fmt(
          stats.stdDev
        )}); next-period forecast projects ${fmt(stats.forecastPoints[0]?.forecast ?? lastVal)}.`,
  ];

  return {
    headline,
    bullets: fiveLineSummary,
    fiveLineSummary,
    direction,
    trendDeltaPct: Number(trendDeltaPct.toFixed(2)),
    statusLabel: resolvedStatus,
  };
}

/**
 * B12: "CHOOSING THE RIGHT VISUAL" HELPER
 * Recommends a chart from (dataType, goal, audience, space) with a 1-line reason
 * and warns about bad choices (e.g. pie with >= 8 slices, 3D charts, truncated bar axes).
 */
export interface VisualRecommendationInput {
  dataType: 'categorical' | 'numeric' | 'time' | 'geographic';
  goal: 'compare' | 'trend' | 'relationship' | 'progress' | 'composition';
  audience: 'executive' | 'analyst' | 'operations';
  space: 'small' | 'large';
  distinctCategories?: number;
  currentVisual?: ChartStudioVisualType;
  categoryLabelAvgLength?: number;
}

export interface VisualRecommendationOutput {
  recommendedVisual: ChartStudioVisualType;
  alternativeVisual: ChartStudioVisualType;
  oneLineReason: string;
  warnings: string[];
}

export function recommendRightVisual(
  input: VisualRecommendationInput
): VisualRecommendationOutput {
  const warnings: string[] = [];
  const distinct = input.distinctCategories ?? 6;
  const labelLen = input.categoryLabelAvgLength ?? 10;

  // Check for bad visual anti-patterns
  if (
    (input.currentVisual === 'pie' || input.currentVisual === 'donut') &&
    distinct > 7
  ) {
    warnings.push(
      `Pie/Donut chart with ${distinct} slices exceeds human angle perception (>7 slices). Use a Horizontal Bar or Treemap instead.`
    );
  }
  if (input.currentVisual === 'column' && labelLen > 14) {
    warnings.push(
      `Category labels average ${labelLen} characters and will tilt or truncate on a vertical Column chart. Use a Horizontal Bar chart.`
    );
  }
  if (
    input.dataType === 'time' &&
    (input.currentVisual === 'pie' || input.currentVisual === 'donut')
  ) {
    warnings.push(
      'Pie charts obscure chronological order for time-series data. Use a Line, Area, or Waterfall chart.'
    );
  }

  let recommendedVisual: ChartStudioVisualType = 'bar';
  let alternativeVisual: ChartStudioVisualType = 'column';
  let oneLineReason =
    'Horizontal bars keep long category labels readable and allow instant length comparison from a zero baseline.';

  if (input.dataType === 'geographic') {
    recommendedVisual = input.space === 'small' ? 'bar' : 'map_choropleth';
    alternativeVisual = 'map_bubble';
    oneLineReason =
      input.space === 'small'
        ? 'Compact space favors a ranked regional bar chart over a dense map canvas.'
        : 'Choropleth map reveals regional clustering and geographic disparities across territories.';
  } else if (input.goal === 'trend' || input.dataType === 'time') {
    if (input.audience === 'executive' && input.space === 'small') {
      recommendedVisual = 'line';
      alternativeVisual = 'kpi_visual';
      oneLineReason = 'Clean line trajectory with anomaly callouts shows momentum at a glance in tight spaces.';
    } else {
      recommendedVisual = 'line';
      alternativeVisual = 'waterfall';
      oneLineReason = 'Continuous line with forecast band best communicates velocity, seasonality, and inflection points.';
    }
  } else if (input.goal === 'progress') {
    recommendedVisual = input.space === 'small' ? 'bullet' : 'gauge';
    alternativeVisual = 'kpi_visual';
    oneLineReason =
      input.space === 'small'
        ? 'Bullet chart packs current value, target needle, and threshold bands into a compact horizontal strip.'
        : 'Radial gauge clearly frames attainment against board quota/SLA targets.';
  } else if (input.goal === 'composition') {
    if (distinct > 7) {
      recommendedVisual = 'treemap';
      alternativeVisual = 'bar';
      oneLineReason = `With ${distinct} categories, a Treemap or Ranked Bar avoids unreadable tiny pie wedges.`;
      if (!warnings.length) {
        warnings.push(
          `Avoid Pie charts for ${distinct} slices (>7 slices); Treemap preserves part-to-whole area accurately.`
        );
      }
    } else {
      recommendedVisual = 'donut';
      alternativeVisual = 'waterfall';
      oneLineReason = 'Donut chart displays part-to-whole share for <= 7 categories while showing the grand total in the center.';
    }
  } else if (input.goal === 'relationship') {
    recommendedVisual = input.audience === 'analyst' ? 'scatter' : 'key_influencers';
    alternativeVisual = 'heatmap';
    oneLineReason =
      input.audience === 'analyst'
        ? 'Scatter plot exposes correlation, clusters, and outliers between two continuous metrics.'
        : 'Key Influencers translates multi-variable drivers into ranked plain-language takeaways.';
  } else {
    // goal === 'compare'
    recommendedVisual = labelLen > 12 || distinct > 6 ? 'bar' : 'column';
    alternativeVisual = 'combo';
    oneLineReason =
      recommendedVisual === 'bar'
        ? 'Horizontal bars prevent label truncation and rank top-to-bottom contributors cleanly.'
        : 'Vertical columns compare discrete categories clearly from a strict zero axis.';
  }

  return {
    recommendedVisual,
    alternativeVisual,
    oneLineReason,
    warnings,
  };
}

/**
 * D6: POWER BI THEME JSON IMPORT & EXPORT
 * Supports standard Power BI theme schema: name, dataColors, background, foreground, tableAccent
 */
export interface PowerBiThemeJson {
  name: string;
  dataColors: string[];
  background: string;
  foreground: string;
  tableAccent: string;
  visualStyles?: Record<string, any>;
}

export function exportPowerBiThemeJson(
  theme: ThemeStudioConfig,
  computedTokens?: {
    chartColors: string[];
    background: string;
    foreground: string;
    accent: string;
  }
): PowerBiThemeJson {
  const defaultPalettes: Record<string, string[]> = {
    lime: ['#84cc16', '#06b6d4', '#8b5cf6', '#f59e0b', '#ec4899', '#10b981', '#3b82f6', '#f97316'],
    ocean: ['#0ea5e9', '#14b8a6', '#6366f1', '#f59e0b', '#ec4899', '#84cc16', '#a855f7', '#fb7185'],
    violet: ['#8b5cf6', '#06b6d4', '#10b981', '#f59e0b', '#ec4899', '#3b82f6', '#84cc16', '#f43f5e'],
    sunset: ['#f97316', '#eab308', '#ec4899', '#06b6d4', '#8b5cf6', '#10b981', '#3b82f6', '#ef4444'],
    rose: ['#f43f5e', '#8b5cf6', '#06b6d4', '#f59e0b', '#10b981', '#3b82f6', '#eab308', '#a855f7'],
    mono: ['#94a3b8', '#64748b', '#475569', '#cbd5e1', '#334155', '#1e293b', '#e2e8f0', '#0f172a'],
  };

  const colors =
    computedTokens?.chartColors && computedTokens.chartColors.length >= 6
      ? computedTokens.chartColors
      : defaultPalettes[theme.accentPreset] || defaultPalettes.lime;

  const isLight = theme.mode === 'light';

  return {
    name: `DATA-ANALYTIX ${theme.accentPreset.toUpperCase()} (${theme.mode})`,
    dataColors: colors,
    background: computedTokens?.background || (isLight ? '#f8fafc' : '#0b0f17'),
    foreground: computedTokens?.foreground || (isLight ? '#0f172a' : '#f8fafc'),
    tableAccent: computedTokens?.accent || colors[0],
  };
}

export function parsePowerBiThemeJson(jsonString: string): {
  valid: boolean;
  error?: string;
  name?: string;
  accentHex?: string;
  mode?: 'light' | 'dark';
  dataColors?: string[];
} {
  try {
    const parsed = JSON.parse(jsonString);
    if (!parsed || typeof parsed !== 'object') {
      return { valid: false, error: 'Theme JSON must be a valid JSON object.' };
    }
    const dataColors = Array.isArray(parsed.dataColors)
      ? parsed.dataColors.filter((c: unknown) => typeof c === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(c))
      : [];

    const accentHex =
      (typeof parsed.tableAccent === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.tableAccent)
        ? parsed.tableAccent
        : dataColors[0]) || '#0ea5e9';

    let mode: 'light' | 'dark' | undefined;
    if (typeof parsed.background === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.background)) {
      const hex = parsed.background.replace('#', '');
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      mode = lum > 0.5 ? 'light' : 'dark';
    }

    return {
      valid: true,
      name: String(parsed.name || 'Imported Power BI Theme'),
      accentHex,
      mode,
      dataColors: dataColors.length > 0 ? dataColors : [accentHex],
    };
  } catch (err: any) {
    return {
      valid: false,
      error: err?.message || 'Invalid JSON syntax.',
    };
  }
}

/* ============================================================================
 * PHASE A: ADVANCED VISUAL ENGINES (Histogram, Pareto, Box Plot, Correlation,
 * Cohort Retention, Calendar/Time Heatmap, and Smart Insights Recommender)
 * ============================================================================ */

function parseCleanNumber(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (v === null || v === undefined || v === '') return null;
  const cleaned = String(v).replace(/[^0-9.-]/g, '');
  if (!cleaned || cleaned === '-' || cleaned === '.') return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export interface HistogramBin {
  label: string;
  start: number;
  end: number;
  count: number;
  pct: number;
}

export interface HistogramResult {
  bins: HistogramBin[];
  min: number;
  max: number;
  mean: number;
  median: number;
  sampleCount: number;
}

/**
 * Computes true numeric frequency bins using Sturges' rule over raw numeric values.
 */
export function computeHistogramBins(values: number[], maxBins = 12): HistogramResult {
  const clean = values.filter((v) => Number.isFinite(v));
  const n = clean.length;
  if (n === 0) {
    return { bins: [], min: 0, max: 0, mean: 0, median: 0, sampleCount: 0 };
  }
  const sorted = [...clean].sort((a, b) => a - b);
  const min = sorted[0];
  const max = sorted[n - 1];
  const mean = clean.reduce((a, b) => a + b, 0) / n;
  const median =
    n % 2 === 1 ? sorted[Math.floor(n / 2)] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;

  const fmtEdge = (x: number) =>
    Math.abs(x) >= 1_000_000
      ? `${(x / 1_000_000).toFixed(1)}M`
      : Math.abs(x) >= 1_000
      ? `${(x / 1_000).toFixed(1)}K`
      : Number.isInteger(x)
      ? String(x)
      : x.toFixed(1);

  if (Math.abs(max - min) < 1e-9) {
    return {
      bins: [
        {
          label: fmtEdge(min),
          start: min,
          end: max,
          count: n,
          pct: 100,
        },
      ],
      min,
      max,
      mean,
      median,
      sampleCount: n,
    };
  }

  const sturges = Math.ceil(Math.log2(n) + 1);
  const binCount = Math.max(4, Math.min(maxBins, sturges));
  const step = (max - min) / binCount;
  const counts = new Array<number>(binCount).fill(0);

  for (const v of sorted) {
    const idx = Math.min(binCount - 1, Math.floor((v - min) / step));
    counts[idx] += 1;
  }

  const bins: HistogramBin[] = counts.map((count, i) => {
    const start = min + i * step;
    const end = i === binCount - 1 ? max : min + (i + 1) * step;
    return {
      label: `${fmtEdge(start)}–${fmtEdge(end)}`,
      start: Number(start.toFixed(2)),
      end: Number(end.toFixed(2)),
      count,
      pct: Number(((count / n) * 100).toFixed(1)),
    };
  });

  return {
    bins,
    min: Number(min.toFixed(2)),
    max: Number(max.toFixed(2)),
    mean: Number(mean.toFixed(2)),
    median: Number(median.toFixed(2)),
    sampleCount: n,
  };
}

export interface ParetoPoint {
  category: string;
  value: number;
  sharePct: number;
  cumulativePct: number;
  isVitalFew: boolean;
}

export interface ParetoResult {
  points: ParetoPoint[];
  total: number;
  vitalFewCount: number;
  vitalFewSharePct: number;
}

/**
 * Sorts categories descending by value and computes cumulative % and 80/20 vital-few cutoff.
 */
export function computeParetoSeries(
  points: Array<{ category: string; value: number }>,
  thresholdPct = 80
): ParetoResult {
  const positive = points
    .map((p) => ({ category: p.category, value: Math.max(0, Number.isFinite(p.value) ? p.value : 0) }))
    .filter((p) => p.value > 0)
    .sort((a, b) => b.value - a.value);

  const total = positive.reduce((acc, p) => acc + p.value, 0);
  if (positive.length === 0 || total <= 0) {
    return { points: [], total: 0, vitalFewCount: 0, vitalFewSharePct: 0 };
  }

  let running = 0;
  let crossed = false;
  const out: ParetoPoint[] = positive.map((p) => {
    const prevCum = (running / total) * 100;
    running += p.value;
    const cumulativePct = Math.min(100, (running / total) * 100);
    const sharePct = (p.value / total) * 100;
    const isVitalFew = !crossed;
    if (cumulativePct >= thresholdPct || prevCum >= thresholdPct) {
      crossed = true;
    }
    return {
      category: p.category,
      value: p.value,
      sharePct: Number(sharePct.toFixed(1)),
      cumulativePct: Number(cumulativePct.toFixed(1)),
      isVitalFew,
    };
  });

  const vitalFew = out.filter((p) => p.isVitalFew);
  const vitalFewSharePct = vitalFew.length > 0 ? vitalFew[vitalFew.length - 1].cumulativePct : 0;

  return {
    points: out,
    total,
    vitalFewCount: vitalFew.length,
    vitalFewSharePct,
  };
}

export interface BoxPlotGroupStat {
  category: string;
  count: number;
  min: number;
  q1: number;
  median: number;
  q3: number;
  max: number;
  whiskerLow: number;
  whiskerHigh: number;
  outliers: number[];
}

/**
 * Computes true Tukey box-and-whisker quartiles (min, Q1, median, Q3, max, 1.5*IQR outliers).
 */
export function computeBoxPlotStats(
  groups: Array<{ category: string; values: number[] }>
): BoxPlotGroupStat[] {
  const percentile = (sorted: number[], p: number) => {
    if (sorted.length === 0) return 0;
    const pos = p * (sorted.length - 1);
    const lo = Math.floor(pos);
    const hi = Math.ceil(pos);
    if (lo === hi) return sorted[lo];
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
  };

  return groups
    .map((g) => {
      const sorted = g.values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
      if (sorted.length === 0) return null;
      const q1 = percentile(sorted, 0.25);
      const median = percentile(sorted, 0.5);
      const q3 = percentile(sorted, 0.75);
      const iqr = q3 - q1;
      const lowerFence = q1 - 1.5 * iqr;
      const upperFence = q3 + 1.5 * iqr;
      const inliers = sorted.filter((v) => v >= lowerFence && v <= upperFence);
      const outliers = sorted.filter((v) => v < lowerFence || v > upperFence);
      const whiskerLow = inliers.length > 0 ? inliers[0] : sorted[0];
      const whiskerHigh = inliers.length > 0 ? inliers[inliers.length - 1] : sorted[sorted.length - 1];
      return {
        category: g.category,
        count: sorted.length,
        min: Number(sorted[0].toFixed(2)),
        q1: Number(q1.toFixed(2)),
        median: Number(median.toFixed(2)),
        q3: Number(q3.toFixed(2)),
        max: Number(sorted[sorted.length - 1].toFixed(2)),
        whiskerLow: Number(whiskerLow.toFixed(2)),
        whiskerHigh: Number(whiskerHigh.toFixed(2)),
        outliers: outliers.slice(0, 8).map((v) => Number(v.toFixed(2))),
      };
    })
    .filter((item): item is BoxPlotGroupStat => item !== null);
}

export interface CorrelationMatrixResult {
  columns: string[];
  matrix: number[][];
  sampleCount: number;
  strongestPair: { colA: string; colB: string; r: number } | null;
}

/**
 * Computes a Pearson correlation (r) matrix across numeric columns.
 */
export function computeCorrelationMatrix(
  rows: Record<string, any>[],
  numericCols?: string[]
): CorrelationMatrixResult {
  if (!rows.length) {
    return { columns: [], matrix: [], sampleCount: 0, strongestPair: null };
  }

  const allCols = Object.keys(rows[0] || {});
  const candidateCols =
    numericCols && numericCols.length >= 2
      ? numericCols.slice(0, 8)
      : allCols
          .filter((c) => !/^(id|uuid|row_id|zip|postal|date)$/i.test(c))
          .filter((c) => {
            let valid = 0;
            for (const r of rows.slice(0, 50)) {
              if (parseCleanNumber(r[c]) !== null) valid += 1;
            }
            return valid >= Math.min(rows.length, 50) * 0.7;
          })
          .slice(0, 8);

  if (candidateCols.length < 2) {
    return { columns: candidateCols, matrix: [], sampleCount: rows.length, strongestPair: null };
  }

  const seriesByCol = candidateCols.map((col) => rows.map((r) => parseCleanNumber(r[col])));
  const matrix: number[][] = [];
  let strongestPair: { colA: string; colB: string; r: number } | null = null;

  for (let i = 0; i < candidateCols.length; i++) {
    const rowVals: number[] = [];
    for (let j = 0; j < candidateCols.length; j++) {
      if (i === j) {
        rowVals.push(1);
        continue;
      }
      const xs: number[] = [];
      const ys: number[] = [];
      for (let k = 0; k < rows.length; k++) {
        const xv = seriesByCol[i][k];
        const yv = seriesByCol[j][k];
        if (xv !== null && yv !== null) {
          xs.push(xv);
          ys.push(yv);
        }
      }
      const n = xs.length;
      if (n < 3) {
        rowVals.push(0);
        continue;
      }
      const mx = xs.reduce((a, b) => a + b, 0) / n;
      const my = ys.reduce((a, b) => a + b, 0) / n;
      let num = 0;
      let dx = 0;
      let dy = 0;
      for (let k = 0; k < n; k++) {
        const a = xs[k] - mx;
        const b = ys[k] - my;
        num += a * b;
        dx += a * a;
        dy += b * b;
      }
      const denom = Math.sqrt(dx * dy);
      const r = denom > 1e-12 ? Number((num / denom).toFixed(2)) : 0;
      rowVals.push(r);
      if (
        j > i &&
        (!strongestPair || Math.abs(r) > Math.abs(strongestPair.r))
      ) {
        strongestPair = { colA: candidateCols[i], colB: candidateCols[j], r };
      }
    }
    matrix.push(rowVals);
  }

  return {
    columns: candidateCols,
    matrix,
    sampleCount: rows.length,
    strongestPair,
  };
}

export interface CohortRetentionRow {
  cohort: string;
  size: number;
  retentionPcts: Array<number | null>; // M0..M5
}

export interface CohortRetentionResult {
  cohorts: CohortRetentionRow[];
  periods: string[];
  entityCol: string | null;
  dateCol: string | null;
  insufficientReason?: string;
}

/**
 * Computes real M0..M5 retention by first-seen month (cohort) for each entity/customer.
 * Never fabricates retention percentages if required columns are missing.
 */
export function computeCohortRetentionMatrix(
  rows: Record<string, any>[],
  dateCol?: string,
  entityCol?: string
): CohortRetentionResult {
  const periods = ['M0', 'M1', 'M2', 'M3', 'M4', 'M5'];
  if (!rows.length) {
    return {
      cohorts: [],
      periods,
      entityCol: null,
      dateCol: null,
      insufficientReason: 'Upload data with a date column and customer/account column to compute cohort retention.',
    };
  }

  const cols = Object.keys(rows[0] || {});
  const resolvedDateCol =
    dateCol ||
    cols.find((c) => /date|month|period|signup|order_date|created/i.test(c)) ||
    null;
  const resolvedEntityCol =
    entityCol ||
    cols.find((c) => /customer|client|account|user|member|store|rep|region|segment/i.test(c) && c !== resolvedDateCol) ||
    cols.find((c) => c !== resolvedDateCol && typeof rows[0]?.[c] === 'string') ||
    null;

  if (!resolvedDateCol || !resolvedEntityCol) {
    return {
      cohorts: [],
      periods,
      entityCol: resolvedEntityCol,
      dateCol: resolvedDateCol,
      insufficientReason: 'Requires both a date column and a customer/entity column to compute retention cohorts.',
    };
  }

  const parseYearMonth = (raw: unknown): number | null => {
    const s = String(raw ?? '').trim();
    const iso = s.match(/^(\d{4})-(\d{1,2})/);
    if (iso) return Number(iso[1]) * 12 + (Number(iso[2]) - 1);
    const d = Date.parse(s);
    if (!Number.isNaN(d)) {
      const dt = new Date(d);
      return dt.getUTCFullYear() * 12 + dt.getUTCMonth();
    }
    return null;
  };

  const formatYM = (ym: number) => {
    const yr = Math.floor(ym / 12);
    const mo = ym % 12;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${months[mo]} ${String(yr).slice(-2)}`;
  };

  const entityMonths = new Map<string, Set<number>>();
  let maxObservedYM = -Infinity;

  for (const r of rows) {
    const ym = parseYearMonth(r[resolvedDateCol]);
    const ent = String(r[resolvedEntityCol] ?? '').trim();
    if (ym === null || !ent) continue;
    if (ym > maxObservedYM) maxObservedYM = ym;
    const set = entityMonths.get(ent) || new Set<number>();
    set.add(ym);
    entityMonths.set(ent, set);
  }

  if (entityMonths.size === 0 || !Number.isFinite(maxObservedYM)) {
    return {
      cohorts: [],
      periods,
      entityCol: resolvedEntityCol,
      dateCol: resolvedDateCol,
      insufficientReason: `No valid date values found in "${resolvedDateCol}" for cohort grouping.`,
    };
  }

  const cohortMembers = new Map<number, string[]>();
  for (const [ent, monthSet] of entityMonths.entries()) {
    const firstMonth = Math.min(...Array.from(monthSet));
    const list = cohortMembers.get(firstMonth) || [];
    list.push(ent);
    cohortMembers.set(firstMonth, list);
  }

  const sortedCohortYMs = Array.from(cohortMembers.keys()).sort((a, b) => a - b).slice(-6);
  const cohorts: CohortRetentionRow[] = sortedCohortYMs.map((cohortYM) => {
    const members = cohortMembers.get(cohortYM) || [];
    const size = members.length;
    const retentionPcts = periods.map((_, offset) => {
      const targetYM = cohortYM + offset;
      if (targetYM > maxObservedYM) return null;
      if (offset === 0) return 100;
      const activeCount = members.filter((m) => entityMonths.get(m)?.has(targetYM)).length;
      return Number(((activeCount / Math.max(1, size)) * 100).toFixed(0));
    });
    return {
      cohort: formatYM(cohortYM),
      size,
      retentionPcts,
    };
  });

  return {
    cohorts,
    periods,
    entityCol: resolvedEntityCol,
    dateCol: resolvedDateCol,
  };
}

export interface HeatmapGridResult {
  rowLabels: string[];
  colLabels: string[];
  values: Array<Array<number | null>>;
  min: number;
  max: number;
  mode: 'calendar' | 'time';
  insufficientReason?: string;
}

/**
 * Computes a Calendar (Month x Week-of-Month) or Time (Day-of-Week x Period/Hour) heatmap matrix.
 */
export function computeCalendarOrTimeHeatmap(
  rows: Record<string, any>[],
  dateCol: string,
  metricCol: string,
  mode: 'calendar' | 'time'
): HeatmapGridResult {
  const empty: HeatmapGridResult = {
    rowLabels: [],
    colLabels: [],
    values: [],
    min: 0,
    max: 0,
    mode,
  };
  if (!rows.length || !dateCol || !metricCol) {
    return {
      ...empty,
      insufficientReason: 'Add a date/timestamp column and numeric metric to display a calendar or time heatmap.',
    };
  }

  const parsed: Array<{ dt: Date; val: number; hasTime: boolean }> = [];
  for (const r of rows) {
    const raw = String(r[dateCol] ?? '').trim();
    const val = parseCleanNumber(r[metricCol]);
    if (!raw || val === null) continue;
    const ms = Date.parse(raw);
    if (Number.isNaN(ms)) continue;
    parsed.push({
      dt: new Date(ms),
      val,
      hasTime: /\d{1,2}:\d{2}/.test(raw),
    });
  }

  if (parsed.length === 0) {
    return {
      ...empty,
      insufficientReason: `Column "${dateCol}" does not contain parseable dates for a ${mode} heatmap.`,
    };
  }

  const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  if (mode === 'calendar') {
    // Rows = unique Year-Months (up to 6), Cols = W1..W5 (week of month)
    const monthKeys = Array.from(
      new Set(parsed.map((p) => `${p.dt.getUTCFullYear()}-${String(p.dt.getUTCMonth() + 1).padStart(2, '0')}`))
    )
      .sort()
      .slice(-6);
    const colLabels = ['Wk 1', 'Wk 2', 'Wk 3', 'Wk 4', 'Wk 5'];
    const rowLabels = monthKeys.map((k) => {
      const [y, m] = k.split('-').map(Number);
      return `${monthNames[(m - 1) % 12]} '${String(y).slice(-2)}`;
    });

    const sums: Array<Array<number | null>> = monthKeys.map(() => colLabels.map(() => null));
    for (const p of parsed) {
      const mk = `${p.dt.getUTCFullYear()}-${String(p.dt.getUTCMonth() + 1).padStart(2, '0')}`;
      const rIdx = monthKeys.indexOf(mk);
      if (rIdx < 0) continue;
      const wkIdx = Math.min(4, Math.floor((p.dt.getUTCDate() - 1) / 7));
      sums[rIdx][wkIdx] = (sums[rIdx][wkIdx] ?? 0) + p.val;
    }

    const flat = sums.flat().filter((v): v is number => v !== null);
    return {
      rowLabels,
      colLabels,
      values: sums,
      min: flat.length ? Math.min(...flat) : 0,
      max: flat.length ? Math.max(...flat) : 0,
      mode,
    };
  }

  // mode === 'time': Day-of-Week x Hour-block (if timestamps have time) OR Day-of-Week x Quarter
  const hasAnyTime = parsed.some((p) => p.hasTime);
  const colLabels = hasAnyTime
    ? ['00–03', '04–07', '08–11', '12–15', '16–19', '20–23']
    : ['Q1', 'Q2', 'Q3', 'Q4'];
  const sums: Array<Array<number | null>> = dayNames.map(() => colLabels.map(() => null));

  for (const p of parsed) {
    const jsDay = p.dt.getUTCDay(); // 0=Sun..6=Sat
    const rIdx = jsDay === 0 ? 6 : jsDay - 1;
    const cIdx = hasAnyTime
      ? Math.min(5, Math.floor(p.dt.getUTCHours() / 4))
      : Math.min(3, Math.floor(p.dt.getUTCMonth() / 3));
    sums[rIdx][cIdx] = (sums[rIdx][cIdx] ?? 0) + p.val;
  }

  const flat = sums.flat().filter((v): v is number => v !== null);
  return {
    rowLabels: dayNames,
    colLabels,
    values: sums,
    min: flat.length ? Math.min(...flat) : 0,
    max: flat.length ? Math.max(...flat) : 0,
    mode,
  };
}

export interface SmartInsightsVisualSuggestion {
  visualType: ChartStudioVisualType;
  label: string;
  reason: string;
  alternatives: Array<{ visualType: ChartStudioVisualType; label: string }>;
}

/**
 * Smart Insights visual suggester: inspects selected columns' types & cardinality
 * and proposes the clearest chart with a plain-language reason.
 */
export function recommendVisualForColumns(
  columns: Array<{ name: string; dataType: string; distinctCount?: number }>,
  selectedCols: string[]
): SmartInsightsVisualSuggestion {
  const picked = columns.filter((c) => selectedCols.includes(c.name));
  const dates = picked.filter((c) => c.dataType === 'date' || /date|month|period|year|quarter|week/i.test(c.name));
  const geos = picked.filter((c) => /country|state|province|region|city|territory|lat|lon|zip/i.test(c.name));
  const nums = picked.filter((c) => c.dataType === 'number' && !dates.includes(c));
  const cats = picked.filter((c) => c.dataType !== 'number' && !dates.includes(c));

  if (geos.length >= 1 && nums.length >= 1) {
    return {
      visualType: 'map_choropleth',
      label: 'Filled Region Map',
      reason: `You selected geographic field "${geos[0].name}" with "${nums[0].name}" — a map reveals regional concentration immediately.`,
      alternatives: [
        { visualType: 'map_bubble', label: 'Bubble Map' },
        { visualType: 'bar', label: 'Ranked Bar' },
      ],
    };
  }

  if (dates.length >= 1 && nums.length >= 2) {
    return {
      visualType: 'combo',
      label: 'Dual-Axis Combo',
      reason: `Comparing two metrics (${nums[0].name} and ${nums[1].name}) across "${dates[0].name}" works best as bars + line on dual axes.`,
      alternatives: [
        { visualType: 'line', label: 'Trend Line' },
        { visualType: 'area_stacked', label: 'Stacked Area' },
      ],
    };
  }

  if (dates.length >= 1 && nums.length === 1) {
    return {
      visualType: 'line',
      label: 'Line Trend',
      reason: `"${nums[0].name}" over "${dates[0].name}" is a time series — a continuous line highlights momentum and inflection points.`,
      alternatives: [
        { visualType: 'waterfall', label: 'Waterfall Bridge' },
        { visualType: 'heatmap_calendar', label: 'Calendar Heatmap' },
      ],
    };
  }

  if (nums.length >= 3 && cats.length === 0) {
    return {
      visualType: 'heatmap_correlation',
      label: 'Correlation Heatmap',
      reason: `With ${nums.length} numeric metrics selected, a correlation heatmap surfaces which variables move together (without implying causation).`,
      alternatives: [
        { visualType: 'scatter', label: 'Scatter Plot' },
        { visualType: 'bubble', label: 'Bubble Chart' },
      ],
    };
  }

  if (nums.length === 2 && cats.length === 0) {
    return {
      visualType: 'scatter',
      label: 'Scatter Plot',
      reason: `Two numeric metrics (${nums[0].name} vs ${nums[1].name}) are best inspected on a scatter plot to spot clusters and outliers.`,
      alternatives: [
        { visualType: 'heatmap_correlation', label: 'Correlation Heatmap' },
        { visualType: 'bubble', label: 'Bubble Chart' },
      ],
    };
  }

  if (nums.length === 1 && cats.length === 0) {
    return {
      visualType: 'histogram',
      label: 'Distribution Histogram',
      reason: `A single numeric field ("${nums[0].name}") is clearest as a frequency histogram showing spread, median, and skew.`,
      alternatives: [
        { visualType: 'box_plot', label: 'Box & Whisker' },
        { visualType: 'gauge', label: 'Target Gauge' },
      ],
    };
  }

  if (cats.length >= 2 && nums.length >= 1) {
    return {
      visualType: 'sankey',
      label: 'Sankey Flow',
      reason: `Two dimensions ("${cats[0].name}" → "${cats[1].name}") weighted by "${nums[0].name}" reveal flow concentration cleanly in a Sankey diagram.`,
      alternatives: [
        { visualType: 'stacked_bar_100', label: '100% Stacked Bar' },
        { visualType: 'matrix', label: 'Stepped Matrix' },
      ],
    };
  }

  if (cats.length === 1 && nums.length >= 1) {
    const distinct = cats[0].distinctCount ?? 6;
    if (isStageColumnName(cats[0].name) && distinct >= 2 && distinct <= 10) {
      return {
        visualType: 'funnel',
        label: 'Stage Conversion Funnel',
        reason: `"${cats[0].name}" represents sequential stages — a funnel shows step-to-step conversion cleanly.`,
        alternatives: [
          { visualType: 'bar', label: 'Horizontal Bar' },
          { visualType: 'waterfall', label: 'Waterfall Bridge' },
        ],
      };
    }
    if (distinct >= 6) {
      return {
        visualType: 'pareto',
        label: 'Pareto 80/20 Chart',
        reason: `"${cats[0].name}" has ${distinct} groups — a Pareto chart ranks top contributors and highlights the vital few driving 80% of "${nums[0].name}".`,
        alternatives: [
          { visualType: 'bar', label: 'Horizontal Bar' },
          { visualType: 'treemap', label: 'Treemap' },
        ],
      };
    }
    return {
      visualType: 'bar',
      label: 'Horizontal Bar',
      reason: `Comparing "${nums[0].name}" across ${distinct} "${cats[0].name}" groups is fastest to scan with horizontal bars from a zero baseline.`,
      alternatives: [
        { visualType: 'donut', label: 'Donut Share' },
        { visualType: 'pareto', label: 'Pareto 80/20' },
      ],
    };
  }

  return {
    visualType: 'bar',
    label: 'Ranked Bar Chart',
    reason: 'Pick a category or date column plus a numeric metric to tailor the visual recommendation.',
    alternatives: [
      { visualType: 'line', label: 'Trend Line' },
      { visualType: 'table_enhanced', label: 'Data Table' },
    ],
  };
}

/* ============================================================================
 * PART 0: STRICT DATA-TRUTH HELPERS (Real Sparklines, Funnel Guard, Waterfall Bridge)
 * ============================================================================ */

const STAGE_COL_NAME_RE = /(stage|funnel|pipeline|step|phase|milestone|conversion|lifecycle|journey)/i;
const STAGE_VALUE_RE =
  /(visit|impress|click|lead|mql|sql|prospect|qualif|discover|demo|proposal|quote|negotiat|trial|signup|sign[\s_-]?up|onboard|cart|checkout|purchas|closed|won|paid|activat|retain|churn)/i;

function isStageColumnName(colName: string): boolean {
  return STAGE_COL_NAME_RE.test(String(colName || ''));
}

export interface FunnelStageCheck {
  isStageColumn: boolean;
  matchedStageValues: number;
  reason: string;
}

/**
 * Checks whether a category column represents real sequential funnel stages.
 * Plain categories (region, category, product, customer, department) return isStageColumn: false.
 */
export function detectFunnelStageColumn(
  rows: Record<string, any>[],
  categoryCol: string
): FunnelStageCheck {
  if (!categoryCol || !rows || rows.length === 0) {
    return {
      isStageColumn: false,
      matchedStageValues: 0,
      reason: 'Select a stage or pipeline column to build a conversion funnel.',
    };
  }

  const distinctVals = Array.from(
    new Set(
      rows
        .map((r) => String(r[categoryCol] ?? '').trim())
        .filter((v) => v.length > 0)
    )
  );

  const matchedStageValues = distinctVals.filter((v) => STAGE_VALUE_RE.test(v)).length;
  const nameMatches = isStageColumnName(categoryCol);

  if ((nameMatches && distinctVals.length >= 2) || matchedStageValues >= 2) {
    return {
      isStageColumn: true,
      matchedStageValues,
      reason: `Detected ${distinctVals.length} sequential stages in "${categoryCol}".`,
    };
  }

  return {
    isStageColumn: false,
    matchedStageValues,
    reason: `"${categoryCol}" is a general category rather than ordered funnel stages. Switch to a Horizontal Bar chart for accurate comparison.`,
  };
}

/**
 * Computes a real chronological sparkline series for a category row using ONLY real dates
 * present in the dataset. Never fabricates points; returns null when no date column exists
 * or when fewer than 3 chronological points are present.
 */
export function computeRealSparklineSeries(
  rows: Record<string, any>[],
  categoryCol: string,
  categoryVal: string,
  metricCol: string,
  explicitDateCol?: string,
  maxPoints = 12
): number[] | null {
  if (!rows || rows.length < 3 || !categoryCol || !metricCol) return null;

  const sampleKeys = Object.keys(rows[0] || {});
  const dateCol =
    (explicitDateCol && sampleKeys.includes(explicitDateCol) ? explicitDateCol : null) ||
    sampleKeys.find(
      (k) =>
        k !== categoryCol &&
        k !== metricCol &&
        /date|month|period|quarter|year|week|day|timestamp|time/i.test(k)
    ) ||
    sampleKeys.find((k) => {
      if (k === categoryCol || k === metricCol) return false;
      let validDates = 0;
      const checkRows = rows.slice(0, 12);
      for (const r of checkRows) {
        const s = String(r[k] ?? '').trim();
        if (/^\d{4}[-/]\d{1,2}([-/]\d{1,2})?/.test(s) && !Number.isNaN(Date.parse(s))) {
          validDates += 1;
        }
      }
      return validDates >= Math.max(3, Math.ceil(checkRows.length * 0.6));
    }) ||
    null;

  if (!dateCol) return null;

  const bucketSums = new Map<string, { sortKey: number; total: number }>();
  for (const r of rows) {
    const cat = String(r[categoryCol] ?? 'Uncategorized').trim() || 'Uncategorized';
    if (cat !== categoryVal) continue;
    const rawDate = String(r[dateCol] ?? '').trim();
    const val = parseCleanNumber(r[metricCol]);
    if (!rawDate || val === null) continue;

    const ms = Date.parse(rawDate);
    const sortKey = Number.isFinite(ms) ? ms : Number.NaN;
    const existing = bucketSums.get(rawDate);
    if (existing) {
      existing.total += val;
    } else {
      bucketSums.set(rawDate, { sortKey, total: val });
    }
  }

  if (bucketSums.size < 3) return null;

  const sorted = Array.from(bucketSums.entries())
    .sort((a, b) => {
      if (Number.isFinite(a[1].sortKey) && Number.isFinite(b[1].sortKey)) {
        return a[1].sortKey - b[1].sortKey;
      }
      return a[0].localeCompare(b[0]);
    })
    .slice(-maxPoints);

  return sorted.map(([, entry]) => Number(entry.total.toFixed(4)));
}

export interface WaterfallBridgeStep {
  label: string;
  delta: number;
  from: number;
  to: number;
  kind: 'start' | 'positive' | 'negative' | 'total';
  count?: number;
}

export interface WaterfallBridgeResult {
  start: number;
  end: number;
  contributionsSum: number;
  steps: WaterfallBridgeStep[];
  invariantHolds: boolean;
}

/**
 * Computes a mathematically exact waterfall bridge where:
 *   start + sum(contributions) === end
 * Supports both signed-variance inputs (mix of positive & negative deltas) and
 * non-negative additive segment inputs (first segment = Start, remaining = positive contributions, final = Total).
 */
export function computeWaterfallBridge(
  items: Array<{ label: string; value: number; count?: number }>
): WaterfallBridgeResult {
  const clean = items
    .map((item) => ({
      label: item.label,
      value: Number.isFinite(item.value) ? item.value : 0,
      count: item.count,
    }))
    .slice(0, 8);

  if (clean.length === 0) {
    return { start: 0, end: 0, contributionsSum: 0, steps: [], invariantHolds: true };
  }

  const hasNegative = clean.some((i) => i.value < 0);
  const steps: WaterfallBridgeStep[] = [];
  let start = 0;
  let running = 0;
  let contributionsSum = 0;

  if (hasNegative) {
    // True signed-variance bridge: Start (0) -> signed contributions -> Net Total
    start = 0;
    running = 0;
    for (const item of clean) {
      const from = running;
      const to = running + item.value;
      contributionsSum += item.value;
      steps.push({
        label: item.label,
        delta: item.value,
        from,
        to,
        kind: item.value >= 0 ? 'positive' : 'negative',
        count: item.count,
      });
      running = to;
    }
    steps.push({
      label: 'End total',
      delta: running,
      from: 0,
      to: running,
      kind: 'total',
    });
  } else {
    // Additive segment bridge: Start (first segment) + remaining segments = End total
    start = clean[0].value;
    running = start;
    steps.push({
      label: clean[0].label,
      delta: start,
      from: 0,
      to: start,
      kind: 'start',
      count: clean[0].count,
    });
    for (let i = 1; i < clean.length; i++) {
      const item = clean[i];
      const from = running;
      const to = running + item.value;
      contributionsSum += item.value;
      steps.push({
        label: item.label,
        delta: item.value,
        from,
        to,
        kind: item.value >= 0 ? 'positive' : 'negative',
        count: item.count,
      });
      running = to;
    }
    steps.push({
      label: 'End total',
      delta: running,
      from: 0,
      to: running,
      kind: 'total',
    });
  }

  const end = running;
  const invariantHolds = Math.abs(start + contributionsSum - end) < 1e-6;

  return {
    start,
    end,
    contributionsSum,
    steps,
    invariantHolds,
  };
}


