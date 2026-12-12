/**
 * VIP PAGE ANATOMY & UI STATE PRIMITIVES (Phase A — Design System)
 * Standardizes screen structure across every DATA-ANALYTIX view:
 * 1. PageAnatomyHeader: Title + one-line purpose + primary action
 * 2. PageAnatomyFooter: Quiet source attribution + row count + last refreshed timestamp
 * 3. DashboardSkeletonLoader: Calm geometric skeleton placeholders matching layout geometry
 * 4. MeaningfulEmptyState: Clear explanation of what is missing + exact next-step CTA
 * 5. ActionableErrorState: Plain-language diagnosis + how to fix + retry action
 *
 * Uses semantic CSS tokens only (--bg-*, --text-*, --border-*, --accent, --danger).
 */

import React from 'react';
import { AlertCircle, ArrowRight, Database, RefreshCw } from 'lucide-react';

export interface PageAnatomyHeaderProps {
  title: string;
  purpose: string;
  primaryAction?: React.ReactNode;
  secondaryActions?: React.ReactNode;
  kicker?: string;
  className?: string;
  testId?: string;
}

export const PageAnatomyHeader: React.FC<PageAnatomyHeaderProps> = ({
  title,
  purpose,
  primaryAction,
  secondaryActions,
  kicker,
  className = '',
  testId = 'page-anatomy-header',
}) => {
  return (
    <header
      data-testid={testId}
      className={`flex flex-wrap items-start justify-between gap-4 pb-3 border-b border-[var(--border-subtle)] ${className}`}
    >
      <div className="min-w-0 space-y-1">
        {kicker && (
          <p className="text-xs font-medium text-[var(--text-muted)] tracking-normal">
            {kicker}
          </p>
        )}
        <h1 className="font-heading text-xl sm:text-2xl font-bold text-[var(--text-primary)] tracking-tight leading-snug">
          {title}
        </h1>
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed max-w-3xl">
          {purpose}
        </p>
      </div>
      {(primaryAction || secondaryActions) && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {secondaryActions}
          {primaryAction}
        </div>
      )}
    </header>
  );
};

export interface PageAnatomyFooterProps {
  dataSource: string;
  sourceKind?: 'live' | 'cached' | 'sample' | 'uploaded';
  rowCount: number;
  filteredRowCount?: number;
  lastRefreshed?: string | null;
  activeFilterSummary?: string | null;
  className?: string;
}

function formatShortTime(isoOrText?: string | null): string {
  if (!isoOrText) {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  }
  const d = new Date(isoOrText);
  if (!Number.isNaN(d.getTime())) {
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }
  return isoOrText;
}

export const PageAnatomyFooter: React.FC<PageAnatomyFooterProps> = ({
  dataSource,
  sourceKind = 'uploaded',
  rowCount,
  filteredRowCount,
  lastRefreshed,
  activeFilterSummary,
  className = '',
}) => {
  const refreshedTime = formatShortTime(lastRefreshed);
  const isFiltered =
    typeof filteredRowCount === 'number' && filteredRowCount < rowCount;
  const sourceLabel =
    sourceKind === 'live'
      ? 'Live'
      : sourceKind === 'cached'
      ? `Cached (${refreshedTime})`
      : sourceKind === 'sample'
      ? 'Sample data'
      : 'Uploaded dataset';

  return (
    <footer
      data-testid="page-anatomy-footer"
      className={`mt-6 pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)] ${className}`}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
        <span className="font-medium text-[var(--text-secondary)] truncate" title={dataSource}>
          Data source: {dataSource}
        </span>
        <span aria-hidden="true">·</span>
        <span data-testid="page-footer-source-kind">{sourceLabel}</span>
        <span aria-hidden="true">·</span>
        <span className="tabular-nums">
          {isFiltered
            ? `${filteredRowCount?.toLocaleString()} of ${rowCount.toLocaleString()} rows`
            : `${rowCount.toLocaleString()} rows`}
        </span>
        {activeFilterSummary && (
          <>
            <span aria-hidden="true">·</span>
            <span className="text-[var(--accent)] font-medium truncate max-w-md" title={activeFilterSummary}>
              Filtered: {activeFilterSummary}
            </span>
          </>
        )}
      </div>
      <div className="tabular-nums shrink-0" data-testid="page-footer-last-refreshed">
        Last refreshed {refreshedTime}
      </div>
    </footer>
  );
};

export interface DashboardSkeletonLoaderProps {
  kpiCount?: number;
  chartCount?: number;
  showTable?: boolean;
  label?: string;
}

