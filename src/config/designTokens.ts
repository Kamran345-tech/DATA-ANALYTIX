/**
 * Single Source of Truth — TypeScript Mirror of CSS Semantic Theme Tokens
 * Must stay 100% synchronized with :root and html.theme-light in src/index.css.
 * Enforced by tests/design-tokens-sync.test.ts.
 */

export interface SemanticTokenSet {
  '--bg-app': string;
  '--bg-sidebar': string;
  '--bg-card': string;
  '--bg-card-hover': string;
  '--bg-input': string;
  '--bg-elevated': string;
  '--border-subtle': string;
  '--border-strong': string;
  '--text-primary': string;
  '--text-secondary': string;
  '--text-muted': string;
  '--text-on-accent': string;
  '--accent': string;
  '--accent-soft': string;
  '--accent-2': string;
  '--success': string;
  '--warning': string;
  '--danger': string;
  '--info': string;
  '--focus-ring': string;
  '--shadow-card': string;
  '--chart-1': string;
  '--chart-2': string;
  '--chart-3': string;
  '--chart-4': string;
  '--chart-5': string;
  '--chart-6': string;
  '--chart-7': string;
  '--chart-8': string;
  '--chart-grid': string;
  '--chart-axis': string;
  '--chart-tooltip-bg': string;
  '--pack-1': string;
  '--pack-2': string;
  '--pack-3': string;
  '--pack-4': string;
  '--pack-5': string;
  '--pack-6': string;
  '--pack-7': string;
  '--pack-8': string;
  '--pack-9': string;
  '--pack-10': string;
  '--pack-11': string;
  '--pack-12': string;
  '--pack-13': string;
  '--pack-14': string;
}

export const DARK_TOKENS: SemanticTokenSet = {
  '--bg-app': '#0B0C0E',
  '--bg-sidebar': '#101215',
  '--bg-card': '#14161A',
  '--bg-card-hover': '#1A1D23',
  '--bg-input': '#111317',
  '--bg-elevated': '#1B1E24',
  '--border-subtle': '#24272F',
  '--border-strong': '#6B7280',
  '--text-primary': '#F4F5F7',
  '--text-secondary': '#B8BDC7',
  '--text-muted': '#969DA9',
  '--text-on-accent': '#0B0C0E',
  '--accent': '#A3E635',
  '--accent-soft': 'rgba(163, 230, 53, 0.14)',
  '--accent-2': '#60A5FA',
  '--success': '#34D399',
  '--warning': '#F59E0B',
  '--danger': '#F87171',
  '--info': '#38BDF8',
  '--focus-ring': 'rgba(163, 230, 53, 0.45)',
  '--shadow-card': '0 12px 32px -12px rgba(0, 0, 0, 0.55)',
  '--chart-1': '#A3E635',
  '--chart-2': '#60A5FA',
  '--chart-3': '#F59E0B',
  '--chart-4': '#A78BFA',
  '--chart-5': '#F472B6',
  '--chart-6': '#38BDF8',
  '--chart-7': '#FB923C',
  '--chart-8': '#34D399',
  '--chart-grid': 'rgba(255, 255, 255, 0.08)',
  '--chart-axis': '#969DA9',
  '--chart-tooltip-bg': '#101215',
  '--pack-1': '#34D399',
  '--pack-2': '#60A5FA',
  '--pack-3': '#F472B6',
  '--pack-4': '#A78BFA',
  '--pack-5': '#818CF8',
  '--pack-6': '#22D3EE',
  '--pack-7': '#FBBF24',
  '--pack-8': '#FB7185',
  '--pack-9': '#F87171',
  '--pack-10': '#2DD4BF',
  '--pack-11': '#E879F9',
  '--pack-12': '#FB923C',
  '--pack-13': '#38BDF8',
  '--pack-14': '#A3E635',
};

