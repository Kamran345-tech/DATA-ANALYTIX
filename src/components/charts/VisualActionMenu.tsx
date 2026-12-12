/**
 * VISUAL ACTION & CONTEXT MENU (Phase A)
 * Wraps any visual card with:
 * - Right-click context menu (onContextMenu)
 * - Accessible top-right "..." trigger button (keyboard & touch friendly)
 * - 4 real actions:
 *   1. Show data (modal table + CSV download)
 *   2. Export image (crisp 2x PNG resolving CSS custom properties)
 *   3. Add to report (dispatches custom event to platform store)
 *   4. Drill down (calls onDrillDown or dispatches drill-through event)
 * Strict semantic design tokens only (WCAG AA dark & light).
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  MoreHorizontal,
  Table2,
  Download,
  FilePlus2,
  ZoomIn,
  X,
} from 'lucide-react';
import { ChartStudioVisualType } from '../../engine/chartStudioEngine';
import { buildSopFileName, DARK_TOKENS } from '../../config/designTokens';

export interface VisualActionDataRow {
  category: string;
  value: number;
  secondaryValue?: number;
  sharePct?: number;
}

export interface VisualActionMenuProps {
  title: string;
  visualType: ChartStudioVisualType;
  categoryCol: string;
  metricCol: string;
  secondaryMetricCol?: string;
  groupCol?: string;
  dataRows: VisualActionDataRow[];
  onDrillDown?: (category?: string) => void;
  children: React.ReactNode;
  className?: string;
  testId?: string;
}

function resolveCssVariablesInSvg(svgClone: SVGSVGElement): void {
  const rootStyles = getComputedStyle(document.documentElement);
  const resolveValue = (val: string | null): string | null => {
    if (!val || !val.includes('var(')) return val;
    return val.replace(/var\((--[^),\s]+)(?:,\s*([^)]+))?\)/g, (_m, varName, fallback) => {
      const resolved = rootStyles.getPropertyValue(varName).trim();
      return resolved || fallback || DARK_TOKENS['--text-muted'];
    });
  };

  const attrs = ['fill', 'stroke', 'stop-color', 'color'];
  const allEls = [svgClone, ...Array.from(svgClone.querySelectorAll('*'))];
  for (const el of allEls) {
    for (const attr of attrs) {
      const current = el.getAttribute(attr);
      if (current && current.includes('var(')) {
        const next = resolveValue(current);
        if (next) el.setAttribute(attr, next);
      }
    }
    const styleAttr = el.getAttribute('style');
    if (styleAttr && styleAttr.includes('var(')) {
      const nextStyle = resolveValue(styleAttr);
      if (nextStyle) el.setAttribute('style', nextStyle);
    }
  }
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const VisualActionMenu: React.FC<VisualActionMenuProps> = ({
  title,
  visualType,
  categoryCol,
  metricCol,
  secondaryMetricCol,
  groupCol,
  dataRows,
  onDrillDown,
  children,
  className = '',
  testId,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuState, setMenuState] = useState<{ open: boolean; x?: number; y?: number }>({
    open: false,
  });
  const [showDataModal, setShowDataModal] = useState(false);

  useEffect(() => {
    if (!menuState.open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuState({ open: false });
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuState({ open: false });
      }
    };
    window.addEventListener('keydown', handleKey);
    window.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('mousedown', handleClickOutside);
    };
  }, [menuState.open]);

  useEffect(() => {
    if (!showDataModal) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowDataModal(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [showDataModal]);

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    const rect = containerRef.current?.getBoundingClientRect();
    const x = rect ? Math.max(8, Math.min(rect.width - 190, e.clientX - rect.left)) : 12;
    const y = rect ? Math.max(8, Math.min(rect.height - 160, e.clientY - rect.top)) : 36;
    setMenuState({ open: true, x, y });
  };

  const handleExportImage = async () => {
    setMenuState({ open: false });
    const container = containerRef.current;
    if (!container) return;
    const svg = container.querySelector('svg');
    const filename = buildSopFileName('visual', title || visualType, 'png');
    const rootStyles = getComputedStyle(document.documentElement);
    const bgCard = rootStyles.getPropertyValue('--bg-card').trim() || DARK_TOKENS['--bg-card'];
    const textPrimary = rootStyles.getPropertyValue('--text-primary').trim() || DARK_TOKENS['--text-primary'];

    if (svg) {
      const clone = svg.cloneNode(true) as SVGSVGElement;
      resolveCssVariablesInSvg(clone);
      const rect = svg.getBoundingClientRect();
      const width = Math.max(640, Math.round(rect.width || 660));
      const height = Math.max(300, Math.round(rect.height || 300));
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      clone.setAttribute('width', String(width));
      clone.setAttribute('height', String(height));

      const xml = new XMLSerializer().serializeToString(clone);
      const svgBlob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(svgBlob);

      const img = new Image();
      img.onload = () => {
        const scale = 2;
        const headerH = 44;
        const canvas = document.createElement('canvas');
        canvas.width = width * scale;
        canvas.height = (height + headerH) * scale;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.scale(scale, scale);
          ctx.fillStyle = bgCard;
          ctx.fillRect(0, 0, width, height + headerH);
          ctx.fillStyle = textPrimary;
          ctx.font = '600 14px Inter, system-ui, sans-serif';
          ctx.fillText(title.slice(0, 80), 16, 26);
          ctx.drawImage(img, 0, headerH, width, height);
          canvas.toBlob((blob) => {
            if (blob) downloadBlob(blob, filename);
          }, 'image/png');
        }
        URL.revokeObjectURL(url);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
      };
      img.src = url;
      return;
    }

    // Fallback for HTML-table/grid visuals: render crisp summary canvas PNG
    const scale = 2;
    const width = 720;
    const rowH = 26;
    const rowsToDraw = dataRows.slice(0, 12);
    const height = 76 + rowsToDraw.length * rowH;
    const canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.scale(scale, scale);
      ctx.fillStyle = bgCard;
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = textPrimary;
      ctx.font = '600 15px Inter, system-ui, sans-serif';
      ctx.fillText(title.slice(0, 72), 20, 32);
      ctx.font = '12px Inter, system-ui, sans-serif';
      rowsToDraw.forEach((r, idx) => {
        const y = 64 + idx * rowH;
        ctx.fillText(String(r.category).slice(0, 44), 20, y);
        ctx.fillText(r.value.toLocaleString(), width - 160, y);
      });
      canvas.toBlob((blob) => {
        if (blob) downloadBlob(blob, filename);
      }, 'image/png');
    }
  };

  const handleAddToReport = () => {
    setMenuState({ open: false });
    window.dispatchEvent(
      new CustomEvent('dataanalytix:add-visual-to-report', {
        detail: {
          title,
          visualType,
          categoryCol,
          metricCol,
          secondaryMetricCol,
          groupCol,
        },
      })
    );
  };

  const handleDrillDown = () => {
    setMenuState({ open: false });
    const topCategory = dataRows[0]?.category;
    if (onDrillDown) {
      onDrillDown(topCategory);
    }
    window.dispatchEvent(
      new CustomEvent('dataanalytix:drill-through', {
        detail: {
          title: `${title}${topCategory ? ` — ${topCategory}` : ''}`,
          filterColumn: categoryCol,
          filterValue: topCategory,
        },
      })
    );
  };

  const handleDownloadCsv = () => {
    const header = [
      categoryCol,
      metricCol,
      ...(secondaryMetricCol ? [secondaryMetricCol] : []),
      'Share (%)',
    ];
    const escapeCsv = (val: unknown) => {
      const str = String(val ?? '');
      return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
    };
    const lines = [
      header.map(escapeCsv).join(','),
      ...dataRows.map((r) =>
        [
          r.category,
          r.value,
          ...(secondaryMetricCol ? [r.secondaryValue ?? ''] : []),
          r.sharePct !== undefined ? r.sharePct.toFixed(1) : '',
        ]
          .map(escapeCsv)
          .join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    downloadBlob(blob, buildSopFileName('data', title || visualType, 'csv'));
  };

  return (
    <div
      ref={containerRef}
      onContextMenu={handleContextMenu}
      className={`relative group/visual ${className}`}
      data-testid={testId}
    >
      {children}

      {/* Accessible "..." Action Trigger */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setMenuState((prev) => ({ open: !prev.open }));
        }}
        aria-label={`Visual actions for ${title}`}
        aria-haspopup="menu"
        aria-expanded={menuState.open}
        data-testid="visual-action-menu-trigger"
        className="no-print absolute top-3 right-3 z-20 p-1.5 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
        title="Visual actions (or right-click)"
      >
        <MoreHorizontal className="w-4 h-4" strokeWidth={1.75} />
      </button>

      {/* Dropdown / Right-Click Action Menu */}
      {menuState.open && (
        <div
          ref={menuRef}
          role="menu"
          aria-label={`Actions for ${title}`}
          data-testid="visual-action-menu"
          style={
            menuState.x !== undefined && menuState.y !== undefined
              ? { left: `${menuState.x}px`, top: `${menuState.y}px` }
              : { right: '12px', top: '42px' }
          }
          className="no-print absolute z-30 w-48 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-card)] shadow-[var(--shadow-popover)] py-1 text-xs"
        >
          <button
            type="button"
            role="menuitem"
            data-testid="visual-action-show-data"
            onClick={() => {
              setMenuState({ open: false });
              setShowDataModal(true);
            }}
            className="w-full px-3 py-2 text-left flex items-center gap-2 text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
          >
            <Table2 className="w-3.5 h-3.5 text-[var(--accent)]" strokeWidth={1.75} />
            <span>Show data</span>
          </button>
          <button
            type="button"
            role="menuitem"
            data-testid="visual-action-export-image"
            onClick={handleExportImage}
            className="w-full px-3 py-2 text-left flex items-center gap-2 text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-[var(--accent)]" strokeWidth={1.75} />
            <span>Export image (PNG)</span>
          </button>
          <button
            type="button"
            role="menuitem"
            data-testid="visual-action-add-to-report"
            onClick={handleAddToReport}
            className="w-full px-3 py-2 text-left flex items-center gap-2 text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
          >
            <FilePlus2 className="w-3.5 h-3.5 text-[var(--accent)]" strokeWidth={1.75} />
            <span>Add to report</span>
          </button>
          <button
            type="button"
            role="menuitem"
            data-testid="visual-action-drill-down"
            onClick={handleDrillDown}
            className="w-full px-3 py-2 text-left flex items-center gap-2 text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
          >
            <ZoomIn className="w-3.5 h-3.5 text-[var(--accent)]" strokeWidth={1.75} />
            <span>Drill down</span>
          </button>
        </div>
      )}

      {/* Show Data Table Modal */}
      {showDataModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Underlying data for ${title}`}
          data-testid="visual-show-data-modal"
          onClick={() => setShowDataModal(false)}
        >
          <div
            className="w-full max-w-2xl max-h-[80vh] flex flex-col rounded-[var(--radius-lg)] border border-[var(--border-strong)] bg-[var(--bg-card)] shadow-[var(--shadow-popover)] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-[var(--text-primary)] truncate">
                  {title} — Underlying Data
                </h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  {dataRows.length} aggregated rows • Source columns: {categoryCol}, {metricCol}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleDownloadCsv}
                  data-testid="visual-show-data-csv"
                  className="px-2.5 py-1.5 rounded-[var(--radius-sm)] text-xs font-medium bg-[var(--accent)] text-[var(--text-on-accent)] inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Export CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowDataModal(false)}
                  aria-label="Close data modal"
                  data-testid="visual-show-data-close"
                  className="p-1.5 rounded-[var(--radius-sm)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card)]"
                >
                  <X className="w-4 h-4" strokeWidth={1.75} />
                </button>
              </div>
            </div>

            <div className="overflow-auto flex-1">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-b border-[var(--border-subtle)]">
                  <tr>
                    <th className="py-2 px-4 font-semibold">{categoryCol}</th>
                    <th className="py-2 px-4 font-semibold text-right">{metricCol}</th>
                    {secondaryMetricCol && (
                      <th className="py-2 px-4 font-semibold text-right">{secondaryMetricCol}</th>
                    )}
                    <th className="py-2 px-4 font-semibold text-right">Share</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {dataRows.map((r, i) => (
                    <tr key={`${r.category}-${i}`} className="hover:bg-[var(--bg-elevated)]/50">
                      <td className="py-2 px-4 text-[var(--text-primary)] font-medium">
                        {r.category}
                      </td>
                      <td className="py-2 px-4 text-right font-mono tabular-nums text-[var(--text-primary)]">
                        {r.value.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                      </td>
                      {secondaryMetricCol && (
                        <td className="py-2 px-4 text-right font-mono tabular-nums text-[var(--text-secondary)]">
                          {(r.secondaryValue ?? 0).toLocaleString(undefined, {
                            maximumFractionDigits: 2,
                          })}
                        </td>
                      )}
                      <td className="py-2 px-4 text-right font-mono tabular-nums text-[var(--text-secondary)]">
                        {r.sharePct !== undefined ? `${r.sharePct.toFixed(1)}%` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default VisualActionMenu;
