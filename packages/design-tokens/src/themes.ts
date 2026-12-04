import type { FontFamily } from './index.js';

export type SlideThemeId =
  | 'academic-professional'
  | 'editorial-premium'
  | 'modern-technology'
  | 'scientific-research'
  | 'minimal-swiss'
  | 'dark-professional';

export type SlideHeaderStyle =
  | 'accent-bar'
  | 'editorial-rule'
  | 'clean-pill'
  | 'scientific-rule'
  | 'swiss-index'
  | 'dark-accent';

export type SlideSurfaceStyle = 'bordered' | 'open' | 'elevated' | 'swiss-sharp';

export type SlideThemeSpec = {
  id: SlideThemeId;
  name: string;
  description: string;
  isDark: boolean;
  displayFont: FontFamily;
  bodyFont: FontFamily;
  monoFont: FontFamily;
  plotStyle: 'open' | 'framed';
  background: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  grid: string;
  ink: string;
  muted: string;
  accent: string;
  accentAccessible: string;
  accentSoft: string;
  onAccent: string;
  positive: string;
  negative: string;
  warning: string;
  info: string;
  coverBg: string;
  coverInk: string;
  coverMuted: string;
  coverAccent: string;
  headerStyle: SlideHeaderStyle;
  surfaceStyle: SlideSurfaceStyle;
  radius: number;
  series: readonly [string, string, string, string, string, string];
  sequentialPalette: readonly [string, string, string, string, string];
  divergingPalette: readonly [string, string, string, string, string];
};

export const uiTokens = {
  light: {
    background: '#F7F8FA',
    surface: '#FFFFFF',
    ink: '#142536',
    muted: '#526273',
    border: '#D7DEE6',
    accent: '#155B98',
    accentInk: '#FFFFFF',
    danger: '#B42318',
    success: '#166534',
    focus: '#155B98',
  },
  dark: {
    background: '#101722',
    surface: '#182333',
    ink: '#F2F5FA',
    muted: '#B6C3D2',
    border: '#435268',
    accent: '#87C7FF',
    accentInk: '#102030',
    danger: '#FF9B96',
    success: '#91D5A2',
    focus: '#87C7FF',
  },
} as const;

