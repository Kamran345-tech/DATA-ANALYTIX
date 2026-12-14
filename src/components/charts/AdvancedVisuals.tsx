/**
 * ADVANCED VISUAL RENDERERS (Phase A)
 * Dedicated pure-SVG & semantic-token renderers for:
 * - Pareto (80/20 sorted bars + cumulative % curve + 80% threshold)
 * - Histogram (true numeric binning over raw values + Mean & Median markers)
 * - Box & Whisker Plot (true Tukey min, Q1, median, Q3, max, outlier dots)
 * - Stacked & 100% Stacked Bar (grouped by groupCol or multi-metric)
 * - Ribbon Rank-Flow Chart (cubic Bezier ribbons connecting category ranks across periods)
 * - Sankey Flow Diagram (true source -> target curved flow bands)
 * - Multi-Mode Heatmap (Correlation with "Correlation is not causation", Cohort M0..M5, Calendar, Time)
 */

import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import {
  computeBoxPlotStats,
  computeCalendarOrTimeHeatmap,
  computeCohortRetentionMatrix,
  computeCorrelationMatrix,
  computeHistogramBins,
  computeParetoSeries,
} from '../../engine/chartStudioEngine';
import { humanizeColumnLabel } from '../../analytics/engine';

const PALETTE = [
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
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function trunc(label: string, max = 14): string {
  return label.length > max ? `${label.slice(0, max - 1)}…` : label;
}

/* -------------------------------------------------------------------------- */
/* 1. PARETO (80/20) VISUAL                                                   */
/* -------------------------------------------------------------------------- */
export const ParetoVisual: React.FC<{
  data: Array<{ category: string; value: number }>;
  metricCol: string;
  categoryCol: string;
  title?: string;
  height?: number;
  selectedCategory?: string | null;
  onCategorySelect?: (cat: string) => void;
}> = ({ data, metricCol, categoryCol, title, height = 300, selectedCategory, onCategorySelect }) => {
  const pareto = useMemo(() => computeParetoSeries(data.slice(0, 12)), [data]);
  const svgW = 660;
  const svgH = 264;
  const padL = 56;
  const padR = 48;
  const padT = 26;
  const padB = 44;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const maxVal = Math.max(...pareto.points.map((p) => p.value), 1);

  const resolvedTitle =
    title || `Pareto 80/20: ${humanizeColumnLabel(metricCol, 'sentence')} by ${humanizeColumnLabel(categoryCol, 'lower')}`;

  if (pareto.points.length === 0) {
    return (
      <div className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-xs text-[var(--text-secondary)]">
        No positive numeric values available for Pareto 80/20 ranking.
      </div>
    );
  }

  const colStep = plotW / pareto.points.length;
  const barW = Math.max(14, Math.min(48, colStep * 0.56));
  const y80 = padT + plotH * (1 - 0.8);

  const lineCoords = pareto.points.map((pt, idx) => ({
    x: padL + idx * colStep + colStep / 2,
    y: padT + plotH * (1 - pt.cumulativePct / 100),
    pt,
  }));
  const cumPath = lineCoords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ');

  return (
    <div
      className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 pr-11 flex flex-col gap-2.5 h-full"
      data-testid="visual-pareto"
    >
      <div>
        <h3 className="text-sm font-semibold text-[var(--text-primary)]" title={`${resolvedTitle} (${metricCol} by ${categoryCol})`}>
          {resolvedTitle}
        </h3>
        <p className="text-xs text-[var(--text-secondary)] tabular-nums">
          Top {pareto.vitalFewCount} of {pareto.points.length} groups drive{' '}
          <strong className="text-[var(--text-primary)]">{pareto.vitalFewSharePct.toFixed(1)}%</strong>{' '}
          of total {humanizeColumnLabel(metricCol, 'lower')}
        </p>
      </div>

      <div className="w-full flex-1" style={{ minHeight: `${Math.max(220, height - 60)}px` }}>
        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-full select-none" role="img" aria-label={resolvedTitle}>
          {/* Grid + Left Y Axis (Value) + Right Y Axis (Cumulative %) */}
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const y = padT + plotH * (1 - t);
            return (
              <g key={t}>
                <line x1={padL} y1={y} x2={padL + plotW} y2={y} stroke="var(--border-subtle)" strokeDasharray="3 3" opacity={0.7} />
                <text x={padL - 8} y={y + 3.5} textAnchor="end" fill="var(--text-secondary)" fontSize={10}>
                  {fmtCompact(maxVal * t)}
                </text>
                <text x={padL + plotW + 8} y={y + 3.5} textAnchor="start" fill="var(--text-secondary)" fontSize={10}>
                  {`${Math.round(t * 100)}%`}
                </text>
              </g>
            );
          })}

          {/* 80% Pareto Threshold Line */}
          <line x1={padL} y1={y80} x2={padL + plotW} y2={y80} stroke="var(--warning)" strokeWidth={1.3} strokeDasharray="5 4" />
          <text x={padL + plotW - 4} y={y80 - 4} textAnchor="end" fill="var(--warning)" fontSize={9.5} fontWeight={600}>
            80% cutoff
          </text>

          {/* Sorted Bars */}
          {pareto.points.map((pt, idx) => {
            const x = padL + idx * colStep + (colStep - barW) / 2;
            const barH = Math.max(3, (pt.value / maxVal) * plotH);
            const y = padT + plotH - barH;
            return (
              <g key={pt.category} onClick={() => onCategorySelect?.(pt.category)} className="cursor-pointer">
                <title>{`${pt.category}: ${fmtCompact(pt.value)} (${pt.sharePct}%, Cumulative ${pt.cumulativePct}%)`}</title>
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={barH}
                  rx={4}
                  fill={pt.isVitalFew ? 'var(--chart-1)' : 'var(--chart-3)'}
                  opacity={!selectedCategory || selectedCategory === pt.category ? (pt.isVitalFew ? 0.92 : 0.48) : 0.25}
                />
                <text x={x + barW / 2} y={padT + plotH + 16} textAnchor="middle" fill="var(--text-secondary)" fontSize={9.5}>
                  {trunc(pt.category, pareto.points.length <= 6 ? 14 : 10)}
                </text>
              </g>
            );
          })}

          {/* Cumulative % Curve */}
          <path d={cumPath} fill="none" stroke="var(--chart-2)" strokeWidth={2.3} />
          {lineCoords.map((c) => (
            <circle key={c.pt.category} cx={c.x} cy={c.y} r={3.6} fill="var(--chart-2)" stroke="var(--bg-card)" strokeWidth={1.5}>
              <title>{`${c.pt.category} cumulative: ${c.pt.cumulativePct}%`}</title>
            </circle>
          ))}
        </svg>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. HISTOGRAM (TRUE NUMERIC BINNING)                                        */