export const LIGHT_TOKENS: SemanticTokenSet = {
  '--bg-app': '#F6F6F3',
  '--bg-sidebar': '#FFFFFF',
  '--bg-card': '#FFFFFF',
  '--bg-card-hover': '#F0F0EC',
  '--bg-input': '#FFFFFF',
  '--bg-elevated': '#EFEFEA',
  '--border-subtle': '#E2E2DC',
  '--border-strong': '#666D77',
  '--text-primary': '#121417',
  '--text-secondary': '#383E47',
  '--text-muted': '#555C68',
  '--text-on-accent': '#FFFFFF',
  '--accent': '#3F6212',
  '--accent-soft': 'rgba(63, 98, 18, 0.10)',
  '--accent-2': '#1D4ED8',
  '--success': '#047857',
  '--warning': '#B45309',
  '--danger': '#B91C1C',
  '--info': '#0369A1',
  '--focus-ring': 'rgba(63, 98, 18, 0.35)',
  '--shadow-card': '0 8px 24px -8px rgba(18, 20, 23, 0.08)',
  '--chart-1': '#3F6212',
  '--chart-2': '#1D4ED8',
  '--chart-3': '#B45309',
  '--chart-4': '#6D28D9',
  '--chart-5': '#BE185D',
  '--chart-6': '#0369A1',
  '--chart-7': '#C2410C',
  '--chart-8': '#047857',
  '--chart-grid': 'rgba(18, 20, 23, 0.09)',
  '--chart-axis': '#555C68',
  '--chart-tooltip-bg': '#FFFFFF',
  '--pack-1': '#047857',
  '--pack-2': '#1D4ED8',
  '--pack-3': '#BE185D',
  '--pack-4': '#6D28D9',
  '--pack-5': '#4338CA',
  '--pack-6': '#0E7490',
  '--pack-7': '#B45309',
  '--pack-8': '#BE123C',
  '--pack-9': '#B91C1C',
  '--pack-10': '#0F766E',
  '--pack-11': '#A21CAF',
  '--pack-12': '#C2410C',
  '--pack-13': '#0369A1',
  '--pack-14': '#3F6212',
};

export const SOP_PRINT_PALETTE = {
  bgPaper: '#FFFFFF',
  bgCard: '#F8FAFC',
  bgHeader: '#121417',
  textPrimary: '#121417',
  textSecondary: '#383E47',
  textMuted: '#555C68',
  borderSubtle: '#E2E2DC',
  accent: '#3F6212',
  accent2: '#1D4ED8',
  warning: '#B45309',
  success: '#047857',
  danger: '#B91C1C',
} as const;

import { APP_VERSION } from './appVersion';

export const DESIGN_TOKENS = {
  version: APP_VERSION,
  dark: DARK_TOKENS,
  light: LIGHT_TOKENS,
  brand: {
    name: 'Data Analytix',
    version: APP_VERSION,
    groundDark: '#0B0C0E',
    cardDark: '#14161A',
    textDark: '#F4F5F7',
    accentDark: '#A3E635',
    accent2Dark: '#60A5FA',
    warningDark: '#F59E0B',
    groundLight: '#F6F6F3',
    cardLight: '#FFFFFF',
    textLight: '#121417',
    accentLight: '#3F6212',
    accent2Light: '#1D4ED8',
    warningLight: '#B45309',
  },
  fonts: {
    heading: 'Space Grotesk',
    body: 'Inter',
    mono: 'JetBrains Mono',
  },
  scales: {
    spacing: {
      '--space-1': '0.25rem',
      '--space-2': '0.5rem',
      '--space-3': '0.75rem',
      '--space-4': '1rem',
      '--space-5': '1.5rem',
      '--space-6': '2rem',
      '--space-7': '3rem',
      '--space-8': '4rem',
    },
    spacing8ptPx: [4, 8, 16, 24, 32, 48, 64] as const,
    typography: {
      '--type-xs': '0.75rem',
      '--type-sm': '0.875rem',
      '--type-base': '1rem',
      '--type-lg': '1.25rem',
      '--type-xl': '1.75rem',
      '--type-2xl': '2.5rem',
    },
    radii: {
      '--radius-sm': '0.5rem',
      '--radius-md': '0.875rem',
      '--radius-lg': '1.375rem',
      '--radius-card': '1.375rem',
      '--radius-pill': '9999px',
    },
    shadows: {
      dark: {
        '--elevation-1': 'inset 0 1px 0 0 rgba(255, 255, 255, 0.05), 0 1px 3px 0 rgba(0, 0, 0, 0.35)',
        '--elevation-2': 'inset 0 1px 0 0 rgba(255, 255, 255, 0.06), 0 12px 32px -12px rgba(0, 0, 0, 0.55)',
      },
      light: {
        '--elevation-1': '0 1px 2px 0 rgba(18, 20, 23, 0.04)',
        '--elevation-2': '0 8px 24px -8px rgba(18, 20, 23, 0.08)',
      },
    },
    grid: {
      '--grid-columns': '12',
      '--grid-gutter': '1.5rem',
      '--content-max-width': '1440px',
    },
    iconStyle: {
      library: 'lucide-react',
      strokeWidth: 1.75,
    },
  },
  pageAnatomy: {
    sections: ['header', 'sticky-slicer-bar', 'content-grid-12', 'source-footer'] as const,
    maxContentWidthPx: 1440,
    gridColumns: 12,
    gutterPx: 24,
  },
  printLayout: {
    format: 'a4' as const,
    marginMm: 20,
    minBodyPt: 11,
    minContrastRatio: 4.5,
    paperBackground: '#FFFFFF',
    inkColor: '#0F172A',
  },
} as const;