export const slideThemes: Record<SlideThemeId, SlideThemeSpec> = {
  'academic-professional': {
    id: 'academic-professional',
    name: 'Academic Professional',
    description: 'Scholarly serif headings on warm paper with structured navy ink and terracotta accent.',
    isDark: false,
    displayFont: 'serif',
    bodyFont: 'sans',
    monoFont: 'mono',
    plotStyle: 'open',
    background: '#F8F9FA',
    surface: '#EEF2F6',
    surfaceAlt: '#E2E8F0',
    border: '#CBD5E1',
    grid: '#CBD5E1',
    ink: '#0B2545',
    muted: '#475569',
    accent: '#A83C08',
    accentAccessible: '#A83C08',
    accentSoft: '#F5E3D7',
    onAccent: '#FFFFFF',
    positive: '#166534',
    negative: '#A83C08',
    warning: '#92400E',
    info: '#155B98',
    coverBg: '#192C48',
    coverInk: '#FFFFFF',
    coverMuted: '#D9E4F1',
    coverAccent: '#F29F67',
    headerStyle: 'accent-bar',
    surfaceStyle: 'bordered',
    radius: 12,
    series: ['#A83C08', '#155B98', '#0F766E', '#4F467A', '#166534', '#9F1239'],
    sequentialPalette: ['#E2E8F0', '#93C5FD', '#3B82F6', '#155B98', '#0B2545'],
    divergingPalette: ['#A83C08', '#F29F67', '#E2E8F0', '#60A5FA', '#155B98'],
  },
  'editorial-premium': {
    id: 'editorial-premium',
    name: 'Editorial Premium',
    description: 'Warm ivory editorial spread with expressive serif display, hairline rules, and open unboxed plots.',
    isDark: false,
    displayFont: 'serif',
    bodyFont: 'sans',
    monoFont: 'mono',
    plotStyle: 'open',
    background: '#FAF7F2',
    surface: '#F2ECE1',
    surfaceAlt: '#E8DFD0',
    border: '#D6CFC2',
    grid: '#DCD5C9',
    ink: '#1C1917',
    muted: '#57534E',
    accent: '#9A3412',
    accentAccessible: '#9A3412',
    accentSoft: '#F5E1D4',
    onAccent: '#FFFFFF',
    positive: '#3F6212',
    negative: '#9A3412',
    warning: '#854D0E',
    info: '#1E3A5F',
    coverBg: '#292524',
    coverInk: '#FAF7F2',
    coverMuted: '#D6D3D1',
    coverAccent: '#F59E0B',
    headerStyle: 'editorial-rule',
    surfaceStyle: 'open',
    radius: 6,
    series: ['#9A3412', '#1E3A5F', '#3F6212', '#7C2D12', '#475569', '#831843'],
    sequentialPalette: ['#E8DFD0', '#FDBA74', '#EA580C', '#9A3412', '#431407'],
    divergingPalette: ['#9A3412', '#FDBA74', '#E8DFD0', '#93C5FD', '#1E3A5F'],
  },
  'modern-technology': {
    id: 'modern-technology',
    name: 'Modern Technology',
    description: 'Crisp high-contrast slate surfaces with cobalt pill headers, soft rounded geometry, and technical mono accents.',
    isDark: false,
    displayFont: 'sans',
    bodyFont: 'sans',
    monoFont: 'mono',
    plotStyle: 'framed',
    background: '#F8FAFC',
    surface: '#EFF6FF',
    surfaceAlt: '#DBEAFE',
    border: '#BFDBFE',
    grid: '#CBD5E1',
    ink: '#0F172A',
    muted: '#475569',
    accent: '#1D4ED8',
    accentAccessible: '#1D4ED8',
    accentSoft: '#DBEAFE',
    onAccent: '#FFFFFF',
    positive: '#0F766E',
    negative: '#BE123C',
    warning: '#92400E',
    info: '#0369A1',
    coverBg: '#0F172A',
    coverInk: '#F8FAFC',
    coverMuted: '#CBD5E1',
    coverAccent: '#38BDF8',
    headerStyle: 'clean-pill',
    surfaceStyle: 'elevated',
    radius: 16,
    series: ['#1D4ED8', '#0369A1', '#0F766E', '#6D28D9', '#B45309', '#BE123C'],
    sequentialPalette: ['#DBEAFE', '#93C5FD', '#3B82F6', '#1D4ED8', '#1E3A8A'],
    divergingPalette: ['#BE123C', '#FDA4AF', '#E2E8F0', '#7DD3FC', '#1D4ED8'],
  },
  'scientific-research': {
    id: 'scientific-research',
    name: 'Scientific Research',
    description: 'Clinical white open canvas with teal rules and publication-grade tabular data density.',
    isDark: false,
    displayFont: 'sans',
    bodyFont: 'sans',
    monoFont: 'mono',
    plotStyle: 'open',
    background: '#FFFFFF',
    surface: '#F1F5F9',
    surfaceAlt: '#E2E8F0',
    border: '#CBD5E1',
    grid: '#CBD5E1',
    ink: '#0F172A',
    muted: '#475569',
    accent: '#0F766E',
    accentAccessible: '#0F766E',
    accentSoft: '#CCFBF1',
    onAccent: '#FFFFFF',
    positive: '#0F766E',
    negative: '#BE123C',
    warning: '#92400E',
    info: '#1D4ED8',
    coverBg: '#134E4A',
    coverInk: '#FFFFFF',
    coverMuted: '#CCFBF1',
    coverAccent: '#5EEAD4',
    headerStyle: 'scientific-rule',
    surfaceStyle: 'open',
    radius: 4,
    series: ['#0F766E', '#1D4ED8', '#B45309', '#6D28D9', '#334155', '#BE123C'],
    sequentialPalette: ['#CCFBF1', '#5EEAD4', '#14B8A6', '#0F766E', '#134E4A'],
    divergingPalette: ['#BE123C', '#FDA4AF', '#F1F5F9', '#5EEAD4', '#0F766E'],
  },
  'minimal-swiss': {
    id: 'minimal-swiss',
    name: 'Minimal Swiss',
    description: 'Zero-radius modernist grid with crisp editorial surfaces, Swiss index rules, and vermilion accent.',
    isDark: false,
    displayFont: 'sans',
    bodyFont: 'sans',
    monoFont: 'mono',
    plotStyle: 'open',
    background: '#F7F6F3',
    surface: '#FFFFFF',
    surfaceAlt: '#EFECE6',
    border: '#D6D2C9',
    grid: '#D6D2C9',
    ink: '#111111',
    muted: '#4A4640',
    accent: '#B91C1C',
    accentAccessible: '#B91C1C',
    accentSoft: '#FDE8E8',
    onAccent: '#FFFFFF',
    positive: '#166534',
    negative: '#B91C1C',
    warning: '#92400E',
    info: '#1D4ED8',
    coverBg: '#0A0A0A',
    coverInk: '#F7F6F3',
    coverMuted: '#D6D2C9',
    coverAccent: '#EF4444',
    headerStyle: 'swiss-index',
    surfaceStyle: 'swiss-sharp',
    radius: 0,
    series: ['#B91C1C', '#171717', '#1D4ED8', '#525252', '#0F766E', '#A16207'],
    sequentialPalette: ['#EFECE6', '#A8A29E', '#57534E', '#292524', '#0A0A0A'],
    divergingPalette: ['#B91C1C', '#FCA5A5', '#EFECE6', '#93C5FD', '#1D4ED8'],
  },
  'dark-professional': {
    id: 'dark-professional',
    name: 'Dark Professional',
    description: 'Obsidian projection stage with luminous amber/cyan data series for projection halls.',
    isDark: true,
    displayFont: 'sans',
    bodyFont: 'sans',
    monoFont: 'mono',
    plotStyle: 'framed',
    background: '#0B1220',
    surface: '#141F33',
    surfaceAlt: '#1E293B',
    border: '#334155',
    grid: '#334155',
    ink: '#F1F5F9',
    muted: '#94A3B8',
    accent: '#F59E0B',
    accentAccessible: '#F59E0B',
    accentSoft: '#451A03',
    onAccent: '#0B1220',
    positive: '#34D399',
    negative: '#FB7185',
    warning: '#FBBF24',
    info: '#60A5FA',
    coverBg: '#060B14',
    coverInk: '#F8FAFC',
    coverMuted: '#CBD5E1',
    coverAccent: '#38BDF8',
    headerStyle: 'dark-accent',
    surfaceStyle: 'elevated',
    radius: 14,
    series: ['#38BDF8', '#F59E0B', '#34D399', '#A78BFA', '#FB7185', '#FBBF24'],
    sequentialPalette: ['#1E293B', '#0284C7', '#0EA5E9', '#38BDF8', '#BAE6FD'],
    divergingPalette: ['#FB7185', '#FDA4AF', '#334155', '#38BDF8', '#7DD3FC'],
  },
};

