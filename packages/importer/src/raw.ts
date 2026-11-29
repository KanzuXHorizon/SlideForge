import { createHash } from 'node:crypto';
import { TextDecoder } from 'node:util';
import { parseFragment } from 'parse5';
import type { DefaultTreeAdapterTypes } from 'parse5';
import { ImageError, prepareImage } from '@slideforge/assets';
import { deckSchema } from '@slideforge/contracts';
import type { AssetBlob, Deck, Slide } from '@slideforge/contracts';
import { ArchiveError, readArchive } from './archive.js';

type Fields = Record<string, unknown>;
type ReferenceContent = NonNullable<Slide['reference']>;
type SourceChart = ReferenceContent['charts'][number];
const knownTemplates = new Set(['title', 'textlist', 'chart_line', 'step_chevrons', 'textBoxGrid', 'textgrid_vertical_icons', 'dashboard']);

function object(value: unknown): Fields {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Fields : {};
}

function array(value: unknown): unknown[] { return Array.isArray(value) ? value : []; }

function boundedText(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  // eslint-disable-next-line no-control-regex -- Match XML 1.0 display-text boundaries.
  return value.replace(/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '\ufffd')
    .trim().slice(0, max).replace(/[\uD800-\uDBFF]$/u, '');
}

function htmlText(value: unknown) {
  if (typeof value !== 'string') return '';
  const fragment = parseFragment(value.slice(0, 65_000));
  const stack: Array<DefaultTreeAdapterTypes.ChildNode | '\n'> = fragment.childNodes.slice().reverse();
  const text: string[] = [];
  while (stack.length) {
    const node = stack.pop();
    if (node === '\n') text.push(node);
    else if (node && 'value' in node) text.push(node.value);
    else if (node && 'tagName' in node && !['script', 'style', 'template', 'iframe', 'object', 'noscript'].includes(node.tagName)) {
      if (['p', 'div', 'br', 'li', 'section'].includes(node.tagName)) stack.push('\n');
      for (let index = node.childNodes.length - 1; index >= 0; index--) stack.push(node.childNodes[index]!);
    }
  }
  return boundedText(text.join('').replace(/[ \t]+/gu, ' ').replace(/\n\s*\n/gu, '\n'), 16_000);
}

function textBlocks(value: unknown) {
  return array(object(value).blocks).slice(0, 64).map((block) => htmlText(object(block).html)).filter(Boolean);
}

function plain(value: unknown) {
  return typeof value === 'string' ? boundedText(value, 16_000) : textBlocks(value).join('\n');
}

function readChart(value: Fields): SourceChart | undefined {
  const series = array(value.series).slice(0, 32).map((item) => {
    const fields = object(item);
    const values = array(fields.data).slice(0, 2000).map((entry) => {
      const y = typeof entry === 'number' ? entry : object(entry).y;
      return typeof y === 'number' && Number.isFinite(y) ? y : null;
    });
    return { name: boundedText(fields.name, 200), values };
  }).filter(({ values }) => values.length > 0);
  if (!series.length) return;
  const categories = array(object(value.xAxis).categories).slice(0, 2000).map((category) => boundedText(category, 200));
  return { categories, series };
}

function stableId(hash: string, source: string) {
  const value = createHash('sha256').update('slideforge-reference:' + hash + ':' + source).digest('hex');
  return [value.slice(0, 8), value.slice(8, 12), '5' + value.slice(13, 16), '8' + value.slice(17, 20), value.slice(20, 32)].join('-');
}

function convertSlide(id: string, input: Fields, assetRefs: Map<string, string>): Slide {
  const template = boundedText(input.template_id, 128);
  const state = object(array(input.states)[0]);
  const primary = object(state.primary);
  const main = textBlocks(primary.text);
  const header = textBlocks(object(state.header).text);
  const items: string[] = [];
  const charts: SourceChart[] = [];
  const images = new Set<string>();
  const assignImage = (value: unknown) => {
    const ref = typeof value === 'string' ? assetRefs.get(value) : undefined;
    if (ref) images.add(ref);
  };
  assignImage(object(primary.image).content_value);
  for (const entry of array(primary.items).slice(0, 100)) {
    const item = object(entry);
    const child = object(item.childElement ?? item);
    assignImage(child.content_value);
    assignImage(object(child.ornament).content_value);
    const blocks = [plain(child.text), plain(child.body), plain(child.value), plain(child.note)].filter(Boolean);
    if (blocks.length) items.push(boundedText(blocks.join('\n'), 16_000));
    const chart = readChart(object(child.chartData));
    if (chart) charts.push(chart);
  }
  const title = header[0] ?? main[0] ?? '';
  const details = [...header.slice(1), ...main.slice(header.length ? 0 : 1), ...items].slice(0, 150);
  const chart = charts[0];
  const rows: Slide['rows'] = [];
  if (chart) {
    chart.series[0]?.values.slice(0, 6).forEach((value, index) => {
      if (value !== null && Math.abs(value) <= 1e9) rows.push({
        label: boundedText(chart.categories[index]?.replace(/\s+/gu, ' '), 24) || String(index + 1), value,
      });
    });
  }
  const notes = typeof input.slide_notes === 'string' && /^\s*<(?:p|div|ul|ol)[\s>]/iu.test(input.slide_notes)
    ? htmlText(input.slide_notes) : boundedText(input.slide_notes, 65_000);
  return {
    id, title: boundedText(title.replace(/\s+/gu, ' '), 100),
    body: boundedText(details.join(' ').replace(/\s+/gu, ' '), rows.length ? 100 : 320),
    rows, notes,
    reference: { template: /^[A-Za-z0-9_-]+$/u.test(template) ? template : 'unknown', items: details, charts: charts.slice(0, 32), images: [...images] },
  };
}

