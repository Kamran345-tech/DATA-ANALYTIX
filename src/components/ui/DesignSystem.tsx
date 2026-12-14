/**
 * DATA-ANALYTIX UNIFIED DESIGN SYSTEM (Part 1)
 * Premium dark-first (and warm-white light) shared UI primitives.
 * Rules:
 * - 100% semantic design tokens (--bg-*, --text-*, --border-*, --accent, --radius-*, --z-*)
 * - Zero hardcoded hex colors or legacy Tailwind color utilities
 * - WCAG AA contrast (>= 4.5:1 text, >= 3:1 UI/graphics)
 * - Tabular numerals for every numeric display, sentence case copy, reduced-motion safe
 * - Never renders fabricated progress/data when real values are unavailable
 */

import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Database,
  Info,
  MoreHorizontal,
  X,
} from 'lucide-react';

// ---------------------------------------------------------------------------
// 1. PageShell
// ---------------------------------------------------------------------------
export interface PageShellOverflowAction {
  id: string;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}

export interface PageShellProps {
  title: string;
  purpose?: string;
  kicker?: string;
  primaryAction?: React.ReactNode;
  secondaryActions?: React.ReactNode;
  overflowActions?: PageShellOverflowAction[];
  footer?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  testId?: string;
}

export const PageShell: React.FC<PageShellProps> = ({
  title,
  purpose,
  kicker,
  primaryAction,
  secondaryActions,
  overflowActions,
  footer,
  children,
  className = '',
  testId = 'ds-page-shell',
}) => {
  const [overflowOpen, setOverflowOpen] = useState(false);
  const overflowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!overflowOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (overflowRef.current && !overflowRef.current.contains(e.target as Node)) {
        setOverflowOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOverflowOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [overflowOpen]);

  return (
    <section data-testid={testId} className={`w-full space-y-6 ${className}`}>
      <header className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
        <div className="min-w-0 flex-1 space-y-1.5">
          {kicker && (
            <p className="text-xs font-medium text-[var(--text-muted)] tracking-normal">
              {kicker}
            </p>
          )}
          <h1
            className="font-heading text-2xl sm:text-3xl lg:text-[2.25rem] font-light text-[var(--text-primary)] tracking-tight leading-[1.15] line-clamp-2"
            title={title}
          >
            {title}
          </h1>
          {purpose && (
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed max-w-3xl">
              {purpose}
            </p>
          )}
        </div>

        {(primaryAction || secondaryActions || (overflowActions && overflowActions.length > 0)) && (
          <div className="flex flex-wrap items-center gap-2 shrink-0 max-w-full">
            {secondaryActions && (
              <div className="hidden xl:flex flex-wrap items-center gap-2">{secondaryActions}</div>
            )}
            {primaryAction}
            {overflowActions && overflowActions.length > 0 && (
              <div className="relative" ref={overflowRef}>
                <button
                  type="button"
                  onClick={() => setOverflowOpen((v) => !v)}
                  aria-label="More page actions"
                  aria-expanded={overflowOpen}
                  data-testid="page-header-overflow-btn"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-[var(--radius-pill)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
                >
                  <MoreHorizontal className="w-4 h-4" />
                </button>
                {overflowOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-52 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-card)] shadow-[var(--shadow-lg)] py-1 z-layer-popover"
                  >
                    {overflowActions.map((act) => (
                      <button
                        key={act.id}
                        type="button"
                        role="menuitem"
                        disabled={act.disabled}
                        onClick={() => {
                          setOverflowOpen(false);
                          act.onClick();
                        }}
                        className="w-full text-left px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-40 transition-colors cursor-pointer"
                      >
                        {act.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </header>

      <div className="space-y-6">{children}</div>

      {footer && <div>{footer}</div>}
    </section>
  );
};

// ---------------------------------------------------------------------------
// 2. SegmentedProgress (returns null when no real ratio is available)
// ---------------------------------------------------------------------------
export interface SegmentedProgressProps {
  value: number | null | undefined;
  max: number | null | undefined;
  segments?: number;
  tone?: 'accent' | 'positive' | 'warning' | 'danger';
  label?: string;
  className?: string;
}

export const SegmentedProgress: React.FC<SegmentedProgressProps> = ({
  value,
  max,
  segments = 12,
  tone = 'accent',
  label,
  className = '',
}) => {
  if (
    typeof value !== 'number' ||
    typeof max !== 'number' ||
    !Number.isFinite(value) ||
    !Number.isFinite(max) ||
    max <= 0
  ) {
    return null;
  }

  const ratio = Math.max(0, Math.min(1, value / max));
  const filledCount = Math.round(ratio * segments);
  const fillVar =
    tone === 'positive'
      ? 'var(--success)'
      : tone === 'warning'
      ? 'var(--warning)'
      : tone === 'danger'
      ? 'var(--danger)'
      : 'var(--accent)';

  return (
    <div
      className={`flex items-center gap-1 ${className}`}
      role="progressbar"
      aria-valuenow={Math.round(ratio * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label || `${Math.round(ratio * 100)}%`}
      data-testid="ds-segmented-progress"
    >
      {Array.from({ length: segments }).map((_, idx) => (
        <span
          key={idx}
          className="h-2 flex-1 rounded-full transition-colors"
          style={{
            backgroundColor: idx < filledCount ? fillVar : 'var(--bg-elevated)',
          }}
        />
      ))}
    </div>
  );
};

// ---------------------------------------------------------------------------
// 3. StatusPill
// ---------------------------------------------------------------------------
export type StatusPillTone = 'neutral' | 'positive' | 'warning' | 'danger' | 'accent';

export interface StatusPillProps {
  label: string;
  tone?: StatusPillTone;
  title?: string;
  className?: string;
  testId?: string;
}

export const StatusPill: React.FC<StatusPillProps> = ({
  label,
  tone = 'neutral',
  title,
  className = '',
  testId,
}) => {
  const toneStyle: React.CSSProperties =
    tone === 'positive'
      ? {
          backgroundColor: 'color-mix(in srgb, var(--success) 16%, var(--bg-card))',
          color: 'var(--success)',
          borderColor: 'color-mix(in srgb, var(--success) 32%, var(--border-subtle))',
        }
      : tone === 'warning'
      ? {
          backgroundColor: 'color-mix(in srgb, var(--warning) 16%, var(--bg-card))',
          color: 'var(--warning)',
          borderColor: 'color-mix(in srgb, var(--warning) 32%, var(--border-subtle))',
        }
      : tone === 'danger'
      ? {
          backgroundColor: 'color-mix(in srgb, var(--danger) 16%, var(--bg-card))',
          color: 'var(--danger)',
          borderColor: 'color-mix(in srgb, var(--danger) 32%, var(--border-subtle))',
        }
      : tone === 'accent'
      ? {
          backgroundColor: 'var(--accent)',
          color: 'var(--text-on-accent)',
          borderColor: 'var(--accent)',
        }
      : {
          backgroundColor: 'var(--bg-elevated)',
          color: 'var(--text-secondary)',
          borderColor: 'var(--border-subtle)',
        };

  return (
    <span
      data-testid={testId}
      title={title || label}
      style={toneStyle}
      className={`inline-flex items-center px-2.5 py-0.5 rounded-[var(--radius-pill)] border text-[11px] font-semibold leading-tight whitespace-nowrap shrink-0 ${className}`}
    >
      {label}
    </span>
  );
};

// ---------------------------------------------------------------------------
// 4. StatCard
// ---------------------------------------------------------------------------
export interface StatCardProps {
  label: string;
  value: string | number;
  prefix?: string;
  unit?: string;
  deltaLabel?: string;
  deltaTone?: StatusPillTone;
  sourceLabel?: string;
  sourceTooltip?: string;
  progressValue?: number | null;
  progressMax?: number | null;
  progressTone?: 'accent' | 'positive' | 'warning' | 'danger';
  action?: React.ReactNode;
  className?: string;
  testId?: string;
}

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  prefix,
  unit,
  deltaLabel,
  deltaTone = 'neutral',
  sourceLabel,
  sourceTooltip,
  progressValue,
  progressMax,
  progressTone = 'accent',
  action,
  className = '',
  testId = 'ds-stat-card',
}) => {
  return (
    <div
      data-testid={testId}
      className={`ds-card p-5 flex flex-col justify-between gap-3 ${className}`}
    >
      <div className="flex items-start justify-between gap-2">
        <span
          className="text-xs font-medium text-[var(--text-secondary)] line-clamp-2 leading-snug"
          title={label}
        >
          {label}
        </span>
        {deltaLabel ? <StatusPill label={deltaLabel} tone={deltaTone} /> : action}
      </div>

      <div className="flex items-baseline gap-1 font-mono tabular-nums tracking-tight">
        {prefix && (
          <span className="text-lg font-normal text-[var(--text-muted)]">{prefix}</span>
        )}
        <span className="text-2xl sm:text-3xl font-semibold text-[var(--text-primary)] leading-none">
          {value}
        </span>
        {unit && (
          <span className="text-xs font-medium text-[var(--text-muted)] ml-0.5">{unit}</span>
        )}
      </div>

      <SegmentedProgress
        value={progressValue}
        max={progressMax}
        tone={progressTone}
        label={`${label} progress`}
      />

      {sourceLabel && (
        <p
          className="text-[11px] text-[var(--text-muted)] leading-snug line-clamp-2"
          title={sourceTooltip || sourceLabel}
        >
          {sourceLabel}
        </p>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// 5. FilterPill
// ---------------------------------------------------------------------------
export interface FilterPillProps {
  label: string;
  active?: boolean;
  count?: number;
  onClick: () => void;
  className?: string;
  testId?: string;
}

export const FilterPill: React.FC<FilterPillProps> = ({
  label,
  active = false,
  count,
  onClick,
  className = '',
  testId,
}) => {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      data-testid={testId}
      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[var(--radius-pill)] text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
        active
          ? 'bg-[var(--accent)] text-[var(--text-on-accent)] border-[var(--accent)] font-semibold'
          : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
      } ${className}`}
    >
      <span>{label}</span>
      {typeof count === 'number' && (
        <span
          className={`font-mono tabular-nums text-[11px] ${
            active ? 'opacity-90' : 'text-[var(--text-muted)]'
          }`}
        >
          {count}
        </span>
      )}
    </button>
  );
};

// ---------------------------------------------------------------------------
// 6. SegmentedControl
// ---------------------------------------------------------------------------
export interface SegmentedOption<T extends string = string> {
  value: T;
  label: string;
  testId?: string;
}

export interface SegmentedControlProps<T extends string = string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  className?: string;
  testId?: string;
}

export function SegmentedControl<T extends string = string>({
  options,
  value,
  onChange,
  ariaLabel,
  className = '',
  testId = 'ds-segmented-control',
}: SegmentedControlProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      data-testid={testId}
      className={`inline-flex items-center p-1 rounded-[var(--radius-pill)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] gap-0.5 max-w-full overflow-x-auto ${className}`}
    >
      {options.map((opt) => {
        const isSelected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={isSelected}
            data-testid={opt.testId}
            onClick={() => onChange(opt.value)}
            className={`px-3.5 py-1.5 rounded-[var(--radius-pill)] text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isSelected
                ? 'bg-[var(--accent)] text-[var(--text-on-accent)] font-semibold'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-medium'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 7. ListRow (Inverted high-contrast selected state)
// ---------------------------------------------------------------------------
export interface ListRowProps {
  title: string;
  subtitle?: string;
  value?: string | number;
  meta?: string;
  selected?: boolean;
  onClick?: () => void;
  rightSlot?: React.ReactNode;
  className?: string;
  testId?: string;
}

export const ListRow: React.FC<ListRowProps> = ({
  title,
  subtitle,
  value,
  meta,
  selected = false,
  onClick,
  rightSlot,
  className = '',
  testId,
}) => {
  const Component = onClick ? 'button' : 'div';
  return (
    <Component
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      data-testid={testId}
      aria-pressed={onClick ? selected : undefined}
      className={`w-full text-left flex items-center justify-between gap-3 px-4 py-3 rounded-[var(--radius-md)] transition-colors border ${
        selected
          ? 'bg-[var(--text-primary)] text-[var(--bg-app)] border-[var(--text-primary)]'
          : 'bg-[var(--bg-card)] text-[var(--text-primary)] border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)]'
      } ${onClick ? 'cursor-pointer' : ''} ${className}`}
    >
      <div className="min-w-0">
        <div className="text-sm font-medium truncate" title={title}>
          {title}
        </div>
        {subtitle && (
          <div
            className={`text-xs truncate mt-0.5 ${
              selected ? 'opacity-80' : 'text-[var(--text-secondary)]'
            }`}
            title={subtitle}
          >
            {subtitle}
          </div>
        )}
      </div>

      <div className="flex items-center gap-3 shrink-0">
        {(value !== undefined || meta) && (
          <div className="text-right font-mono tabular-nums">
            {value !== undefined && <div className="text-sm font-semibold">{value}</div>}
            {meta && (
              <div
                className={`text-[11px] ${
                  selected ? 'opacity-75' : 'text-[var(--text-muted)]'
                }`}
              >
                {meta}
              </div>
            )}
          </div>
        )}
        {rightSlot}
      </div>
    </Component>
  );
};

// ---------------------------------------------------------------------------
// 8. TotalBar
// ---------------------------------------------------------------------------
export interface TotalBarProps {
  label: string;
  value: string | number;
  unit?: string;
  secondaryText?: string;
  className?: string;
  testId?: string;
}

export const TotalBar: React.FC<TotalBarProps> = ({
  label,
  value,
  unit,
  secondaryText,
  className = '',
  testId = 'ds-total-bar',
}) => {
  return (
    <div
      data-testid={testId}
      className={`flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-[var(--radius-md)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] ${className}`}
    >
      <div className="min-w-0">
        <span className="text-xs font-medium text-[var(--text-secondary)]">{label}</span>
        {secondaryText && (
          <span className="text-xs text-[var(--text-muted)] ml-2">{secondaryText}</span>
        )}
      </div>
      <div className="flex items-baseline gap-1 font-mono tabular-nums shrink-0">
        <span className="text-base font-semibold text-[var(--text-primary)]">{value}</span>
        {unit && <span className="text-xs text-[var(--text-muted)]">{unit}</span>}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 9. DetailCard (with linked sub-cards and optional bottom TotalBar)
// ---------------------------------------------------------------------------
export interface DetailCardProps {
  title: string;
  subtitle?: string;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
  totalBar?: TotalBarProps;
  className?: string;
  testId?: string;
}

export const DetailCard: React.FC<DetailCardProps> = ({
  title,
  subtitle,
  headerAction,
  children,
  totalBar,
  className = '',
  testId = 'ds-detail-card',
}) => {
  return (
    <div data-testid={testId} className={`ds-card p-5 flex flex-col gap-4 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          <h2
            className="text-base font-semibold text-[var(--text-primary)] line-clamp-2 leading-snug"
            title={title}
          >
            {title}
          </h2>
          {subtitle && (
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{subtitle}</p>
          )}
        </div>
        {headerAction && <div className="shrink-0">{headerAction}</div>}
      </div>

      <div className="space-y-3">{children}</div>

      {totalBar && <TotalBar {...totalBar} />}
    </div>
  );
};

// ---------------------------------------------------------------------------
// 10. EmptyState
// ---------------------------------------------------------------------------
export interface EmptyStateProps {
  title: string;
  description: string;
  primaryActionLabel?: string;
  onPrimaryAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  compact?: boolean;
  className?: string;
  testId?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  primaryActionLabel,
  onPrimaryAction,
  secondaryActionLabel,
  onSecondaryAction,
  compact = false,
  className = '',
  testId = 'ds-empty-state',
}) => {
  return (
    <div
      data-testid={testId}
      className={`rounded-[var(--radius-card)] border border-dashed border-[var(--border-strong)] bg-[var(--bg-card)] ${
        compact
          ? 'px-4 py-3.5 flex flex-wrap items-center justify-between gap-3'
          : 'p-6 space-y-4'
      } ${className}`}
    >
      <div className="flex items-start gap-3 min-w-0">
        <Database className="w-5 h-5 text-[var(--accent)] shrink-0 mt-0.5" strokeWidth={1.75} />
        <div className="space-y-1 min-w-0">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">{title}</h3>
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed max-w-2xl">
            {description}
          </p>
        </div>
      </div>

      {(primaryActionLabel || secondaryActionLabel) && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {primaryActionLabel && onPrimaryAction && (
            <button
              type="button"
              onClick={onPrimaryAction}
              className="px-4 py-2 rounded-[var(--radius-pill)] bg-[var(--accent)] text-[var(--text-on-accent)] text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
            >
              <span>{primaryActionLabel}</span>
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          )}
          {secondaryActionLabel && onSecondaryAction && (
            <button
              type="button"
              onClick={onSecondaryAction}
              className="px-4 py-2 rounded-[var(--radius-pill)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] text-xs font-medium hover:bg-[var(--bg-card-hover)] transition-colors cursor-pointer whitespace-nowrap"
            >
              {secondaryActionLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// 11. Skeleton
// ---------------------------------------------------------------------------
export interface SkeletonProps {
  className?: string;
  label?: string;
}

export const Skeleton: React.FC<SkeletonProps> = ({
  className = 'h-4 w-full',
  label = 'Loading',
}) => (
  <div
    role="status"
    aria-label={label}
    className={`rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] animate-pulse motion-reduce:animate-none ${className}`}
  />
);

// ---------------------------------------------------------------------------
// 12. Toast (Portaled at z-layer-toast, always above modals & sticky bars)
// ---------------------------------------------------------------------------
export interface ToastProps {
  open: boolean;
  message: string;
  tone?: 'info' | 'positive' | 'warning' | 'danger';
  onClose: () => void;
  testId?: string;
}

export const Toast: React.FC<ToastProps> = ({
  open,
  message,
  tone = 'info',
  onClose,
  testId = 'ds-toast',
}) => {
  if (!open || typeof document === 'undefined') return null;

  const Icon =
    tone === 'positive'
      ? CheckCircle2
      : tone === 'danger' || tone === 'warning'
      ? AlertCircle
      : Info;

  const iconColor =
    tone === 'positive'
      ? 'var(--success)'
      : tone === 'warning'
      ? 'var(--warning)'
      : tone === 'danger'
      ? 'var(--danger)'
      : 'var(--accent)';

  return createPortal(
    <div
      role="status"
      aria-live="polite"
      data-testid={testId}
      className="fixed bottom-5 right-5 z-layer-toast max-w-sm rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-card)] shadow-[var(--shadow-lg)] px-4 py-3 flex items-center gap-3"
    >
      <Icon className="w-4 h-4 shrink-0" style={{ color: iconColor }} />
      <p className="text-xs font-medium text-[var(--text-primary)] leading-snug flex-1">
        {message}
      </p>
      <button
        type="button"
        onClick={onClose}
        aria-label="Dismiss notification"
        data-testid={`${testId}-close-btn`}
        className="p-1 rounded-[var(--radius-pill)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer shrink-0"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>,
    document.body
  );
};