export const slideThemeList: ReadonlyArray<SlideThemeSpec> = Object.values(slideThemes);

const legacyThemeAlias: Record<string, SlideThemeId> = {
  'academic-paper': 'academic-professional',
  'seminar-navy': 'editorial-premium',
  'clean-slate': 'scientific-research',
};

function parseHex(hex: string): [number, number, number] | undefined {
  const clean = hex.trim().replace(/^#/u, '');
  if (!/^[0-9a-f]{6}$/iu.test(clean)) return undefined;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

export function mixHex(foregroundHex: string, backgroundHex: string, ratio: number): string {
  const fg = parseHex(foregroundHex);
  const bg = parseHex(backgroundHex);
  if (!fg || !bg) return backgroundHex;
  const t = Math.max(0, Math.min(1, ratio));
  const blend = (a: number, b: number) => Math.round(b + (a - b) * t).toString(16).padStart(2, '0').toUpperCase();
  return `#${blend(fg[0], bg[0])}${blend(fg[1], bg[1])}${blend(fg[2], bg[2])}`;
}

export function softTint(accentHex: string, backgroundHex: string, isDark: boolean): string {
  return mixHex(accentHex, backgroundHex, isDark ? 0.24 : 0.14);
}

const extendedSeriesLight = ['#594514', '#AC236D', '#30486A', '#5F348C', '#54621E', '#006377'] as const;
const extendedSeriesDark = ['#C4E56B', '#F0ABFC', '#FDBA9A', '#91AAFF', '#7DDEDB', '#E2E8F0'] as const;

export function chartSeriesColor(theme: SlideThemeSpec, index: number): string {
  const extended = theme.isDark ? extendedSeriesDark : extendedSeriesLight;
  const offset = index % (theme.series.length + extended.length);
  return theme.series[offset] ?? extended[offset - theme.series.length]!;
}

const denseSeriesDashes = [
  undefined, [22, 7], [9, 6], [2, 8], [17, 5, 3, 5], [22, 6, 3, 6, 3, 6],
  [15, 13], [7, 13], [25, 4, 8, 4], [2, 5, 2, 11], [12, 4, 3, 4, 3, 10], [4, 5, 16, 10],
] as const;

export function chartSeriesDash(index: number, seriesCount: number): readonly number[] | undefined {
  return seriesCount > 6 ? denseSeriesDashes[index] : undefined;
}

export function wcagContrastRatio(foregroundHex: string, backgroundHex: string): number {
  const fg = parseHex(foregroundHex);
  const bg = parseHex(backgroundHex);
  if (!fg || !bg) return 21;
  const lum = (rgb: [number, number, number]) => {
    const ch = (v: number) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * ch(rgb[0]) + 0.7152 * ch(rgb[1]) + 0.0722 * ch(rgb[2]);
  };
  const l1 = lum(fg);
  const l2 = lum(bg);
  return Number(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)).toFixed(2));
}