export interface RuntimeChartPalette {
  bgApp: string;
  bgCard: string;
  bgElevated: string;
  borderSubtle: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accent2: string;
  success: string;
  warning: string;
  danger: string;
  info: string;
  chart1: string;
  chart2: string;
  chart3: string;
  chart4: string;
  chart5: string;
  chart6: string;
  chart7: string;
  chart8: string;
  chartSeries: string[];
  chartGrid: string;
  chartAxis: string;
  chartTooltipBg: string;
}

/**
 * Reads semantic CSS tokens at render time for D3 / SVG / Canvas charts.
 */
export function readRuntimeThemeTokens(isLightFallback = false): RuntimeChartPalette {
  const fallback = isLightFallback ? LIGHT_TOKENS : DARK_TOKENS;

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return {
      bgApp: fallback['--bg-app'],
      bgCard: fallback['--bg-card'],
      bgElevated: fallback['--bg-elevated'],
      borderSubtle: fallback['--border-subtle'],
      textPrimary: fallback['--text-primary'],
      textSecondary: fallback['--text-secondary'],
      textMuted: fallback['--text-muted'],
      accent: fallback['--accent'],
      accent2: fallback['--accent-2'],
      success: fallback['--success'],
      warning: fallback['--warning'],
      danger: fallback['--danger'],
      info: fallback['--info'],
      chart1: fallback['--chart-1'],
      chart2: fallback['--chart-2'],
      chart3: fallback['--chart-3'],
      chart4: fallback['--chart-4'],
      chart5: fallback['--chart-5'],
      chart6: fallback['--chart-6'],
      chart7: fallback['--chart-7'],
      chart8: fallback['--chart-8'],
      chartSeries: [
        fallback['--chart-1'],
        fallback['--chart-2'],
        fallback['--chart-3'],
        fallback['--chart-4'],
        fallback['--chart-5'],
        fallback['--chart-6'],
        fallback['--chart-7'],
        fallback['--chart-8'],
      ],
      chartGrid: fallback['--chart-grid'],
      chartAxis: fallback['--chart-axis'],
      chartTooltipBg: fallback['--chart-tooltip-bg'],
    };
  }

  const cs = window.getComputedStyle(document.documentElement);
  const get = (key: keyof SemanticTokenSet): string => {
    const val = cs.getPropertyValue(key).trim();
    return val || fallback[key];
  };

  const c1 = get('--chart-1');
  const c2 = get('--chart-2');
  const c3 = get('--chart-3');
  const c4 = get('--chart-4');
  const c5 = get('--chart-5');
  const c6 = get('--chart-6');
  const c7 = get('--chart-7');
  const c8 = get('--chart-8');

  return {
    bgApp: get('--bg-app'),
    bgCard: get('--bg-card'),
    bgElevated: get('--bg-elevated'),
    borderSubtle: get('--border-subtle'),
    textPrimary: get('--text-primary'),
    textSecondary: get('--text-secondary'),
    textMuted: get('--text-muted'),
    accent: get('--accent'),
    accent2: get('--accent-2'),
    success: get('--success'),
    warning: get('--warning'),
    danger: get('--danger'),
    info: get('--info'),
    chart1: c1,
    chart2: c2,
    chart3: c3,
    chart4: c4,
    chart5: c5,
    chart6: c6,
    chart7: c7,
    chart8: c8,
    chartSeries: [c1, c2, c3, c4, c5, c6, c7, c8],
    chartGrid: get('--chart-grid'),
    chartAxis: get('--chart-axis'),
    chartTooltipBg: get('--chart-tooltip-bg'),
  };
}