export const DashboardSkeletonLoader: React.FC<DashboardSkeletonLoaderProps> = ({
  kpiCount = 4,
  chartCount = 2,
  showTable = false,
  label = 'Loading dashboard view…',
}) => {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      data-testid="dashboard-skeleton-loader"
      className="space-y-4 w-full"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: kpiCount }).map((_, idx) => (
          <div
            key={`sk-kpi-${idx}`}
            className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 space-y-2.5 animate-pulse"
          >
            <div className="h-3 w-24 rounded bg-[var(--bg-elevated)]" />
            <div className="h-7 w-32 rounded bg-[var(--bg-elevated)]" />
            <div className="h-3 w-40 rounded bg-[var(--bg-elevated)]" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {Array.from({ length: chartCount }).map((_, idx) => (
          <div
            key={`sk-chart-${idx}`}
            className={`${
              chartCount === 1 ? 'lg:col-span-12' : 'lg:col-span-6'
            } rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 space-y-3 animate-pulse`}
          >
            <div className="flex items-center justify-between">
              <div className="h-4 w-44 rounded bg-[var(--bg-elevated)]" />
              <div className="h-4 w-16 rounded bg-[var(--bg-elevated)]" />
            </div>
            <div className="h-52 w-full rounded bg-[var(--bg-elevated)]" />
          </div>
        ))}
      </div>

      {showTable && (
        <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 space-y-2.5 animate-pulse">
          <div className="h-4 w-40 rounded bg-[var(--bg-elevated)]" />
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={`sk-row-${idx}`} className="h-8 w-full rounded bg-[var(--bg-elevated)]" />
          ))}
        </div>
      )}
    </div>
  );
};

export interface MeaningfulEmptyStateProps {
  title: string;
  whatIsMissing: string;
  nextStepLabel?: string;
  onNextStep?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  compact?: boolean;
  testId?: string;
}

export const MeaningfulEmptyState: React.FC<MeaningfulEmptyStateProps> = ({
  title,
  whatIsMissing,
  nextStepLabel,
  onNextStep,
  secondaryActionLabel,
  onSecondaryAction,
  compact = false,
  testId = 'meaningful-empty-state',
}) => {
  return (
    <div
      data-testid={testId}
      className={`rounded-[var(--radius-md)] border border-dashed border-[var(--border-strong)] bg-[var(--bg-card)] ${
        compact ? 'px-4 py-3 flex flex-wrap items-center justify-between gap-3' : 'p-6 text-left space-y-3'
      }`}
    >
      <div className="flex items-start gap-3 min-w-0">
        <Database className="w-5 h-5 text-[var(--accent)] shrink-0 mt-0.5" strokeWidth={1.75} />
        <div className="space-y-1 min-w-0">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">{title}</h3>
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{whatIsMissing}</p>
        </div>
      </div>

      {(nextStepLabel || secondaryActionLabel) && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {nextStepLabel && onNextStep && (
            <button
              type="button"
              onClick={onNextStep}
              className="px-3.5 py-2 rounded-[var(--radius-sm)] bg-[var(--accent)] text-[var(--text-on-accent)] text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
            >
              <span>{nextStepLabel}</span>
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          )}
          {secondaryActionLabel && onSecondaryAction && (
            <button
              type="button"
              onClick={onSecondaryAction}
              className="px-3.5 py-2 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] text-xs font-medium hover:bg-[var(--bg-card-hover)] transition-colors cursor-pointer whitespace-nowrap"
            >
              {secondaryActionLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export interface ActionableErrorStateProps {
  title?: string;
  whatHappened: string;
  howToFix: string;
  retryLabel?: string;
  onRetry?: () => void;
  testId?: string;
}

export const ActionableErrorState: React.FC<ActionableErrorStateProps> = ({
  title = 'Unable to display this view',
  whatHappened,
  howToFix,
  retryLabel = 'Try again',
  onRetry,
  testId = 'actionable-error-state',
}) => {
  return (
    <div
      role="alert"
      data-testid={testId}
      className="rounded-[var(--radius-md)] border border-[var(--danger)]/40 bg-[var(--bg-card)] p-4 flex flex-wrap items-start justify-between gap-3"
    >
      <div className="flex items-start gap-3 min-w-0">
        <AlertCircle className="w-5 h-5 text-[var(--danger)] shrink-0 mt-0.5" strokeWidth={1.75} />
        <div className="space-y-1 min-w-0">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">{title}</h3>
          <p className="text-xs text-[var(--text-secondary)]">{whatHappened}</p>
          <p className="text-xs text-[var(--text-primary)] font-medium">How to fix: {howToFix}</p>
        </div>
      </div>

      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="px-3 py-1.5 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--bg-card-hover)] transition-colors cursor-pointer shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>{retryLabel}</span>
        </button>
      )}
    </div>
  );
};