function computeAccessibleAccent(accent: string, bg: string, surface: string, ink: string): string {
  if (wcagContrastRatio(accent, bg) >= 4.5 && wcagContrastRatio(accent, surface) >= 4.5) return accent;
  for (let step = 1; step <= 20; step++) {
    const candidate = mixHex(accent, ink, 1 - step * 0.05);
    if (wcagContrastRatio(candidate, bg) >= 4.5 && wcagContrastRatio(candidate, surface) >= 4.5) return candidate;
  }
  return ink;
}

export function resolveSlideTheme(theme?: { id?: string; accent?: string; background?: string }): SlideThemeSpec {
  const mappedId = theme?.id ? (legacyThemeAlias[theme.id] ?? theme.id) : 'academic-professional';
  const base = (mappedId in slideThemes ? slideThemes[mappedId as SlideThemeId] : slideThemes['academic-professional']);
  if (!theme?.accent && !theme?.background) return base;
  const bg = theme.background ?? base.background;
  const dark = theme.background
    ? wcagContrastRatio('#FFFFFF', bg) > wcagContrastRatio('#000000', bg)
    : base.isDark;
  const palette = dark === base.isDark ? base : slideThemes[dark ? 'dark-professional' : 'academic-professional'];
  const contrastInk = dark ? '#FFFFFF' : '#000000';
  const ink = computeAccessibleAccent(palette.ink, bg, palette.surface, contrastInk);
  const muted = computeAccessibleAccent(palette.muted, bg, palette.surface, contrastInk);
  const rawAccent = theme.accent?.trim();
  const validAccent = rawAccent && parseHex(rawAccent) ? rawAccent.toUpperCase() : undefined;
  const safeAccent = validAccent && wcagContrastRatio(validAccent, bg) >= 1.5 ? validAccent : palette.accent;
  const safeOnAccent = wcagContrastRatio('#FFFFFF', safeAccent) >= 4.5 ? '#FFFFFF' : '#0B1220';
  const accentAccessible = computeAccessibleAccent(safeAccent, bg, palette.surface, contrastInk);
  const accentSoft = softTint(safeAccent, bg, dark);
  const series0 = wcagContrastRatio(safeAccent, bg) >= 3.0 && wcagContrastRatio(safeAccent, palette.surface) >= 3.0 ? safeAccent : accentAccessible;
  return {
    ...palette,
    id: base.id,
    name: base.name,
    description: base.description,
    displayFont: base.displayFont,
    bodyFont: base.bodyFont,
    monoFont: base.monoFont,
    headerStyle: base.headerStyle,
    surfaceStyle: base.surfaceStyle,
    plotStyle: base.plotStyle,
    radius: base.radius,
    coverBg: base.coverBg,
    coverInk: base.coverInk,
    coverMuted: base.coverMuted,
    coverAccent: base.coverAccent,
    background: bg,
    ink,
    muted,
    accent: safeAccent,
    accentAccessible,
    accentSoft,
    onAccent: safeOnAccent,
    series: validAccent
      ? (() => {
          const rest = palette.series.filter((c) => c.toUpperCase() !== series0.toUpperCase());
          return [series0, rest[0]!, rest[1]!, rest[2]!, rest[3]!, rest[4] ?? palette.series[5]!];
        })()
      : palette.series,
  };
}
