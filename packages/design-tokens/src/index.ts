import { readFileSync } from 'node:fs';
import { create } from 'fontkit';

export { resolveSlideTheme, slideThemeList, slideThemes, uiTokens, wcagContrastRatio } from './themes.js';
export type { SlideHeaderStyle, SlideSurfaceStyle, SlideThemeId, SlideThemeSpec } from './themes.js';
export { typographyRoles } from './typography.js';
export type { TypographyRole, TypographyToken } from './typography.js';

export type FontWeight = 400 | 600 | 700;
type Measure = { width: number; height: number; top: number; bottom: number; left: number; advance: number; missing: boolean };
const weights: FontWeight[] = [400, 600, 700];
const subsets = ['vietnamese', 'latin-ext', 'latin'] as const;
const unicode = JSON.parse(readFileSync(new URL(import.meta.resolve('@fontsource/inter/unicode.json')), 'utf8')) as Record<string, string>;
const faces = weights.flatMap((weight) => subsets.map((subset) => {
  const path = import.meta.resolve(`@fontsource/inter/files/inter-${subset}-${weight}-normal.woff2`);
  const bytes = readFileSync(new URL(path));
  const font = create(bytes);
  if (!('layout' in font)) throw new Error('Expected an Inter font face.');
  return { weight, subset, bytes, font };
}));
const segmenter = new Intl.Segmenter('vi', { granularity: 'grapheme' });

export function wrapMeasuredText(value: string, width: number, size: number, weight: FontWeight): string[] {
  const fits = (text: string) => measureText(text, size, weight).width <= width;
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

export function measureText(value: string, size: number, weight: FontWeight = 400): Measure {
  const available = faces.filter((face) => face.weight === weight);
  const runs: Array<{ text: string; face: (typeof available)[number] | undefined }> = [];
  for (const { segment } of segmenter.segment(value.normalize('NFC'))) {
    const points = [...segment];
    const face = available.find(({ font }) => points.every((char) => font.hasGlyphForCodePoint(char.codePointAt(0)!)));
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

const styles = faces.map(({ weight, subset, bytes }) =>
  `@font-face{font-family:SlideForge Inter;src:url(data:font/woff2;base64,${bytes.toString('base64')}) format('woff2');font-weight:${weight};font-style:normal;unicode-range:${unicode[subset]}}`);

export function embeddedTypography(weights: ReadonlySet<number>) {
  return styles.filter((_, index) => weights.has(faces[index]!.weight)).join('');
}