/**
 * Sanitizes a segment for SOP filenames (lowercase alphanumeric + hyphens, no spaces).
 */
export function slugifySopSegment(input: string, fallback = 'general'): string {
  const cleaned = (input || '')
    .replace(/\.[a-zA-Z0-9]+$/, '') // strip file extension if present
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || fallback;
}

/**
 * Enforces DESIGN-SOP.md file naming convention:
 * data-analytix-<type>-<dataset>-YYYY-MM-DD.<ext> (zero spaces).
 */
export function buildSopFileName(
  type: string,
  datasetName?: string | null,
  ext = 'pdf',
  date: Date = new Date()
): string {
  const safeType = slugifySopSegment(type, 'export');
  const safeDataset = slugifySopSegment(datasetName || 'workspace', 'workspace');
  const safeExt = ext.replace(/^\.+/, '').toLowerCase();
  const yyyyMmDd = date.toISOString().slice(0, 10);
  return `data-analytix-${safeType}-${safeDataset}-${yyyyMmDd}.${safeExt}`;
}

export interface SopExportMetadata {
  brand: string;
  brandName: string;
  appVersion: string;
  generatedDate: string;
  generatedIso: string;
  datasetName: string;
  rowCount: number;
  columnCount: number;
  source: string;
}

export function buildSopMetadata(params: {
  datasetName?: string | null;
  rowCount?: number;
  columnCount?: number;
  source?: string | null;
  date?: Date;
}): SopExportMetadata {
  const now = params.date || new Date();
  return {
    brand: DESIGN_TOKENS.brand.name,
    brandName: DESIGN_TOKENS.brand.name,
    appVersion: DESIGN_TOKENS.brand.version,
    generatedDate: now.toISOString().slice(0, 10),
    generatedIso: now.toISOString(),
    datasetName: params.datasetName?.trim() || 'No dataset loaded (Template / Reference)',
    rowCount: typeof params.rowCount === 'number' ? params.rowCount : 0,
    columnCount: typeof params.columnCount === 'number' ? params.columnCount : 0,
    source: params.source?.trim() || 'Data Analytix In-Browser Engine',
  };
}

/**
 * Generates a standardized header comment block for SQL, DAX, Python, and PowerQuery files.
 */
export function buildSopCodeHeaderComment(
  language: 'sql' | 'dax' | 'python' | 'm',
  title: string,
  meta: SopExportMetadata
): string {
  const prefix = language === 'python' ? '#' : '--';
  return [
    `${prefix} ============================================================================`,
    `${prefix} ${meta.brandName} — ${title}`,
    `${prefix} Generated Date : ${meta.generatedDate} (${meta.generatedIso})`,
    `${prefix} App Version    : v${meta.appVersion}`,
    `${prefix} Dataset Name   : ${meta.datasetName}`,
    `${prefix} Row Count      : ${meta.rowCount.toLocaleString()}`,
    `${prefix} Source         : ${meta.source}`,
    `${prefix} ============================================================================`,
    '',
  ].join('\n');
}

/**
 * Produces a theme-aware translucent CSS color using color-mix() on a semantic variable.
 */
export function colorWithAlpha(cssVarExpr: string, alphaRatio: number): string {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(alphaRatio) ? alphaRatio : 0.5));
  const pct = Math.round(clamped * 100);
  return `color-mix(in srgb, ${cssVarExpr} ${pct}%, transparent)`;
}

export const Z_INDEX_TOKENS = {
  '--z-base': 0,
  '--z-page': 0,
  '--z-sticky-bar': 10,
  '--z-sticky': 10,
  '--z-sidebar': 20,
  '--z-drawer': 30,
  '--z-popover': 40,
  '--z-dropdown': 40,
  '--z-modal': 50,
  '--z-toast': 60,
  '--z-tooltip': 70,
} as const;

export const DASHBOARD_THEME_PALETTES: Record<
  string,
  {
    name: string;
    trendActual: string;
    trendSma: string;
    trendAreaGrad: string;
    donutColors: { stroke: string; dot: string }[];
    barColors: string[];
  }
