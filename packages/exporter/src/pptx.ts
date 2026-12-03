import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import JSZip from 'jszip';
import { embedSceneFonts, officeFace } from './office-fonts.js';
import { markBounds, targetBounds } from '@slideforge/scene';
import type { AssetBlob, Deck, LocaleTag, Slide } from '@slideforge/contracts';
import { namedChartData, supportsNamedChartSeries } from '@slideforge/contracts';
import { chartSeriesColor, chartSeriesDash, resolveSlideTheme } from '@slideforge/design-tokens';
import type { Mark, TableGrid } from '@slideforge/scene';
import type { ExportSlide } from './export-types.js';
import { rasterizeSvgs } from './rendered.js';

const PptxGen = createRequire(import.meta.url)('pptxgenjs') as typeof import('pptxgenjs').default;
type Writer = InstanceType<typeof PptxGen>;

const inch = (logical: number) => logical / 144;
const hex = (value: string) => value.replace(/^#/u, '').toUpperCase();

export function waterfallUsesShapes(slide: Slide): boolean {
  return slide.template?.id === 'chart_waterfall' && Boolean(slide.visualData?.waterfall?.length);
}

function namedSeriesExport(slide: Slide) {
  return supportsNamedChartSeries(slide.template?.id) ? namedChartData(slide) : undefined;
}

function trendType(slide: Slide): 'line' | 'area' | undefined {
  if (slide.template?.id === 'chart_line') return 'line';
  if (slide.template?.id === 'chart_area') return 'area';
  return undefined;
}

export function trendChartUsesShapes(slide: Slide) {
  const trend = trendType(slide);
  if (!trend) return false;
  const style = slide.chartStyle;
  if (style?.referenceLine || style?.showEndLabels || style?.focusSeriesIndex != null ||
    slide.visualData?.sourceLabel?.trim() || slide.visualData?.valueUnit) return true;
  const data = namedSeriesExport(slide);
  return trend === 'area' && Boolean(data && (data.series.length !== 1 ||
    data.categories.some((_, row) => data.series[0]?.values[row] == null)));
}

function addTableGrid(page: ReturnType<Writer['addSlide']>, table: TableGrid) {
  const rowH = table.rowHeights?.length
    ? table.rowHeights.map(inch)
    : inch(table.rowHeight);
  const headerFontSize = (table.headerSize ?? 24) / 2;
  const bodyFontSize = (table.bodySize ?? 22) / 2;
  page.addTable(table.rows.map((row, index) => row.map((cell) => ({
    text: cell.text,
    options: {
      align: cell.align, color: hex(cell.color), fill: { color: hex(cell.fill) }, bold: cell.bold,
      fontFace: 'SlideForge Sans',
      fontSize: index === 0 ? headerFontSize : bodyFontSize,
    },
  }))), {
    x: inch(table.x), y: inch(table.y), w: inch(table.width),
    ...(table.colWidths?.length ? { colW: table.colWidths.map(inch) } : {}),
    rowH,
    autoPage: false, valign: 'middle', margin: [3, 7, 3, 7],
    border: { type: 'solid', color: hex(table.border), pt: 0.5 },
  });
}

function shapePaint(mark: {
  fill: string;
  stroke?: string;
  strokeWidth?: number;
  opacity?: number;
  gradient?: { from: string; to: string; fromOpacity?: number; toOpacity?: number };
}) {
  if (mark.gradient) {
    const o1 = mark.gradient.fromOpacity ?? 1;
    const o2 = mark.gradient.toOpacity ?? 1;
    const avgOpacity = Math.max(0, Math.min(1, (o1 + o2) / 2)) * (mark.opacity ?? 1);
    const transparency = Math.round(100 * (1 - avgOpacity));
    return {
      line: mark.stroke ? { color: hex(mark.stroke), width: (mark.strokeWidth ?? 1) / 2, transparency } : { transparency: 100 },
      fill: { color: hex(mark.gradient.from), transparency },
    };
  }
  const transparency = 100 * (1 - (mark.opacity ?? 1));
  return {
    line: mark.stroke ? { color: hex(mark.stroke), width: (mark.strokeWidth ?? 1) / 2, transparency } : { transparency: 100 },
    fill: mark.fill === 'none' ? { type: 'none' as const } : { color: hex(mark.fill), transparency },
  };
}

function isIconVectorMark(mark: Mark): boolean {
  if (mark.kind === 'path') return true;
  if (mark.allowOverlapGroup !== 'icon') return false;
  return mark.kind === 'line' || mark.kind === 'polygon' || ((mark.kind === 'rect' || mark.kind === 'ellipse') && mark.fill === 'none');
}

function escapeXml(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

function vectorMarkSvg(mark: Mark): string {
  const stroke = 'stroke' in mark && mark.stroke ? ` stroke="${escapeXml(mark.stroke)}" stroke-width="${mark.strokeWidth ?? 2}"` : '';
  const dash = 'strokeDasharray' in mark && mark.strokeDasharray ? ` stroke-dasharray="${escapeXml(mark.strokeDasharray)}"` : '';
  const cap = 'strokeLinecap' in mark && mark.strokeLinecap ? ` stroke-linecap="${mark.strokeLinecap}"` : '';
  const join = 'strokeLinejoin' in mark && mark.strokeLinejoin ? ` stroke-linejoin="${mark.strokeLinejoin}"` : '';
  const opacity = 'opacity' in mark && mark.opacity !== undefined && mark.opacity !== 1 ? ` opacity="${mark.opacity}"` : '';
  const attrs = `${stroke}${dash}${cap}${join}${opacity}`;
  switch (mark.kind) {
    case 'path':
      return `<path d="${escapeXml(mark.d)}" fill="${mark.fill ? escapeXml(mark.fill) : 'none'}"${attrs}/>`;
    case 'line':
      return `<line x1="${mark.x1}" y1="${mark.y1}" x2="${mark.x2}" y2="${mark.y2}"${attrs}/>`;
    case 'rect':
      return `<rect x="${mark.x}" y="${mark.y}" width="${mark.width}" height="${mark.height}" rx="${mark.radius ?? 0}" fill="${escapeXml(mark.fill)}"${attrs}/>`;
    case 'ellipse':
      return `<ellipse cx="${mark.x + mark.width / 2}" cy="${mark.y + mark.height / 2}" rx="${mark.width / 2}" ry="${mark.height / 2}" fill="${escapeXml(mark.fill)}"${attrs}/>`;
    case 'polygon':
      return `<polygon points="${mark.points.map(([px, py]) => `${px},${py}`).join(' ')}" fill="${escapeXml(mark.fill)}"${attrs}/>`;
    default:
      return '';
  }
}

const sha256Hex = (value: string | Uint8Array) => createHash('sha256').update(value).digest('hex');

function buildIconClusterSvg(cluster: Mark[]) {
  const boxes = cluster.map((m) => markBounds(m));
  const pad = 2;
  const minX = Math.min(...boxes.map((b) => b.x)) - pad;
  const minY = Math.min(...boxes.map((b) => b.y)) - pad;
  const maxX = Math.max(...boxes.map((b) => b.x + b.width)) + pad;
  const maxY = Math.max(...boxes.map((b) => b.y + b.height)) + pad;
  const width = Math.max(4, maxX - minX);
  const height = Math.max(4, maxY - minY);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX} ${minY} ${width} ${height}" width="${Math.ceil(width)}" height="${Math.ceil(height)}">${cluster.map(vectorMarkSvg).join('')}</svg>`;
  return { minX, minY, width, height, svg };
}

function addIconCluster(
  page: ReturnType<Writer['addSlide']>,
  cluster: Mark[],
  rasterizedSvgs: ReadonlyMap<string, Buffer>,
  objectName?: string,
) {
  const { minX, minY, width, height, svg } = buildIconClusterSvg(cluster);
  const png = rasterizedSvgs.get(sha256Hex(svg));
  page.addImage({
    objectName,
    data: png
      ? `data:image/png;base64,${png.toString('base64')}`
      : `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`,
    x: inch(minX), y: inch(minY), w: inch(width), h: inch(height),
  });
}

function addMark(
  pptx: Writer,
  page: ReturnType<Writer['addSlide']>,
  mark: Mark,
  resolve: (id: string) => AssetBlob | undefined,
  rasterizedSvgs: ReadonlyMap<string, Buffer>,
  objectName?: string,
) {
  switch (mark.kind) {
    case 'ellipse':
      page.addShape(pptx.ShapeType.ellipse, {
        objectName,
        x: inch(mark.x), y: inch(mark.y), w: inch(mark.width), h: inch(mark.height),
        ...shapePaint(mark),
      });
      break;
    case 'text': {
      const { bounds } = mark;
      if (!mark.text.trim()) return;
      const face = officeFace(mark);
      const align = mark.align === 'middle' ? 'center' : mark.align === 'end' ? 'right' : 'left';
      const padX = align === 'center' ? 12 : align === 'right' ? 24 : 0;
      // PowerPoint places the first baseline at ascentRatio * fontSize below shapeTop when valign='top' and margin=0.
      const ascentRatio = mark.fontFamily === 'serif' || mark.fontFamily === 'mono' ? 0.934 : 0.947;
      const topY = mark.y - mark.size * ascentRatio;
      const boxH = Math.max(mark.size * 1.3, bounds.y + bounds.height - topY + 8);
      const transparency = mark.opacity !== undefined && mark.opacity < 1 ? Math.round(100 * (1 - mark.opacity)) : undefined;
      page.addText(mark.text, {
        objectName,
        x: inch(bounds.x - padX), y: inch(topY), w: inch(bounds.width + 24),
        h: inch(boxH), margin: 0,
        fontFace: face.family, fontSize: mark.size / 2, bold: face.style === 'bold',
        color: hex(mark.fill), ...(transparency !== undefined ? { transparency } : {}),
        align, valign: 'top',
      });
      break;
    }
    case 'rect':
      page.addShape(mark.radius ? pptx.ShapeType.roundRect : pptx.ShapeType.rect, {
        objectName,
        x: inch(mark.x), y: inch(mark.y), w: inch(mark.width), h: inch(mark.height), rectRadius: inch(mark.radius ?? 0),
        ...shapePaint(mark),
      });
      break;
    case 'line': {
      const transparency = Math.round(100 * (1 - (mark.opacity ?? 1)));
      page.addShape(pptx.ShapeType.line, {
        objectName,
        x: inch(Math.min(mark.x1, mark.x2)), y: inch(Math.min(mark.y1, mark.y2)),
        w: inch(Math.abs(mark.x2 - mark.x1)), h: inch(Math.abs(mark.y2 - mark.y1)),
        flipV: (mark.x2 - mark.x1) * (mark.y2 - mark.y1) < 0,
        line: { color: hex(mark.stroke), width: Math.max(1, (mark.strokeWidth ?? 2) / 2), transparency,
          ...(mark.targetId === 'diagram' && mark.strokeDasharray ? { dashType: 'dash' as const } : {}) },
      });
      break;
    }
    case 'image': {
      const image = resolve(mark.assetSha256);
      if (!image) throw new Error('PPTX image could not be resolved.');
      const png = image.descriptor.mime === 'image/svg+xml'
        ? rasterizedSvgs.get(sha256Hex(Buffer.from(image.bytes).toString('utf8')))
        : undefined;
      const data = png
        ? `data:image/png;base64,${png.toString('base64')}`
        : `data:${image.descriptor.mime};base64,${Buffer.from(image.bytes).toString('base64')}`;
      const rounding = mark.maskCircle || mark.maskShape === 'circle' || mark.maskShape === 'pill' ? { rounding: true } : {};
      const picture = { objectName, data, altText: mark.alt, ...rounding };
      if (mark.fit === 'cover') {
        page.addImage({
          ...picture,
          x: inch(mark.x),
          y: inch(mark.y),
          w: inch(mark.width),
          h: inch(mark.height),
          sizing: { type: 'cover', w: inch(mark.width), h: inch(mark.height) },
        });
      } else {
        const scale = Math.min(mark.width / image.descriptor.width, mark.height / image.descriptor.height);
        const width = image.descriptor.width * scale;
        const height = image.descriptor.height * scale;
        const x = mark.x + (mark.width - width) / 2;
        const y = mark.y + (mark.height - height) / 2;
        if (!mark.crop) {
          page.addImage({ ...picture, x: inch(x), y: inch(y), w: inch(width), h: inch(height) });
          break;
        }
        const left = Math.max(x, mark.crop.x);
        const top = Math.max(y, mark.crop.y);
        const clippedWidth = Math.min(x + width, mark.crop.x + mark.crop.width) - left;
        const clippedHeight = Math.min(y + height, mark.crop.y + mark.crop.height) - top;
        if (clippedWidth <= 0 || clippedHeight <= 0) break;
        page.addImage({
          ...picture, x: inch(left), y: inch(top), w: inch(width), h: inch(height),
          sizing: { type: 'crop', x: inch(left - x), y: inch(top - y), w: inch(clippedWidth), h: inch(clippedHeight) },
        });
      }
      break;
    }
    case 'polygon': {
      const xs = mark.points.map(([x]) => x);
      const ys = mark.points.map(([, y]) => y);
      const x = Math.min(...xs);
      const y = Math.min(...ys);
      const width = Math.max(...xs) - x;
      const height = Math.max(...ys) - y;
      if (mark.points.length === 3) {
        const [tipX, tipY] = mark.points[0]!;
        const cx = x + width / 2;
        const cy = y + height / 2;
        const dx = tipX - cx;
        const dy = tipY - cy;
        const rotate = Math.round(((Math.atan2(dy, dx) * 180) / Math.PI + 90 + 360) % 360);
        page.addShape(pptx.ShapeType.triangle, {
          objectName,
          x: inch(x), y: inch(y), w: inch(Math.max(4, width)), h: inch(Math.max(4, height)),
          rotate, ...shapePaint(mark),
        });
      } else {
        const isDiamond = mark.points.length === 4 && (() => {
          const midX = x + width / 2;
          const midY = y + height / 2;
          const eps = 2.5;
          const expected: Array<[number, number]> = [[midX, y], [x + width, midY], [midX, y + height], [x, midY]];
          return expected.every(([ex, ey]) => mark.points.some(([px, py]) => Math.abs(px - ex) <= eps && Math.abs(py - ey) <= eps));
        })();
        if (isDiamond) {
          page.addShape(pptx.ShapeType.diamond, {
            objectName,
            x: inch(x), y: inch(y), w: inch(width), h: inch(height), ...shapePaint(mark),
          });
        } else if (mark.points.length === 4) {
          addIconCluster(page, [mark], rasterizedSvgs, objectName);
        } else {
          // PptxGenJS implements this DrawingML shape but omits it from its shape-name union.
          page.addShape('custGeom' as Parameters<typeof page.addShape>[0], {
            objectName,
            x: inch(x), y: inch(y), w: inch(width), h: inch(height),
            points: [...mark.points.map(([px, py]) => ({ x: inch(px - x), y: inch(py - y) })), { close: true }],
            ...shapePaint(mark),
          });
        }
      }
      break;
    }
    case 'path':
      addIconCluster(page, [mark], rasterizedSvgs, objectName);
      break;
  }
}

function transitionXml(transition?: Slide['transition']) {
  if (!transition || !['cut', 'fade', 'crossfade', 'push', 'wipe'].includes(transition.type)) return '';
  const direction = { left: 'l', right: 'r', up: 'u', down: 'd' }[transition.direction ?? 'left'];
  const speed = transition.durationMs < 350 ? 'fast' : transition.durationMs > 800 ? 'slow' : 'med';
  const effect = transition.type === 'crossfade' ? 'fade' : transition.type;
  const dir = effect === 'wipe' || effect === 'push' ? ` dir="${direction}"` : '';
  return `<p:transition spd="${speed}" advClick="1"><p:${effect}${dir}/></p:transition>`;
}

type NativeTarget = { targetId: string; text: boolean };

function timingXml(slide: Slide, slideXml: string, objects: ReadonlyMap<string, NativeTarget>) {
  const motion = slide.motion;
  if (!motion?.tracks.length) return { xml: '', native: 0 };
  const targets = new Map<string, Array<{ id: string; text: boolean }>>();
  for (const [, id, name] of slideXml.matchAll(/<p:cNvPr\s+id="(\d+)"\s+name="(sf-motion-\d+)"/gu)) {
    const record = objects.get(name!);
    if (!record) continue;
    const list = targets.get(record.targetId) ?? [];
    list.push({ id: id!, text: record.text });
    targets.set(record.targetId, list);
  }

  const opacityCounts = new Map<string, number>();
  for (const track of motion.tracks) {
    if (track.property === 'opacity') opacityCounts.set(track.targetId, (opacityCounts.get(track.targetId) ?? 0) + 1);
  }
  const fadeTracks = motion.tracks.filter((track) => {
    const [first, last] = track.keyframes;
    return track.property === 'opacity' && opacityCounts.get(track.targetId) === 1 && targets.has(track.targetId) &&
      !track.pathPoints && (track.repeat ?? 1) === 1 && (track.fill ?? 'both') === 'both' &&
      track.keyframes.length === 2 && first?.offset === 0 && last?.offset === 1 &&
      ((first.value === 0 && last.value === 1) || (first.value === 1 && last.value === 0));
  });

  const builds = new Set<string>();
  let nextId = 3;
  let native = 0;
  function sequence(automatic: boolean, stages: NonNullable<Slide['motion']>['stages']) {
    const effects: string[] = [];
    const outer = nextId++;
    const group = nextId++;
    for (const stage of stages) {
      for (const track of fadeTracks.filter(({ stageId, trigger }) => stageId === stage.id && trigger === stage.trigger)) {
        native++;
        const delay = track.delayMs + (stage.timeMs ?? 0);
        const exit = track.keyframes[0]?.value === 1;
        const duration = Math.max(1, track.durationMs);
        for (const { id: spid, text } of targets.get(track.targetId)!) {
          const effect = nextId++;
          const firstChild = nextId++;
          const secondChild = nextId++;
          const set = exit ? secondChild : firstChild;
          const anim = exit ? firstChild : secondChild;
          if (text) builds.add(spid);
          const nodeType = !automatic && effects.length === 0 ? 'clickEffect' : 'withEffect';
          const target = `<p:tgtEl><p:spTgt spid="${spid}"/></p:tgtEl>`;
          const visibility = `<p:set><p:cBhvr><p:cTn id="${set}" dur="1" fill="hold"><p:stCondLst><p:cond delay="${exit ? duration - 1 : 0}"/></p:stCondLst></p:cTn>${target}<p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="${exit ? 'hidden' : 'visible'}"/></p:to></p:set>`;
          const fade = `<p:animEffect transition="${exit ? 'out' : 'in'}" filter="fade"><p:cBhvr><p:cTn id="${anim}" dur="${duration}"/>${target}</p:cBhvr></p:animEffect>`;
          effects.push(`<p:par><p:cTn id="${effect}" presetID="10" presetClass="${exit ? 'exit' : 'entr'}" presetSubtype="0" fill="hold" grpId="0" nodeType="${nodeType}"><p:stCondLst><p:cond delay="${delay}"/></p:stCondLst><p:childTnLst>${exit ? fade + visibility : visibility + fade}</p:childTnLst></p:cTn></p:par>`);
        }
      }
    }
    if (!effects.length) return '';
    const onBegin = automatic ? '<p:cond evt="onBegin" delay="0"><p:tn val="2"/></p:cond>' : '';
    return `<p:par><p:cTn id="${outer}" fill="hold"><p:stCondLst><p:cond delay="indefinite"/>${onBegin}</p:stCondLst><p:childTnLst><p:par><p:cTn id="${group}" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>${effects.join('')}</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par>`;
  }

  const automatic = sequence(true, motion.stages.filter(({ trigger }) => trigger !== 'onClick'));
  const clicks = motion.stages.filter(({ trigger }) => trigger === 'onClick').map((stage) => sequence(false, [stage]));
  if (!native) return { xml: '', native };
  const buildList = builds.size ? `<p:bldLst>${[...builds].map((spid) => `<p:bldP spid="${spid}" grpId="0"/>`).join('')}</p:bldLst>` : '';
  const xml = `<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst><p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>${automatic}${clicks.join('')}</p:childTnLst></p:cTn><p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst><p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq></p:childTnLst></p:cTn></p:par></p:tnLst>${buildList}</p:timing>`;
  return { xml, native };
}

async function preserveWorkbookZeros(zip: JSZip, chart: string, zeroCells: string[]) {
  // PptxGenJS 4 writes blanks for zero-valued cells in its single-level chart worksheet.
  const chartRels = await zip.file(`ppt/charts/_rels/${chart}.rels`)?.async('string');
  const workbookName = chartRels?.match(/Target="\.\.\/embeddings\/([\w.-]+\.xlsx)"/u)?.[1];
  const workbookPath = workbookName && `ppt/embeddings/${workbookName}`;
  const embedded = workbookPath && await zip.file(workbookPath)?.async('uint8array');
  if (!embedded || !workbookPath) throw new Error('PPTX chart workbook could not be resolved.');
  const workbook = await JSZip.loadAsync(embedded);
  const sheetPath = 'xl/worksheets/sheet1.xml';
  let sheet = await workbook.file(sheetPath)?.async('string');
  if (!sheet) throw new Error('PPTX chart worksheet could not be resolved.');
  for (const address of zeroCells) {
    const cell = `<c r="${address}"><v>`;
    if (sheet.includes(`${cell}0</v></c>`)) continue;
    const blank = `${cell}</v></c>`;
    if (!sheet.includes(blank)) throw new Error('PPTX zero-valued chart cell could not be verified.');
    sheet = sheet.replace(blank, `${cell}0</v></c>`);
  }
  workbook.file(sheetPath, sheet);
  zip.file(workbookPath, await workbook.generateAsync({ type: 'uint8array', compression: 'DEFLATE' }));
}

async function applyChartStyles(zip: JSZip, chart: string, seriesCount: number) {
  const path = `ppt/charts/${chart}`;
  const xml = await zip.file(path)?.async('string');
  if (!xml?.includes('<c:lineChart>')) throw new Error('PPTX native line chart could not be resolved.');
  let seriesIndex = 0;
  const updated = xml.replace(/<c:ser>[\s\S]*?<\/c:ser>/gu, (series) => {
    const dash = chartSeriesDash(seriesIndex++, seriesCount);
    if (!dash) return series;
    const solid = '<a:prstDash val="solid"/>';
    if (!series.includes(solid)) throw new Error('PPTX series stroke could not be resolved.');
    // DrawingML uses thousandths of a percent of line width. The Studio stroke is 4 px.
    const stops = dash.filter((_, index) => index % 2 === 0)
      .map((stroke, index) => `<a:ds d="${stroke * 25_000}" sp="${dash[index * 2 + 1]! * 25_000}"/>`);
    return series.replace(solid, `<a:custDash>${stops.join('')}</a:custDash>`);
  });
  if (seriesIndex !== seriesCount) throw new Error('PPTX line series count could not be verified.');
  zip.file(path, updated);
}

export function attachSvgBlipXml(slideXml: string, pngRelId: string, svgRelId: string): string {
  const svgExt = `<a:ext uri="{96DAC541-7B7A-43D3-8B79-37D633B846F1}"><asvg:svgBlip xmlns:asvg="http://schemas.microsoft.com/office/drawing/2016/SVG/main" r:embed="${svgRelId}"/></a:ext>`;
  const selfClosing = new RegExp(`<a:blip\\b([^>]*?)r:embed="${pngRelId}"([^>]*?)\\/>`, 'gu');
  let updated = slideXml.replace(selfClosing, `<a:blip$1r:embed="${pngRelId}"$2><a:extLst>${svgExt}</a:extLst></a:blip>`);
  const paired = new RegExp(`(<a:blip\\b[^>]*?r:embed="${pngRelId}"[^>]*?>)([\\s\\S]*?)(<\\/a:blip>)`, 'gu');
  updated = updated.replace(paired, (_full, open: string, inner: string, close: string) => {
    if (inner.includes(`r:embed="${svgRelId}"`)) return `${open}${inner}${close}`;
    if (inner.includes('</a:extLst>')) {
      return `${open}${inner.replace('</a:extLst>', `${svgExt}</a:extLst>`)}${close}`;
    }
    return `${open}${inner}<a:extLst>${svgExt}</a:extLst>${close}`;
  });
  return updated;
}

function filteredSceneMarks(slide: Slide, scene: ExportSlide['scene']) {
  const named = namedSeriesExport(slide);
  const grouped = slide.template?.id === 'chart_column' ? named : undefined;
  const trend = trendType(slide);
  const plot = targetBounds(scene).get('chart');
  const nativeRows = plot && !trendChartUsesShapes(slide) &&
    (grouped || (trend && named) || (!named && slide.rows.length > 0 && !waterfallUsesShapes(slide)));
  const chartContainer = nativeRows && plot
    ? scene.marks.find((mark) =>
      mark.targetId === 'chart'
      && mark.kind === 'rect'
      && !('barBase' in mark)
      && !('barBaseY' in mark)
      && mark.width >= plot.width * 0.85
      && mark.height >= plot.height * 0.85)
    : undefined;
  const chartSource = nativeRows && plot
    ? scene.marks.find((mark) =>
      mark.targetId === 'chart'
      && mark.kind === 'text'
      && mark.align === 'end'
      && mark.bounds.y < plot.y + 80)
    : undefined;
  const animatedTargets = new Set(slide.motion?.tracks.map(({ targetId }) => targetId));
  const table = !animatedTargets.has('table') ? scene.marks.find(({ tableGrid }) => tableGrid)?.tableGrid : undefined;
  const filtered = scene.marks.filter((mark) =>
    (mark.targetId !== 'chart' || !nativeRows || mark === chartContainer || mark === chartSource)
    && !(table && mark.tableGridPart));
  const chartPlot = plot && nativeRows && (chartContainer || chartSource)
    ? {
        x: plot.x + 12,
        y: plot.y + (chartSource ? 52 : 16),
        width: Math.max(120, plot.width - 24),
        height: Math.max(120, plot.height - (chartSource ? 68 : 28)),
      }
    : plot;
  return { named, grouped, trend, plot: chartPlot, nativeRows, animatedTargets, table, filtered };
}

export async function encodePptx(deck: Deck, views: ExportSlide[], includeNotes: boolean, resolve: (hash: string) => AssetBlob | undefined, locale: LocaleTag) {
  const pptx = new PptxGen();
  const theme = resolveSlideTheme(deck.theme);
  pptx.layout = 'LAYOUT_WIDE';
  pptx.title = deck.title;
  pptx.author = 'SlideForge';

  const svgInputs = new Map<string, { key: string; svg: string; width: number; height: number }>();
  const preparedViews = views.map((view) => {
    const info = filteredSceneMarks(view.slide, view.scene);
    const { filtered } = info;
    for (let i = 0; i < filtered.length; i++) {
      const mark = filtered[i]!;
      if (isIconVectorMark(mark)) {
        const cluster = [mark];
        const firstBox = markBounds(mark);
        while (i + 1 < filtered.length) {
          const next = filtered[i + 1]!;
          if (!isIconVectorMark(next) || next.targetId !== mark.targetId) break;
          const nextBox = markBounds(next);
          if (Math.abs(nextBox.x - firstBox.x) > 48 || Math.abs(nextBox.y - firstBox.y) > 48) break;
          cluster.push(next);
          i += 1;
        }
        const { width, height, svg } = buildIconClusterSvg(cluster);
        const key = sha256Hex(svg);
        if (!svgInputs.has(key)) svgInputs.set(key, { key, svg, width, height });
      } else if (mark.kind === 'polygon' && mark.points.length === 4) {
        const xs = mark.points.map(([x]) => x);
        const ys = mark.points.map(([, y]) => y);
        const x = Math.min(...xs);
        const y = Math.min(...ys);
        const w = Math.max(...xs) - x;
        const h = Math.max(...ys) - y;
        const midX = x + w / 2;
        const midY = y + h / 2;
        const eps = 2.5;
        const expected: Array<[number, number]> = [[midX, y], [x + w, midY], [midX, y + h], [x, midY]];
        const isDiamond = expected.every(([ex, ey]) => mark.points.some(([px, py]) => Math.abs(px - ex) <= eps && Math.abs(py - ey) <= eps));
        if (!isDiamond) {
          const { width, height, svg } = buildIconClusterSvg([mark]);
          const key = sha256Hex(svg);
          if (!svgInputs.has(key)) svgInputs.set(key, { key, svg, width, height });
        }
      } else if (mark.kind === 'image') {
        const asset = resolve(mark.assetSha256);
        if (asset?.descriptor.mime === 'image/svg+xml') {
          const svg = Buffer.from(asset.bytes).toString('utf8');
          const key = sha256Hex(svg);
          if (!svgInputs.has(key)) svgInputs.set(key, { key, svg, width: mark.width, height: mark.height });
        }
      }
    }
    return { ...view, ...info };
  });

  const rasterizedSvgs = await rasterizeSvgs([...svgInputs.values()], 4);
  const pngHashToSvg = new Map<string, string>();
  for (const [svgKey, png] of rasterizedSvgs) {
    const entry = svgInputs.get(svgKey);
    if (entry) pngHashToSvg.set(sha256Hex(png), entry.svg);
  }

  const nativeObjects: Array<Map<string, NativeTarget>> = [];
  const chartUpdates = new Map<number, { zeroCells: string[]; denseSeriesCount: number }>();
  for (const [index, { slide, scene, named, grouped, trend, plot, nativeRows, animatedTargets, table, filtered }] of preparedViews.entries()) {
    const page = pptx.addSlide();
    page.background = { color: hex(scene.background) };
    const objects = new Map<string, NativeTarget>();
    nativeObjects.push(objects);
    const nameObject = (targetId: string | undefined, text = false) => {
      if (!targetId || !animatedTargets.has(targetId)) return undefined;
      const name = 'sf-motion-' + objects.size;
      objects.set(name, { targetId, text });
      return name;
    };
    for (let i = 0; i < filtered.length; i++) {
      const mark = filtered[i]!;
      const objectName = nameObject(mark.targetId, mark.kind === 'text');
      if (isIconVectorMark(mark)) {
        const cluster = [mark];
        const firstBox = markBounds(mark);
        while (i + 1 < filtered.length) {
          const next = filtered[i + 1]!;
          if (!isIconVectorMark(next) || next.targetId !== mark.targetId) break;
          const nextBox = markBounds(next);
          if (Math.abs(nextBox.x - firstBox.x) > 48 || Math.abs(nextBox.y - firstBox.y) > 48) break;
          cluster.push(next);
          i += 1;
        }
        addIconCluster(page, cluster, rasterizedSvgs, objectName);
      } else {
        addMark(pptx, page, mark, resolve, rasterizedSvgs, objectName);
      }
    }
    if (table) addTableGrid(page, table);
    if (plot && nativeRows) {
      const data = (trend ? named : grouped) ?? {
        categories: slide.rows.map(({ label }) => label),
        series: [{ name: trend && locale === 'vi-VN' ? 'Giá trị' : 'Values', values: slide.rows.map(({ value }) => value) }],
      };
      const zeroCells: string[] = [];
      const workbookSeries = data.series.map(({ name, values }, series) => {
        // A sparse numeric array leaves missing observations blank in PptxGenJS.
        const numeric = new Array<number>(data.categories.length);
        data.categories.forEach((_, row) => {
          const value = values[row];
          if (value != null) numeric[row] = value;
          if (value === 0) zeroCells.push(`${String.fromCharCode(66 + series)}${row + 2}`);
        });
        return { name, labels: data.categories, values: numeric };
      });
      const denseSeriesCount = trend === 'line' && workbookSeries.length > 6 ? workbookSeries.length : 0;
      if (zeroCells.length || denseSeriesCount) chartUpdates.set(index + 1, { zeroCells, denseSeriesCount });
      const themedChart = Boolean(grouped || trend);
      const chartColors = themedChart ? data.series.map((item, series) => hex(
        ('color' in item ? item.color : undefined)
        ?? (series === 0 ? slide.chartStyle?.accent : undefined)
        ?? chartSeriesColor(theme, series),
      )) : [hex(slide.chartStyle?.accent ?? '9A431B')];
      page.addChart(trend ? pptx.ChartType[trend] : pptx.ChartType.bar, workbookSeries, {
        objectName: nameObject('chart'),
        x: inch(plot.x), y: inch(plot.y), w: inch(plot.width), h: inch(plot.height),
        barDir: slide.template?.id === 'chart_column' ? 'col' : 'bar',
        barGrouping: 'clustered', displayBlanksAs: 'gap',
        showLegend: themedChart && (slide.chartStyle?.showLegend ?? workbookSeries.length > 1),
        legendPos: 't',
        showValue: !trend, dataLabelFormatCode: 'General', dataLabelColor: hex(theme.ink),
        ...(trend === 'line' ? { lineDataSymbol: 'circle' as const, lineDataSymbolSize: 5, lineSize: 2 } : {}),
        chartColors,
        ...(themedChart ? { catAxisLabelColor: hex(theme.muted), valAxisLabelColor: hex(theme.muted),
          legendColor: hex(theme.ink), valGridLine: { color: hex(theme.grid), size: 0.7 } } : {}),
        catAxisLabelPos: 'low', catAxisLabelFontSize: 11, valAxisLabelFontSize: 11,
      });
    }
    if (includeNotes && slide.notes) page.addNotes(slide.notes);
  }
  const bytes = await pptx.write({ outputType: 'nodebuffer' });
  if (!(bytes instanceof Uint8Array)) throw new Error('PPTX writer did not return binary output.');
  const zip = await JSZip.loadAsync(bytes);
  await embedSceneFonts(zip, views.flatMap(({ scene }) => scene.marks));
  if (pngHashToSvg.size) {
    const mediaPngToSvg = new Map<string, string>();
    for (const filePath of Object.keys(zip.files)) {
      if (!filePath.startsWith('ppt/media/') || !filePath.endsWith('.png')) continue;
      const pngData = await zip.file(filePath)?.async('uint8array');
      if (!pngData) continue;
      const svgText = pngHashToSvg.get(sha256Hex(pngData));
      if (!svgText) continue;
      const pngName = filePath.slice('ppt/media/'.length);
      const svgName = `${pngName.slice(0, -4)}-vector.svg`;
      zip.file(`ppt/media/${svgName}`, svgText);
      mediaPngToSvg.set(pngName, svgName);
    }
    if (mediaPngToSvg.size) {
      const contentTypes = await zip.file('[Content_Types].xml')?.async('string');
      if (contentTypes) {
        let updatedCt = contentTypes;
        if (!updatedCt.includes('Extension="png"')) {
          updatedCt = updatedCt.replace('</Types>', '<Default Extension="png" ContentType="image/png"/></Types>');
        }
        if (!updatedCt.includes('Extension="svg"')) {
          updatedCt = updatedCt.replace('</Types>', '<Default Extension="svg" ContentType="image/svg+xml"/></Types>');
        }
        if (updatedCt !== contentTypes) zip.file('[Content_Types].xml', updatedCt);
      }
      for (let i = 1; i <= views.length; i++) {
        const relsPath = `ppt/slides/_rels/slide${i}.xml.rels`;
        const slidePath = `ppt/slides/slide${i}.xml`;
        const rels = await zip.file(relsPath)?.async('string');
        const slideXml = await zip.file(slidePath)?.async('string');
        if (!rels || !slideXml) continue;
        const usedIds = new Set([...rels.matchAll(/Id="([^"]+)"/gu)].map(([, id]) => id!));
        let nextSvgIdx = 1;
        const allocSvgRid = () => {
          while (usedIds.has(`rIdSvg${nextSvgIdx}`)) nextSvgIdx++;
          const id = `rIdSvg${nextSvgIdx++}`;
          usedIds.add(id);
          return id;
        };
        const additions: string[] = [];
        let updatedSlide = slideXml;
        for (const [, pngRid, pngFile] of rels.matchAll(/<Relationship\b[^>]*Id="([^"]+)"[^>]*Target="\.\.\/media\/([^"]+\.png)"/gu)) {
          const svgFile = mediaPngToSvg.get(pngFile!);
          if (!svgFile) continue;
          const svgRid = allocSvgRid();
          additions.push(`<Relationship Id="${svgRid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/${svgFile}"/>`);
          updatedSlide = attachSvgBlipXml(updatedSlide, pngRid!, svgRid);
        }
        if (additions.length) {
          zip.file(relsPath, rels.replace('</Relationships>', `${additions.join('')}</Relationships>`));
          zip.file(slidePath, updatedSlide);
        }
      }
    }
  }
  for (const [slideNumber, { zeroCells, denseSeriesCount }] of chartUpdates) {
    const rels = await zip.file(`ppt/slides/_rels/slide${slideNumber}.xml.rels`)?.async('string');
    const chart = rels?.match(/Target="(?:\/ppt|\.\.)\/charts\/(chart\d+\.xml)"/u)?.[1];
    if (!chart) throw new Error('PPTX chart relationship could not be resolved.');
    if (zeroCells.length) await preserveWorkbookZeros(zip, chart, zeroCells);
    if (denseSeriesCount) await applyChartStyles(zip, chart, denseSeriesCount);
  }
  let nativeTracks = 0;
  for (const [index, { slide }] of views.entries()) {
    const transition = transitionXml(slide.transition);
    if (!transition && !slide.motion?.tracks.length) continue;
    const name = `ppt/slides/slide${index + 1}.xml`;
    const xml = await zip.file(name)?.async('string');
    if (!xml?.includes('</p:sld>')) throw new Error('PPTX slide XML could not be patched.');
    const timing = timingXml(slide, xml, nativeObjects[index]!);
    nativeTracks += timing.native;
    if (!transition && !timing.xml) continue;
    zip.file(name, xml.replace('</p:sld>', transition + timing.xml + '</p:sld>'));
  }
  return { bytes: await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }), nativeTracks };
}
