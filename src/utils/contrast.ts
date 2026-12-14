/**
 * WCAG 2.1 Relative Luminance & Contrast Ratio Utilities
 * Plus the single source of truth token definitions for Dark and Light themes.
 */

export interface ThemeTokenPalette {
  bgApp: string;
  bgSidebar: string;
  bgCard: string;
  bgCardHover: string;
  bgInput: string;
  bgElevated: string;
  borderSubtle: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textOnAccent: string;
  accent: string;
  accentSoft: string;
  accent2: string;
  success: string;
  warning: string;
  danger: string;
  info: string;
  focusRing: string;
  shadowCard: string;
  chart1: string;
  chart2: string;
  chart3: string;
  chart4: string;
  chart5: string;
  chart6: string;
  chart7: string;
  chart8: string;
  chartGrid: string;
  chartAxis: string;
  chartTooltipBg: string;
  pack1: string;
  pack2: string;
  pack3: string;
  pack4: string;
  pack5: string;
  pack6: string;
  pack7: string;
  pack8: string;
  pack9: string;
  pack10: string;
  pack11: string;
  pack12: string;
  pack13: string;
  pack14: string;
}

export const UNIFIED_THEME_TOKENS: Record<'dark' | 'light', ThemeTokenPalette> = {
  dark: {
    bgApp: '#0B0C0E',
    bgSidebar: '#101215',
    bgCard: '#14161A',
    bgCardHover: '#1A1D23',
    bgInput: '#111317',
    bgElevated: '#1B1E24',
    borderSubtle: '#24272F',
    borderStrong: '#6B7280',
    textPrimary: '#F4F5F7',
    textSecondary: '#B8BDC7',
    textMuted: '#969DA9',
    textOnAccent: '#0B0C0E',
    accent: '#A3E635',
    accentSoft: 'rgba(163, 230, 53, 0.14)',
    accent2: '#60A5FA',
    success: '#34D399',
    warning: '#F59E0B',
    danger: '#F87171',
    info: '#38BDF8',
    focusRing: 'rgba(163, 230, 53, 0.45)',
    shadowCard: '0 12px 32px -12px rgba(0, 0, 0, 0.55)',
    chart1: '#A3E635',
    chart2: '#60A5FA',
    chart3: '#F59E0B',
    chart4: '#A78BFA',
    chart5: '#F472B6',
    chart6: '#38BDF8',
    chart7: '#FB923C',
    chart8: '#34D399',
    chartGrid: 'rgba(255, 255, 255, 0.08)',
    chartAxis: '#969DA9',
    chartTooltipBg: '#101215',
    pack1: '#34D399',
    pack2: '#60A5FA',
    pack3: '#F472B6',
    pack4: '#A78BFA',
    pack5: '#818CF8',
    pack6: '#22D3EE',
    pack7: '#FBBF24',
    pack8: '#FB7185',
    pack9: '#F87171',
    pack10: '#2DD4BF',
    pack11: '#E879F9',
    pack12: '#FB923C',
    pack13: '#38BDF8',
    pack14: '#A3E635',
  },
  light: {
    bgApp: '#F6F6F3',
    bgSidebar: '#FFFFFF',
    bgCard: '#FFFFFF',
    bgCardHover: '#F0F0EC',
    bgInput: '#FFFFFF',
    bgElevated: '#EFEFEA',
    borderSubtle: '#E2E2DC',
    borderStrong: '#666D77',
    textPrimary: '#121417',
    textSecondary: '#383E47',
    textMuted: '#555C68',
    textOnAccent: '#FFFFFF',
    accent: '#3F6212',
    accentSoft: 'rgba(63, 98, 18, 0.10)',
    accent2: '#1D4ED8',
    success: '#047857',
    warning: '#B45309',
    danger: '#B91C1C',
    info: '#0369A1',
    focusRing: 'rgba(63, 98, 18, 0.35)',
    shadowCard: '0 8px 24px -8px rgba(18, 20, 23, 0.08)',
    chart1: '#3F6212',
    chart2: '#1D4ED8',
    chart3: '#B45309',
    chart4: '#6D28D9',
    chart5: '#BE185D',
    chart6: '#0369A1',
    chart7: '#C2410C',
    chart8: '#047857',
    chartGrid: 'rgba(18, 20, 23, 0.09)',
    chartAxis: '#555C68',
    chartTooltipBg: '#FFFFFF',
    pack1: '#047857',
    pack2: '#1D4ED8',
    pack3: '#BE185D',
    pack4: '#6D28D9',
    pack5: '#4338CA',
    pack6: '#0E7490',
    pack7: '#B45309',
    pack8: '#BE123C',
    pack9: '#B91C1C',
    pack10: '#0F766E',
    pack11: '#A21CAF',
    pack12: '#C2410C',
    pack13: '#0369A1',
    pack14: '#3F6212',
  },
};

export function parseColorToRgb(color: string): [number, number, number] {
  const trimmed = color.trim();
  if (trimmed.startsWith('#')) {
    const clean = trimmed.slice(1);
    const full =
      clean.length === 3
        ? clean
            .split('')
            .map((c) => c + c)
            .join('')
        : clean.slice(0, 6);
    const num = parseInt(full, 16);
    if (Number.isNaN(num)) {
      throw new Error(`Invalid hex color: ${color}`);
    }
    return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
  }

  const rgbMatch = trimmed.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgbMatch) {
    return [
      Number.parseInt(rgbMatch[1], 10),
      Number.parseInt(rgbMatch[2], 10),
      Number.parseInt(rgbMatch[3], 10),
    ];
  }

  throw new Error(`Unsupported color format: ${color}`);
}

export function srgbChannelToLinear(channel8Bit: number): number {
  const s = channel8Bit / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function relativeLuminance(color: string | [number, number, number]): number {
  const [r, g, b] = Array.isArray(color) ? color : parseColorToRgb(color);
  const R = srgbChannelToLinear(r);
  const G = srgbChannelToLinear(g);
  const B = srgbChannelToLinear(b);
  return 0.2126 * R + 0.7152 * G + 0.0722 * B;
}

export function contrastRatio(
  foreground: string | [number, number, number],
  background: string | [number, number, number]
): number {
  const l1 = relativeLuminance(foreground);
  const l2 = relativeLuminance(background);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export function passesWCAG_AA(
  foreground: string,
  background: string,
  mode: 'normalText' | 'largeText' | 'uiComponent' = 'normalText'
): boolean {
  const ratio = contrastRatio(foreground, background);
  const threshold = mode === 'normalText' ? 4.5 : 3.0;
  return ratio >= threshold;
}
