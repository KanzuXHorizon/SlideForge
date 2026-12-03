import { chartSeriesColor, mixHex, wcagContrastRatio, type SlideThemeId, type SlideThemeSpec } from './themes.js';

export type ColorGenre =
  | 'executive-finance'
  | 'scientific-academic'
  | 'editorial-story'
  | 'technical-architecture'
  | 'keynote-launch'
  | 'classroom-workshop';

export type ColorStrategy =
  | 'tonal-ramp'
  | 'semantic-split'
  | 'monochrome-accent'
  | 'editorial-warm';

export type DensityPreset = 'airy' | 'balanced' | 'analytical';

export type GenreArtDirection = {
  genre: ColorGenre;
  themeId: SlideThemeId;
  colorStrategy: ColorStrategy;
  density: DensityPreset;
  accentBudget: 1 | 2;
};

function ensureWhiteTextContrast(candidate: string, darkAnchor: string): string {
  if (wcagContrastRatio(candidate, '#FFFFFF') >= 5.2) return candidate;
  for (let step = 1; step <= 12; step++) {
    const adjusted = mixHex(candidate, darkAnchor, 1 - step * 0.08);
    if (wcagContrastRatio(adjusted, '#FFFFFF') >= 5.2) return adjusted;
  }
  return wcagContrastRatio(darkAnchor, '#FFFFFF') >= 5.2 ? darkAnchor : '#0F172A';
}

/**
 * Derive a cohesive tonal progression anchored to the active theme rather than
 * cycling unrelated bright series hues across sequential steps or process ribbons.
 * Every step preserves high contrast for crisp white foreground labels without mid-ramp polarity flips.
 */
export function deriveTonalRamp(theme: SlideThemeSpec, count: number): string[] {
  const total = Math.max(1, count);
  if (theme.isDark) {
    const darkAnchor = wcagContrastRatio(theme.surface, '#FFFFFF') >= 5.2 ? theme.surface : '#0F172A';
    const start = ensureWhiteTextContrast(mixHex(theme.coverAccent, darkAnchor, 0.22), darkAnchor);
    const end = ensureWhiteTextContrast(mixHex(theme.coverAccent, darkAnchor, 0.54), darkAnchor);
    return Array.from({ length: total }, (_, idx) => {
      const ratio = total === 1 ? 1 : idx / (total - 1);
      return ensureWhiteTextContrast(mixHex(end, start, ratio), darkAnchor);
    });
  }
  const darkAnchor = wcagContrastRatio(theme.ink, '#FFFFFF') >= 5.2 ? theme.ink : '#0F172A';
  const start = ensureWhiteTextContrast(mixHex(darkAnchor, theme.accentAccessible, 0.72), darkAnchor);
  const end = ensureWhiteTextContrast(theme.accentAccessible, darkAnchor);
  return Array.from({ length: total }, (_, idx) => {
    const ratio = total === 1 ? 1 : idx / (total - 1);
    return ensureWhiteTextContrast(mixHex(end, start, ratio), darkAnchor);
  });
}

/**
 * Separate primary focus series from subordinated context series using
 * perceptual luminance and saturation restraint rather than equal-weight bright hues.
 */
export function seriesRoleColor(
  theme: SlideThemeSpec,
  index: number,
  focusSeriesIndex?: number,
): string {
  const base = chartSeriesColor(theme, index);
  if (focusSeriesIndex === undefined) return base;
  if (index === focusSeriesIndex) {
    return wcagContrastRatio(base, theme.background) >= 4.5 ? base : theme.accentAccessible;
  }
  const mutedMix = mixHex(base, theme.muted, 0.42);
  const softened = mixHex(mutedMix, theme.background, theme.isDark ? 0.85 : 0.78);
  return wcagContrastRatio(softened, theme.background) >= 3.0 ? softened : theme.muted;
}

const GENRE_DIRECTION_MAP: Record<ColorGenre, GenreArtDirection> = {
  'executive-finance': {
    genre: 'executive-finance',
    themeId: 'academic-professional',
    colorStrategy: 'semantic-split',
    density: 'analytical',
    accentBudget: 1,
  },
  'scientific-academic': {
    genre: 'scientific-academic',
    themeId: 'scientific-research',
    colorStrategy: 'monochrome-accent',
    density: 'analytical',
    accentBudget: 1,
  },
  'editorial-story': {
    genre: 'editorial-story',
    themeId: 'editorial-premium',
    colorStrategy: 'editorial-warm',
    density: 'airy',
    accentBudget: 1,
  },
  'technical-architecture': {
    genre: 'technical-architecture',
    themeId: 'modern-technology',
    colorStrategy: 'semantic-split',
    density: 'balanced',
    accentBudget: 2,
  },
  'keynote-launch': {
    genre: 'keynote-launch',
    themeId: 'dark-professional',
    colorStrategy: 'tonal-ramp',
    density: 'airy',
    accentBudget: 1,
  },
  'classroom-workshop': {
    genre: 'classroom-workshop',
    themeId: 'minimal-swiss',
    colorStrategy: 'monochrome-accent',
    density: 'balanced',
    accentBudget: 1,
  },
};

export function artDirectionForGenre(genre: ColorGenre): GenreArtDirection {
  return GENRE_DIRECTION_MAP[genre];
}
