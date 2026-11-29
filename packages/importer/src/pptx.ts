import { createHash } from 'node:crypto';
import { posix } from 'node:path';
import { prepareImage, ImageError } from '@slideforge/assets';
import { deckSchema } from '@slideforge/contracts';
import type { AssetBlob, Deck, EditableShape, Slide } from '@slideforge/contracts';
import { ArchiveError, readArchive } from './archive.js';
import { child, children, descend, parseOfficeXml } from './office-xml.js';
import type { Xml } from './office-xml.js';

type Package = Map<string, Buffer>;
const main = 'ppt/presentation.xml';
const short = (value: string, length: number) => value.trim().slice(0, length).replace(/[\uD800-\uDBFF]$/u, '');
const identity = (seed: string, label: string) => {
  const hex = createHash('sha256').update(seed + ':pptx:' + label).digest('hex');
  return [hex.slice(0, 8), hex.slice(8, 12), '5' + hex.slice(13, 16), '8' + hex.slice(17, 20), hex.slice(20, 32)].join('-');
};
const relationshipId = (node: Xml, key: string) => Object.entries(node.attrs).find(([name]) => name.endsWith(':' + key))?.[1];

function related(files: Package, part: string) {
  const dir = posix.dirname(part);
  const relPath = posix.join(dir, '_rels', posix.basename(part) + '.rels');
  const bytes = files.get(relPath);
  const result = new Map<string, { path: string; role: string }>();
  if (!bytes) return result;
  for (const rel of children(parseOfficeXml(bytes), 'Relationship')) {
    const { Id, Target, TargetMode, Type } = rel.attrs;
    if (!Id || !Target || !Type || TargetMode === 'External' || /[\\?#:\x20]/u.test(Target)) continue;
    const path = Target.startsWith('/') ? posix.normalize(Target).slice(1) : posix.join(dir, Target);
    if (path.startsWith('ppt/') && files.has(path)) result.set(Id, { path, role: Type.split('/').at(-1)! });
  }
  return result;
}

function paragraphs(node: Xml | undefined) {
  return descend(node, 'p').map((paragraph) => descend(paragraph, 't').map(({ text }) => text).join('')).filter(Boolean);
}

function importShape(node: Xml, id: string, scale: { x: number; y: number }): EditableShape | undefined {
  const properties = child(node, 'spPr');
  const type = child(properties, 'prstGeom')?.attrs.prst;
  const shape = type === 'rect' ? 'rectangle' : type === 'roundRect' ? 'rounded' : type === 'ellipse' ? 'ellipse' : undefined;
  const transform = child(properties, 'xfrm');
  if (!shape || !transform || transform.attrs.rot || transform.attrs.flipH || transform.attrs.flipV) return;
  const off = child(transform, 'off')?.attrs;
  const ext = child(transform, 'ext')?.attrs;
  if (!off || !ext) return;
  const geometry = { x: Number(off.x) * scale.x, y: Number(off.y) * scale.y, width: Number(ext.cx) * scale.x, height: Number(ext.cy) * scale.y };
  if (!Object.values(geometry).every(Number.isFinite) || geometry.x < -1920 || geometry.x > 3840 ||
      geometry.y < -1080 || geometry.y > 2160 || geometry.width <= 0 || geometry.width > 3840 ||
      geometry.height <= 0 || geometry.height > 2160) return;
  const raw = child(child(properties, 'solidFill'), 'srgbClr')?.attrs.val;
  const fill = raw && /^[a-f0-9]{6}$/iu.test(raw) ? '#' + raw : '#a8b9cb';
  return { id, shape, geometry, fill };
}

function cachedValues(source: Xml | undefined) {
  return descend(source, 'pt').slice(0, 2000).map((point) => child(point, 'v')?.text ?? '');
}

function readChart(root: Xml) {
  const chart = descend(root, 'plotArea')[0];
  const series = descend(chart, 'ser').slice(0, 32);
  const categories = cachedValues(child(series[0], 'cat')).map((value) => short(value, 200));
  const data = series.map((entry) => ({
    name: short(descend(child(entry, 'tx'), 'v')[0]?.text ?? '', 200),
    values: cachedValues(child(entry, 'val')).map((text) => text.trim() && Number.isFinite(Number(text)) ? Number(text) : null),
  })).filter(({ values }) => values.length);
  return { categories, series: data };
}

export async function readPptxDeck(bytes: Buffer) {
  const { files } = await readArchive(bytes, (name) => name === '[Content_Types].xml' || name === 'docProps/core.xml' ||
    /^ppt\/(?:[A-Za-z0-9_/.-]+\.xml(?:\.rels)?|media\/[A-Za-z0-9_.-]+)$/iu.test(name), 'office');
  parseOfficeXml(files.get('[Content_Types].xml'));
  const presentation = parseOfficeXml(files.get(main));
  if (presentation.tag !== 'presentation') throw new ArchiveError('ZIP_INVALID', 'Expected a PowerPoint presentation.');
  const references = related(files, main);
  const ordered = children(child(presentation, 'sldIdLst'), 'sldId').map((entry) => references.get(relationshipId(entry, 'id') ?? ''));
  if (!ordered.length || ordered.length > 200 || ordered.some((item) => item?.role !== 'slide')) {
    throw new ArchiveError('ZIP_INVALID', 'Presentation slide relationships are incomplete.');
  }
  const size = child(presentation, 'sldSz');
  const cx = Number(size?.attrs.cx);
  const cy = Number(size?.attrs.cy);
  if (!Number.isFinite(cx) || !Number.isFinite(cy) || cx <= 0 || cy <= 0) throw new ArchiveError('ZIP_INVALID', 'Missing slide dimensions.');
  const scale = { x: 1920 / cx, y: 1080 / cy };
  const seed = createHash('sha256').update(bytes).digest('hex');
  const assets = new Map<string, AssetBlob>();
  let skipped = 0;
  const slides: Slide[] = ordered.map((relationship, number) => {
    const path = relationship!.path;
    const root = parseOfficeXml(files.get(path));
    const tree = child(child(root, 'cSld'), 'spTree');
    if (!tree || root.tag !== 'sld') throw new ArchiveError('ZIP_INVALID', 'Slide shape tree is absent.');
    const rels = related(files, path);
    const text = children(tree, 'sp').flatMap((node) => paragraphs(child(node, 'txBody')));
    const shapes: EditableShape[] = [];
    const images: string[] = [];
    const charts: NonNullable<Slide['reference']>['charts'] = [];
    for (const [index, element] of tree.children.entries()) {
      if (element.tag === 'sp') {
        const shape = importShape(element, identity(seed, `shape:${number}:${index}`), scale);
        if (!paragraphs(child(element, 'txBody')).length) {
          if (shape && shapes.length < 100) shapes.push(shape);
          else skipped++;
        }
      } else if (element.tag === 'pic') {
        const image = descend(element, 'blip')[0];
        const target = image && rels.get(relationshipId(image, 'embed') ?? '');
        if (target?.role === 'image') {
          try {
            const asset = prepareImage(files.get(target.path)!, 'user-local');
            assets.set(asset.descriptor.sha256, asset);
            images.push(asset.descriptor.sha256);
          } catch (error) {
            if (!(error instanceof ImageError)) throw error;
            skipped++;
          }
        } else skipped++;
      } else if (element.tag === 'graphicFrame') {
        const chart = descend(element, 'chart')[0];
        const target = chart && rels.get(relationshipId(chart, 'id') ?? '');
        if (target?.role === 'chart' && charts.length < 32) charts.push(readChart(parseOfficeXml(files.get(target.path))));
        else skipped++;
      } else if (!['nvGrpSpPr', 'grpSpPr'].includes(element.tag)) skipped++;
    }
    const rows: Slide['rows'] = [];
    const chart = charts[0];
    chart?.series[0]?.values.slice(0, 6).forEach((value, index) => {
      if (value !== null && Math.abs(value) <= 1e9) rows.push({ value, label: short(chart.categories[index] ?? '', 24) || String(index + 1) });
    });
    const notes = [...rels.values()].find(({ role }) => role === 'notesSlide');
    const noteText = notes ? descend(parseOfficeXml(files.get(notes.path)), 'sp')
      .filter((item) => descend(item, 'ph').some(({ attrs }) => attrs.type === 'body'))
      .flatMap(paragraphs).join('\n') : '';
    return {
      id: identity(seed, 'slide:' + path), title: short(text[0] ?? '', 100), body: short(text.slice(1).join(' '), rows.length ? 110 : 320),
      rows, shapes, notes: short(noteText, 65_000),
      reference: { template: 'pptx', items: text.slice(0, 150).map((line) => short(line, 16_000)), charts, images: [...new Set(images)].slice(0, 100) },
    };
  });
  const title = files.has('docProps/core.xml') ? child(parseOfficeXml(files.get('docProps/core.xml')), 'title')?.text : '';
  const deck = deckSchema.safeParse({
    version: 1, id: identity(seed, 'deck'), revision: 1, title: short(title ?? '', 100) || 'Imported PowerPoint',
    slides, assets: [...assets.values()].map(({ descriptor }) => descriptor),
  } satisfies Deck);
  if (!deck.success) throw new ArchiveError('ZIP_INVALID', 'PowerPoint content exceeds the supported model.');
  return {
    deck: deck.data, assets: [...assets.values()],
    report: {
      slides: slides.length, shapes: slides.reduce((sum, slide) => sum + (slide.shapes?.length ?? 0), 0), assets: assets.size,
      charts: slides.reduce((sum, slide) => sum + (slide.reference?.charts.length ?? 0), 0), skipped,
      limitations: ['TEXT_REFLOW', 'IMAGE_PLACEMENT', 'ADVANCED_OFFICE_GEOMETRY', 'TABLES_AND_TIMING_UNSUPPORTED'],
    },
  };
}