/* -------------------------------------------------------------------------- */
export const HistogramVisual: React.FC<{
  rows: Record<string, any>[];
  metricCol: string;
  title?: string;
  height?: number;
}> = ({ rows, metricCol, title, height = 300 }) => {
  const hist = useMemo(() => {
    const vals = rows.map((r) => toNum(r[metricCol])).filter((v) => Number.isFinite(v));
    return computeHistogramBins(vals, 10);
  }, [rows, metricCol]);

  const resolvedTitle = title || `Distribution histogram: ${humanizeColumnLabel(metricCol, 'lower')}`;
  const svgW = 660;
  const svgH = 264;
  const padL = 48;
  const padR = 24;
  const padT = 26;
  const padB = 46;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const maxCount = Math.max(...hist.bins.map((b) => b.count), 1);

  return (
    <div
      className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 pr-11 flex flex-col gap-2.5 h-full"
      data-testid="visual-histogram"
    >
      <div>
        <h3 className="text-sm font-semibold text-[var(--text-primary)]" title={`${resolvedTitle} (raw column: ${metricCol})`}>
          {resolvedTitle}
        </h3>
        <p className="text-xs text-[var(--text-secondary)] tabular-nums">
          n={hist.sampleCount} • Min {fmtCompact(hist.min)} • Median {fmtCompact(hist.median)} • Mean {fmtCompact(hist.mean)} • Max {fmtCompact(hist.max)}
        </p>
      </div>

      <div className="w-full flex-1" style={{ minHeight: `${Math.max(220, height - 60)}px` }}>
        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-full select-none" role="img" aria-label={resolvedTitle}>
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const y = padT + plotH * (1 - t);
            return (
              <g key={t}>
                <line x1={padL} y1={y} x2={padL + plotW} y2={y} stroke="var(--border-subtle)" strokeDasharray="3 3" opacity={0.7} />
                <text x={padL - 8} y={y + 3.5} textAnchor="end" fill="var(--text-secondary)" fontSize={10}>
                  {Math.round(maxCount * t)}
                </text>
              </g>
            );
          })}

          {hist.bins.map((bin, idx) => {
            const step = plotW / Math.max(1, hist.bins.length);
            const x = padL + idx * step + 2;
            const w = Math.max(8, step - 4);
            const h = Math.max(2, (bin.count / maxCount) * plotH);
            const y = padT + plotH - h;
            return (
              <g key={bin.label}>
                <title>{`${bin.label}: ${bin.count} records (${bin.pct}%)`}</title>
                <rect x={x} y={y} width={w} height={h} rx={3} fill="var(--chart-1)" opacity={0.86} />
                {bin.count > 0 && (
                  <text x={x + w / 2} y={Math.max(padT + 10, y - 4)} textAnchor="middle" fill="var(--text-primary)" fontSize={9.5} fontWeight={600}>
                    {bin.count}
                  </text>
                )}
                <text x={x + w / 2} y={padT + plotH + 16} textAnchor="middle" fill="var(--text-secondary)" fontSize={9}>
                  {trunc(bin.label, 12)}
                </text>
              </g>
            );
          })}

          {/* Mean reference marker */}
          {hist.max > hist.min && (() => {
            const meanRatio = Math.min(1, Math.max(0, (hist.mean - hist.min) / (hist.max - hist.min)));
            const mx = padL + meanRatio * plotW;
            return (
              <g>
                <line x1={mx} y1={padT} x2={mx} y2={padT + plotH} stroke="var(--warning)" strokeWidth={1.6} strokeDasharray="4 3" />
                <text x={Math.min(padL + plotW - 30, Math.max(padL + 30, mx))} y={padT - 6} textAnchor="middle" fill="var(--warning)" fontSize={9.5} fontWeight={600}>
                  Mean {fmtCompact(hist.mean)}
                </text>
              </g>
            );
          })()}
        </svg>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. TRUE BOX & WHISKER PLOT                                                 */
