/**
 * SHARED CHART STUDIO VISUAL RENDERER (Parts B1–B12, C, D1–D7)
 * One unified chart & visual component used across Dashboard Builder, Analytics Packs,
 * Executive Dashboard, VIP Boardroom Dashboards, and Reports.
 * Zero extra dependencies: pure responsive SVG + d3 reading semantic theme tokens (--chart-1..8, --accent, --bg-*, --text-*).
 */

import React, { useMemo, useState, Suspense } from 'react';
import {
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Sparkles,
  ChevronRight,
  ChevronDown,
  Target,
  Calendar,
  HelpCircle,
} from 'lucide-react';
import {
  ChartStudioVisualType,
  VisualCalculationType,
  applyVisualCalculation,
  computeAnalyticsPaneStats,
  computeKeyInfluencers,
  computeRealSparklineSeries,
  computeWaterfallBridge,
  detectFunnelStageColumn,
  generateSmartNarrative,
} from '../../engine/chartStudioEngine';
import {
  compareChronologicalValues,
  evaluateUnifiedKpiStatus,
  humanizeColumnLabel,
  isTimeAxisColumn,
} from '../../analytics/engine';
import { GeoScopeId } from './geo/geoDataLazy';
import { VisualActionMenu, VisualActionDataRow } from './VisualActionMenu';
import {
  ParetoVisual,
  HistogramVisual,
  TrueBoxPlotVisual,
  StackedBarVisual,
  RibbonVisual,
  SankeyVisual,
  HeatmapMatrixVisual,
} from './AdvancedVisuals';

const LazyOfflineGeoMap = React.lazy(() => import('./geo/OfflineGeoMap'));

export interface AnalyticsPaneConfig {
  showAverage?: boolean;
  showMedian?: boolean;
  showMinMax?: boolean;
  showP90?: boolean;
  constantLineValue?: number | null;
  showForecast?: boolean;
  showAnomalies?: boolean;
  showErrorBars?: boolean;
}

export interface ChartStudioVisualProps {
  visualType: ChartStudioVisualType;
  rows: Record<string, any>[];
  categoryCol: string;
  metricCol: string;
  secondaryMetricCol?: string;
  sizeCol?: string;
  groupCol?: string;
  startDateCol?: string;
  endDateCol?: string;
  progressCol?: string;
  targetValue?: number;
  targetSource?: 'user' | 'column' | 'pack' | null;
  packName?: string;
  favorableDirection?: 'up' | 'down';
  prevPeriodDeltaPct?: number | null;
  onSetTargetRequest?: () => void;
  title?: string;
  subtitle?: string;
  height?: number;
  visualCalc?: VisualCalculationType;
  analyticsPane?: AnalyticsPaneConfig;
  smallMultiplesCol?: string;
  geoScope?: GeoScopeId;
  selectedCategory?: string | null;
  onCategorySelect?: (categoryValue: string) => void;
  onSwitchVisualType?: (nextType: ChartStudioVisualType) => void;
  showControls?: boolean;
  missingColumnMessage?: string;
}

const CHART_TOKEN_PALETTE = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
  'var(--chart-6)',
  'var(--chart-7)',
  'var(--chart-8)',
];

