import React, { useState, useMemo } from 'react';
import { 
  Filter, 
  RotateCcw, 
  Layers, 
  Calendar, 
  SlidersHorizontal, 
  Search, 
  ChevronDown, 
  ChevronUp, 
  X, 
  Check, 
  Sliders,
  Sparkles,
  BarChart2,
  CalendarRange,
  Plus,
  Columns
} from 'lucide-react';
import { usePlatform } from '../../store/usePlatformStore';
import { loadFeatureFlags } from '../../config/features';
import { safeMin, safeMax } from '../../utils/mathUtils';

interface SlicerMeta {
  columnName: string;
  valuesWithCounts: { value: string; count: number }[];
  totalDistinct: number;
}

export const InteractiveSlicersBar: React.FC<{
  className?: string;
  sticky?: boolean;
  dashboardId?: string;
}> = ({ className = '', sticky = false, dashboardId }) => {
  const { 
    columns, 
    cleanRows, 
    filteredRows, 
    filters, 
    setFilters, 
    setSlicerValue,
    toggleSlicerItem, 
    clearSlicer, 
    clearAllSlicers,
    setMetricRangeFilter,
    clearMetricRangeFilter,
    setDatePresetFilter,
    saveDashboardSlicers,
    restoreDashboardSlicers,
  } = usePlatform();

  const flags = loadFeatureFlags();
  const isUnified = Boolean(flags.unifiedTheme || flags.depthUI || flags.analyticsPacks);
  const [isExpanded, setIsExpanded] = useState(() => !isUnified);
  const [activeSearchCol, setActiveSearchCol] = useState<string | null>(null);
  const [slicerSearchTerms, setSlicerSearchTerms] = useState<Record<string, string>>({});
  const hydratedDashRef = React.useRef<string | null>(null);

  // Restore saved slicer state per dashboardId when switching dashboards
  React.useEffect(() => {
    if (!dashboardId) return;
    if (hydratedDashRef.current !== dashboardId) {
      hydratedDashRef.current = dashboardId;
      restoreDashboardSlicers(dashboardId);
    }
  }, [dashboardId, restoreDashboardSlicers]);

  // Persist slicer state per dashboardId whenever filters change
  React.useEffect(() => {
    if (!dashboardId || hydratedDashRef.current !== dashboardId) return;
    saveDashboardSlicers(dashboardId, filters);
  }, [dashboardId, filters, saveDashboardSlicers]);

  // Dynamic active slicer column list (customizable by user, persisted in localStorage)
  const [activeSlicerColNames, setActiveSlicerColNames] = useState<string[]>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('acuitybi_active_slicers');
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        } catch {}
      }
    }
    const defaultCandidates = columns.filter(c => 
      c.dataType === 'string' && 
      !c.isPrimaryKeyCandidate && 
      !c.name.toLowerCase().endsWith('id') &&
      c.distinctCount >= 2 &&
      c.distinctCount <= 60
    );
    return defaultCandidates.slice(0, 6).map(c => c.name);
  });

  // Sync default slicer candidates whenever the active dataset columns change
  React.useEffect(() => {
    const validExisting = activeSlicerColNames.filter(name => columns.some(c => c.name === name));
    if (validExisting.length === 0 && columns.length > 0) {
      const defaultCandidates = columns.filter(c => 
        c.dataType === 'string' && 
        !c.isPrimaryKeyCandidate && 
        !c.name.toLowerCase().endsWith('id') &&
        c.distinctCount >= 2 &&
        c.distinctCount <= 60
      );
      setActiveSlicerColNames(defaultCandidates.slice(0, 6).map(c => c.name));
    }
  }, [columns]);

  const [isAddSlicerModalOpen, setIsAddSlicerModalOpen] = useState(false);
  const [addSlicerSearchQuery, setAddSlicerSearchQuery] = useState('');

  // Available columns that can be added as slicers
  const availableColumnsToAdd = useMemo(() => {
    return columns.filter(c => 
      !activeSlicerColNames.includes(c.name) &&
      !c.isPrimaryKeyCandidate &&
      c.distinctCount >= 2 &&
      c.distinctCount <= 300
    ).filter(c => 
      !addSlicerSearchQuery.trim() || 
      c.name.toLowerCase().includes(addSlicerSearchQuery.toLowerCase())
    );
  }, [columns, activeSlicerColNames, addSlicerSearchQuery]);

  const handleAddSlicerColumn = (colName: string) => {
    setActiveSlicerColNames(prev => {
      if (prev.includes(colName)) return prev;
      const next = [...prev, colName];
      try { localStorage.setItem('acuitybi_active_slicers', JSON.stringify(next)); } catch {}
      return next;
    });
    setIsAddSlicerModalOpen(false);
    setAddSlicerSearchQuery('');
  };

  const handleRemoveSlicerColumn = (colName: string) => {
    clearSlicer(colName);
    setActiveSlicerColNames(prev => {
      const next = prev.filter(c => c !== colName);
      try { localStorage.setItem('acuitybi_active_slicers', JSON.stringify(next)); } catch {}
      return next;
    });
  };

  const handleResetToDefaultSlicers = () => {
    clearAllSlicers();
    const defaultCandidates = columns.filter(c => 
      c.dataType === 'string' && 
      !c.isPrimaryKeyCandidate && 
      !c.name.toLowerCase().endsWith('id') &&
      c.distinctCount >= 2 &&
      c.distinctCount <= 60
    );
    const defs = defaultCandidates.slice(0, 6).map(c => c.name);
    setActiveSlicerColNames(defs);
    try { localStorage.removeItem('acuitybi_active_slicers'); } catch {}
  };

  // 1. Extract suitable columns for Slicers from activeSlicerColNames
  const slicerColumns: SlicerMeta[] = useMemo(() => {
    // Keep order according to activeSlicerColNames
    const resolvedCols = activeSlicerColNames
      .map(name => columns.find(c => c.name === name))
      .filter((col): col is typeof columns[0] => Boolean(col));

    return resolvedCols.map(col => {
      const counts: Record<string, number> = {};
      cleanRows.forEach(r => {
        const v = String(r[col.name] ?? '').trim();
        if (v) counts[v] = (counts[v] || 0) + 1;
      });

      const sortedValues = Object.entries(counts)
        .map(([value, count]) => ({ value, count }))
        .sort((a, b) => b.count - a.count);

      return {
        columnName: col.name,
        valuesWithCounts: sortedValues,
        totalDistinct: sortedValues.length
      };
    });
  }, [columns, cleanRows, activeSlicerColNames]);

  // 2. Identify primary date column
  const dateCol = useMemo(() => {
    return columns.find(c => c.dataType === 'date')?.name;
  }, [columns]);

  // 3. Identify primary numeric column for range slicing
  const primaryMetricCol = useMemo(() => {
    const num = columns.find(c => 
      c.dataType === 'number' && 
      !c.isPrimaryKeyCandidate && 
      !c.name.toLowerCase().includes('id') &&
      /revenue|sales|profit|amount|margin|price|cost|spend|volume|qty/i.test(c.name)
    ) || columns.find(c => c.dataType === 'number' && !c.isPrimaryKeyCandidate && !c.name.toLowerCase().includes('id'));
    return num?.name;
  }, [columns]);

  // Calculate numeric min/max bounds for primary metric
  const metricBounds = useMemo(() => {
    if (!primaryMetricCol) return null;
    const vals = cleanRows.map(r => Number(r[primaryMetricCol])).filter(n => !isNaN(n));
    if (vals.length === 0) return null;
    const min = Math.floor(safeMin(vals));
    const max = Math.ceil(safeMax(vals));
    return { min, max };
  }, [primaryMetricCol, cleanRows]);

  // 4. Active filter calculations
  const activeSlicerCount = useMemo(() => {
    let count = 0;
    if (filters.slicers) {
      Object.values(filters.slicers).forEach(arr => {
        if (arr.length > 0) count += arr.length;
      });
    }
    if (filters.selectedDimension && filters.selectedDimensionValue) count += 1;
    if (filters.metricRange) count += 1;
    if (filters.dateRange.start || filters.dateRange.end || (filters.datePreset && filters.datePreset !== 'all')) count += 1;
    if (filters.searchQuery) count += 1;
    return count;
  }, [filters]);

  const hasActiveFilters = activeSlicerCount > 0;
  const isFiltered = filteredRows.length < cleanRows.length;

  return (
    <div
      data-testid="shared-filter-chip-bar"
      data-dashboard-slicer-id={dashboardId || 'global'}
      className={`no-print rounded-2xl border transition-all duration-200 overflow-hidden bg-[var(--bg-card)] border-[var(--border-subtle)] shadow-xs ${
        sticky ? 'vip-sticky-filter-bar' : ''
      } ${className}`}
    >
      {/* =================================================================== */}
      {/* COMPACT ACTIVE-FILTER CHIP BAR + COLLAPSIBLE DRAWER TRIGGER         */}
      {/* =================================================================== */}
      <div className="px-2.5 sm:px-3.5 py-1.5 sm:py-2 flex flex-nowrap sm:flex-wrap items-center justify-between gap-1.5 sm:gap-2.5 bg-[var(--bg-elevated)]/70">
        <div className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
          <button
            type="button"
            data-testid="shared-filter-drawer-toggle"
            onClick={() => setIsExpanded(!isExpanded)}
            aria-expanded={isExpanded}
            aria-label={isExpanded ? 'Collapse Filters & Slicers Drawer' : 'Open Filters & Slicers Drawer'}
            className="min-h-[34px] px-2.5 sm:px-3 py-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-primary text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-accent" />
            <span>
              Filters<span className="hidden sm:inline"> &amp; Slicers</span>
            </span>
            <span
              data-testid="shared-filter-active-count"
              className={`px-1.5 py-0.5 rounded-md text-xs font-mono font-bold ${
                activeSlicerCount > 0
                  ? 'bg-accent text-[var(--text-on-accent)]'
                  : 'bg-[var(--bg-input)] text-muted'
              }`}
            >
              {activeSlicerCount}
            </span>
            {isExpanded ? <ChevronUp className="w-3.5 h-3.5 text-muted" /> : <ChevronDown className="w-3.5 h-3.5 text-muted" />}
          </button>

          {/* Quick Inline Search Input (shared across all pages) */}
          <div className="relative flex-1 min-w-[105px] sm:min-w-[160px] max-w-[260px]">
            <Search className="w-3.5 h-3.5 text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              data-testid="shared-filter-search-input"
              aria-label="Filter rows across all views"
              value={filters.searchQuery || ''}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  searchQuery: e.target.value,
                }))
              }
              placeholder="Search dataset rows..."
              className="w-full min-h-[34px] pl-8 pr-7 py-1 text-xs rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] text-primary placeholder:text-muted focus:outline-none focus:border-accent"
            />
            {filters.searchQuery && (
              <button
                type="button"
                aria-label="Clear search query"
                onClick={() => setFilters((prev) => ({ ...prev, searchQuery: '' }))}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted hover:text-primary"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Quick Single-Click Dropdown Slicer for Primary Dimension */}
          {slicerColumns.length > 0 && (
            <select
              aria-label={`Quick filter by ${slicerColumns[0].columnName}`}
              data-testid="shared-filter-quick-dropdown"
              value={filters.slicers?.[slicerColumns[0].columnName]?.[0] || ''}
              onChange={(e) => {
                const col = slicerColumns[0].columnName;
                if (!e.target.value) {
                  clearSlicer(col);
                } else {
                  setSlicerValue(col, [e.target.value]);
                }
              }}
              className="hidden md:block min-h-[34px] max-w-[170px] px-2.5 py-1 text-xs rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] text-primary focus:outline-none focus:border-accent"
            >
              <option value="">All {slicerColumns[0].columnName}</option>
              {slicerColumns[0].valuesWithCounts.slice(0, 20).map((item) => (
                <option key={item.value} value={item.value}>
                  {item.value} ({item.count})
                </option>
              ))}
            </select>
          )}

          {/* Active Filter Chips inline in the compact bar */}
          <div className="flex flex-wrap items-center gap-1.5">
            {filters.searchQuery && (
              <span
                data-testid="active-filter-chip"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-[var(--bg-input)] border border-accent/40 text-primary"
              >
                <span className="text-muted">Search:</span>
                <span className="font-semibold">"{filters.searchQuery}"</span>
                <button
                  type="button"
                  aria-label="Remove search filter"
                  onClick={() => setFilters((prev) => ({ ...prev, searchQuery: '' }))}
                  className="hover:text-accent"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {filters.selectedDimension && filters.selectedDimensionValue && (
              <span
                data-testid="active-filter-chip"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-[var(--bg-input)] border border-accent/40 text-primary"
              >
                <span className="text-muted">{filters.selectedDimension}:</span>
                <span className="font-semibold">{filters.selectedDimensionValue}</span>
                <button
                  type="button"
                  aria-label={`Remove ${filters.selectedDimension} filter`}
                  onClick={() =>
                    setFilters((prev) => ({
                      ...prev,
                      selectedDimension: null,
                      selectedDimensionValue: null,
                    }))
                  }
                  className="hover:text-accent"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {filters.slicers &&
              Object.entries(filters.slicers).map(([col, vals]) => {
                if (!vals || vals.length === 0) return null;
                return (
                  <span
                    key={col}
                    data-testid="active-filter-chip"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-[var(--bg-input)] border border-accent/40 text-primary"
                  >
                    <span className="text-muted">{col}:</span>
                    <span className="font-semibold">{vals.join(', ')}</span>
                    <button
                      type="button"
                      aria-label={`Clear ${col} slicer`}
                      onClick={() => clearSlicer(col)}
                      className="hover:text-accent"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                );
              })}

            {filters.datePreset && filters.datePreset !== 'all' && (
              <span
                data-testid="active-filter-chip"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-[var(--bg-input)] border border-accent/40 text-primary"
              >
                <CalendarRange className="w-3 h-3 text-accent" />
                <span className="font-semibold">Date: {filters.datePreset.toUpperCase()}</span>
                <button
                  type="button"
                  aria-label="Reset date filter"
                  onClick={() => setDatePresetFilter('all')}
                  className="hover:text-accent"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {filters.metricRange && (
              <span
                data-testid="active-filter-chip"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-[var(--bg-input)] border border-accent/40 text-primary"
              >
                <BarChart2 className="w-3 h-3 text-accent" />
                <span className="font-semibold">
                  {filters.metricRange.column}: {filters.metricRange.min.toLocaleString()}–{filters.metricRange.max.toLocaleString()}
                </span>
                <button
                  type="button"
                  aria-label="Reset numeric filter"
                  onClick={clearMetricRangeFilter}
                  className="hover:text-accent"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {!hasActiveFilters && (
              <span className="text-[11px] text-muted hidden md:inline">
                No active filters · shared across Executive, Packs, Builder & Reports
              </span>
            )}
          </div>
        </div>

        {/* Right Controls: Row counter, Add Slicer, Clear All */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div
            data-testid="shared-filter-row-count"
            className={`px-2 sm:px-2.5 py-1 rounded-xl border text-xs font-mono flex items-center gap-1 ${
              isFiltered
                ? 'bg-[var(--bg-input)] text-accent border-accent/40 font-bold'
                : 'bg-[var(--bg-input)] text-secondary border-[var(--border-subtle)]'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full hidden sm:inline-block ${isFiltered ? 'bg-accent animate-pulse' : 'bg-muted'}`} />
            <span>
              {filteredRows.length.toLocaleString()} / {cleanRows.length.toLocaleString()}
              <span className="hidden sm:inline"> rows</span>
            </span>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              data-testid="shared-filter-clear-all"
              onClick={clearAllSlicers}
              className="min-h-[36px] flex items-center gap-1.5 px-2.5 py-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-xs font-semibold text-primary transition-all cursor-pointer"
              title="Clear all active slicers and restore complete dataset"
            >
              <RotateCcw className="w-3.5 h-3.5 text-accent" />
              <span>Clear All</span>
            </button>
          )}

          {isExpanded && (
            <>
              <button
                type="button"
                onClick={() => setIsAddSlicerModalOpen(true)}
                className="min-h-[36px] flex items-center gap-1 px-2.5 py-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-xs font-semibold text-primary transition-all cursor-pointer"
                title="Add any dataset column as a live slicer"
              >
                <Plus className="w-3.5 h-3.5 text-accent" />
                <span className="hidden sm:inline">Add Slicer</span>
              </button>

              <button
                type="button"
                onClick={handleResetToDefaultSlicers}
                className="min-h-[36px] p-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] text-secondary hover:text-primary transition-colors"
                title="Reset slicers to default columns"
              >
                <Columns className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* =================================================================== */}
      {/* COLLAPSIBLE DRAWER BODY (100% Semantic Design Tokens)               */}
      {/* =================================================================== */}
      {isExpanded && (
        <div data-testid="shared-filter-drawer" className="p-4 space-y-4 border-t border-[var(--border-subtle)]">
          
          {/* Quick Preset Date & Numeric Slicers Bar */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Relative Date Slicer Controls */}
            {dateCol && (
              <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
                <div className="flex items-center gap-1 px-2 text-[11px] font-semibold uppercase text-[var(--text-secondary)]">
                  <Calendar className="w-3 h-3 text-[var(--accent)]" />
                  <span>Timeline</span>
                </div>

                {(['all', '30d', '90d', 'ytd'] as const).map(preset => {
                  const isActive = (filters.datePreset === preset) || (!filters.datePreset && preset === 'all' && !filters.dateRange.start);
                  const labels = { all: 'All Time', '30d': 'Last 30D', '90d': 'Last 90D', ytd: 'YTD' };
                  return (
                    <button
                      key={preset}
                      type="button"
                      data-testid={`slicer-date-preset-${preset}`}
                      onClick={() => setDatePresetFilter(preset)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                        isActive
                          ? 'bg-[var(--accent)] text-[var(--text-on-accent)] font-semibold'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {labels[preset]}
                    </button>
                  );
                })}

                {/* Custom Date Pickers */}
                <div className="flex items-center gap-1 pl-1.5 border-l border-[var(--border-subtle)]">
                  <input
                    type="date"
                    aria-label="Filter start date"
                    value={filters.dateRange.start || ''}
                    onChange={(e) => setFilters(prev => ({
                      ...prev,
                      datePreset: 'custom',
                      dateRange: { ...prev.dateRange, start: e.target.value }
                    }))}
                    className="text-[11px] px-1.5 py-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-input)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                    title="Start Date"
                  />
                  <span className="text-[10px] text-[var(--text-muted)]">to</span>
                  <input
                    type="date"
                    aria-label="Filter end date"
                    value={filters.dateRange.end || ''}
                    onChange={(e) => setFilters(prev => ({
                      ...prev,
                      datePreset: 'custom',
                      dateRange: { ...prev.dateRange, end: e.target.value }
                    }))}
                    className="text-[11px] px-1.5 py-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-input)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                    title="End Date"
                  />
                </div>
              </div>
            )}

            {/* Primary Numeric Measure Slicer (Inputs + Live Range Slider) */}
            {primaryMetricCol && metricBounds && (
              <div className="flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs text-[var(--text-primary)]">
                <div className="flex items-center gap-1 font-semibold uppercase text-[11px] text-[var(--text-secondary)]">
                  <BarChart2 className="w-3.5 h-3.5 text-[var(--accent)]" />
                  <span>{primaryMetricCol}</span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    type="number"
                    aria-label={`Minimum ${primaryMetricCol}`}
                    data-testid="slicer-numeric-min"
                    placeholder={`Min ${metricBounds.min.toLocaleString()}`}
                    value={filters.metricRange?.column === primaryMetricCol ? filters.metricRange.min : ''}
                    onChange={(e) => {
                      const val = e.target.value === '' ? metricBounds.min : Number(e.target.value);
                      const currentMax = filters.metricRange?.max ?? metricBounds.max;
                      setMetricRangeFilter(primaryMetricCol, val, currentMax);
                    }}
                    className="min-w-[100px] w-24 px-2 py-1 text-xs rounded border border-[var(--border-subtle)] text-[var(--text-primary)] bg-[var(--bg-input)] focus:outline-none focus:border-[var(--accent)] font-mono tabular-nums"
                  />
                  <span className="text-[var(--text-muted)]">–</span>
                  <input
                    type="number"
                    aria-label={`Maximum ${primaryMetricCol}`}
                    data-testid="slicer-numeric-max"
                    placeholder={`Max ${metricBounds.max.toLocaleString()}`}
                    value={filters.metricRange?.column === primaryMetricCol ? filters.metricRange.max : ''}
                    onChange={(e) => {
                      const val = e.target.value === '' ? metricBounds.max : Number(e.target.value);
                      const currentMin = filters.metricRange?.min ?? metricBounds.min;
                      setMetricRangeFilter(primaryMetricCol, currentMin, val);
                    }}
                    className="min-w-[100px] w-24 px-2 py-1 text-xs rounded border border-[var(--border-subtle)] text-[var(--text-primary)] bg-[var(--bg-input)] focus:outline-none focus:border-[var(--accent)] font-mono tabular-nums"
                  />
                  {metricBounds.max > metricBounds.min && (
                    <input
                      type="range"
                      aria-label={`Minimum ${primaryMetricCol} slider`}
                      data-testid="slicer-numeric-slider"
                      min={metricBounds.min}
                      max={metricBounds.max}
                      value={filters.metricRange?.column === primaryMetricCol ? filters.metricRange.min : metricBounds.min}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        const currentMax = filters.metricRange?.max ?? metricBounds.max;
                        setMetricRangeFilter(primaryMetricCol, val, Math.max(val, currentMax));
                      }}
                      className="w-24 accent-[var(--accent)] cursor-pointer"
                    />
                  )}
                  {filters.metricRange && (
                    <button
                      type="button"
                      onClick={clearMetricRangeFilter}
                      className="p-0.5 text-[var(--text-secondary)] hover:text-[var(--danger)] transition-colors"
                      title="Clear numeric threshold"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Slicer Cards Grid for Categorical Dimensions */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {slicerColumns.map(slicer => {
              const activeValues = filters.slicers?.[slicer.columnName] || [];
              const searchTerm = slicerSearchTerms[slicer.columnName]?.toLowerCase() || '';
              const filteredValues = searchTerm
                ? slicer.valuesWithCounts.filter(v => v.value.toLowerCase().includes(searchTerm))
                : slicer.valuesWithCounts;

              const isAllSelected = activeValues.length === 0;

              return (
                <div 
                  key={slicer.columnName}
                  className={`rounded-xl border p-3 flex flex-col justify-between transition-all ${
                    activeValues.length > 0
                      ? 'bg-[var(--bg-elevated)] border-[var(--accent)] ring-1 ring-[var(--accent)]/25'
                      : 'bg-[var(--bg-elevated)]/60 border-[var(--border-subtle)]'
                  }`}
                >
                  {/* Slicer Card Header */}
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-[var(--border-subtle)]">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-xs font-bold truncate text-[var(--text-primary)]">
                        {slicer.columnName}
                      </span>
                      {activeValues.length > 0 && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums font-bold bg-[var(--accent)] text-[var(--text-on-accent)]">
                          {activeValues.length}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {/* Search in Slicer Toggle */}
                      {slicer.totalDistinct > 4 && (
                        <button
                          type="button"
                          onClick={() => setActiveSearchCol(activeSearchCol === slicer.columnName ? null : slicer.columnName)}
                          className={`p-1 rounded transition-colors ${
                            activeSearchCol === slicer.columnName
                              ? 'bg-[var(--accent)] text-[var(--text-on-accent)]'
                              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                          title="Search within slicer options"
                        >
                          <Search className="w-3 h-3" />
                        </button>
                      )}

                      {/* Clear Slicer Button */}
                      {activeValues.length > 0 && (
                        <button
                          type="button"
                          onClick={() => clearSlicer(slicer.columnName)}
                          className="text-[10px] font-semibold px-1.5 py-0.5 rounded text-[var(--danger)] hover:bg-[var(--bg-card)] transition-colors"
                          title="Clear this slicer"
                        >
                          Reset
                        </button>
                      )}

                      {/* Remove Slicer Card Button */}
                      <button
                        type="button"
                        onClick={() => handleRemoveSlicerColumn(slicer.columnName)}
                        className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--danger)] transition-colors"
                        title={`Remove ${slicer.columnName} slicer`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  {/* Slicer Search Input */}
                  {activeSearchCol === slicer.columnName && (
                    <div className="mb-2">
                      <input
                        type="text"
                        placeholder={`Filter ${slicer.columnName}...`}
                        value={slicerSearchTerms[slicer.columnName] || ''}
                        onChange={(e) => setSlicerSearchTerms(prev => ({ ...prev, [slicer.columnName]: e.target.value }))}
                        className="w-full text-xs px-2 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
                        autoFocus
                      />
                    </div>
                  )}

                  {/* Slicer Items: Multi-Select Options */}
                  <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto pr-1">
                    {/* "All" Option */}
                    <button
                      type="button"
                      onClick={() => clearSlicer(slicer.columnName)}
                      className={`px-2 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer flex items-center gap-1 ${
                        isAllSelected
                          ? 'bg-[var(--accent)]/15 text-[var(--text-primary)] border border-[var(--accent)] font-semibold'
                          : 'bg-[var(--bg-card)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <span>(All)</span>
                      <span className="text-[10px] opacity-75 font-mono tabular-nums">({slicer.totalDistinct})</span>
                    </button>

                    {/* Individual Value Buttons */}
                    {filteredValues.slice(0, 15).map(({ value, count }) => {
                      const isSelected = activeValues.includes(value);
                      return (
                        <button
                          key={value}
                          type="button"
                          data-testid={`slicer-option-${slicer.columnName}-${value}`}
                          onClick={() => toggleSlicerItem(slicer.columnName, value)}
                          className={`px-2 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
                            isSelected
                              ? 'bg-[var(--accent)] text-[var(--text-on-accent)] font-semibold'
                              : 'bg-[var(--bg-card)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                          }`}
                          title={`${value} (${count.toLocaleString()} occurrences)`}
                        >
                          <span className="truncate max-w-[120px]">{value}</span>
                          <span className="text-[10px] font-mono tabular-nums opacity-80">
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {filteredValues.length > 15 && (
                    <div className="mt-1 text-[10px] font-mono tabular-nums text-right text-[var(--text-muted)]">
                      +{filteredValues.length - 15} more values...
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Active Slicers Chip Summary Bar */}
          {hasActiveFilters && (
            <div className="pt-2 flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] text-[var(--text-secondary)]">
              <span className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1">
                <Filter className="w-3 h-3 text-[var(--accent)]" />
                Active Slicers:
              </span>

              {/* Categorical slicer chips */}
              {filters.slicers && Object.entries(filters.slicers).map(([col, vals]) => {
                if (vals.length === 0) return null;
                return (
                  <div 
                    key={col}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs border border-[var(--accent)]/40 bg-[var(--bg-elevated)] text-[var(--text-primary)] font-medium"
                  >
                    <span className="font-bold">{col}:</span>
                    <span>{vals.join(', ')}</span>
                    <button
                      type="button"
                      onClick={() => clearSlicer(col)}
                      className="ml-1 text-[var(--text-muted)] hover:text-[var(--danger)] transition-colors"
                      title={`Remove filter on ${col}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}

              {/* Date preset chip */}
              {filters.datePreset && filters.datePreset !== 'all' && (
                <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs border border-[var(--accent)]/40 bg-[var(--bg-elevated)] text-[var(--text-primary)] font-medium">
                  <CalendarRange className="w-3 h-3 text-[var(--accent)]" />
                  <span>Date: {filters.datePreset.toUpperCase()} ({filters.dateRange.start} to {filters.dateRange.end})</span>
                  <button type="button" onClick={() => setDatePresetFilter('all')} className="ml-1 text-[var(--text-muted)] hover:text-[var(--danger)]">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Metric range chip */}
              {filters.metricRange && (
                <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs border border-[var(--warning)]/40 bg-[var(--bg-elevated)] text-[var(--text-primary)] font-medium">
                  <BarChart2 className="w-3 h-3 text-[var(--warning)]" />
                  <span>{filters.metricRange.column}: {filters.metricRange.min.toLocaleString()} – {filters.metricRange.max.toLocaleString()}</span>
                  <button type="button" onClick={clearMetricRangeFilter} className="ml-1 text-[var(--text-muted)] hover:text-[var(--danger)]">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* ADD SLICER MODAL                                                    */}
      {/* =================================================================== */}
      {isAddSlicerModalOpen && (
        <div className="fixed inset-0 z-layer-modal bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-card)] p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-[var(--accent)]/15 text-[var(--accent)]">
                  <Plus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-wider text-[var(--text-primary)]">
                    Add Slicer Column
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Select any dataset dimension to add as a live interactive slicer card
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddSlicerModalOpen(false)}
                className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Column search input */}
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-[var(--text-muted)]" />
              <input
                type="text"
                value={addSlicerSearchQuery}
                onChange={(e) => setAddSlicerSearchQuery(e.target.value)}
                placeholder="Search available columns..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
                autoFocus
              />
            </div>

            {/* Available Columns List */}
            <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
              {availableColumnsToAdd.length > 0 ? (
                availableColumnsToAdd.map(col => (
                  <div
                    key={col.name}
                    className="flex items-center justify-between p-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] transition-all"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-xs font-bold truncate text-[var(--text-primary)]">
                        {col.name}
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-[var(--bg-card)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
                        {col.dataType}
                      </span>
                      <span className="text-[10px] font-mono tabular-nums text-[var(--text-muted)]">
                        {col.distinctCount} distinct values
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleAddSlicerColumn(col.name)}
                      className="px-3 py-1 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--text-on-accent)] hover:opacity-90 transition-opacity flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add</span>
                    </button>
                  </div>
                ))
              ) : (
                <div className="p-6 text-center text-xs text-[var(--text-secondary)]">
                  {addSlicerSearchQuery ? 'No matching columns found.' : 'All eligible columns are already active as slicers.'}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)] text-xs">
              <span className="text-[var(--text-secondary)]">
                {activeSlicerColNames.length} active slicers currently
              </span>
              <button
                type="button"
                onClick={() => setIsAddSlicerModalOpen(false)}
                className="px-3 py-1.5 rounded-lg font-semibold cursor-pointer bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
