import React, { useState, useRef, useEffect, useId, ReactNode } from 'react';
import { createPortal } from 'react-dom';

interface TooltipProps {
  content: ReactNode;
  children: ReactNode;
  title?: string;
  tag?: string;
  side?: 'top' | 'right' | 'bottom' | 'left';
  className?: string;
  delay?: number;
  disabled?: boolean;
}

const TOOLTIP_OPENED_EVENT = 'dataanalytix:tooltip-opened';
const FLOATING_LAYER_OPENED_EVENT = 'dataanalytix:floating-layer-opened';

export function notifyFloatingLayerOpened(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(FLOATING_LAYER_OPENED_EVENT));
  }
}

function toSentenceCaseChip(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

export const Tooltip: React.FC<TooltipProps> = ({
  content,
  children,
  title,
  tag,
  side = 'right',
  className = '',
  delay = 140,
  disabled = false,
}) => {
  const tooltipId = useId();
  const [isVisible, setIsVisible] = useState(false);
  const [effectiveSide, setEffectiveSide] = useState<'top' | 'right' | 'bottom' | 'left'>(side);
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const triggerRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isFloatingLayerBlocked = () => {
    if (disabled) return true;
    if (typeof document !== 'undefined') {
      return document.documentElement.hasAttribute('data-floating-layer-open');
    }
    return false;
  };

  const updatePosition = () => {
    if (!triggerRef.current) return;
    const triggerRect = triggerRef.current.getBoundingClientRect();
    const kpiCardEl = triggerRef.current.closest('[data-testid^="exec-kpi-card-"], [data-testid^="vip-kpi-card-"]');
    const anchorRect = kpiCardEl ? kpiCardEl.getBoundingClientRect() : triggerRect;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const tooltipWidth = 296;

    let computedSide = side;

    // Viewport edge collision detection using anchor bounds so tooltip stays beside the card
    if (side === 'right' && anchorRect.right + tooltipWidth > vw) {
      computedSide = anchorRect.left - tooltipWidth >= 8 ? 'left' : 'bottom';
    } else if (side === 'left' && anchorRect.left - tooltipWidth < 8) {
      computedSide = anchorRect.right + tooltipWidth <= vw - 8 ? 'right' : 'bottom';
    } else if (side === 'top' && anchorRect.top - 140 < 0) {
      computedSide = 'bottom';
    } else if (side === 'bottom' && anchorRect.bottom + 140 > vh) {
      computedSide = 'top';
    }

    let top = anchorRect.top;
    let left = anchorRect.left;

    if (computedSide === 'right') {
      top = anchorRect.top + anchorRect.height / 2;
      left = anchorRect.right + 10;
    } else if (computedSide === 'left') {
      top = anchorRect.top + anchorRect.height / 2;
      left = anchorRect.left - 10;
    } else if (computedSide === 'top') {
      top = anchorRect.top - 10;
      left = anchorRect.left + anchorRect.width / 2;
    } else {
      top = anchorRect.bottom + 10;
      left = anchorRect.left + anchorRect.width / 2;
    }

    // Keep tooltip horizontally bounded within screen on small devices
    if (computedSide === 'top' || computedSide === 'bottom') {
      const halfWidth = 144;
      if (left - halfWidth < 12) {
        left = 12 + halfWidth;
      } else if (left + halfWidth > vw - 12) {
        left = vw - 12 - halfWidth;
      }
    }

    // Keep tooltip vertically bounded when placed left or right
    if (computedSide === 'left' || computedSide === 'right') {
      const halfHeight = 88;
      if (top - halfHeight < 12) {
        top = 12 + halfHeight;
      } else if (top + halfHeight > vh - 12) {
        top = vh - 12 - halfHeight;
      }
    }

    setEffectiveSide(computedSide);
    setCoords({ top, left });
  };

  const openTooltip = () => {
    if (isFloatingLayerBlocked()) {
      setIsVisible(false);
      return;
    }
    updatePosition();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(TOOLTIP_OPENED_EVENT, { detail: { id: tooltipId } }));
    }
    setIsVisible(true);
  };

  const handleMouseEnter = () => {
    if (isFloatingLayerBlocked()) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      openTooltip();
    }, delay);
  };

  const handleMouseLeave = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setIsVisible(false);
  };

  const handleFocus = () => {
    if (isFloatingLayerBlocked()) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    openTooltip();
  };

  const handleBlur = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setIsVisible(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape' && isVisible) {
      setIsVisible(false);
    }
  };

  useEffect(() => {
    const onOtherTooltipOpen = (e: Event) => {
      const custom = e as CustomEvent<{ id?: string }>;
      if (custom.detail?.id && custom.detail.id !== tooltipId) {
        if (timerRef.current) {
          clearTimeout(timerRef.current);
          timerRef.current = null;
        }
        setIsVisible(false);
      }
    };

    const onFloatingLayerOpen = () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      setIsVisible(false);
    };

    window.addEventListener(TOOLTIP_OPENED_EVENT, onOtherTooltipOpen);
    window.addEventListener(FLOATING_LAYER_OPENED_EVENT, onFloatingLayerOpen);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      window.removeEventListener(TOOLTIP_OPENED_EVENT, onOtherTooltipOpen);
      window.removeEventListener(FLOATING_LAYER_OPENED_EVENT, onFloatingLayerOpen);
    };
  }, [tooltipId]);

  const formattedTag = tag ? toSentenceCaseChip(tag) : '';

  return (
    <div
      ref={triggerRef}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onFocusCapture={handleFocus}
      onBlurCapture={handleBlur}
      onKeyDown={handleKeyDown}
      className={`relative inline-block ${className || 'w-full'}`}
    >
      {children}

      {isVisible &&
        !isFloatingLayerBlocked() &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="tooltip"
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              transform:
                effectiveSide === 'right'
                  ? 'translateY(-50%)'
                  : effectiveSide === 'left'
                  ? 'translate(-100%, -50%)'
                  : effectiveSide === 'top'
                  ? 'translate(-50%, -100%)'
                  : 'translateX(-50%)',
              zIndex: 'var(--z-tooltip, 60)',
            }}
            className="z-layer-tooltip pointer-events-none w-72 max-w-[calc(100vw-24px)]"
          >
            <div
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
                boxShadow: 'var(--elevation-2)',
                borderRadius: 'var(--radius-md)',
              }}
              className="border p-3 text-xs text-primary"
            >
              {/* Header */}
              {(title || formattedTag) && (
                <div className="flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-subtle">
                  {title && (
                    <span className="font-semibold text-xs text-primary truncate">
                      {title}
                    </span>
                  )}
                  {formattedTag && (
                    <span className="px-1.5 py-0.5 rounded text-[11px] font-medium shrink-0 bg-elevated text-secondary border border-subtle">
                      {formattedTag}
                    </span>
                  )}
                </div>
              )}

              {/* Body */}
              <div className="text-xs leading-relaxed text-secondary [overflow-wrap:anywhere]">
                {content}
              </div>

              {/* Pointer arrow indicator */}
              <div
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-subtle)',
                }}
                className={`absolute w-2 h-2 ${
                  effectiveSide === 'right'
                    ? 'left-0 -translate-x-1/2 top-1/2 -translate-y-1/2 rotate-45 border-l border-b'
                    : effectiveSide === 'left'
                    ? 'right-0 translate-x-1/2 top-1/2 -translate-y-1/2 rotate-45 border-r border-t'
                    : effectiveSide === 'top'
                    ? 'bottom-0 translate-y-1/2 left-1/2 -translate-x-1/2 rotate-45 border-r border-b'
                    : 'top-0 -translate-y-1/2 left-1/2 -translate-x-1/2 rotate-45 border-l border-t'
                }`}
              />
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
