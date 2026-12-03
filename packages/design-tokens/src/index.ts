import { readFileSync } from 'node:fs';
import { create, type Font } from 'fontkit';

export { chartSeriesColor, chartSeriesDash, mixHex, resolveSlideTheme, slideThemeList, slideThemes, softTint, uiTokens, wcagContrastRatio } from './themes.js';
export type { SlideHeaderStyle, SlideSurfaceStyle, SlideThemeId, SlideThemeSpec } from './themes.js';
export { artDirectionForGenre, deriveTonalRamp, seriesRoleColor } from './color-intelligence.js';
export type { ColorGenre, ColorStrategy, DensityPreset, GenreArtDirection } from './color-intelligence.js';
export { typographyRoles } from './typography.js';
export type { TypographyRole, TypographyToken } from './typography.js';

export type FontWeight = 400 | 600 | 700;
export type FontFamily = 'sans' | 'serif' | 'mono';

type Measure = { width: number; height: number; top: number; bottom: number; left: number; advance: number; missing: boolean };
const weights: FontWeight[] = [400, 600, 700];
const subsets = ['vietnamese', 'latin-ext', 'latin'] as const;

const FONT_CONFIG: Record<FontFamily, { pkg: string; filePrefix: string; cssName: string; stack: string }> = {
  sans: {
    pkg: '@fontsource/inter',
    filePrefix: 'inter',
    cssName: 'SlideForge Inter',
    stack: 'SlideForge Inter, Arial, sans-serif',
  },
  serif: {
    pkg: '@fontsource/lora',
    filePrefix: 'lora',
    cssName: 'SlideForge Lora',
    stack: 'SlideForge Lora, Georgia, serif',
  },
  mono: {
    pkg: '@fontsource/jetbrains-mono',
    filePrefix: 'jetbrains-mono',
    cssName: 'SlideForge Mono',
    stack: 'SlideForge Mono, Consolas, monospace',
  },
};

type FontFaceEntry = {
  family: FontFamily;
  weight: FontWeight;
  subset: (typeof subsets)[number];
  font: Font;
  styleRule: string;
};

const familyCache = new Map<FontFamily, FontFaceEntry[]>();

function loadFamilyFaces(family: FontFamily): FontFaceEntry[] {
  const cached = familyCache.get(family);
  if (cached) return cached;
  const cfg = FONT_CONFIG[family];
  const unicode = JSON.parse(readFileSync(new URL(import.meta.resolve(`${cfg.pkg}/unicode.json`)), 'utf8')) as Record<string, string>;
  const loaded = weights.flatMap((weight) => subsets.map((subset) => {
    const path = import.meta.resolve(`${cfg.pkg}/files/${cfg.filePrefix}-${subset}-${weight}-normal.woff2`);
    const bytes = readFileSync(new URL(path));
    const font = create(bytes);
    if (!('layout' in font)) throw new Error(`Expected a valid font face for ${cfg.pkg}.`);
    const styleRule = `@font-face{font-family:'${cfg.cssName}';src:url(data:font/woff2;base64,${bytes.toString('base64')}) format('woff2');font-weight:${weight};font-style:normal;unicode-range:${unicode[subset]}}`;
    return { family, weight, subset, font, styleRule };
  }));
  familyCache.set(family, loaded);
  return loaded;
}

// Eagerly warm sans faces so startup behavior matches baseline.
loadFamilyFaces('sans');

const segmenter = new Intl.Segmenter('vi', { granularity: 'grapheme' });

export function fontStackCss(family: FontFamily = 'sans'): string {
  return FONT_CONFIG[family].stack;
}

export function wrapMeasuredText(
  value: string,
  width: number,
  size: number,
  weight: FontWeight,
  family: FontFamily = 'sans',
): string[] {
  const fits = (text: string) => measureText(text, size, weight, family).width <= width;
  return value.normalize('NFC').split(/\r\n?|\n/u).flatMap((paragraph) => {
    const lines: string[] = [];
    let line = '';
    for (const word of paragraph.trim().split(/\s+/u)) {
      if (line && fits(line + ' ' + word)) {
        line += ' ' + word;
        continue;
      }
      if (line) lines.push(line);
      if (fits(word)) {
        line = word;
        continue;
      }
      line = '';
      for (const { segment } of segmenter.segment(word)) {
        if (line && !fits(line + segment)) {
          lines.push(line);
          line = '';
        }
        line += segment;
      }
    }
    return [...lines, line];
  });
}

export function measureText(
  value: string,
  size: number,
  weight: FontWeight = 400,
  family: FontFamily = 'sans',
): Measure {
  const available = loadFamilyFaces(family).filter((face) => face.weight === weight);
  const fallback = family === 'sans' ? [] : loadFamilyFaces('sans').filter((face) => face.weight === weight);
  const runs: Array<{ text: string; face: FontFaceEntry | undefined }> = [];
  for (const { segment } of segmenter.segment(value.normalize('NFC'))) {
    const points = [...segment];
    const face =
      available.find(({ font }) => points.every((char) => font.hasGlyphForCodePoint(char.codePointAt(0)!))) ??
      fallback.find(({ font }) => points.every((char) => font.hasGlyphForCodePoint(char.codePointAt(0)!)));
    const latest = runs.at(-1);
    if (latest && latest.face === face) latest.text += segment;
    else runs.push({ text: segment, face });
  }
  let cursor = 0;
  let left = 0;
  let right = 0;
  let top = 0;
  let bottom = 0;
  let missing = false;
  for (const { text, face } of runs) {
    if (!face) {
      missing = true;
      cursor += size * 1.3 * [...segmenter.segment(text)].length;
      top = Math.min(top, -size);
      bottom = Math.max(bottom, size * 0.25);
      continue;
    }
    const { font } = face;
    const factor = size / font.unitsPerEm;
    const shaped = font.layout(text);
    if (Number.isFinite(shaped.bbox.minX)) {
      left = Math.min(left, cursor + shaped.bbox.minX * factor);
      right = Math.max(right, cursor + shaped.bbox.maxX * factor);
      top = Math.min(top, -shaped.bbox.maxY * factor);
      bottom = Math.max(bottom, -shaped.bbox.minY * factor);
    }
    cursor += shaped.advanceWidth * factor;
  }
  return { width: Math.max(right, cursor) - left, height: bottom - top, top, bottom, left, advance: cursor, missing };
}

export function embeddedTypography(
  weightsNeeded: ReadonlySet<number>,
  familiesNeeded: ReadonlySet<FontFamily> = new Set(['sans']),
): string {
  const rules: string[] = [];
  for (const family of familiesNeeded) {
    for (const face of loadFamilyFaces(family)) {
      if (weightsNeeded.has(face.weight)) rules.push(face.styleRule);
    }
  }
  return rules.join('');
}