> = {
  cyber_emerald: {
    name: 'Azure',
    trendActual: 'var(--chart-1)',
    trendSma: 'var(--chart-2)',
    trendAreaGrad: 'var(--chart-2)',
    donutColors: [
      { stroke: 'var(--chart-1)', dot: 'bg-sky-600' },
      { stroke: 'var(--chart-3)', dot: 'bg-sky-400' },
      { stroke: 'var(--chart-2)', dot: 'bg-indigo-500' },
      { stroke: 'var(--chart-6)', dot: 'bg-purple-500' },
      { stroke: 'var(--chart-5)', dot: 'bg-pink-500' },
      { stroke: 'var(--chart-4)', dot: 'bg-amber-500' },
    ],
    barColors: ['var(--chart-1)', 'var(--chart-3)', 'var(--chart-2)', 'var(--chart-6)'],
  },
  wall_street: {
    name: 'Wall Street',
    trendActual: 'var(--chart-7)',
    trendSma: 'var(--chart-4)',
    trendAreaGrad: 'var(--chart-4)',
    donutColors: [
      { stroke: 'var(--chart-7)', dot: 'bg-emerald-500' },
      { stroke: 'var(--chart-1)', dot: 'bg-emerald-600' },
      { stroke: 'var(--chart-4)', dot: 'bg-amber-500' },
      { stroke: 'var(--warning)', dot: 'bg-amber-600' },
      { stroke: 'var(--accent)', dot: 'bg-teal-600' },
      { stroke: 'var(--chart-axis)', dot: 'bg-teal-500' },
    ],
    barColors: ['var(--chart-7)', 'var(--chart-1)', 'var(--chart-4)', 'var(--warning)'],
  },
  power_bi: {
    name: 'Classic blue',
    trendActual: 'var(--chart-4)',
    trendSma: 'var(--chart-3)',
    trendAreaGrad: 'var(--chart-3)',
    donutColors: [
      { stroke: 'var(--chart-4)', dot: 'bg-amber-400' },
      { stroke: 'var(--chart-3)', dot: 'bg-blue-600' },
      { stroke: 'var(--chart-6)', dot: 'bg-purple-700' },
      { stroke: 'var(--chart-8)', dot: 'bg-orange-600' },
      { stroke: 'var(--chart-7)', dot: 'bg-green-700' },
      { stroke: 'var(--chart-1)', dot: 'bg-cyan-600' },
    ],
    barColors: ['var(--chart-4)', 'var(--chart-3)', 'var(--chart-6)', 'var(--chart-8)'],
  },
  sunset_royal: {
    name: 'Royal',
    trendActual: 'var(--chart-6)',
    trendSma: 'var(--chart-5)',
    trendAreaGrad: 'var(--chart-5)',
    donutColors: [
      { stroke: 'var(--chart-6)', dot: 'bg-purple-500' },
      { stroke: 'var(--chart-5)', dot: 'bg-pink-500' },
      { stroke: 'var(--chart-8)', dot: 'bg-rose-500' },
      { stroke: 'var(--chart-2)', dot: 'bg-violet-500' },
      { stroke: 'var(--chart-3)', dot: 'bg-sky-400' },
      { stroke: 'var(--chart-4)', dot: 'bg-amber-500' },
    ],
    barColors: ['var(--chart-6)', 'var(--chart-5)', 'var(--chart-8)', 'var(--chart-2)'],
  },
  nordic_light: {
    name: 'Frost',
    trendActual: 'var(--chart-3)',
    trendSma: 'var(--chart-1)',
    trendAreaGrad: 'var(--chart-1)',
    donutColors: [
      { stroke: 'var(--chart-3)', dot: 'bg-sky-400' },
      { stroke: 'var(--chart-1)', dot: 'bg-teal-400' },
      { stroke: 'var(--info)', dot: 'bg-sky-500' },
      { stroke: 'var(--accent)', dot: 'bg-teal-500' },
      { stroke: 'var(--chart-2)', dot: 'bg-blue-400' },
      { stroke: 'var(--chart-axis)', dot: 'bg-indigo-400' },
    ],
    barColors: ['var(--chart-3)', 'var(--chart-1)', 'var(--info)', 'var(--accent)'],
  },
};