function readDocument(bytes: Buffer): Fields {
  try {
    return object(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)));
  } catch {
    throw new ArchiveError('ZIP_INVALID', 'The reference metadata is not valid UTF-8 JSON.');
  }
}

export async function readRawDeck(input: Buffer) {
  const { entries, files } = await readArchive(input, (path) => path === 'data.json' || path.startsWith('assets/'));
  const data = files.get('data.json');
  if (!data || data.length > 8 * 1024 * 1024) throw new ArchiveError('ZIP_INVALID', 'Missing bounded reference metadata.');
  const document = readDocument(data);
  const presentation = object(document.presentation);
  const sourceSlides = object(document.slides);
  const refs = Object.entries(object(presentation.slideRefs));
  if (refs.length < 1 || refs.length > 200 || refs.length !== Object.keys(sourceSlides).length ||
      refs.some(([key, value]) => key.length > 200 || typeof value !== 'number' || !Number.isInteger(value) ||
        value < 0 || value >= refs.length || !Object.hasOwn(sourceSlides, key)) ||
      new Set(refs.map(([, order]) => order)).size !== refs.length) {
    throw new ArchiveError('ZIP_INVALID', 'Reference slide ordering is missing or inconsistent.');
  }
  const fingerprint = createHash('sha256').update(input).digest('hex');
  const byPath = new Map<string, string>();
  const assets = new Map<string, AssetBlob>();
  for (const [path, bytes] of files) {
    if (!path.startsWith('assets/')) continue;
    try {
      const asset = prepareImage(bytes, 'private-reference');
      byPath.set(path, asset.descriptor.sha256);
      assets.set(asset.descriptor.sha256, asset);
    } catch (error) {
      if (!(error instanceof ImageError)) throw error;
    }
  }
  const refsBySource = new Map<string, string>();
  for (const [source, entry] of Object.entries(object(document.assets))) {
    const members = array(object(entry).files);
    for (const member of members) {
      if (typeof member !== 'string') continue;
      const normalized = member.startsWith('/') ? member.slice(1) : member;
      const asset = byPath.get(normalized) ?? byPath.get('assets/' + normalized);
      if (asset) {
        refsBySource.set(source, asset);
        break;
      }
    }
  }
  const ordered = refs.sort((left, right) => Number(left[1]) - Number(right[1]));
  const slides = ordered.map(([key]) => convertSlide(stableId(fingerprint, 'slide:' + key), object(sourceSlides[key]), refsBySource));
  const palette = Object.fromEntries(Object.entries(object(presentation.theme_colors)).filter(([key, color]) =>
    /^[A-Za-z][A-Za-z0-9_-]{0,63}$/u.test(key) && typeof color === 'string' && /^#(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/iu.test(color)));
  const draft: Deck = {
    version: 1, id: stableId(fingerprint, 'deck'), revision: 1,
    title: boundedText(presentation.name, 100) || 'Imported presentation',
    slides, assets: [...assets.values()].map(({ descriptor }) => descriptor), referenceTheme: {
      palette: palette as Record<string, string>,
      titleFont: boundedText(presentation.theme_fontTitleFontId, 150) || undefined,
      bodyFont: boundedText(presentation.theme_fontBodyFontId, 150) || undefined,
    },
  };
  const result = deckSchema.safeParse(draft);
  if (!result.success) throw new ArchiveError('ZIP_INVALID', 'Reference content exceeds the supported document format.');
  return {
    deck: result.data,
    assets: [...assets.values()],
    report: {
      slides: slides.length,
      withNotes: slides.filter(({ notes }) => notes).length,
      chartSeries: slides.reduce((count, { reference }) => count + (reference?.charts.reduce((sum, chart) => sum + chart.series.length, 0) ?? 0), 0),
      assetCandidates: entries.filter(({ path }) => path.startsWith('assets/')).length,
      assetFilesRecovered: byPath.size,
      slideImageLinks: slides.reduce((count, slide) => count + (slide.reference?.images?.length ?? 0), 0),
      thumbnailCandidates: entries.filter(({ path }) => path.startsWith('thumbnails/')).length,
      unknownTemplates: slides.filter(({ reference }) => !knownTemplates.has(reference?.template ?? '')).length,
      limitations: ['ORIGINAL_GEOMETRY', 'SOURCE_ASSET_MAPPING', 'ADVANCED_CHART_STYLING', 'THUMBNAIL_COMPARISON'],
    },
  };
}