function fmtCompact(val: number): string {
  if (!Number.isFinite(val)) return '0';
  const abs = Math.abs(val);
  if (abs >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `${(val / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${(val / 1_000).toFixed(1)}K`;
  return Number.isInteger(val) ? String(val) : val.toFixed(1);
}

function toNum(v: unknown): number {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  const cleaned = String(v ?? '0').replace(/[^0-9.-]/g, '');
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

export const ChartStudioVisual: React.FC<ChartStudioVisualProps> = ({
  visualType: visualTypeProp,
  rows,
  categoryCol,
  metricCol,
  secondaryMetricCol,
  sizeCol,
  groupCol,
  startDateCol,
  endDateCol,
  progressCol,
  targetValue,
  targetSource = null,
  packName,
  favorableDirection = 'up',
  prevPeriodDeltaPct = null,
  onSetTargetRequest,
  onSwitchVisualType,
  title,
  subtitle,
  height = 310,
  visualCalc = 'none',
  analyticsPane,
  smallMultiplesCol,
  geoScope,
  selectedCategory,
  onCategorySelect,
  showControls = false,
  missingColumnMessage,
}) => {
  const [overrideVisualType, setOverrideVisualType] = useState<ChartStudioVisualType | null>(null);
  React.useEffect(() => {
    setOverrideVisualType(null);
  }, [visualTypeProp]);
  const visualType: ChartStudioVisualType = overrideVisualType ?? visualTypeProp;

  const [inlineTarget, setInlineTarget] = useState<number | null>(null);
  const [isEditingTarget, setIsEditingTarget] = useState(false);
  const [targetDraft, setTargetDraft] = useState('');

  const [localCalc, setLocalCalc] = useState<VisualCalculationType>(visualCalc);
  const [localAnalytics, setLocalAnalytics] = useState<AnalyticsPaneConfig>(
    analyticsPane || {
      showAverage: false,
      showForecast: false,
      showAnomalies: true,
    }
  );
  const [showAllSmallMultiples, setShowAllSmallMultiples] = useState(false);
  const [expandedMatrixRows, setExpandedMatrixRows] = useState<Record<string, boolean>>({});
  const [decompDrillPath, setDecompDrillPath] = useState<Array<{ col: string; val: string }>>([]);
  const [qaQuery, setQaQuery] = useState<string>('top categories by value');
  const [hoveredItem, setHoveredItem] = useState<{
    category: string;
    primaryVal: number;
    secondaryVal?: number;
    color: string;
    svgX?: number;
    svgY?: number;
  } | null>(null);

  const activeCalc = visualCalc !== 'none' ? visualCalc : localCalc;

  // Part E4: Compact calm empty state (< 200px) when a needed column is missing — never a huge empty box
  if (missingColumnMessage || !rows || rows.length === 0 || (!categoryCol && !metricCol)) {
    return (
      <div
        className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-3.5 flex items-center justify-between gap-3 max-h-[160px]"
        data-testid="missing-column-unlock-card"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <HelpCircle className="w-5 h-5 text-[var(--accent)] shrink-0" />
          <div className="min-w-0">
            <h4
              className="text-xs font-semibold text-[var(--text-primary)] truncate"
              title={
                missingColumnMessage ||
                `Add column "${metricCol || categoryCol || 'metric'}" to unlock this`
              }
            >
              {missingColumnMessage ||
                `Add column "${metricCol || categoryCol || 'metric'}" to unlock this`}
            </h4>
            <p className="text-[11px] text-[var(--text-secondary)] truncate">
              Map or upload this column in the Data Dictionary to populate this visual.
            </p>
          </div>
        </div>
        <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[var(--bg-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)] shrink-0">
          Optional column
        </span>
      </div>
    );
  }

  // Aggregate rows by categoryCol
  const aggregatedData = useMemo(() => {
    const groups = new Map<
      string,
      {
        category: string;
        value: number;
        secondaryValue: number;
        sizeValue: number;
        count: number;
        rawValues: number[];
        startDate?: string;
        endDate?: string;
        progressPct?: number;
        group?: string;
      }
    >();

    for (const r of rows) {
      const cat = String(r[categoryCol] ?? 'Uncategorized').trim() || 'Uncategorized';
      const v1 = toNum(r[metricCol]);
      const v2 = secondaryMetricCol ? toNum(r[secondaryMetricCol]) : 1;
      const sz = sizeCol ? toNum(r[sizeCol]) : 1;

      const existing = groups.get(cat);
      if (existing) {
        existing.value += v1;
        existing.secondaryValue += v2;
        existing.sizeValue += sz;
        existing.count += 1;
        existing.rawValues.push(v1);
      } else {
        groups.set(cat, {
          category: cat,
          value: v1,
          secondaryValue: v2,
          sizeValue: sz,
          count: 1,
          rawValues: [v1],
          startDate: startDateCol ? String(r[startDateCol] ?? '') : undefined,
          endDate: endDateCol ? String(r[endDateCol] ?? '') : undefined,
          progressPct: progressCol ? toNum(r[progressCol]) : undefined,
          group: groupCol ? String(r[groupCol] ?? 'General') : undefined,
        });
      }
    }

    const arr = Array.from(groups.values());
    if (
      isTimeAxisColumn(
        categoryCol,
        arr.map((g) => g.category)
      )
    ) {
      arr.sort((a, b) => compareChronologicalValues(a.category, b.category));
    }
    return arr.slice(0, 20);
  }, [
    rows,
    categoryCol,
    metricCol,
    secondaryMetricCol,
    sizeCol,
    startDateCol,
    endDateCol,
    progressCol,
    groupCol,
  ]);

  // Apply D4 Visual Calculation if active
  const calcResult = useMemo(
    () => applyVisualCalculation(aggregatedData, 'value', activeCalc),
    [aggregatedData, activeCalc]
  );

  const chartData = useMemo(
    () =>
      calcResult.rows.map((r) => ({
        ...r,
        displayValue: activeCalc === 'none' ? r.value : r.__calcValue,
      })),
    [calcResult.rows, activeCalc]
  );

  // D1 Analytics Pane Stats
  const analyticsStats = useMemo(
    () =>
      computeAnalyticsPaneStats(
        chartData.map((d) => ({ label: d.category, value: d.displayValue }))
      ),
    [chartData]
  );

  const totalSum = useMemo(
    () => chartData.reduce((acc, d) => acc + Math.max(0, d.displayValue), 0) || 1,
    [chartData]
  );

  // D5 Small Multiples (split any chart by a category into a grid, max 12 panels + "show more")
  const smallMultipleGroups = useMemo(() => {
    if (!smallMultiplesCol) return null;
    const map = new Map<string, Record<string, any>[]>();
    for (const r of rows) {
      const k = String(r[smallMultiplesCol] ?? 'Other').trim() || 'Other';
      const arr = map.get(k) || [];
      arr.push(r);
      map.set(k, arr);
    }
    return Array.from(map.entries());
  }, [rows, smallMultiplesCol]);

  const plottedPoints = useMemo(() => {
    const base = chartData.slice(0, 12);
    if (
      (visualType === 'line' || visualType === 'area' || visualType === 'area_stacked') &&
      localAnalytics.showForecast
    ) {
      return [
        ...base,
        ...analyticsStats.forecastPoints.map((fp) => ({
          category: fp.label,
          value: fp.forecast,
          displayValue: fp.forecast,
          secondaryValue: fp.upperBound,
          sizeValue: 1,
          count: 1,
          rawValues: [fp.forecast],
          __rawValue: fp.forecast,
          __calcValue: fp.forecast,
          __calcFormatted: fmtCompact(fp.forecast),
        })),
      ];
    }
    return base;
  }, [chartData, visualType, localAnalytics.showForecast, analyticsStats.forecastPoints]);

  const maxPlottedVal = useMemo(() => {
    let m = 1;
    for (const p of plottedPoints) {
      const candidate =
        visualType === 'stacked_bar'
          ? p.displayValue + p.secondaryValue
          : visualType === 'combo'
          ? p.displayValue
          : Math.max(p.displayValue, secondaryMetricCol ? p.secondaryValue : 0);
      if (candidate > m) m = candidate;
    }
    return m;
  }, [plottedPoints, visualType, secondaryMetricCol]);

  // Helper data rows for VisualActionMenu across all visuals
  const actionMenuRows: VisualActionDataRow[] = chartData.map((d) => ({
    category: d.category,
    value: d.displayValue,
    secondaryValue: secondaryMetricCol ? d.secondaryValue : undefined,
    sharePct: (d.displayValue / totalSum) * 100,
  }));

  if (smallMultipleGroups && smallMultipleGroups.length > 1) {
    const visiblePanels = showAllSmallMultiples
      ? smallMultipleGroups
      : smallMultipleGroups.slice(0, 12);
    return (
      <div
        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 space-y-3"
        data-testid="small-multiples-grid"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              {title || `${metricCol} by ${categoryCol}`} • Small Multiples by {smallMultiplesCol}
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Showing {visiblePanels.length} of {smallMultipleGroups.length} synchronized panels
            </p>
          </div>
          {smallMultipleGroups.length > 12 && (
            <button
              type="button"
              onClick={() => setShowAllSmallMultiples((v) => !v)}
              className="px-2.5 py-1 rounded-lg text-xs font-medium bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)]"
            >
              {showAllSmallMultiples
                ? 'Show Top 12'
                : `Show more (+${smallMultipleGroups.length - 12})`}
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {visiblePanels.map(([panelKey, panelRows]) => (
            <div
              key={panelKey}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-2.5"
            >
              <div className="text-xs font-semibold text-[var(--text-primary)] mb-1 truncate">
                {smallMultiplesCol}: {panelKey} ({panelRows.length})
              </div>
              <ChartStudioVisual
                visualType={visualType}
                rows={panelRows}
                categoryCol={categoryCol}
                metricCol={metricCol}
                secondaryMetricCol={secondaryMetricCol}
                height={165}
                selectedCategory={selectedCategory}
                onCategorySelect={onCategorySelect}
              />
            </div>
          ))}
        </div>
      </div>
    );
  }

  // B8: MAPS (Choropleth, Bubble, Shape)
  if (
    visualType === 'map_choropleth' ||
    visualType === 'map_bubble' ||
    visualType === 'map_shape'
  ) {
    const mapMode =
      visualType === 'map_bubble'
        ? 'bubble'
        : visualType === 'map_shape'
        ? 'shape'
        : 'choropleth';
    return (
      <Suspense
        fallback={
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-6 text-xs text-[var(--text-secondary)]">
            Loading offline vector map...
          </div>
        }
      >
        <LazyOfflineGeoMap
          rows={rows}
          locationColumn={categoryCol}
          metricColumn={metricCol}
          initialScope={geoScope}
          initialMode={mapMode}
          title={title || `${humanizeColumnLabel(metricCol, 'sentence')} by ${humanizeColumnLabel(categoryCol, 'lower')}`}
          subtitle={subtitle}
          height={height}
          selectedRegionName={selectedCategory}
          onRegionClick={(regionName) => onCategorySelect?.(regionName)}
        />
      </Suspense>
    );
  }

  // B9: KEY INFLUENCERS VISUAL (Shrunk to its content in "not enough data" state so zero empty area above table)
  if (visualType === 'key_influencers') {
    const influencers = computeKeyInfluencers(rows, metricCol);
    const observedSegments = [...chartData]
      .sort((a, b) => b.displayValue - a.displayValue)
      .slice(0, 4);
    const maxSegVal = Math.max(...observedSegments.map((s) => s.displayValue), 1);

    if (influencers.insufficientSample) {
      return (
        <div
          className="w-full rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs h-auto self-start"
          data-testid="visual-key-influencers"
        >
          <div
            className="flex items-center gap-2 min-w-0"
            data-testid="key-influencers-insufficient"
          >
            <AlertTriangle className="w-3.5 h-3.5 text-[var(--warning)] shrink-0" />
            <span
              className="font-semibold text-[var(--text-primary)] truncate"
              title={`${title || `Key influencers driving ${humanizeColumnLabel(metricCol, 'lower')}`} (raw columns: ${metricCol}, ${categoryCol})`}
            >
              {title || `Key influencers driving ${humanizeColumnLabel(metricCol, 'lower')}`}:
            </span>
            <span className="text-[var(--text-secondary)]">
              {influencers.insufficientReason ||
                `Not enough data to find reliable drivers (${rows.length} rows; requires ≥30 rows)`}
            </span>
          </div>
          <span
            className="text-xs font-mono text-[var(--text-secondary)] shrink-0"
            data-testid="key-influencers-observed-breakdown"
          >
            Baseline avg: {fmtCompact(influencers.baselineMean)} ({rows.length} rows)
          </span>
        </div>
      );
    }

    return (
      <div
        className="w-full rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-card)] flex flex-col p-4 gap-3 justify-between h-full"
        data-testid="visual-key-influencers"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--accent)] shrink-0" />
              <h3
                className="text-sm font-semibold text-[var(--text-primary)] truncate"
                title={`${title || `Key influencers driving ${humanizeColumnLabel(metricCol, 'lower')}`} (raw columns: ${metricCol}, ${categoryCol})`}
              >
                {title || `Key influencers driving ${humanizeColumnLabel(metricCol, 'lower')}`}
              </h3>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Baseline average {metricCol}:{' '}
              <strong className="text-[var(--text-primary)] font-mono">
                {fmtCompact(influencers.baselineMean)}
              </strong>{' '}
              across {rows.length} records
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 flex-1">
            {/* Top Positive Drivers */}
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 p-3 space-y-2">
              <div className="text-xs font-semibold text-[var(--success)] flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5" />
                <span>What makes {metricCol} INCREASE</span>
              </div>
              {influencers.topIncreasers.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)]">
                  No segments significantly above baseline.
                </p>
              ) : (
                influencers.topIncreasers.slice(0, 4).map((d, idx) => (
                  <div
                    key={`${d.column}-${d.segmentValue}-${idx}`}
                    className="rounded-lg bg-[var(--bg-card)] border border-[var(--border-subtle)] p-2.5 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="font-semibold text-[var(--text-primary)] break-words"
                        title={`${d.column} = ${d.segmentValue}`}
                      >
                        {d.column} = {d.segmentValue}
                      </span>
                      <span
                        className="px-2 py-0.5 rounded font-mono font-semibold bg-[var(--bg-elevated)] text-[var(--success)] shrink-0"
                        title={`${d.impactScore.toFixed(2)}x lift (${d.sampleCount} rows)`}
                      >
                        {d.impactScore.toFixed(2)}x lift
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                      {d.plainLanguage}
                    </p>
                  </div>
                ))
              )}
            </div>

            {/* Top Negative Drivers */}
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 p-3 space-y-2">
              <div className="text-xs font-semibold text-[var(--danger)] flex items-center gap-1.5">
                <TrendingDown className="w-3.5 h-3.5" />
                <span>What makes {metricCol} DECREASE</span>
              </div>
              {influencers.topDecreasers.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)]">
                  No segments significantly below baseline.
                </p>
              ) : (
                influencers.topDecreasers.slice(0, 4).map((d, idx) => (
                  <div
                    key={`${d.column}-${d.segmentValue}-${idx}`}
                    className="rounded-lg bg-[var(--bg-card)] border border-[var(--border-subtle)] p-2.5 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="font-semibold text-[var(--text-primary)] break-words"
                        title={`${d.column} = ${d.segmentValue}`}
                      >
                        {d.column} = {d.segmentValue}
                      </span>
                      <span
                        className="px-2 py-0.5 rounded font-mono font-semibold bg-[var(--bg-elevated)] text-[var(--danger)] shrink-0"
                        title={`${d.impactScore.toFixed(2)}x (${d.sampleCount} rows)`}
                      >
                        {d.impactScore.toFixed(2)}x
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                      {d.plainLanguage}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
      </div>
    );
  }

  // B9: SMART NARRATIVE VISUAL
  if (visualType === 'smart_narrative') {
    const narrative = generateSmartNarrative(rows, categoryCol, metricCol, title || 'Executive');
    return (
      <div
        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 space-y-2.5"
        data-testid="visual-smart-narrative"
      >
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[var(--accent)]" />
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            {title || 'Smart Narrative & Automated Takeaways'}
          </h3>
        </div>
        <p className="text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-elevated)] rounded-lg px-3 py-2 border border-[var(--border-subtle)]">
          {narrative.headline}
        </p>
        <ul className="space-y-1.5 text-xs text-[var(--text-secondary)]">
          {narrative.fiveLineSummary.map((line, idx) => (
            <li key={idx} className="leading-relaxed">
              {line}
            </li>
          ))}
        </ul>
      </div>
    );
  }

  // B9: DECOMPOSITION TREE
  if (visualType === 'decomposition_tree') {
    const candidateCols = Object.keys(rows[0] || {}).filter(
      (c) => c !== metricCol && !/id|date/i.test(c)
    );
    const activeDrillCol =
      candidateCols.find((c) => !decompDrillPath.some((p) => p.col === c)) || categoryCol;

    const filteredRows = rows.filter((r) =>
      decompDrillPath.every((step) => String(r[step.col] ?? '') === step.val)
    );
    const branchTotal = filteredRows.reduce((acc, r) => acc + toNum(r[metricCol]), 0) || 1;

    const childMap = new Map<string, number>();
    for (const r of filteredRows) {
      const k = String(r[activeDrillCol] ?? 'Other');
      childMap.set(k, (childMap.get(k) || 0) + toNum(r[metricCol]));
    }
    const branches = Array.from(childMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);

    return (
      <div
        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 space-y-3"
        data-testid="visual-decomposition-tree"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              {title || `Decomposition Tree: ${metricCol}`}
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Click any node to drill into the next dimension ({activeDrillCol})
            </p>
          </div>
          {decompDrillPath.length > 0 && (
            <button
              type="button"
              onClick={() => setDecompDrillPath([])}
              className="text-xs px-2.5 py-1 rounded-lg bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)]"
            >
              Reset Drill ({decompDrillPath.length})
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="px-2.5 py-1 rounded-lg bg-[var(--accent)] text-[var(--text-on-accent)] font-semibold">
            Total {metricCol}: {fmtCompact(branchTotal)}
          </span>
          {decompDrillPath.map((step, idx) => (
            <React.Fragment key={idx}>
              <ChevronRight className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
              <span className="px-2.5 py-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)]">
                {step.col}: <strong>{step.val}</strong>
              </span>
            </React.Fragment>
          ))}
        </div>

        <div className="space-y-2 pt-1">
          {branches.map(([branchLabel, branchVal], idx) => {
            const pct = Math.min(100, Math.max(2, (branchVal / branchTotal) * 100));
            return (
              <button
                key={branchLabel}
                type="button"
                onClick={() => {
                  if (decompDrillPath.length < candidateCols.length - 1) {
                    setDecompDrillPath((prev) => [
                      ...prev,
                      { col: activeDrillCol, val: branchLabel },
                    ]);
                  }
                  onCategorySelect?.(branchLabel);
                }}
                className="w-full text-left rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 hover:border-[var(--accent)] p-2.5 transition-colors"
              >
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-medium text-[var(--text-primary)] truncate">
                    {activeDrillCol}: {branchLabel}
                  </span>
                  <span className="font-mono text-[var(--text-primary)]">
                    {fmtCompact(branchVal)} ({pct.toFixed(1)}%)
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-[var(--bg-card)] overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${pct}%`,
                      background: CHART_TOKEN_PALETTE[idx % CHART_TOKEN_PALETTE.length],
                    }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // B5: GANTT TIME PLAN VISUAL (uses real displayValue ratios — zero invented modulo percentages)
  if (visualType === 'gantt') {
    const maxTaskVal = Math.max(...chartData.map((d) => Math.abs(d.displayValue)), 1);
    const tasks = chartData.slice(0, 10).map((d, idx) => {
      const valueRatioPct = Math.min(100, Math.max(10, Math.round((Math.abs(d.displayValue) / maxTaskVal) * 100)));
      const progress =
        d.progressPct !== undefined
          ? Math.min(100, Math.max(0, Math.round(d.progressPct)))
          : valueRatioPct;
      const startOffsetPct = Math.min(60, Math.round((idx / Math.max(1, chartData.slice(0, 10).length)) * 55));
      const durationPct = Math.max(18, Math.min(100 - startOffsetPct, valueRatioPct));
      const isMilestone =
        idx === chartData.length - 1 || /milestone|launch|audit|release/i.test(d.category);
      return {
        name: d.category,
        group: d.group || 'Core Workstream',
        startLabel: d.startDate || `P${idx + 1}`,
        endLabel: d.endDate || `P${idx + 2}`,
        progress,
        startOffsetPct,
        durationPct,
        isMilestone,
        metricVal: d.displayValue,
      };
    });

    return (
      <div
        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 space-y-3"
        data-testid="visual-gantt"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[var(--accent)]" />
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                {title || `Gantt Schedule & Milestone Plan (${categoryCol})`}
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Task bars scaled by real {metricCol} volume • Diamonds mark critical milestones
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-2" role="list">
          {tasks.map((t, idx) => (
            <div
              key={t.name}
              role="listitem"
              className="grid grid-cols-12 items-center gap-2 text-xs py-1 border-b border-[var(--border-subtle)]/60 last:border-none"
            >
              <div className="col-span-4 min-w-0">
                <div className="font-medium text-[var(--text-primary)] truncate" title={t.name}>
                  {t.name}
                </div>
                <div className="text-[10px] text-[var(--text-secondary)] truncate">
                  {t.startLabel} → {t.endLabel} • {t.progress}% of peak
                </div>
              </div>
              <div className="col-span-6 relative h-5 rounded bg-[var(--bg-elevated)] overflow-hidden">
                <div
                  className="absolute top-1 bottom-1 rounded"
                  style={{
                    left: `${t.startOffsetPct}%`,
                    width: `${t.durationPct}%`,
                    background: 'var(--chart-3)',
                    opacity: 0.35,
                  }}
                />
                <div
                  className="absolute top-1 bottom-1 rounded"
                  style={{
                    left: `${t.startOffsetPct}%`,
                    width: `${(t.durationPct * t.progress) / 100}%`,
                    background: CHART_TOKEN_PALETTE[idx % CHART_TOKEN_PALETTE.length],
                  }}
                />
                {t.isMilestone && (
                  <span
                    className="absolute top-1/2 -translate-y-1/2 w-2.5 h-2.5 rotate-45 bg-[var(--warning)] border border-[var(--bg-card)]"
                    style={{ left: `calc(${t.startOffsetPct + t.durationPct}% - 6px)` }}
                    title="Milestone"
                  />
                )}
              </div>
              <div className="col-span-2 text-right font-mono text-[var(--text-primary)]">
                {fmtCompact(t.metricVal)}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // B2: WATERFALL CHART (True floating-bar SVG bridge: Start + Contributions === End)
  if (visualType === 'waterfall') {
    const bridge = computeWaterfallBridge(
      chartData.slice(0, 7).map((d) => ({
        label: d.category,
        value: d.displayValue,
      }))
    );
    const waterfallTitle =
      title ||
      `Waterfall bridge: ${humanizeColumnLabel(metricCol, 'lower')} by ${humanizeColumnLabel(
        categoryCol,
        'lower'
      )}`;
    const sortedByVal = [...chartData].sort((a, b) => b.displayValue - a.displayValue);
    const topDriver = sortedByVal[0];
    const bottomDriver = sortedByVal[sortedByVal.length - 1] || topDriver;

    // SVG floating bridge geometry
    const wfW = 640;
    const wfH = 224;
    const wfPadL = 56;
    const wfPadR = 20;
    const wfPadT = 26;
    const wfPadB = 46;
    const wfPlotW = wfW - wfPadL - wfPadR;
    const wfPlotH = wfH - wfPadT - wfPadB;
    const allBounds = bridge.steps.flatMap((s) => [s.from, s.to]);
    const minVal = Math.min(0, ...allBounds);
    const maxVal = Math.max(1, ...allBounds);
    const range = Math.max(1e-6, maxVal - minVal);
    const yScale = (v: number) => wfPadT + wfPlotH - ((v - minVal) / range) * wfPlotH;
    const zeroY = yScale(0);
    const stepW = wfPlotW / Math.max(1, bridge.steps.length);
    const barW = Math.max(18, Math.min(54, stepW * 0.56));

    return (
      <VisualActionMenu
        title={waterfallTitle}
        visualType={visualType}
        categoryCol={categoryCol}
        metricCol={metricCol}
        dataRows={actionMenuRows}
        onDrillDown={(cat) => cat && onCategorySelect?.(cat)}
        className="h-full"
      >
        <div
          className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 pr-11 flex flex-col gap-3"
          data-testid="visual-waterfall"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h3
                className="text-sm font-semibold text-[var(--text-primary)] line-clamp-2 leading-snug"
                title={`${waterfallTitle} (raw columns: ${metricCol} by ${categoryCol})`}
              >
                {waterfallTitle}
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5 tabular-nums">
                Start ({fmtCompact(bridge.start)}){' '}
                {bridge.contributionsSum >= 0 ? '+' : '−'}{' '}
                {fmtCompact(Math.abs(bridge.contributionsSum))} ={' '}
                <strong className="font-mono text-[var(--text-primary)]">
                  {fmtCompact(bridge.end)}
                </strong>
              </p>
            </div>
            <span
              className="text-[11px] font-mono tabular-nums px-2.5 py-0.5 rounded-[var(--radius-pill)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)] shrink-0"
              data-testid="waterfall-total-badge"
            >
              Total: {fmtCompact(bridge.end)}
            </span>
          </div>

          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${wfW} ${wfH}`}
              className="w-full min-w-[380px] h-auto"
              role="img"
              aria-label={waterfallTitle}
              data-testid="waterfall-svg-bridge"
            >
              {/* Horizontal grid lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const val = minVal + range * t;
                const gy = yScale(val);
                return (
                  <g key={t}>
                    <line
                      x1={wfPadL}
                      y1={gy}
                      x2={wfPadL + wfPlotW}
                      y2={gy}
                      stroke="var(--border-subtle)"
                      strokeDasharray="3 3"
                      opacity={0.7}
                    />
                    <text
                      x={wfPadL - 8}
                      y={gy + 3.5}
                      textAnchor="end"
                      fill="var(--text-secondary)"
                      fontSize={10}
                    >
                      {fmtCompact(val)}
                    </text>
                  </g>
                );
              })}

              {/* Baseline zero line */}
              <line
                x1={wfPadL}
                y1={zeroY}
                x2={wfPadL + wfPlotW}
                y2={zeroY}
                stroke="var(--border-strong)"
                strokeWidth={1.2}
              />

              {/* Bridge steps + dashed connectors */}
              {bridge.steps.map((s, idx) => {
                const x = wfPadL + idx * stepW + (stepW - barW) / 2;
                const yTop = yScale(Math.max(s.from, s.to));
                const yBot = yScale(Math.min(s.from, s.to));
                const h = Math.max(3, yBot - yTop);
                const fill =
                  s.kind === 'total'
                    ? 'var(--accent)'
                    : s.kind === 'start'
                    ? 'var(--chart-2)'
                    : s.delta >= 0
                    ? 'var(--success)'
                    : 'var(--danger)';
                const nextStep = bridge.steps[idx + 1];
                const connY = yScale(s.to);
                const shortLabel =
                  s.label.length > 11 ? `${s.label.slice(0, 10)}…` : s.label;

                return (
                  <g
                    key={`${s.label}-${idx}`}
                    onClick={() => s.kind !== 'total' && onCategorySelect?.(s.label)}
                    className={s.kind !== 'total' ? 'cursor-pointer' : undefined}
                    data-testid={`waterfall-step-${s.kind}`}
                  >
                    <title>{`${s.label}: ${s.kind === 'total' ? fmtCompact(s.to) : `${s.delta >= 0 ? '+' : ''}${fmtCompact(s.delta)} (running ${fmtCompact(s.to)})`}`}</title>
                    {nextStep && (
                      <line
                        x1={x + barW}
                        y1={connY}
                        x2={wfPadL + (idx + 1) * stepW + (stepW - barW) / 2}
                        y2={connY}
                        stroke="var(--text-muted)"
                        strokeWidth={1}
                        strokeDasharray="3 2"
                      />
                    )}
                    <rect
                      x={x}
                      y={yTop}
                      width={barW}
                      height={h}
                      rx={4}
                      fill={fill}
                      opacity={0.94}
                    />
                    <text
                      x={x + barW / 2}
                      y={Math.max(wfPadT + 8, yTop - 6)}
                      textAnchor="middle"
                      fill="var(--text-primary)"
                      fontSize={9.5}
                      fontWeight={600}
                    >
                      {s.kind === 'total' || s.kind === 'start'
                        ? fmtCompact(s.to)
                        : `${s.delta >= 0 ? '+' : ''}${fmtCompact(s.delta)}`}
                    </text>
                    <text
                      x={x + barW / 2}
                      y={wfPadT + wfPlotH + 16}
                      textAnchor="middle"
                      fill="var(--text-secondary)"
                      fontSize={10}
                    >
                      {shortLabel}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div
            className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-[var(--border-subtle)] text-xs"
            data-testid="waterfall-bridge-summary"
          >
            <div className="rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-2">
              <div className="text-[11px] text-[var(--text-secondary)]">Start</div>
              <div className="font-mono tabular-nums font-semibold text-[var(--text-primary)] mt-0.5">
                {fmtCompact(bridge.start)}
              </div>
            </div>
            <div className="rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-2">
              <div className="text-[11px] text-[var(--text-secondary)]">Net contributions</div>
              <div
                className="font-mono tabular-nums font-semibold mt-0.5"
                style={{
                  color: bridge.contributionsSum >= 0 ? 'var(--success)' : 'var(--danger)',
                }}
              >
                {bridge.contributionsSum >= 0 ? '+' : ''}
                {fmtCompact(bridge.contributionsSum)}
              </div>
            </div>
            <div className="rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-2">
              <div className="text-[11px] text-[var(--text-secondary)]">Leading segment</div>
              <div
                className="font-semibold text-[var(--text-primary)] truncate mt-0.5"
                title={topDriver?.category || 'N/A'}
              >
                {topDriver?.category || 'N/A'}
              </div>
            </div>
            <div className="rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-2">
              <div className="text-[11px] text-[var(--text-secondary)]">Trailing segment</div>
              <div
                className="font-semibold text-[var(--text-primary)] truncate mt-0.5"
                title={bottomDriver?.category || 'N/A'}
              >
                {bottomDriver?.category || 'N/A'}
              </div>
            </div>
          </div>
        </div>
      </VisualActionMenu>
    );
  }

  // B3: FUNNEL VISUAL (Guarded: only renders conversion funnel for real ordered stage columns)
  if (visualType === 'funnel') {
    const stageCheck = detectFunnelStageColumn(rows, categoryCol);
    const funnelTitle =
      title ||
      `Stage conversion funnel: ${humanizeColumnLabel(metricCol, 'lower')}`;

    if (!stageCheck.isStageColumn) {
      return (
        <VisualActionMenu
          title={funnelTitle}
          visualType={visualType}
          categoryCol={categoryCol}
          metricCol={metricCol}
          dataRows={actionMenuRows}
          className="h-auto"
        >
          <div
            className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 pr-11 flex flex-col gap-3"
            data-testid="funnel-stage-guard"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-[var(--warning)] shrink-0 mt-0.5" />
              <div className="space-y-1 min-w-0">
                <h3
                  className="text-sm font-semibold text-[var(--text-primary)] line-clamp-2"
                  title={funnelTitle}
                >
                  Funnel requires an ordered stage column
                </h3>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {stageCheck.reason} Showing "{humanizeColumnLabel(categoryCol, 'lower')}" as a
                  conversion funnel would imply sequential drop-off between independent categories.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
              <span className="text-xs text-[var(--text-muted)]">
                Recommended for "{humanizeColumnLabel(categoryCol, 'lower')}": Horizontal bar chart
              </span>
              <button
                type="button"
                data-testid="funnel-switch-to-bar-btn"
                onClick={() => {
                  onSwitchVisualType?.('bar');
                  setOverrideVisualType('bar');
                }}
                className="px-3.5 py-1.5 rounded-[var(--radius-pill)] bg-[var(--accent)] text-[var(--text-on-accent)] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
              >
                Switch to Horizontal Bar
              </button>
            </div>
          </div>
        </VisualActionMenu>
      );
    }

    const stages = [...chartData].sort((a, b) => b.displayValue - a.displayValue).slice(0, 7);
    const topVal = stages[0]?.displayValue || 1;

    return (
      <VisualActionMenu
        title={funnelTitle}
        visualType={visualType}
        categoryCol={categoryCol}
        metricCol={metricCol}
        dataRows={actionMenuRows}
        onDrillDown={(cat) => cat && onCategorySelect?.(cat)}
        className="h-full"
      >
        <div
          className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 pr-11 flex flex-col justify-between gap-3 h-full"
          data-testid="visual-funnel"
        >
          <div>
            <h3
              className="text-sm font-semibold text-[var(--text-primary)] line-clamp-2"
              title={funnelTitle}
            >
              {funnelTitle}
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Stage-to-stage conversion rate and cumulative retention from top stage
            </p>
          </div>

          <div className="space-y-2 flex-1 flex flex-col justify-around" role="list">
            {stages.map((st, idx) => {
              const widthPct = Math.max(14, Math.min(100, (st.displayValue / topVal) * 100));
              const prevVal = idx > 0 ? stages[idx - 1].displayValue : st.displayValue;
              const stepConvPct = prevVal > 0 ? (st.displayValue / prevVal) * 100 : 100;
              return (
                <div key={st.category} role="listitem" className="space-y-1">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span
                      className="font-medium text-[var(--text-primary)] truncate"
                      title={`${idx + 1}. ${st.category}`}
                    >
                      {idx + 1}. {st.category}
                    </span>
                    <span className="font-mono tabular-nums text-[var(--text-secondary)] shrink-0">
                      <strong className="text-[var(--text-primary)]">
                        {fmtCompact(st.displayValue)}
                      </strong>{' '}
                      ({idx === 0 ? '100% entry' : `${stepConvPct.toFixed(1)}% conv.`})
                    </span>
                  </div>
                  <div className="w-full flex justify-center bg-[var(--bg-elevated)] rounded-lg p-1">
                    <div
                      className="h-5 rounded-md transition-all"
                      style={{
                        width: `${widthPct}%`,
                        background: CHART_TOKEN_PALETTE[idx % CHART_TOKEN_PALETTE.length],
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </VisualActionMenu>
    );
  }

  // B3: TREEMAP / SANKEY
  if (visualType === 'sankey') {
    const sankeyTitle =
      title || `Sankey flow: ${humanizeColumnLabel(categoryCol, 'sentence')} → ${humanizeColumnLabel(groupCol || metricCol, 'lower')}`;
    return (
      <VisualActionMenu
        title={sankeyTitle}
        visualType={visualType}
        categoryCol={categoryCol}
        metricCol={metricCol}
        groupCol={groupCol}
        dataRows={chartData.map((d) => ({
          category: d.category,
          value: d.displayValue,
          secondaryValue: d.secondaryValue,
          sharePct: (d.displayValue / totalSum) * 100,
        }))}
        onDrillDown={(cat) => cat && onCategorySelect?.(cat)}
        className="h-full"
      >
        <SankeyVisual
          rows={rows}
          categoryCol={categoryCol}
          metricCol={metricCol}
          groupCol={groupCol}
          title={title}
          height={height}
        />
      </VisualActionMenu>
    );
  }

  if (visualType === 'treemap') {
    const items = [...chartData].sort((a, b) => b.displayValue - a.displayValue).slice(0, 10);
    return (
      <VisualActionMenu
        title={title || `Treemap composition: ${humanizeColumnLabel(metricCol, 'lower')} by ${humanizeColumnLabel(categoryCol, 'lower')}`}
        visualType={visualType}
        categoryCol={categoryCol}
        metricCol={metricCol}
        secondaryMetricCol={secondaryMetricCol}
        groupCol={groupCol}
        dataRows={chartData.map((d) => ({
          category: d.category,
          value: d.displayValue,
          secondaryValue: d.secondaryValue,
          sharePct: (d.displayValue / totalSum) * 100,
        }))}
        onDrillDown={(cat) => cat && onCategorySelect?.(cat)}
        className="h-full"
      >
        <div
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 pr-11 space-y-3 h-full"
          data-testid={`visual-${visualType}`}
        >
          <div>
            <h3
              className="text-sm font-semibold text-[var(--text-primary)]"
              title={title || `Treemap composition: ${metricCol} by ${categoryCol}`}
            >
              {title || `Treemap composition: ${humanizeColumnLabel(metricCol, 'lower')} by ${humanizeColumnLabel(categoryCol, 'lower')}`}
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Proportional area tiles scaled by {humanizeColumnLabel(metricCol, 'lower')}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
            {items.map((item, idx) => {
              const sharePct = (item.displayValue / totalSum) * 100;
              return (
                <button
                  key={item.category}
                  type="button"
                  onClick={() => onCategorySelect?.(item.category)}
                  className="rounded-lg p-3 text-left border border-[var(--border-subtle)] transition-transform hover:scale-[1.01]"
                  style={{
                    background: CHART_TOKEN_PALETTE[idx % CHART_TOKEN_PALETTE.length],
                    gridColumn: idx === 0 ? 'span 2 / span 2' : undefined,
                  }}
                >
                  <div
                    className="text-xs font-bold text-[var(--bg-surface)] truncate"
                    title={item.category}
                  >
                    {item.category}
                  </div>
                  <div className="text-sm font-mono tabular-nums font-extrabold text-[var(--bg-surface)] mt-1">
                    {fmtCompact(item.displayValue)}
                  </div>
                  <div className="text-[11px] font-medium text-[var(--bg-surface)]/90">
                    {sharePct.toFixed(1)}% share
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </VisualActionMenu>
    );
  }

  // PHASE A ADVANCED VISUALS: Pareto, Histogram, True Box Plot, Stacked & 100% Stacked, Ribbon, Sankey, Multi-Mode Heatmaps
  if (visualType === 'pareto') {
    const resolvedTitle =
      title || `Pareto 80/20: ${humanizeColumnLabel(metricCol, 'sentence')} by ${humanizeColumnLabel(categoryCol, 'lower')}`;
    return (
      <VisualActionMenu
        title={resolvedTitle}
        visualType={visualType}
        categoryCol={categoryCol}
        metricCol={metricCol}
        dataRows={actionMenuRows}
        onDrillDown={(cat) => cat && onCategorySelect?.(cat)}
        className="h-full"
      >
        <ParetoVisual
          data={chartData.map((d) => ({ category: d.category, value: d.displayValue }))}
          metricCol={metricCol}
          categoryCol={categoryCol}
          title={title}
          height={height}
          selectedCategory={selectedCategory}
          onCategorySelect={onCategorySelect}
        />
      </VisualActionMenu>
    );
  }

  if (visualType === 'histogram') {
    const resolvedTitle = title || `Distribution histogram: ${humanizeColumnLabel(metricCol, 'lower')}`;
    return (
      <VisualActionMenu
        title={resolvedTitle}
        visualType={visualType}
        categoryCol={categoryCol}
        metricCol={metricCol}
        dataRows={actionMenuRows}
        className="h-full"
      >
        <HistogramVisual rows={rows} metricCol={metricCol} title={title} height={height} />
      </VisualActionMenu>
    );
  }

  if (visualType === 'box_plot') {
    const resolvedTitle =
      title || `Box & whisker distribution: ${humanizeColumnLabel(metricCol, 'lower')} by ${humanizeColumnLabel(categoryCol, 'lower')}`;
    return (
      <VisualActionMenu
        title={resolvedTitle}
        visualType={visualType}
        categoryCol={categoryCol}
        metricCol={metricCol}
        dataRows={actionMenuRows}
        onDrillDown={(cat) => cat && onCategorySelect?.(cat)}
        className="h-full"
      >
        <TrueBoxPlotVisual
          rows={rows}
          categoryCol={categoryCol}
          metricCol={metricCol}
          title={title}
          height={height}
        />
      </VisualActionMenu>
    );
  }

  if (visualType === 'stacked_bar' || visualType === 'stacked_bar_100') {
    const resolvedTitle =
      title ||
      `${visualType === 'stacked_bar_100' ? '100% stacked composition' : 'Stacked comparison'}: ${humanizeColumnLabel(metricCol, 'lower')} by ${humanizeColumnLabel(categoryCol, 'lower')}`;
    return (
      <VisualActionMenu
        title={resolvedTitle}
        visualType={visualType}
        categoryCol={categoryCol}
        metricCol={metricCol}
        secondaryMetricCol={secondaryMetricCol}
        groupCol={groupCol}
        dataRows={actionMenuRows}
        onDrillDown={(cat) => cat && onCategorySelect?.(cat)}
        className="h-full"
      >
        <StackedBarVisual
          rows={rows}
          categoryCol={categoryCol}
          metricCol={metricCol}
          secondaryMetricCol={secondaryMetricCol}
          groupCol={groupCol}
          normalize100={visualType === 'stacked_bar_100'}
          title={title}
          height={height}
          selectedCategory={selectedCategory}
          onCategorySelect={onCategorySelect}
        />
      </VisualActionMenu>
    );
  }

  if (visualType === 'ribbon') {
    const resolvedTitle = title || `Rank ribbon flow: ${humanizeColumnLabel(metricCol, 'lower')}`;
    return (
      <VisualActionMenu
        title={resolvedTitle}
        visualType={visualType}
        categoryCol={categoryCol}
        metricCol={metricCol}
        groupCol={groupCol}
        dataRows={actionMenuRows}
        className="h-full"
      >
        <RibbonVisual
          rows={rows}
          categoryCol={categoryCol}
          metricCol={metricCol}
          groupCol={groupCol}
          title={title}
          height={height}
        />
      </VisualActionMenu>
    );
  }

  if (
    visualType === 'heatmap' ||
    visualType === 'heatmap_correlation' ||
    visualType === 'heatmap_cohort' ||
    visualType === 'heatmap_calendar' ||
    visualType === 'heatmap_time'
  ) {
    const initMode =
      visualType === 'heatmap_cohort'
        ? 'cohort'
        : visualType === 'heatmap_calendar'
        ? 'calendar'
        : visualType === 'heatmap_time'
        ? 'time'
        : 'correlation';
    const resolvedTitle = title || `Heatmap (${initMode}): ${humanizeColumnLabel(metricCol, 'lower')}`;
    return (
      <VisualActionMenu
        title={resolvedTitle}
        visualType={visualType}
        categoryCol={categoryCol}
        metricCol={metricCol}
        dataRows={actionMenuRows}
        className="h-full"
      >
        <HeatmapMatrixVisual
          rows={rows}
          categoryCol={categoryCol}
          metricCol={metricCol}
          initialMode={initMode}
          title={title}
        />
      </VisualActionMenu>
    );
  }

  // B4: DOT PLOT
  if (visualType === 'dot_plot') {
    const dotTitle = title || `Dot plot: ${humanizeColumnLabel(metricCol, 'lower')} by ${humanizeColumnLabel(categoryCol, 'lower')}`;
    return (
      <VisualActionMenu
        title={dotTitle}
        visualType={visualType}
        categoryCol={categoryCol}
        metricCol={metricCol}
        dataRows={actionMenuRows}
        onDrillDown={(cat) => cat && onCategorySelect?.(cat)}
        className="h-full"
      >
        <div
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 pr-11 space-y-3 h-full"
          data-testid={`visual-${visualType}`}
        >
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]" title={dotTitle}>
              {dotTitle}
            </h3>
            <p className="text-xs text-[var(--text-secondary)] tabular-nums">
              Quartiles: P25={fmtCompact(analyticsStats.p25)} • Median={fmtCompact(analyticsStats.median)} • P75={fmtCompact(analyticsStats.p75)} • Max={fmtCompact(analyticsStats.max)}
            </p>
          </div>
          <div className="space-y-2" role="list">
            {chartData.slice(0, 8).map((d, idx) => {
              const ratio = Math.min(
                100,
                Math.max(4, (d.displayValue / (analyticsStats.max || 1)) * 100)
              );
              return (
                <div key={d.category} role="listitem" className="grid grid-cols-12 items-center gap-2 text-xs">
                  <div
                    className="col-span-4 truncate font-medium text-[var(--text-primary)]"
                    title={d.category}
                  >
                    {d.category}
                  </div>
                  <div className="col-span-6 h-4 rounded-full bg-[var(--bg-elevated)] relative">
                    <div
                      className="absolute top-1.5 bottom-1.5 left-0 rounded-full"
                      style={{
                        width: `${ratio}%`,
                        background: CHART_TOKEN_PALETTE[idx % CHART_TOKEN_PALETTE.length],
                        opacity: 0.35,
                      }}
                    />
                    <span
                      className="absolute top-1/2 -translate-y-1/2 w-3 h-3 rounded-full border-2 border-[var(--bg-card)]"
                      style={{
                        left: `calc(${ratio}% - 6px)`,
                        background: CHART_TOKEN_PALETTE[idx % CHART_TOKEN_PALETTE.length],
                      }}
                    />
                  </div>
                  <div className="col-span-2 text-right font-mono tabular-nums text-[var(--text-primary)]">
                    {fmtCompact(d.displayValue)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </VisualActionMenu>
    );
  }

  // B7: GAUGE / BULLET / KPI VISUAL / SCORECARD (compact height, working inline Set target, neutral "No target" when unset)
  if (
    visualType === 'gauge' ||
    visualType === 'bullet' ||
    visualType === 'kpi_visual' ||
    visualType === 'scorecard' ||
    visualType === 'card' ||
    visualType === 'multi_card'
  ) {
    const currentTotal = chartData.reduce((a, b) => a + b.displayValue, 0);
    const effectiveTargetValue = inlineTarget !== null ? inlineTarget : targetValue;
    const effectiveTargetSource = inlineTarget !== null ? 'user' : targetSource;

    // Compute real period delta from rows if prevPeriodDeltaPct was not explicitly passed
    let computedPeriodDelta = prevPeriodDeltaPct;
    if (computedPeriodDelta === null && rows.length >= 2 && rows[0]) {
      const dCol =
        Object.keys(rows[0]).find((c) => /date|month|period|quarter|year|week|day/i.test(c)) || '';
      if (dCol && dCol in rows[0]) {
        const byP = new Map<string, number>();
        for (const r of rows) {
          const pk = String(r[dCol] ?? '').trim();
          if (!pk) continue;
          byP.set(pk, (byP.get(pk) || 0) + toNum(r[metricCol]));
        }
        const sortedP = Array.from(byP.entries()).sort((a, b) => a[0].localeCompare(b[0]));
        if (sortedP.length >= 2) {
          const prev = sortedP[sortedP.length - 2][1];
          const last = sortedP[sortedP.length - 1][1];
          if (Math.abs(prev) > 1e-9) {
            computedPeriodDelta = ((last - prev) / Math.abs(prev)) * 100;
          }
        }
      }
    }

    const unifiedGauge = evaluateUnifiedKpiStatus({
      kpiId: metricCol,
      actualValue: currentTotal,
      favorableDirection,
      packTarget:
        typeof effectiveTargetValue === 'number' && effectiveTargetValue > 0
          ? effectiveTargetValue
          : null,
      explicitTargetSource: effectiveTargetSource,
      prevPeriodDeltaPct: computedPeriodDelta,
      comparisonMode: 'prev_period',
    });

    const hasRealTarget =
      unifiedGauge.hasTarget &&
      unifiedGauge.targetValue !== null &&
      unifiedGauge.attainmentPct !== null;
    const attainmentPct = unifiedGauge.attainmentPct ?? 0;
    const statusColor = hasRealTarget ? unifiedGauge.statusColorToken : 'var(--text-secondary)';
    const statusText = hasRealTarget ? unifiedGauge.statusLabel : 'No target';
    const targetSourceLabel = unifiedGauge.targetSourceLabel || 'Target';
    const isPackBenchmark = unifiedGauge.targetSource === 'pack';
    const packBenchmarkTooltip = isPackBenchmark
      ? `Default benchmark for the ${packName || 'Financial & FP&A'} template. Set your own target to replace it.`
      : undefined;
    const gaugeTitle = title || `${humanizeColumnLabel(metricCol, 'sentence')} target attainment`;

    const handleOpenTargetEditor = () => {
      if (onSetTargetRequest) {
        onSetTargetRequest();
        return;
      }
      setTargetDraft(
        effectiveTargetValue && effectiveTargetValue > 0
          ? String(Math.round(effectiveTargetValue))
          : String(Math.round(currentTotal))
      );
      setIsEditingTarget(true);
    };

    const handleSaveInlineTarget = (e: React.FormEvent) => {
      e.preventDefault();
      const parsed = Number(targetDraft.replace(/[^0-9.-]/g, ''));
      if (Number.isFinite(parsed) && parsed > 0) {
        setInlineTarget(parsed);
        setIsEditingTarget(false);
      }
    };

    return (
      <VisualActionMenu
        title={gaugeTitle}
        visualType={visualType}
        categoryCol={categoryCol}
        metricCol={metricCol}
        dataRows={actionMenuRows}
        className="h-auto"
      >
        <div
          className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 pr-11 flex flex-col gap-3 h-auto"
          data-testid={`visual-${visualType}`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2 min-w-0">
              <Target className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
              <h3
                className="text-sm font-semibold text-[var(--text-primary)] leading-snug line-clamp-2"
                title={`${gaugeTitle} (raw column: ${metricCol})`}
              >
                {gaugeTitle}
              </h3>
            </div>
            {hasRealTarget ? (
              <span
                className="text-xs font-semibold px-2.5 py-0.5 rounded-[var(--radius-pill)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] shrink-0 tabular-nums"
                style={{ color: statusColor }}
                data-testid="gauge-target-badge"
                title={
                  unifiedGauge.benchmarkTooLowHint
                    ? `${attainmentPct.toFixed(1)}% of target · ${unifiedGauge.benchmarkTooLowHint}`
                    : `${attainmentPct.toFixed(1)}% of target`
                }
              >
                {attainmentPct.toFixed(1)}% of target
              </span>
            ) : unifiedGauge.deltaEv.hasDelta ? (
              <span
                className="text-xs font-semibold px-2.5 py-0.5 rounded-[var(--radius-pill)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] shrink-0 font-mono tabular-nums"
                style={{ color: unifiedGauge.deltaEv.colorToken }}
                data-testid="gauge-delta-badge"
              >
                {unifiedGauge.deltaEv.arrow} {unifiedGauge.deltaEv.textLabel}
              </span>
            ) : (
              <span
                className="text-xs font-medium px-2.5 py-0.5 rounded-[var(--radius-pill)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)] shrink-0"
                data-testid="gauge-no-target-badge"
              >
                No target
              </span>
            )}
          </div>

          {visualType === 'gauge' ? (
            <div className="flex flex-wrap items-center justify-between gap-4 py-1">
              <svg viewBox="0 0 160 95" className="w-36 h-22 shrink-0">
                <path
                  d="M 16 80 A 64 64 0 0 1 144 80"
                  fill="none"
                  stroke="var(--bg-elevated)"
                  strokeWidth="14"
                  strokeLinecap="round"
                />
                {hasRealTarget && (
                  <path
                    d="M 16 80 A 64 64 0 0 1 144 80"
                    fill="none"
                    stroke={statusColor}
                    strokeWidth="14"
                    strokeLinecap="round"
                    strokeDasharray={`${Math.min(201, (attainmentPct / 100) * 201)} 201`}
                  />
                )}
                <circle cx="80" cy="80" r="4" fill="var(--text-primary)" />
                <text
                  x="80"
                  y="64"
                  textAnchor="middle"
                  fill="var(--text-primary)"
                  fontSize="14"
                  fontWeight="700"
                >
                  {fmtCompact(currentTotal)}
                </text>
              </svg>
              <div className="text-xs space-y-1.5 flex-1 min-w-[140px]">
                <div className="text-[var(--text-secondary)]">
                  Actual:{' '}
                  <strong className="text-[var(--text-primary)] font-mono tabular-nums">
                    {fmtCompact(currentTotal)}
                  </strong>
                </div>
                <div
                  className="text-[var(--text-secondary)] flex flex-wrap items-center gap-1.5"
                  title={packBenchmarkTooltip}
                >
                  <span>{hasRealTarget ? `${targetSourceLabel}:` : 'Target:'}</span>
                  {hasRealTarget && unifiedGauge.targetValue !== null ? (
                    <>
                      <strong
                        className={`font-mono tabular-nums ${
                          isPackBenchmark
                            ? 'text-[var(--text-secondary)]'
                            : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {fmtCompact(unifiedGauge.targetValue)}
                      </strong>
                      <button
                        type="button"
                        data-testid="gauge-set-target-btn"
                        onClick={handleOpenTargetEditor}
                        className="text-[11px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
                      >
                        Edit
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      data-testid="gauge-set-target-btn"
                      onClick={handleOpenTargetEditor}
                      className="font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                    >
                      Set target
                    </button>
                  )}
                </div>
                <div className="text-[var(--text-secondary)]">
                  Status:{' '}
                  <strong style={{ color: statusColor }} data-testid="gauge-status-label">
                    {statusText}
                  </strong>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-2 py-0.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-2xl font-bold font-mono tabular-nums text-[var(--text-primary)]">
                  {fmtCompact(currentTotal)}
                </span>
                {hasRealTarget && unifiedGauge.targetValue !== null ? (
                  <span
                    className="text-xs text-[var(--text-secondary)] inline-flex items-center gap-1.5"
                    title={packBenchmarkTooltip}
                  >
                    <span>
                      {targetSourceLabel}:{' '}
                      <strong
                        className={`font-mono tabular-nums ${
                          isPackBenchmark
                            ? 'text-[var(--text-secondary)]'
                            : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {fmtCompact(unifiedGauge.targetValue)}
                      </strong>
                    </span>
                    <button
                      type="button"
                      data-testid="gauge-set-target-btn"
                      onClick={handleOpenTargetEditor}
                      className="text-[11px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
                    >
                      Edit
                    </button>
                  </span>
                ) : (
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-[var(--text-secondary)]" data-testid="gauge-status-label">
                      No target
                    </span>
                    <button
                      type="button"
                      data-testid="gauge-set-target-btn"
                      onClick={handleOpenTargetEditor}
                      className="font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                    >
                      Set target
                    </button>
                  </div>
                )}
              </div>
              {hasRealTarget && (
                <div className="space-y-1">
                  {/* True Bullet Chart: qualitative threshold bands + actual bar + vertical target marker */}
                  <div className="relative h-6 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] overflow-hidden border border-[var(--border-subtle)]">
                    <div className="absolute inset-y-0 left-0 w-[60%] bg-[var(--danger)]/15" />
                    <div className="absolute inset-y-0 left-[60%] w-[25%] bg-[var(--warning)]/15" />
                    <div className="absolute inset-y-0 left-[85%] right-0 bg-[var(--success)]/15" />
                    <div
                      className="absolute top-1.5 bottom-1.5 left-0 rounded-r transition-all"
                      style={{
                        width: `${Math.min(100, (attainmentPct / 120) * 100)}%`,
                        background: statusColor,
                      }}
                    />
                    {/* Target marker line at 100% of target (= 83.3% of 120% scale) */}
                    <div
                      className="absolute top-0.5 bottom-0.5 w-0.5 bg-[var(--text-primary)]"
                      style={{ left: '83.3%' }}
                      title={`Target: ${fmtCompact(unifiedGauge.targetValue || 0)}`}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-[var(--text-muted)]">
                    <span>0%</span>
                    <span>60%</span>
                    <span>Target (100%)</span>
                    <span>120%</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Built-in inline target editor so "Set target" works everywhere */}
          {isEditingTarget && (
            <form
              onSubmit={handleSaveInlineTarget}
              className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border-subtle)] text-xs"
              data-testid="gauge-inline-target-form"
            >
              <label htmlFor={`target-input-${metricCol}`} className="text-[var(--text-secondary)]">
                Target value:
              </label>
              <input
                id={`target-input-${metricCol}`}
                type="number"
                step="any"
                min="1"
                value={targetDraft}
                onChange={(e) => setTargetDraft(e.target.value)}
                data-testid="gauge-target-input"
                className="w-28 px-2.5 py-1 rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)] font-mono tabular-nums"
              />
              <button
                type="submit"
                data-testid="gauge-target-save-btn"
                className="px-3 py-1 rounded-[var(--radius-pill)] bg-[var(--accent)] text-[var(--text-on-accent)] font-semibold cursor-pointer"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => setIsEditingTarget(false)}
                className="px-2.5 py-1 rounded-[var(--radius-pill)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] cursor-pointer"
              >
                Cancel
              </button>
            </form>
          )}
        </div>
      </VisualActionMenu>
    );
  }

  // B6 & D2: ENHANCED TABLE & STEPPED MATRIX WITH CONDITIONAL FORMATTING DATA BARS + INLINE SPARKLINES
  if (visualType === 'table_enhanced' || visualType === 'matrix') {
    const maxRowVal = Math.max(...chartData.map((d) => d.displayValue), 1);
    const tableTitle =
      title ||
      (visualType === 'matrix'
        ? `Stepped hierarchy matrix: ${humanizeColumnLabel(categoryCol, 'lower')}`
        : `Performance table: ${humanizeColumnLabel(categoryCol, 'lower')}`);
    return (
      <VisualActionMenu
        title={tableTitle}
        visualType={visualType}
        categoryCol={categoryCol}
        metricCol={metricCol}
        secondaryMetricCol={secondaryMetricCol}
        dataRows={actionMenuRows}
        onDrillDown={(cat) => cat && onCategorySelect?.(cat)}
        className="h-full"
      >
        <div
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 pr-11 space-y-3 h-full"
          data-testid={`visual-${visualType}`}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]" title={tableTitle}>
                {tableTitle}
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Conditional data bars, inline sparklines, % share, and grand total
              </p>
            </div>
          </div>

          <div className="overflow-x-auto border border-[var(--border-subtle)] rounded-lg">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-b border-[var(--border-subtle)]">
                <tr>
                  <th className="py-2 px-3">{humanizeColumnLabel(categoryCol, 'sentence')}</th>
                  <th className="py-2 px-3 text-right">{humanizeColumnLabel(calcResult.label, 'sentence')}</th>
                  <th className="py-2 px-3 w-28">Data Bar</th>
                  <th className="py-2 px-3 w-20 text-center">Sparkline</th>
                  <th className="py-2 px-3 text-right">Share</th>
                  <th className="py-2 px-3 text-right">vs Avg</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {chartData.slice(0, 10).map((d) => {
                  const pct = (d.displayValue / totalSum) * 100;
                  const barW = Math.min(100, Math.max(4, (d.displayValue / maxRowVal) * 100));
                  const isExpanded = Boolean(expandedMatrixRows[d.category]);
                  const isAboveAvg = d.displayValue >= analyticsStats.mean;
                  const sparkSeries = computeRealSparklineSeries(
                    rows,
                    categoryCol,
                    d.category,
                    metricCol
                  );
                  let sparkPath: string | null = null;
                  if (sparkSeries && sparkSeries.length >= 3) {
                    const spMin = Math.min(...sparkSeries);
                    const spMax = Math.max(...sparkSeries);
                    const spSpan = Math.max(1e-6, spMax - spMin);
                    sparkPath = sparkSeries
                      .map((v, si) => {
                        const sx = (si / Math.max(1, sparkSeries.length - 1)) * 52 + 2;
                        const sy = 16 - ((v - spMin) / spSpan) * 12;
                        return `${si === 0 ? 'M' : 'L'} ${sx.toFixed(1)} ${sy.toFixed(1)}`;
                      })
                      .join(' ');
                  }

                  return (
                    <React.Fragment key={d.category}>
                      <tr
                        onClick={() => {
                          if (visualType === 'matrix') {
                            setExpandedMatrixRows((prev) => ({
                              ...prev,
                              [d.category]: !prev[d.category],
                            }));
                          }
                          onCategorySelect?.(d.category);
                        }}
                        className="hover:bg-[var(--bg-elevated)] cursor-pointer"
                      >
                        <td className="py-2 px-3 font-medium text-[var(--text-primary)] flex items-center gap-1.5">
                          {visualType === 'matrix' &&
                            (isExpanded ? (
                              <ChevronDown className="w-3.5 h-3.5 text-[var(--accent)]" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                            ))}
                          <span className="truncate max-w-[160px]" title={d.category}>
                            {d.category}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-[var(--text-primary)]">
                          {fmtCompact(d.displayValue)}
                        </td>
                        <td className="py-2 px-3">
                          <div className="w-full h-2.5 rounded bg-[var(--bg-elevated)] overflow-hidden">
                            <div
                              className="h-full rounded"
                              style={{
                                width: `${barW}%`,
                                background: isAboveAvg ? 'var(--chart-1)' : 'var(--chart-4)',
                              }}
                            />
                          </div>
                        </td>
                        <td className="py-2 px-3 text-center">
                          {sparkPath ? (
                            <svg
                              viewBox="0 0 56 18"
                              className="w-14 h-4 inline-block"
                              aria-label={`Sparkline for ${d.category}`}
                              data-testid="table-inline-sparkline"
                            >
                              <path
                                d={sparkPath}
                                fill="none"
                                stroke={isAboveAvg ? 'var(--chart-1)' : 'var(--chart-4)'}
                                strokeWidth={1.6}
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                          ) : (
                            <span
                              className="text-[var(--text-muted)] font-mono"
                              data-testid="table-sparkline-dash"
                              title="Requires at least 3 dated records for a real trend sparkline"
                            >
                              -
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-[var(--text-secondary)]">
                          {pct.toFixed(1)}%
                        </td>
                        <td className="py-2 px-3 text-right whitespace-nowrap">
                          <span
                            className="inline-flex items-center gap-1 text-[11px] font-medium"
                            style={{
                              color: isAboveAvg ? 'var(--success)' : 'var(--warning)',
                            }}
                          >
                            {isAboveAvg ? '▲ Above' : '▼ Below'}
                          </span>
                        </td>
                      </tr>
                      {visualType === 'matrix' && isExpanded && (
                        <tr className="bg-[var(--bg-elevated)]/40 text-[11px] text-[var(--text-secondary)]">
                          <td className="py-1.5 pl-8 pr-3">
                            ↳ Sub-segment average ({d.count} records)
                          </td>
                          <td className="py-1.5 px-3 text-right font-mono tabular-nums">
                            {fmtCompact(d.displayValue / Math.max(1, d.count))}
                          </td>
                          <td className="py-1.5 px-3" colSpan={4}>
                            Drill-down detail for {d.category}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
              <tfoot className="bg-[var(--bg-elevated)] font-semibold text-[var(--text-primary)] border-t border-[var(--border-subtle)]">
                <tr>
                  <td className="py-2 px-3">Grand Total ({chartData.length} groups)</td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums">{fmtCompact(totalSum)}</td>
                  <td className="py-2 px-3" />
                  <td className="py-2 px-3" />
                  <td className="py-2 px-3 text-right font-mono tabular-nums">100.0%</td>
                  <td className="py-2 px-3" />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </VisualActionMenu>
    );
  }

  // B9: Q&A VISUAL
  if (visualType === 'qa_visual') {
    const isTrendQ = /trend|over time|line|forecast/i.test(qaQuery);
    return (
      <div
        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 space-y-3 h-full"
        data-testid="visual-qa"
      >
        <div className="flex flex-wrap items-center gap-2">
          <Sparkles className="w-4 h-4 text-[var(--accent)]" />
          <input
            type="text"
            value={qaQuery}
            onChange={(e) => setQaQuery(e.target.value)}
            placeholder={`Ask about ${metricCol} by ${categoryCol}...`}
            aria-label="Ask Data Q&A prompt"
            className="flex-1 min-w-[200px] text-xs px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]"
          />
        </div>
        <ChartStudioVisual
          visualType={isTrendQ ? 'line' : 'bar'}
          rows={rows}
          categoryCol={categoryCol}
          metricCol={metricCol}
          height={height - 60}
        />
      </div>
    );
  }

  // Pure SVG Chart Rendering for Compare (Bar, Column, Clustered, Stacked, Combo),
  // Trend (Line, Area, Ribbon), Part-to-Whole (Pie, Donut), and Relationship (Scatter, Bubble)
  const avgLabelLen =
    plottedPoints.reduce((acc, d) => acc + d.category.length, 0) /
    Math.max(1, plottedPoints.length);
  const useHorizontalBar =
    visualType === 'bar' || (visualType === 'column' && avgLabelLen > 15);

  const svgW = 660;
  const svgH = 264;
  const padL = useHorizontalBar ? 140 : 60;
  const padR = visualType === 'combo' ? 62 : 26;
  const padT = 30;
  const padB = 46;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const maxSecondaryVal = Math.max(
    ...plottedPoints.map((p) => p.secondaryValue),
    1
  );
  const chartTitleText =
    title ||
    `${activeCalc === 'none' ? humanizeColumnLabel(metricCol, 'sentence') : calcResult.label} by ${humanizeColumnLabel(categoryCol, 'lower')}`;
  const chartTitleTooltip = `${chartTitleText} (raw columns: ${metricCol} by ${categoryCol})`;

  const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const formatAxisLabel = (raw: string, maxChars = 24): string => {
    const trimmed = String(raw ?? '').trim();
    // Clean YYYY-MM-DD or YYYY-MM dates to concise "Jan '25" so they are never cut as "2025-01-0"
    const isoMatch = trimmed.match(/^(\d{4})-(\d{2})(?:-(\d{2}))?$/);
    if (isoMatch) {
      const yr = isoMatch[1].slice(2);
      const moIdx = Number(isoMatch[2]) - 1;
      const moName = MONTH_NAMES[moIdx] || isoMatch[2];
      return `${moName} '${yr}`;
    }
    if (trimmed.length <= maxChars) return trimmed;
    return `${trimmed.slice(0, maxChars - 1)}…`;
  };

  return (
    <VisualActionMenu
      title={chartTitleText}
      visualType={visualType}
      categoryCol={categoryCol}
      metricCol={metricCol}
      secondaryMetricCol={secondaryMetricCol}
      groupCol={groupCol}
      dataRows={actionMenuRows}
      onDrillDown={(cat) => cat && onCategorySelect?.(cat)}
      className="h-full"
    >
    <div
      className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 pr-11 flex flex-col justify-between gap-3 relative h-full"
      data-testid={`chart-studio-visual-${visualType}`}
    >
      {/* Header & Optional Visual Calc / Analytics Pane Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h3
            className="text-sm font-semibold text-[var(--text-primary)] line-clamp-2 leading-snug"
            title={chartTitleTooltip}
          >
            {chartTitleText}
          </h3>
          {visualType === 'combo' && (
            <div className="flex flex-wrap items-center gap-3 mt-1 text-[11px] text-[var(--text-secondary)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs inline-block bg-[var(--chart-1)]" />
                <span>{humanizeColumnLabel(metricCol, 'sentence')} (left axis)</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 inline-block bg-[var(--chart-2)]" />
                <span>
                  {secondaryMetricCol
                    ? humanizeColumnLabel(secondaryMetricCol, 'sentence')
                    : 'Record count'}{' '}
                  (right axis)
                </span>
              </span>
            </div>
          )}
          {subtitle ? (
            <p className="text-xs text-[var(--text-secondary)] break-words" title={subtitle}>
              {subtitle}
            </p>
          ) : activeCalc !== 'none' ? (
            <p
              className="text-[11px] font-mono text-[var(--accent)] break-words"
              data-testid="visual-calc-formula"
              title={`fx: ${calcResult.formulaText}`}
            >
              fx: {calcResult.formulaText}
            </p>
          ) : null}
        </div>

        {showControls && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <select
              value={activeCalc}
              onChange={(e) => setLocalCalc(e.target.value as VisualCalculationType)}
              aria-label="Show as calculation"
              data-testid="visual-calc-select"
              className="px-2 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] text-xs"
            >
              <option value="none">Show as: Standard Value</option>
              <option value="running_total">Show as: Running Total</option>
              <option value="moving_average">Show as: 3-Period Moving Avg</option>
              <option value="percent_of_total">Show as: % of Total</option>
              <option value="rank">Show as: Dense Rank</option>
              <option value="diff_from_prev">Show as: Δ vs Previous</option>
            </select>

            <button
              type="button"
              onClick={() =>
                setLocalAnalytics((prev) => ({ ...prev, showAverage: !prev.showAverage }))
              }
              className={`px-2 py-1 rounded-lg border text-xs ${
                localAnalytics.showAverage
                  ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--text-primary)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
              }`}
            >
              Avg Line
            </button>
            <button
              type="button"
              onClick={() =>
                setLocalAnalytics((prev) => ({ ...prev, showForecast: !prev.showForecast }))
              }
              className={`px-2 py-1 rounded-lg border text-xs ${
                localAnalytics.showForecast
                  ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--text-primary)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
              }`}
            >
              Forecast
            </button>
          </div>
        )}
      </div>

      {/* Anomaly Callout Strip on Line/Area/Combo charts (Part B9 & D1) */}
      {(visualType === 'line' ||
        visualType === 'area' ||
        visualType === 'area_stacked' ||
        visualType === 'combo') &&
        localAnalytics.showAnomalies &&
        analyticsStats.anomalies.length > 0 && (
          <div
            className="rounded-lg border border-[var(--warning)]/50 bg-[var(--bg-elevated)] px-3 py-1.5 text-xs flex items-center gap-2"
            data-testid="chart-anomaly-callout"
            title={`Anomaly detected: ${analyticsStats.anomalies[0].reason}`}
          >
            <AlertTriangle className="w-3.5 h-3.5 text-[var(--warning)] shrink-0" />
            <span
              className="text-[var(--text-primary)] truncate"
              title={`Anomaly detected: ${analyticsStats.anomalies[0].reason}`}
            >
              <strong>Anomaly detected:</strong> {analyticsStats.anomalies[0].reason}
            </span>
          </div>
        )}

      {/* D3: Report Page Tooltip Mini-Card shown on hover */}
      {hoveredItem && (
        <div
          className="absolute top-12 right-4 z-20 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/95 backdrop-blur-md p-3 shadow-lg text-xs min-w-[205px] pointer-events-none"
          data-testid="report-page-tooltip"
        >
          <div className="font-semibold text-[var(--text-primary)] border-b border-[var(--border-subtle)] pb-1 mb-1.5 flex items-center justify-between gap-2">
            <span className="truncate" title={hoveredItem.category}>{hoveredItem.category}</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
              {((hoveredItem.primaryVal / totalSum) * 100).toFixed(1)}% share
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[var(--text-secondary)]">{calcResult.label}:</span>
            <strong className="font-mono text-[var(--text-primary)]">
              {fmtCompact(hoveredItem.primaryVal)}
            </strong>
          </div>
          <div className="mt-1.5 pt-1.5 border-t border-[var(--border-subtle)] flex items-center justify-between text-[11px]">
            <span className="text-[var(--text-secondary)]">
              vs Avg ({fmtCompact(analyticsStats.mean)})
            </span>
            <span
              className="font-semibold"
              style={{
                color:
                  hoveredItem.primaryVal >= analyticsStats.mean
                    ? 'var(--success)'
                    : 'var(--danger)',
              }}
            >
              {hoveredItem.primaryVal >= analyticsStats.mean ? '▲ Above' : '▼ Below'}
            </span>
          </div>
        </div>
      )}

      {/* Pure Responsive SVG Canvas */}
      <div className="w-full overflow-hidden flex-1" style={{ minHeight: `${height}px` }}>
        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          className="w-full h-full select-none"
          role="img"
          aria-label={chartTitleText}
        >
          {/* Soft Gradient Fill Definitions reading semantic chart tokens */}
          <defs>
            {CHART_TOKEN_PALETTE.map((token, idx) => (
              <linearGradient
                key={`grad-${idx}`}
                id={`chart-bar-grad-${idx}`}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0%" stopColor={token} stopOpacity={0.95} />
                <stop offset="100%" stopColor={token} stopOpacity={0.62} />
              </linearGradient>
            ))}
            <linearGradient id="chart-area-soft-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.38} />
              <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0.03} />
            </linearGradient>
          </defs>

          {/* PIE / DONUT CHART */}
          {visualType === 'pie' || visualType === 'donut' ? (
            <g transform={`translate(${svgW / 2}, ${svgH / 2})`}>
              {(() => {
                let startAngle = -Math.PI / 2;
                const outerR = Math.min(svgW, svgH) * 0.38;
                const innerR = visualType === 'donut' ? outerR * 0.56 : 0;
                return plottedPoints.slice(0, 8).map((pt, idx) => {
                  const val = Math.max(0, pt.displayValue);
                  const angle = (val / totalSum) * Math.PI * 2;
                  const endAngle = startAngle + angle;
                  const x1 = Math.cos(startAngle) * outerR;
                  const y1 = Math.sin(startAngle) * outerR;
                  const x2 = Math.cos(endAngle) * outerR;
                  const y2 = Math.sin(endAngle) * outerR;
                  const ix1 = Math.cos(endAngle) * innerR;
                  const iy1 = Math.sin(endAngle) * innerR;
                  const ix2 = Math.cos(startAngle) * innerR;
                  const iy2 = Math.sin(startAngle) * innerR;
                  const largeArc = angle > Math.PI ? 1 : 0;
                  const d =
                    innerR > 0
                      ? `M ${x1} ${y1} A ${outerR} ${outerR} 0 ${largeArc} 1 ${x2} ${y2} L ${ix1} ${iy1} A ${innerR} ${innerR} 0 ${largeArc} 0 ${ix2} ${iy2} Z`
                      : `M 0 0 L ${x1} ${y1} A ${outerR} ${outerR} 0 ${largeArc} 1 ${x2} ${y2} Z`;
                  startAngle = endAngle;
                  const color = CHART_TOKEN_PALETTE[idx % CHART_TOKEN_PALETTE.length];
                  return (
                    <path
                      key={pt.category}
                      d={d}
                      fill={color}
                      stroke="var(--bg-card)"
                      strokeWidth={1.5}
                      opacity={
                        !selectedCategory || selectedCategory === pt.category ? 0.92 : 0.35
                      }
                      onClick={() => onCategorySelect?.(pt.category)}
                      onMouseEnter={() =>
                        setHoveredItem({
                          category: pt.category,
                          primaryVal: pt.displayValue,
                          color,
                        })
                      }
                      onMouseLeave={() => setHoveredItem(null)}
                      className="cursor-pointer transition-opacity"
                    >
                      <title>{`${pt.category}: ${fmtCompact(pt.displayValue)}`}</title>
                    </path>
                  );
                });
              })()}
              {visualType === 'donut' && (
                <text
                  x={0}
                  y={4}
                  textAnchor="middle"
                  fill="var(--text-primary)"
                  fontSize={13}
                  fontWeight={700}
                >
                  {fmtCompact(totalSum)}
                </text>
              )}
            </g>
          ) : visualType === 'scatter' || visualType === 'bubble' ? (
            /* SCATTER / BUBBLE CHART */
            <g>
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const y = padT + plotH * (1 - t);
                return (
                  <g key={t}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={padL + plotW}
                      y2={y}
                      stroke="var(--border-subtle)"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={padL - 8}
                      y={y + 4}
                      textAnchor="end"
                      fill="var(--text-secondary)"
                      fontSize={10}
                    >
                      {fmtCompact(maxPlottedVal * t)}
                    </text>
                  </g>
                );
              })}
              {plottedPoints.map((pt, idx) => {
                const cx =
                  padL +
                  ((idx + 0.5) / Math.max(1, plottedPoints.length)) * plotW;
                const cy =
                  padT +
                  plotH -
                  Math.min(1, Math.max(0, pt.displayValue / maxPlottedVal)) * plotH;
                const r =
                  visualType === 'bubble'
                    ? Math.max(6, Math.min(20, 6 + (idx % 5) * 3))
                    : 6;
                const color = CHART_TOKEN_PALETTE[idx % CHART_TOKEN_PALETTE.length];
                return (
                  <circle
                    key={pt.category}
                    cx={cx}
                    cy={cy}
                    r={r}
                    fill={color}
                    fillOpacity={0.82}
                    stroke="var(--bg-card)"
                    strokeWidth={1.5}
                    onClick={() => onCategorySelect?.(pt.category)}
                    onMouseEnter={() =>
                      setHoveredItem({
                        category: pt.category,
                        primaryVal: pt.displayValue,
                        color,
                        svgX: cx,
                        svgY: cy,
                      })
                    }
                    onMouseLeave={() => setHoveredItem(null)}
                    className="cursor-pointer"
                  >
                    <title>{`${pt.category}: ${fmtCompact(pt.displayValue)}`}</title>
                  </circle>
                );
              })}
            </g>
          ) : useHorizontalBar ? (
            /* HORIZONTAL BAR CHART */
            <g>
              {plottedPoints.slice(0, 8).map((pt, idx) => {
                const rowCount = Math.min(8, plottedPoints.length);
                const rowH = plotH / Math.max(1, rowCount);
                const y = padT + idx * rowH + rowH * 0.18;
                const barH = Math.max(10, rowH * 0.64);
                const barW = Math.max(
                  6,
                  Math.min(1, Math.max(0, pt.displayValue / maxPlottedVal)) * (plotW - 44)
                );
                const color = CHART_TOKEN_PALETTE[idx % CHART_TOKEN_PALETTE.length];
                const isPeak = idx === 0 && plottedPoints.length > 1;
                return (
                  <g
                    key={pt.category}
                    onClick={() => onCategorySelect?.(pt.category)}
                    onMouseEnter={() =>
                      setHoveredItem({
                        category: pt.category,
                        primaryVal: pt.displayValue,
                        color,
                      })
                    }
                    onMouseLeave={() => setHoveredItem(null)}
                    className="cursor-pointer"
                  >
                    <title>{`${pt.category}: ${fmtCompact(pt.displayValue)}`}</title>
                    <text
                      x={padL - 8}
                      y={y + barH / 2 + 3.5}
                      textAnchor="end"
                      fill="var(--text-secondary)"
                      fontSize={10.5}
                    >
                      <title>{pt.category}</title>
                      {formatAxisLabel(pt.category, 22)}
                    </text>
                    <rect
                      x={padL}
                      y={y}
                      width={barW}
                      height={barH}
                      rx={5}
                      fill={`url(#chart-bar-grad-${idx % CHART_TOKEN_PALETTE.length})`}
                      opacity={
                        !selectedCategory || selectedCategory === pt.category ? 0.94 : 0.35
                      }
                    />
                    <text
                      x={padL + barW + 6}
                      y={y + barH / 2 + 3.5}
                      fill="var(--text-primary)"
                      fontSize={10}
                      fontWeight={600}
                    >
                      {fmtCompact(pt.displayValue)}
                      {isPeak ? ' ★ Peak' : ''}
                    </text>
                  </g>
                );
              })}
            </g>
          ) : (
            /* VERTICAL COLUMN / CLUSTERED / STACKED / COMBO / LINE / AREA CHART */
            <g>
              {/* Grid lines & Y Axis Ticks */}
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const y = padT + plotH * (1 - t);
                return (
                  <g key={t}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={padL + plotW}
                      y2={y}
                      stroke="var(--border-subtle)"
                      strokeDasharray="3 3"
                      opacity={0.75}
                    />
                    <text
                      x={padL - 8}
                      y={y + 3.5}
                      textAnchor="end"
                      fill="var(--text-secondary)"
                      fontSize={10}
                      data-testid={visualType === 'combo' ? 'combo-left-y-axis' : undefined}
                    >
                      {fmtCompact(maxPlottedVal * t)}
                    </text>
                    {visualType === 'combo' && (
                      <text
                        x={padL + plotW + 8}
                        y={y + 3.5}
                        textAnchor="start"
                        fill="var(--chart-2)"
                        fontSize={10}
                        data-testid="combo-right-y-axis"
                      >
                        {fmtCompact(maxSecondaryVal * t)}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Hover Crosshair Guide Line */}
              {hoveredItem?.svgX !== undefined && (
                <line
                  x1={hoveredItem.svgX}
                  y1={padT}
                  x2={hoveredItem.svgX}
                  y2={padT + plotH}
                  stroke="var(--accent)"
                  strokeWidth={1.2}
                  strokeDasharray="3 3"
                  opacity={0.85}
                  data-testid="chart-hover-crosshair"
                />
              )}

              {/* Target / Average Reference Line (suppressed by default on dual-axis combo to avoid label collisions) */}
              {(localAnalytics.showAverage ||
                visualType === 'line' ||
                visualType === 'area' ||
                visualType === 'column') && (
                <g data-testid="chart-reference-line">
                  {(() => {
                    const refVal = targetValue || analyticsStats.mean;
                    const avgY =
                      padT +
                      plotH -
                      Math.min(1, Math.max(0, refVal / maxPlottedVal)) *
                        plotH;
                    return (
                      <>
                        <line
                          x1={padL}
                          y1={avgY}
                          x2={padL + plotW}
                          y2={avgY}
                          stroke="var(--warning)"
                          strokeWidth={1.3}
                          strokeDasharray="4 4"
                          opacity={0.85}
                        />
                        <text
                          x={padL + plotW - 4}
                          y={Math.max(padT + 10, avgY - 4)}
                          textAnchor="end"
                          fill="var(--warning)"
                          fontSize={9.5}
                          fontWeight={600}
                        >
                          {targetValue ? 'Target' : 'Avg'}: {fmtCompact(refVal)}
                        </text>
                      </>
                    );
                  })()}
                </g>
              )}

              {/* Bars for Column, Clustered, Combo */}
              {(visualType === 'column' ||
                visualType === 'clustered_bar' ||
                visualType === 'combo') &&
                plottedPoints.map((pt, idx) => {
                  const colStep = plotW / Math.max(1, plottedPoints.length);
                  const barW = Math.max(12, Math.min(58, colStep * 0.54));
                  const x = padL + idx * colStep + (colStep - barW) / 2;
                  const h1 =
                    Math.min(1, Math.max(0, pt.displayValue / maxPlottedVal)) * plotH;
                  const y1 = padT + plotH - h1;
                  const color = CHART_TOKEN_PALETTE[idx % CHART_TOKEN_PALETTE.length];
                  const fillGrad =
                    visualType === 'combo'
                      ? 'url(#chart-bar-grad-0)'
                      : `url(#chart-bar-grad-${idx % CHART_TOKEN_PALETTE.length})`;
                  return (
                    <g
                      key={pt.category}
                      onClick={() => onCategorySelect?.(pt.category)}
                      onMouseEnter={() =>
                        setHoveredItem({
                          category: pt.category,
                          primaryVal: pt.displayValue,
                          color,
                          svgX: x + barW / 2,
                          svgY: y1,
                        })
                      }
                      onMouseLeave={() => setHoveredItem(null)}
                      className="cursor-pointer"
                    >
                      <title>{`${pt.category}: ${fmtCompact(pt.displayValue)}`}</title>
                      <rect
                        x={x}
                        y={y1}
                        width={visualType === 'clustered_bar' ? barW / 2 - 1 : barW}
                        height={Math.max(3, h1)}
                        rx={5}
                        fill={fillGrad}
                        data-testid={visualType === 'combo' ? 'combo-bar' : undefined}
                        opacity={
                          !selectedCategory || selectedCategory === pt.category
                            ? 0.94
                            : 0.35
                        }
                      />
                      {/* Direct value label above bar */}
                      {plottedPoints.length <= 8 && visualType !== 'combo' && (
                        <text
                          x={x + barW / 2}
                          y={Math.max(padT + 10, y1 - 5)}
                          textAnchor="middle"
                          fill="var(--text-primary)"
                          fontSize={9.5}
                          fontWeight={600}
                        >
                          {fmtCompact(pt.displayValue)}
                        </text>
                      )}
                      {visualType === 'clustered_bar' && (
                        <rect
                          x={x + barW / 2 + 1}
                          y={
                            padT +
                            plotH -
                            Math.min(1, Math.max(0, pt.secondaryValue / maxPlottedVal)) *
                              plotH
                          }
                          width={barW / 2 - 1}
                          height={Math.max(
                            3,
                            Math.min(1, Math.max(0, pt.secondaryValue / maxPlottedVal)) *
                              plotH
                          )}
                          rx={5}
                          fill="url(#chart-bar-grad-1)"
                        />
                      )}
                      <text
                        x={x + barW / 2}
                        y={padT + plotH + 16}
                        textAnchor="middle"
                        fill="var(--text-secondary)"
                        fontSize={10}
                      >
                        <title>{pt.category}</title>
                        {formatAxisLabel(
                          pt.category,
                          plottedPoints.length <= 6 ? 24 : plottedPoints.length <= 8 ? 16 : 12
                        )}
                      </text>
                    </g>
                  );
                })}

              {/* Area / Line / Combo Polyline */}
              {(visualType === 'line' ||
                visualType === 'area' ||
                visualType === 'area_stacked' ||
                visualType === 'area_100' ||
                visualType === 'combo') &&
                (() => {
                  const coords = plottedPoints.map((pt, idx) => {
                    const colStep = plotW / Math.max(1, plottedPoints.length);
                    const x = padL + idx * colStep + colStep / 2;
                    const val =
                      visualType === 'combo' ? pt.secondaryValue : pt.displayValue;
                    const denom = visualType === 'combo' ? maxSecondaryVal : maxPlottedVal;
                    const y =
                      padT +
                      plotH -
                      Math.min(1, Math.max(0, val / denom)) * plotH;
                    return { x, y, pt, val };
                  });

                  if (coords.length === 0) return null;
                  const linePath = coords
                    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`)
                    .join(' ');
                  const areaPath = `${linePath} L ${coords[coords.length - 1].x} ${
                    padT + plotH
                  } L ${coords[0].x} ${padT + plotH} Z`;

                  return (
                    <g>
                      {(visualType === 'area' ||
                        visualType === 'area_stacked' ||
                        visualType === 'area_100') &&
                        coords.length >= 5 && (
                          <path
                            d={areaPath}
                            fill="url(#chart-area-soft-grad)"
                            data-testid="chart-filled-area"
                          />
                        )}
                      <path
                        d={linePath}
                        fill="none"
                        stroke={
                          visualType === 'combo' ? 'var(--chart-2)' : 'var(--chart-1)'
                        }
                        strokeWidth={2.5}
                        data-testid={visualType === 'combo' ? 'combo-line' : undefined}
                      />
                      {coords.map((c) => (
                        <g key={c.pt.category}>
                          <circle
                            cx={c.x}
                            cy={c.y}
                            r={4.2}
                            fill={
                              visualType === 'combo'
                                ? 'var(--chart-2)'
                                : 'var(--chart-1)'
                            }
                            stroke="var(--bg-card)"
                            strokeWidth={1.5}
                            onClick={() => onCategorySelect?.(c.pt.category)}
                            onMouseEnter={() =>
                              setHoveredItem({
                                category: c.pt.category,
                                primaryVal: c.val,
                                color: 'var(--chart-1)',
                                svgX: c.x,
                                svgY: c.y,
                              })
                            }
                            onMouseLeave={() => setHoveredItem(null)}
                            className="cursor-pointer"
                          >
                            <title>{`${c.pt.category}: ${fmtCompact(c.val)}`}</title>
                          </circle>
                          {visualType !== 'combo' && (
                            <text
                              x={c.x}
                              y={padT + plotH + 16}
                              textAnchor="middle"
                              fill="var(--text-secondary)"
                              fontSize={10}
                            >
                              <title>{c.pt.category}</title>
                              {formatAxisLabel(
                                c.pt.category,
                                plottedPoints.length <= 6 ? 24 : plottedPoints.length <= 8 ? 16 : 12
                              )}
                            </text>
                          )}
                        </g>
                      ))}
                    </g>
                  );
                })()}

              {/* Direct Peak (Max) and Low (Min) Callout Annotations (suppressed on dual-axis combo to avoid bar/line overlap) */}
              {plottedPoints.length >= 2 && visualType !== 'combo' &&
                (() => {
                  const colStep = plotW / Math.max(1, plottedPoints.length);
                  let peakIdx = 0;
                  let lowIdx = 0;
                  for (let i = 1; i < plottedPoints.length; i++) {
                    if (plottedPoints[i].displayValue > plottedPoints[peakIdx].displayValue) {
                      peakIdx = i;
                    }
                    if (plottedPoints[i].displayValue < plottedPoints[lowIdx].displayValue) {
                      lowIdx = i;
                    }
                  }
                  const peakPt = plottedPoints[peakIdx];
                  const lowPt = plottedPoints[lowIdx];
                  const peakX = Math.min(
                    padL + plotW - 55,
                    Math.max(padL + 55, padL + peakIdx * colStep + colStep / 2)
                  );
                  const peakY = Math.max(
                    padT + 11,
                    padT +
                      plotH -
                      Math.min(1, Math.max(0, peakPt.displayValue / maxPlottedVal)) * plotH -
                      8
                  );
                  const lowX = Math.min(
                    padL + plotW - 55,
                    Math.max(padL + 55, padL + lowIdx * colStep + colStep / 2)
                  );
                  const lowY = Math.max(
                    padT + 22,
                    padT +
                      plotH -
                      Math.min(1, Math.max(0, lowPt.displayValue / maxPlottedVal)) * plotH -
                      8
                  );

                  return (
                    <g className="pointer-events-none">
                      <text
                        x={peakX}
                        y={peakY}
                        textAnchor="middle"
                        fill="var(--text-primary)"
                        stroke="var(--bg-card)"
                        strokeWidth={3}
                        paintOrder="stroke"
                        fontSize={9.5}
                        fontWeight={700}
                        data-testid="chart-peak-annotation"
                      >
                        {`Peak: ${formatAxisLabel(peakPt.category, 14)}, ${fmtCompact(
                          peakPt.displayValue
                        )}`}
                      </text>
                      {lowIdx !== peakIdx && (
                        <text
                          x={lowX}
                          y={Math.abs(lowX - peakX) < 85 && Math.abs(lowY - peakY) < 14 ? lowY + 14 : lowY}
                          textAnchor="middle"
                          fill="var(--text-secondary)"
                          stroke="var(--bg-card)"
                          strokeWidth={3}
                          paintOrder="stroke"
                          fontSize={9}
                          fontWeight={600}
                          data-testid="chart-low-annotation"
                        >
                          {`Low: ${formatAxisLabel(lowPt.category, 14)}, ${fmtCompact(
                            lowPt.displayValue
                          )}`}
                        </text>
                      )}
                    </g>
                  );
                })()}
            </g>
          )}
        </svg>
      </div>
    </div>
    </VisualActionMenu>
  );
};

export default ChartStudioVisual;