/* -------------------------------------------------------------------------- */
export const TrueBoxPlotVisual: React.FC<{
  rows: Record<string, any>[];
  categoryCol: string;
  metricCol: string;
  title?: string;
  height?: number;
}> = ({ rows, categoryCol, metricCol, title, height = 300 }) => {
  const stats = useMemo(() => {
    const map = new Map<string, number[]>();
    for (const r of rows) {
      const cat = String(r[categoryCol] ?? 'Other').trim() || 'Other';
      const v = toNum(r[metricCol]);
      const arr = map.get(cat) || [];
      arr.push(v);
      map.set(cat, arr);
    }
    const groups = Array.from(map.entries())
      .map(([category, values]) => ({ category, values }))
      .slice(0, 8);
    return computeBoxPlotStats(groups);
  }, [rows, categoryCol, metricCol]);

  const resolvedTitle =
    title || `Box & whisker distribution: ${humanizeColumnLabel(metricCol, 'lower')} by ${humanizeColumnLabel(categoryCol, 'lower')}`;
  const svgW = 660;
  const svgH = 264;
  const padL = 56;
  const padR = 24;
  const padT = 24;
  const padB = 42;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const globalMin = stats.length ? Math.min(...stats.map((s) => s.min)) : 0;
  const globalMax = stats.length ? Math.max(...stats.map((s) => s.max)) : 1;
  const span = Math.max(1e-6, globalMax - globalMin);
  const toY = (v: number) => padT + plotH - ((v - globalMin) / span) * plotH;

  return (
    <div
      className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 pr-11 flex flex-col gap-2.5 h-full"
      data-testid="visual-box_plot"
    >
      <div>
        <h3 className="text-sm font-semibold text-[var(--text-primary)]">{resolvedTitle}</h3>
        <p className="text-xs text-[var(--text-secondary)]">
          Whiskers show 1.5×IQR range, boxes span Q1–Q3, center line marks median, dots mark outliers
        </p>
      </div>
      <div className="w-full flex-1" style={{ minHeight: `${Math.max(220, height - 60)}px` }}>
        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-full select-none" role="img" aria-label={resolvedTitle}>
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const v = globalMin + span * t;
            const y = toY(v);
            return (
              <g key={t}>
                <line x1={padL} y1={y} x2={padL + plotW} y2={y} stroke="var(--border-subtle)" strokeDasharray="3 3" opacity={0.7} />
                <text x={padL - 8} y={y + 3.5} textAnchor="end" fill="var(--text-secondary)" fontSize={10}>
                  {fmtCompact(v)}
                </text>
              </g>
            );
          })}

          {stats.map((g, idx) => {
            const step = plotW / Math.max(1, stats.length);
            const cx = padL + idx * step + step / 2;
            const boxW = Math.max(18, Math.min(44, step * 0.46));
            const yQ1 = toY(g.q1);
            const yQ3 = toY(g.q3);
            const yMed = toY(g.median);
            const yLow = toY(g.whiskerLow);
            const yHigh = toY(g.whiskerHigh);
            const color = PALETTE[idx % PALETTE.length];

            return (
              <g key={g.category}>
                <title>{`${g.category} (n=${g.count}): Min ${fmtCompact(g.min)}, Q1 ${fmtCompact(g.q1)}, Median ${fmtCompact(g.median)}, Q3 ${fmtCompact(g.q3)}, Max ${fmtCompact(g.max)}`}</title>
                {/* Whisker vertical spine */}
                <line x1={cx} y1={yHigh} x2={cx} y2={yLow} stroke={color} strokeWidth={1.6} />
                {/* Whisker caps */}
                <line x1={cx - boxW * 0.35} y1={yHigh} x2={cx + boxW * 0.35} y2={yHigh} stroke={color} strokeWidth={1.6} />
                <line x1={cx - boxW * 0.35} y1={yLow} x2={cx + boxW * 0.35} y2={yLow} stroke={color} strokeWidth={1.6} />
                {/* IQR Box */}
                <rect
                  x={cx - boxW / 2}
                  y={Math.min(yQ1, yQ3)}
                  width={boxW}
                  height={Math.max(4, Math.abs(yQ1 - yQ3))}
                  rx={3}
                  fill={color}
                  fillOpacity={0.35}
                  stroke={color}
                  strokeWidth={1.8}
                />
                {/* Median bar */}
                <line x1={cx - boxW / 2} y1={yMed} x2={cx + boxW / 2} y2={yMed} stroke="var(--text-primary)" strokeWidth={2.2} />
                {/* Outliers */}
                {g.outliers.map((o, oi) => (
                  <circle key={oi} cx={cx} cy={toY(o)} r={3} fill="var(--warning)" stroke="var(--bg-card)" strokeWidth={1} />
                ))}
                <text x={cx} y={padT + plotH + 16} textAnchor="middle" fill="var(--text-secondary)" fontSize={9.5}>
                  {trunc(g.category, 12)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. STACKED & 100% STACKED BAR                                              */
/* -------------------------------------------------------------------------- */
export const StackedBarVisual: React.FC<{
  rows: Record<string, any>[];
  categoryCol: string;
  metricCol: string;
  secondaryMetricCol?: string;
  groupCol?: string;
  normalize100: boolean;
  title?: string;
  height?: number;
  selectedCategory?: string | null;
  onCategorySelect?: (cat: string) => void;
}> = ({
  rows,
  categoryCol,
  metricCol,
  secondaryMetricCol,
  groupCol,
  normalize100,
  title,
  height = 300,
  selectedCategory,
  onCategorySelect,
}) => {
  const { categories, seriesKeys, grid, maxTotal } = useMemo(() => {
    const cols = Object.keys(rows[0] || {});
    const resolvedGroupCol =
      groupCol && groupCol !== categoryCol
        ? groupCol
        : cols.find(
            (c) =>
              c !== categoryCol &&
              c !== metricCol &&
              typeof rows[0]?.[c] === 'string' &&
              !/id|date/i.test(c)
          );

    const catSet = new Set<string>();
    const seriesSet = new Set<string>();
    const cellMap = new Map<string, number>();

    if (resolvedGroupCol) {
      for (const r of rows) {
        const cat = String(r[categoryCol] ?? 'Other').trim() || 'Other';
        const grp = String(r[resolvedGroupCol] ?? 'Other').trim() || 'Other';
        const val = Math.max(0, toNum(r[metricCol]));
        catSet.add(cat);
        seriesSet.add(grp);
        const key = `${cat}|||${grp}`;
        cellMap.set(key, (cellMap.get(key) || 0) + val);
      }
    } else {
      const m2 = secondaryMetricCol && secondaryMetricCol !== metricCol ? secondaryMetricCol : null;
      seriesSet.add(humanizeColumnLabel(metricCol, 'sentence'));
      if (m2) seriesSet.add(humanizeColumnLabel(m2, 'sentence'));
      for (const r of rows) {
        const cat = String(r[categoryCol] ?? 'Other').trim() || 'Other';
        catSet.add(cat);
        const k1 = `${cat}|||${humanizeColumnLabel(metricCol, 'sentence')}`;
        cellMap.set(k1, (cellMap.get(k1) || 0) + Math.max(0, toNum(r[metricCol])));
        if (m2) {
          const k2 = `${cat}|||${humanizeColumnLabel(m2, 'sentence')}`;
          cellMap.set(k2, (cellMap.get(k2) || 0) + Math.max(0, toNum(r[m2])));
        }
      }
    }

    const categoriesArr = Array.from(catSet).slice(0, 10);
    const seriesArr = Array.from(seriesSet).slice(0, 6);
    const matrix = categoriesArr.map((cat) =>
      seriesArr.map((ser) => cellMap.get(`${cat}|||${ser}`) || 0)
    );
    const totals = matrix.map((row) => row.reduce((a, b) => a + b, 0));
    return {
      categories: categoriesArr,
      seriesKeys: seriesArr,
      grid: matrix,
      maxTotal: Math.max(...totals, 1),
    };
  }, [rows, categoryCol, metricCol, secondaryMetricCol, groupCol]);

  const resolvedTitle =
    title ||
    `${normalize100 ? '100% stacked composition' : 'Stacked comparison'}: ${humanizeColumnLabel(metricCol, 'lower')} by ${humanizeColumnLabel(categoryCol, 'lower')}`;
  const svgW = 660;
  const svgH = 264;
  const padL = 52;
  const padR = 20;
  const padT = 24;
  const padB = 42;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  return (
    <div
      className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 pr-11 flex flex-col gap-2.5 h-full"
      data-testid={normalize100 ? 'visual-stacked_bar_100' : 'visual-stacked_bar'}
    >
      <div>
        <h3 className="text-sm font-semibold text-[var(--text-primary)]">{resolvedTitle}</h3>
        <div className="flex flex-wrap items-center gap-3 mt-1 text-[11px] text-[var(--text-secondary)]">
          {seriesKeys.map((sk, idx) => (
            <span key={sk} className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs inline-block" style={{ background: PALETTE[idx % PALETTE.length] }} />
              <span>{sk}</span>
            </span>
          ))}
        </div>
      </div>

      <div className="w-full flex-1" style={{ minHeight: `${Math.max(210, height - 68)}px` }}>
        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-full select-none" role="img" aria-label={resolvedTitle}>
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const y = padT + plotH * (1 - t);
            return (
              <g key={t}>
                <line x1={padL} y1={y} x2={padL + plotW} y2={y} stroke="var(--border-subtle)" strokeDasharray="3 3" opacity={0.7} />
                <text x={padL - 8} y={y + 3.5} textAnchor="end" fill="var(--text-secondary)" fontSize={10}>
                  {normalize100 ? `${Math.round(t * 100)}%` : fmtCompact(maxTotal * t)}
                </text>
              </g>
            );
          })}

          {categories.map((cat, cIdx) => {
            const step = plotW / Math.max(1, categories.length);
            const barW = Math.max(16, Math.min(48, step * 0.56));
            const x = padL + cIdx * step + (step - barW) / 2;
            const rowVals = grid[cIdx];
            const rowSum = rowVals.reduce((a, b) => a + b, 0) || 1;
            let accY = padT + plotH;

            return (
              <g key={cat} onClick={() => onCategorySelect?.(cat)} className="cursor-pointer">
                {rowVals.map((val, sIdx) => {
                  const ratio = normalize100 ? val / rowSum : val / maxTotal;
                  const segH = Math.max(0, ratio * plotH);
                  accY -= segH;
                  return (
                    <rect
                      key={`${cat}-${seriesKeys[sIdx]}`}
                      x={x}
                      y={accY}
                      width={barW}
                      height={segH}
                      fill={PALETTE[sIdx % PALETTE.length]}
                      opacity={!selectedCategory || selectedCategory === cat ? 0.92 : 0.32}
                    >
                      <title>{`${cat} · ${seriesKeys[sIdx]}: ${fmtCompact(val)} (${((val / rowSum) * 100).toFixed(1)}%)`}</title>
                    </rect>
                  );
                })}
                <text x={x + barW / 2} y={padT + plotH + 16} textAnchor="middle" fill="var(--text-secondary)" fontSize={9.5}>
                  {trunc(cat, 12)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. RIBBON RANK-FLOW CHART                                                  */
/* -------------------------------------------------------------------------- */
export const RibbonVisual: React.FC<{
  rows: Record<string, any>[];
  categoryCol: string;
  metricCol: string;
  groupCol?: string;
  title?: string;
  height?: number;
}> = ({ rows, categoryCol, metricCol, groupCol, title, height = 300 }) => {
  const { periods, series, rankedGrid } = useMemo(() => {
    const cols = Object.keys(rows[0] || {});
    const timeCol =
      cols.find((c) => /date|month|period|quarter|year/i.test(c) && c !== categoryCol) ||
      (groupCol && groupCol !== categoryCol ? groupCol : null);
    const dimCol =
      timeCol && categoryCol === timeCol
        ? cols.find((c) => c !== timeCol && typeof rows[0]?.[c] === 'string') || categoryCol
        : categoryCol;

    const pSet = new Set<string>();
    const sSet = new Set<string>();
    const map = new Map<string, number>();

    if (timeCol) {
      for (const r of rows) {
        const p = String(r[timeCol] ?? '').trim();
        const s = String(r[dimCol] ?? 'Other').trim();
        if (!p || !s) continue;
        pSet.add(p);
        sSet.add(s);
        map.set(`${p}|||${s}`, (map.get(`${p}|||${s}`) || 0) + Math.max(0, toNum(r[metricCol])));
      }
    } else {
      // Split rows chronologically into 4 slices to show rank transitions
      const sliceCount = Math.min(4, Math.max(2, Math.floor(rows.length / 2)));
      const chunkSize = Math.max(1, Math.ceil(rows.length / sliceCount));
      rows.forEach((r, idx) => {
        const p = `Period ${Math.min(sliceCount, Math.floor(idx / chunkSize) + 1)}`;
        const s = String(r[categoryCol] ?? 'Other').trim();
        pSet.add(p);
        sSet.add(s);
        map.set(`${p}|||${s}`, (map.get(`${p}|||${s}`) || 0) + Math.max(0, toNum(r[metricCol])));
      });
    }

    const periodsArr = Array.from(pSet).sort().slice(-6);
    const seriesArr = Array.from(sSet).slice(0, 6);

    // For each period, sort series descending by value and compute cumulative vertical stack
    const grid = periodsArr.map((p) => {
      const items = seriesArr
        .map((s) => ({ series: s, val: map.get(`${p}|||${s}`) || 0 }))
        .sort((a, b) => b.val - a.val);
      const total = items.reduce((a, b) => a + b.val, 0) || 1;
      let yNorm = 0;
      return items.map((it) => {
        const hNorm = Math.max(0.06, (it.val / total) * 0.92);
        const start = yNorm;
        yNorm += hNorm + 0.015;
        return { ...it, start, end: start + hNorm };
      });
    });

    return { periods: periodsArr, series: seriesArr, rankedGrid: grid };
  }, [rows, categoryCol, metricCol, groupCol]);

  const resolvedTitle =
    title || `Rank ribbon flow: ${humanizeColumnLabel(metricCol, 'lower')} across periods`;
  const svgW = 660;
  const svgH = 260;
  const padL = 28;
  const padR = 28;
  const padT = 20;
  const padB = 34;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const colW = 24;
  const stepX = periods.length > 1 ? (plotW - colW) / (periods.length - 1) : 0;

  return (
    <div
      className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 pr-11 flex flex-col gap-2.5 h-full"
      data-testid="visual-ribbon"
    >
      <div>
        <h3 className="text-sm font-semibold text-[var(--text-primary)]">{resolvedTitle}</h3>
        <div className="flex flex-wrap items-center gap-3 mt-1 text-[11px] text-[var(--text-secondary)]">
          {series.map((s, idx) => (
            <span key={s} className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs inline-block" style={{ background: PALETTE[idx % PALETTE.length] }} />
              <span>{s}</span>
            </span>
          ))}
        </div>
      </div>

      <div className="w-full flex-1" style={{ minHeight: `${Math.max(210, height - 68)}px` }}>
        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-full select-none" role="img" aria-label={resolvedTitle}>
          {/* Connecting Ribbons */}
          {periods.length >= 2 &&
            periods.slice(0, -1).map((p, pIdx) => {
              const x1 = padL + pIdx * stepX + colW;
              const x2 = padL + (pIdx + 1) * stepX;
              const cx = (x1 + x2) / 2;
              const leftCols = rankedGrid[pIdx];
              const rightCols = rankedGrid[pIdx + 1];

              return series.map((s, sIdx) => {
                const l = leftCols.find((item) => item.series === s);
                const r = rightCols.find((item) => item.series === s);
                if (!l || !r) return null;
                const ly1 = padT + l.start * plotH;
                const ly2 = padT + l.end * plotH;
                const ry1 = padT + r.start * plotH;
                const ry2 = padT + r.end * plotH;
                const d = `M ${x1} ${ly1} C ${cx} ${ly1}, ${cx} ${ry1}, ${x2} ${ry1} L ${x2} ${ry2} C ${cx} ${ry2}, ${cx} ${ly2}, ${x1} ${ly2} Z`;
                return (
                  <path key={`${p}-${s}`} d={d} fill={PALETTE[sIdx % PALETTE.length]} opacity={0.35}>
                    <title>{`${s}: ${fmtCompact(l.val)} → ${fmtCompact(r.val)}`}</title>
                  </path>
                );
              });
            })}

          {/* Period Column Blocks */}
          {periods.map((p, pIdx) => {
            const x = padL + pIdx * stepX;
            return (
              <g key={p}>
                {rankedGrid[pIdx].map((it) => {
                  const sIdx = series.indexOf(it.series);
                  const y = padT + it.start * plotH;
                  const h = Math.max(4, (it.end - it.start) * plotH);
                  return (
                    <rect
                      key={`${p}-${it.series}`}
                      x={x}
                      y={y}
                      width={colW}
                      height={h}
                      rx={3}
                      fill={PALETTE[Math.max(0, sIdx) % PALETTE.length]}
                      opacity={0.92}
                    >
                      <title>{`${p} · ${it.series}: ${fmtCompact(it.val)}`}</title>
                    </rect>
                  );
                })}
                <text x={x + colW / 2} y={padT + plotH + 18} textAnchor="middle" fill="var(--text-secondary)" fontSize={9.5}>
                  {trunc(p, 10)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 6. TRUE SANKEY FLOW DIAGRAM                                                */
/* -------------------------------------------------------------------------- */
export const SankeyVisual: React.FC<{
  rows: Record<string, any>[];
  categoryCol: string;
  metricCol: string;
  groupCol?: string;
  title?: string;
  height?: number;
}> = ({ rows, categoryCol, metricCol, groupCol, title, height = 300 }) => {
  const { sourceCol, targetCol, sources, targets, links, totalFlow } = useMemo(() => {
    const cols = Object.keys(rows[0] || {});
    const resolvedTarget =
      groupCol && groupCol !== categoryCol
        ? groupCol
        : cols.find(
            (c) =>
              c !== categoryCol &&
              c !== metricCol &&
              typeof rows[0]?.[c] === 'string' &&
              !/id|date/i.test(c)
          ) || null;

    if (!resolvedTarget) {
      return {
        sourceCol: categoryCol,
        targetCol: null,
        sources: [] as Array<{ name: string; total: number }>,
        targets: [] as Array<{ name: string; total: number }>,
        links: [] as Array<{ source: string; target: string; value: number }>,
        totalFlow: 0,
      };
    }

    const srcTotals = new Map<string, number>();
    const tgtTotals = new Map<string, number>();
    const linkTotals = new Map<string, number>();

    for (const r of rows) {
      const s = String(r[categoryCol] ?? 'Other').trim() || 'Other';
      const t = String(r[resolvedTarget] ?? 'Other').trim() || 'Other';
      const v = Math.max(0, toNum(r[metricCol]));
      if (v <= 0) continue;
      srcTotals.set(s, (srcTotals.get(s) || 0) + v);
      tgtTotals.set(t, (tgtTotals.get(t) || 0) + v);
      linkTotals.set(`${s}|||${t}`, (linkTotals.get(`${s}|||${t}`) || 0) + v);
    }

    const topSources = Array.from(srcTotals.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name, total]) => ({ name, total }));
    const topTargets = Array.from(tgtTotals.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name, total]) => ({ name, total }));

    const srcSet = new Set(topSources.map((s) => s.name));
    const tgtSet = new Set(topTargets.map((t) => t.name));

    const filteredLinks = Array.from(linkTotals.entries())
      .map(([k, value]) => {
        const [source, target] = k.split('|||');
        return { source, target, value };
      })
      .filter((l) => srcSet.has(l.source) && tgtSet.has(l.target))
      .sort((a, b) => b.value - a.value);

    const flowSum = filteredLinks.reduce((a, b) => a + b.value, 0) || 1;
    return {
      sourceCol: categoryCol,
      targetCol: resolvedTarget,
      sources: topSources,
      targets: topTargets,
      links: filteredLinks,
      totalFlow: flowSum,
    };
  }, [rows, categoryCol, metricCol, groupCol]);

  const resolvedTitle =
    title ||
    (targetCol
      ? `Sankey flow: ${humanizeColumnLabel(sourceCol, 'sentence')} → ${humanizeColumnLabel(targetCol, 'lower')}`
      : `Sankey flow: ${humanizeColumnLabel(sourceCol, 'sentence')}`);

  if (!targetCol || links.length === 0) {
    return (
      <div
        className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 flex items-center gap-2.5 text-xs text-[var(--text-secondary)]"
        data-testid="visual-sankey"
      >
        <AlertCircle className="w-4 h-4 text-[var(--warning)] shrink-0" />
        <span>
          Sankey flow requires at least 2 categorical dimensions (source and target) plus a numeric metric.
        </span>
      </div>
    );
  }

  const svgW = 660;
  const svgH = 264;
  const padT = 22;
  const padB = 18;
  const plotH = svgH - padT - padB;
  const leftX = 128;
  const rightX = svgW - 144;
  const nodeW = 16;
  const gap = 8;

  const layoutNodes = (nodes: Array<{ name: string; total: number }>) => {
    const sum = nodes.reduce((a, b) => a + b.total, 0) || 1;
    const availH = Math.max(80, plotH - gap * Math.max(0, nodes.length - 1));
    let y = padT;
    return nodes.map((n, idx) => {
      const h = Math.max(12, (n.total / sum) * availH);
      const out = { ...n, y, h, offset: 0, color: PALETTE[idx % PALETTE.length] };
      y += h + gap;
      return out;
    });
  };

  const leftNodes = layoutNodes(sources);
  const rightNodes = layoutNodes(targets);
  const leftMap = new Map(leftNodes.map((n) => [n.name, n]));
  const rightMap = new Map(rightNodes.map((n) => [n.name, n]));

  return (
    <div
      className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 pr-11 flex flex-col gap-2 h-full"
      data-testid="visual-sankey"
    >
      <div>
        <h3 className="text-sm font-semibold text-[var(--text-primary)]">{resolvedTitle}</h3>
        <p className="text-xs text-[var(--text-secondary)]">
          Band thickness scales proportionally to {humanizeColumnLabel(metricCol, 'lower')} ({fmtCompact(totalFlow)} total flow)
        </p>
      </div>

      <div className="w-full flex-1" style={{ minHeight: `${Math.max(220, height - 60)}px` }}>
        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-full select-none" role="img" aria-label={resolvedTitle}>
          {/* Curved Flow Ribbons */}
          {links.map((lk) => {
            const sn = leftMap.get(lk.source);
            const tn = rightMap.get(lk.target);
            if (!sn || !tn) return null;
            const lh = Math.max(2, (lk.value / Math.max(1, sn.total)) * sn.h);
            const rh = Math.max(2, (lk.value / Math.max(1, tn.total)) * tn.h);
            const y1 = sn.y + sn.offset;
            const y2 = tn.y + tn.offset;
            sn.offset += lh;
            tn.offset += rh;
            const x1 = leftX + nodeW;
            const x2 = rightX;
            const cx = (x1 + x2) / 2;
            const d = `M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2} L ${x2} ${y2 + rh} C ${cx} ${y2 + rh}, ${cx} ${y1 + lh}, ${x1} ${y1 + lh} Z`;
            return (
              <path key={`${lk.source}-${lk.target}`} d={d} fill={sn.color} opacity={0.34}>
                <title>{`${lk.source} → ${lk.target}: ${fmtCompact(lk.value)}`}</title>
              </path>
            );
          })}

          {/* Source Nodes */}
          {leftNodes.map((n) => (
            <g key={`src-${n.name}`}>
              <rect x={leftX} y={n.y} width={nodeW} height={n.h} rx={3} fill={n.color} />
              <text x={leftX - 8} y={n.y + n.h / 2 + 3.5} textAnchor="end" fill="var(--text-primary)" fontSize={10} fontWeight={500}>
                {trunc(n.name, 16)}
              </text>
            </g>
          ))}

          {/* Target Nodes */}
          {rightNodes.map((n) => (
            <g key={`tgt-${n.name}`}>
              <rect x={rightX} y={n.y} width={nodeW} height={n.h} rx={3} fill={n.color} />
              <text x={rightX + nodeW + 8} y={n.y + n.h / 2 + 3.5} textAnchor="start" fill="var(--text-primary)" fontSize={10} fontWeight={500}>
                {trunc(n.name, 16)} ({fmtCompact(n.total)})
              </text>
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 7. MULTI-MODE HEATMAP (Correlation, Cohort, Calendar, Time)                */
/* -------------------------------------------------------------------------- */
export type HeatmapMode = 'correlation' | 'cohort' | 'calendar' | 'time';

export const HeatmapMatrixVisual: React.FC<{
  rows: Record<string, any>[];
  categoryCol: string;
  metricCol: string;
  initialMode?: HeatmapMode;
  title?: string;
}> = ({ rows, categoryCol, metricCol, initialMode = 'correlation', title }) => {
  const [mode, setMode] = useState<HeatmapMode>(initialMode);
  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  const dateCol = useMemo(() => {
    const cols = Object.keys(rows[0] || {});
    return cols.find((c) => /date|month|period|time|created|signup/i.test(c)) || categoryCol;
  }, [rows, categoryCol]);

  const corr = useMemo(() => computeCorrelationMatrix(rows), [rows]);
  const cohort = useMemo(() => computeCohortRetentionMatrix(rows, dateCol), [rows, dateCol]);
  const calGrid = useMemo(
    () => computeCalendarOrTimeHeatmap(rows, dateCol, metricCol, 'calendar'),
    [rows, dateCol, metricCol]
  );
  const timeGrid = useMemo(
    () => computeCalendarOrTimeHeatmap(rows, dateCol, metricCol, 'time'),
    [rows, dateCol, metricCol]
  );

  const resolvedTitle =
    title ||
    (mode === 'correlation'
      ? 'Metric correlation heatmap'
      : mode === 'cohort'
      ? 'Cohort retention matrix (M0–M5)'
      : mode === 'calendar'
      ? `Calendar heatmap: ${humanizeColumnLabel(metricCol, 'lower')}`
      : `Time-of-week heatmap: ${humanizeColumnLabel(metricCol, 'lower')}`);

  const getCorrelationCellStyle = (rVal: number, isDiagonal: boolean): React.CSSProperties => {
    if (isDiagonal) {
      return {
        backgroundColor: 'var(--bg-elevated)',
        color: 'var(--text-secondary)',
      };
    }
    const absR = Math.min(1, Math.abs(rVal));
    const baseToken = rVal >= 0 ? 'var(--chart-1)' : 'var(--danger)';
    if (absR >= 0.65) {
      const mixPct = Math.round(78 + absR * 22);
      return {
        backgroundColor: `color-mix(in srgb, ${baseToken} ${mixPct}%, var(--bg-card))`,
        color: 'var(--text-on-accent)',
      };
    }
    const tintPct = Math.round(10 + absR * 32);
    return {
      backgroundColor: `color-mix(in srgb, ${baseToken} ${tintPct}%, var(--bg-card))`,
      color: 'var(--text-primary)',
    };
  };

  const getIntensityCellStyle = (
    ratio: number,
    token: 'var(--chart-1)' | 'var(--chart-2)'
  ): React.CSSProperties => {
    const clamped = Math.max(0, Math.min(1, ratio));
    if (clamped >= 0.65) {
      const mixPct = Math.round(76 + clamped * 24);
      return {
        backgroundColor: `color-mix(in srgb, ${token} ${mixPct}%, var(--bg-card))`,
        color: 'var(--text-on-accent)',
      };
    }
    const tintPct = Math.round(10 + clamped * 32);
    return {
      backgroundColor: `color-mix(in srgb, ${token} ${tintPct}%, var(--bg-card))`,
      color: 'var(--text-primary)',
    };
  };

  return (
    <div
      className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 pr-11 flex flex-col gap-3 h-full"
      data-testid={`visual-heatmap_${mode}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3
            className="text-sm font-semibold text-[var(--text-primary)] line-clamp-2 leading-snug"
            title={resolvedTitle}
          >
            {resolvedTitle}
          </h3>
          {mode === 'correlation' && (
            <p className="text-xs text-[var(--text-secondary)] mt-0.5" data-testid="correlation-disclaimer">
              Pearson r across numeric metrics ·{' '}
              <strong className="text-[var(--text-primary)]">Correlation is not causation</strong>
              {corr.strongestPair
                ? ` · Strongest: ${humanizeColumnLabel(corr.strongestPair.colA, 'sentence')} & ${humanizeColumnLabel(corr.strongestPair.colB, 'sentence')} (r=${corr.strongestPair.r.toFixed(2)})`
                : ''}
            </p>
          )}
          {mode === 'cohort' && (
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Retention by first-seen month ({cohort.entityCol || 'entity'} across {cohort.dateCol || 'date'})
            </p>
          )}
          {(mode === 'calendar' || mode === 'time') && (
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Intensity shaded by {humanizeColumnLabel(metricCol, 'lower')} using {dateCol}
            </p>
          )}
        </div>

        {/* Heatmap Mode Switcher */}
        <div className="flex flex-wrap items-center gap-1 text-[11px] shrink-0" role="tablist" aria-label="Heatmap mode">
          {(
            [
              ['correlation', 'Correlation'],
              ['cohort', 'Cohort'],
              ['calendar', 'Calendar'],
              ['time', 'Time'],
            ] as Array<[HeatmapMode, string]>
          ).map(([m, label]) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              data-testid={`heatmap-mode-${m}`}
              className={`px-2.5 py-1 rounded-[var(--radius-pill)] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                mode === m
                  ? 'bg-[var(--accent)] text-[var(--text-on-accent)]'
                  : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* CORRELATION MATRIX */}
      {mode === 'correlation' && (
        corr.columns.length < 2 ? (
          <div className="text-xs text-[var(--text-secondary)] py-3">
            Requires at least 2 numeric columns to compute Pearson correlations.
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="overflow-x-auto rounded-[var(--radius-sm)] border border-[var(--border-subtle)]">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
                    <th className="py-2 px-2.5 text-left text-[var(--text-secondary)] font-medium sticky left-0 bg-[var(--bg-elevated)]">
                      Metric
                    </th>
                    {corr.columns.map((c) => (
                      <th
                        key={c}
                        className="py-2 px-2 text-center text-[var(--text-secondary)] font-medium min-w-[60px] whitespace-nowrap"
                        title={`${humanizeColumnLabel(c, 'sentence')} (${c})`}
                      >
                        {trunc(humanizeColumnLabel(c, 'sentence'), 10)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {corr.columns.map((rowCol, rIdx) => (
                    <tr key={rowCol}>
                      <td
                        className="py-1.5 px-2.5 font-medium text-[var(--text-primary)] whitespace-nowrap sticky left-0 bg-[var(--bg-card)]"
                        title={`${humanizeColumnLabel(rowCol, 'sentence')} (${rowCol})`}
                      >
                        {trunc(humanizeColumnLabel(rowCol, 'sentence'), 14)}
                      </td>
                      {corr.matrix[rIdx].map((rVal, cIdx) => (
                        <td key={`${rowCol}-${corr.columns[cIdx]}`} className="p-1 text-center">
                          <div
                            className="rounded-[var(--radius-sm)] px-1.5 py-1.5 font-mono tabular-nums text-[11px] font-semibold"
                            style={getCorrelationCellStyle(rVal, rIdx === cIdx)}
                            title={`${humanizeColumnLabel(rowCol, 'sentence')} vs ${humanizeColumnLabel(corr.columns[cIdx], 'sentence')}: r = ${rVal.toFixed(2)} (n=${corr.sampleCount})`}
                            data-testid="correlation-cell"
                          >
                            {rVal.toFixed(2)}
                          </div>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {/* Diverging Scale Legend (-1.0 to +1.0) */}
            <div
              className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]"
              data-testid="correlation-legend"
            >
              <span className="font-medium">Scale (Pearson r):</span>
              <div className="flex items-center gap-2 font-mono tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <span className="w-3 h-3 rounded-xs inline-block bg-[var(--danger)]" />
                  <span>-1.0 Inverse</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-3 h-3 rounded-xs inline-block bg-[var(--bg-elevated)] border border-[var(--border-subtle)]" />
                  <span>0.0 Neutral</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-3 h-3 rounded-xs inline-block bg-[var(--chart-1)]" />
                  <span>+1.0 Strong</span>
                </span>
              </div>
            </div>
          </div>
        )
      )}

      {/* COHORT RETENTION MATRIX */}
      {mode === 'cohort' && (
        cohort.insufficientReason || cohort.cohorts.length === 0 ? (
          <div className="text-xs text-[var(--text-secondary)] py-3">
            {cohort.insufficientReason || 'Not enough recurring multi-month entities to build a retention matrix.'}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-[var(--radius-sm)] border border-[var(--border-subtle)]">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
                  <th className="py-2 px-2.5 text-left text-[var(--text-secondary)] font-medium">Cohort</th>
                  <th className="py-2 px-2 text-right text-[var(--text-secondary)] font-medium">Size</th>
                  {cohort.periods.map((p) => (
                    <th key={p} className="py-2 px-2 text-center text-[var(--text-secondary)] font-medium min-w-[52px]">
                      {p}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {cohort.cohorts.map((row) => (
                  <tr key={row.cohort}>
                    <td className="py-1.5 px-2.5 font-medium text-[var(--text-primary)] whitespace-nowrap">
                      {row.cohort}
                    </td>
                    <td className="py-1.5 px-2 text-right font-mono tabular-nums text-[var(--text-secondary)]">
                      {row.size}
                    </td>
                    {row.retentionPcts.map((pct, idx) => (
                      <td key={`${row.cohort}-${idx}`} className="p-1 text-center">
                        {pct === null ? (
                          <div className="rounded-[var(--radius-sm)] px-1.5 py-1.5 bg-[var(--bg-elevated)] text-[var(--text-muted)] text-[11px]">
                            —
                          </div>
                        ) : (
                          <div
                            className="rounded-[var(--radius-sm)] px-1.5 py-1.5 font-mono tabular-nums text-[11px] font-semibold"
                            style={getIntensityCellStyle(pct / 100, 'var(--chart-2)')}
                          >
                            {pct}%
                          </div>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {/* CALENDAR OR TIME HEATMAP */}
      {(mode === 'calendar' || mode === 'time') && (() => {
        const grid = mode === 'calendar' ? calGrid : timeGrid;
        if (grid.insufficientReason || grid.rowLabels.length === 0) {
          return (
            <div className="text-xs text-[var(--text-secondary)] py-3">
              {grid.insufficientReason || 'No date records available for heatmap.'}
            </div>
          );
        }
        const span = Math.max(1e-6, grid.max - grid.min);
        return (
          <div className="overflow-x-auto rounded-[var(--radius-sm)] border border-[var(--border-subtle)]">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
                  <th className="py-2 px-2.5 text-left text-[var(--text-secondary)] font-medium">
                    {mode === 'calendar' ? 'Month' : 'Day'}
                  </th>
                  {grid.colLabels.map((cl) => (
                    <th key={cl} className="py-2 px-2 text-center text-[var(--text-secondary)] font-medium min-w-[54px]">
                      {cl}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {grid.rowLabels.map((rl, rIdx) => (
                  <tr key={rl}>
                    <td className="py-1.5 px-2.5 font-medium text-[var(--text-primary)] whitespace-nowrap">
                      {rl}
                    </td>
                    {grid.values[rIdx].map((val, cIdx) => {
                      if (val === null) {
                        return (
                          <td key={`${rl}-${cIdx}`} className="p-1 text-center">
                            <div className="rounded-[var(--radius-sm)] px-1.5 py-1.5 bg-[var(--bg-elevated)] text-[var(--text-muted)] text-[11px]">
                              —
                            </div>
                          </td>
                        );
                      }
                      const intensity = (val - grid.min) / span;
                      return (
                        <td key={`${rl}-${cIdx}`} className="p-1 text-center">
                          <div
                            className="rounded-[var(--radius-sm)] px-1.5 py-1.5 font-mono tabular-nums text-[11px] font-semibold"
                            style={getIntensityCellStyle(intensity, 'var(--chart-1)')}
                            title={`${rl} · ${grid.colLabels[cIdx]}: ${fmtCompact(val)}`}
                          >
                            {fmtCompact(val)}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })()}
    </div>
  );
};
