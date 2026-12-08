import type { LocaleTag, Slide } from '@slideforge/contracts';
import { mixHex, wrapMeasuredText } from '@slideforge/design-tokens';
import { editorialPhotoKey, type Mark, type Rect } from '@slideforge/scene';
import { compileKpiGrid } from './kpi.js';
import { compileBilingual } from './bilingual.js';
import {
  contrastTextFor,
  formatMeasure,
  formatPercentPoints,
  makeText,
  panelBox,
  resolveSlideTheme,
  surfaceBox,
  surfaceFill,
  wrapTextLines,
  type SlideThemeSpec,
} from './shared.js';

function resolveMaskProps(
  mask: string | undefined,
  radius: number,
): { maskRadius?: number; maskCircle?: boolean; maskShape?: 'circle' | 'arch' | 'pill' | 'diamond' | 'hexagon' } {
  switch (mask) {
    case 'rounded':
      return { maskRadius: Math.max(radius, 14) };
    case 'circle':
      return { maskCircle: true, maskShape: 'circle' };
    case 'arch':
    case 'pill':
    case 'diamond':
    case 'hexagon':
      return { maskShape: mask };
    default:
      return {};
  }
}

function renderMediaTile(
  marks: Mark[],
  rect: Rect,
  item: { title: string; body: string; imageAssetSha256?: string; imageMask?: string },
  attachedSha: string | undefined,
  mask: string | undefined,
  fit: 'contain' | 'cover',
  crop: Rect | undefined,
  badge: string,
  theme: SlideThemeSpec,
  bg: string,
  radius: number,
) {
  marks.push(surfaceBox(rect, theme, 'artwork'));
  const hasSubBody = Boolean(item.title?.trim() && item.body?.trim() && item.title.trim() !== item.body.trim());
  const captionH = hasSubBody ? 108 : 76;
  const imgPad = 20;
  const maxImgW = Math.max(64, rect.width - imgPad * 2);
  const maxImgH = Math.max(64, rect.height - imgPad - captionH);
  const isSymmetricShape = mask === 'circle' || mask === 'diamond';
  const imgW = isSymmetricShape ? Math.min(maxImgW, maxImgH) : maxImgW;
  const imgH = isSymmetricShape ? imgW : maxImgH;
  const imgX = rect.x + Math.round((rect.width - imgW) / 2);
  const imgY = rect.y + imgPad + (isSymmetricShape ? Math.round((maxImgH - imgH) / 2) : 0);

  if (attachedSha) {
    marks.push({
      kind: 'image',
      targetId: 'artwork',
      assetSha256: attachedSha,
      x: imgX,
      y: imgY,
      width: imgW,
      height: imgH,
      crop,
      fit,
      ...resolveMaskProps(mask, radius),
    });
  } else {
    const placeholderBg = theme.accentSoft;
    marks.push({
      kind: 'rect',
      x: imgX,
      y: imgY,
      width: imgW,
      height: imgH,
      radius: isSymmetricShape ? Math.round(imgW / 2) : (theme.surfaceStyle === 'swiss-sharp' ? 0 : 12),
      fill: placeholderBg,
      targetId: 'artwork',
    });
    marks.push(makeText(badge, imgX + imgW / 2, imgY + imgH / 2 + 8, 22, {
      align: 'middle',
      weight: 700,
      fill: contrastTextFor(placeholderBg),
      maxWidth: Math.max(48, imgW - 28),
      backgroundFill: placeholderBg,
      targetId: 'artwork',
    }));
  }

  if (hasSubBody) {
    marks.push(makeText(item.title, rect.x + 24, rect.y + rect.height - 62, 22, {
      weight: 700, maxWidth: rect.width - 48, fill: theme.ink, backgroundFill: bg, targetId: 'artwork',
    }));
    marks.push(makeText(item.body, rect.x + 24, rect.y + rect.height - 28, 20, {
      weight: 400, maxWidth: rect.width - 48, fill: theme.muted, backgroundFill: bg, targetId: 'artwork',
    }));
  } else {
    marks.push(makeText(item.body || item.title, rect.x + 24, rect.y + rect.height - 32, 22, {
      weight: 600, maxWidth: rect.width - 48, fill: theme.ink, backgroundFill: bg, targetId: 'artwork',
    }));
  }
}

export function evaluateCalculator(calc: NonNullable<NonNullable<Slide['visualData']>['calculator']>): { value: number | null; error?: string } {
  const a = calc.inputs[0]?.value ?? 0;
  const b = calc.inputs[1]?.value ?? 0;
  if (b === 0) return { value: null, error: 'Division by zero is undefined' };
  if (calc.formula === 'roi') return { value: ((a - b) / b) * 100 };
  if (calc.formula === 'margin') return { value: ((a - b) / a) * 100 };
  return { value: ((a - b) / Math.abs(b)) * 100 };
}

function compileGaugeOrCountdown(
  slide: Slide,
  slot: Rect,
  locale: LocaleTag,
  kind: 'thermometer' | 'countdown' | 'timer',
  theme: SlideThemeSpec,
): Mark[] {
  const dark = kind === 'countdown';
  const bg = dark ? theme.coverBg : surfaceFill(theme);
  const fg = dark ? theme.coverInk : theme.ink;
  const mutedFg = dark ? theme.coverMuted : theme.muted;
  const marks: Mark[] = [
    dark
      ? panelBox(slot, bg, theme.surfaceStyle === 'swiss-sharp' ? 0 : theme.radius, 'widget', theme.border)
      : surfaceBox(slot, theme, 'widget'),
  ];
  if (kind === 'thermometer') {
    const pct = Math.max(0, Math.min(100, slide.visualData?.metrics?.[0]?.value ?? 74));
    const label = slide.visualData?.metrics?.[0]?.label ?? (locale === 'vi-VN' ? 'Tiến độ' : 'Progress');
    marks.push(makeText(`${label}: ${formatPercentPoints(locale, pct)}`, slot.x + 48, slot.y + 92, 34, { weight: 700, tabularNums: true, fill: fg, backgroundFill: bg, targetId: 'widget' }));
    marks.push({ kind: 'rect', x: slot.x + 48, y: slot.y + 150, width: slot.width - 96, height: 64, radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 32, fill: theme.border, targetId: 'widget' });
    marks.push({ kind: 'rect', x: slot.x + 48, y: slot.y + 150, width: Math.max(32, ((slot.width - 96) * pct) / 100), height: 64, radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 32, fill: theme.accent, targetId: 'widget' });
    marks.push(makeText('0%', slot.x + 48, slot.y + 256, 22, { tabularNums: true, fill: mutedFg, backgroundFill: bg, targetId: 'widget' }));
    marks.push(makeText('100%', slot.x + slot.width - 48, slot.y + 256, 22, { align: 'end', tabularNums: true, fill: mutedFg, backgroundFill: bg, targetId: 'widget' }));
    return marks;
  }
  const vi = locale === 'vi-VN';
  const cd = slide.visualData?.countdown ?? {
    targetLabel: kind === 'countdown' ? (vi ? 'Hạn chót' : 'Deadline') : (vi ? 'Đồng hồ phiên' : 'Session Timer'),
    remaining: '05:00',
    timezone: 'UTC',
    frozen: true,
  };
  marks.push(makeText(cd.targetLabel, slot.x + slot.width / 2, slot.y + 112, 30, { align: 'middle', weight: 700, fill: fg, backgroundFill: bg, targetId: 'widget' }));
  marks.push(makeText(cd.remaining, slot.x + slot.width / 2, slot.y + slot.height * 0.56, 84, { align: 'middle', weight: 700, fontFamily: 'mono', tabularNums: true, fill: fg, backgroundFill: bg, targetId: 'widget' }));
  const modeLabel = cd.frozen ? (vi ? 'Ảnh tĩnh xuất bản' : 'Static export snapshot') : (vi ? 'Trực tiếp' : 'Live');
  marks.push(makeText(`${cd.timezone} · ${modeLabel}`, slot.x + slot.width / 2, slot.y + slot.height - 48, 22, { align: 'middle', fill: mutedFg, backgroundFill: bg, targetId: 'widget' }));
  return marks;
}

function compileCalculator(slide: Slide, slot: Rect, locale: LocaleTag, theme: SlideThemeSpec): Mark[] {
  const vi = locale === 'vi-VN';
  const calc = slide.visualData?.calculator ?? {
    label: vi ? 'Hiệu suất chương trình' : 'Program Return',
    formula: 'roi' as const,
    inputs: [{ name: vi ? 'Lợi ích' : 'Benefit', value: 180, unit: 'k' }, { name: vi ? 'Chi phí' : 'Cost', value: 120, unit: 'k' }],
    resultUnit: '%',
  };
  const evaluated = evaluateCalculator(calc);
  const radius = theme.surfaceStyle === 'swiss-sharp' ? 0 : theme.radius;
  const marks: Mark[] = [surfaceBox(slot, theme, 'calculator')];
  const leftW = slot.width * 0.54;
  calc.inputs.forEach((inp, idx) => {
    const y = slot.y + 44 + idx * 108;
    marks.push({ kind: 'rect', x: slot.x + 32, y, width: leftW, height: 84, radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 12, fill: theme.background, stroke: theme.border, strokeWidth: 1.5, targetId: 'calculator' });
    marks.push(makeText(inp.name, slot.x + 56, y + 52, 26, { weight: 600, fill: theme.ink, backgroundFill: theme.background, targetId: 'calculator' }));
    marks.push(makeText(formatMeasure(locale, inp.value, inp.unit), slot.x + 32 + leftW - 24, y + 52, 28, { align: 'end', weight: 700, tabularNums: true, fill: theme.ink, backgroundFill: theme.background, targetId: 'calculator' }));
  });
  const rx = slot.x + leftW + 64;
  const rw = slot.width - leftW - 96;
  const accentFill = theme.accent;
  const onAccent = contrastTextFor(accentFill);
  marks.push({ kind: 'rect', x: rx, y: slot.y + 44, width: rw, height: slot.height - 88, radius, fill: accentFill, targetId: 'calculator' });
  marks.push(makeText(calc.label, rx + 32, slot.y + 104, 26, { weight: 700, fill: onAccent, maxWidth: rw - 64, backgroundFill: accentFill, targetId: 'calculator' }));
  const resultLabel = evaluated.value === null ? (vi ? 'Lỗi (÷0)' : 'Error (÷0)') : formatMeasure(locale, evaluated.value, calc.resultUnit);
  marks.push(makeText(resultLabel, rx + 32, slot.y + 220, 64, { weight: 700, tabularNums: true, fill: onAccent, maxWidth: rw - 64, backgroundFill: accentFill, targetId: 'calculator' }));
  return marks;
}

function formatMathDisplay(latex: string): string {
  return latex
    .replaceAll('\\sum', '∑')
    .replaceAll('\\beta', 'β')
    .replaceAll('\\epsilon', 'ε')
    .replaceAll('\\alpha', 'α')
    .replaceAll('^2', '²')
    .replaceAll('_{i=1}^{n}', 'ᵢ₌₁ⁿ')
    .replaceAll('_i', 'ᵢ')
    .replaceAll('_0', '₀')
    .replaceAll('_1', '₁')
    .replace(/[{}]/gu, '');
}

function compileAcademicExtension(slide: Slide, slot: Rect, locale: LocaleTag, theme: SlideThemeSpec): Mark[] | undefined {
  const id = slide.template?.id;
  const vi = locale === 'vi-VN';
  const bg = surfaceFill(theme);
  const radius = theme.surfaceStyle === 'swiss-sharp' ? 0 : theme.radius;
  if (id === 'math') {
    const eq = slide.visualData?.equation ?? {
      latex: 'y = \\beta_0 + \\beta_1 x + \\epsilon',
      caption: vi ? 'Mô hình hồi quy tuyến tính' : 'Linear regression model',
    };
    const marks: Mark[] = [surfaceBox(slot, theme, 'equation')];
    marks.push({ kind: 'rect', x: slot.x + 48, y: slot.y + 48, width: slot.width - 96, height: 180, radius, fill: theme.background, stroke: theme.border, strokeWidth: 2, targetId: 'equation' });
    marks.push(makeText(formatMathDisplay(eq.latex), slot.x + slot.width / 2, slot.y + 154, 42, { align: 'middle', weight: 700, fontFamily: 'serif', maxWidth: slot.width - 144, fill: theme.ink, backgroundFill: theme.background, targetId: 'equation' }));
    if (eq.caption) {
      marks.push(makeText(eq.caption, slot.x + 48, slot.y + 276, 26, { weight: 600, fill: theme.muted, maxWidth: slot.width - 96, backgroundFill: bg, targetId: 'equation' }));
    }
    (eq.variables ?? []).slice(0, 4).forEach((v, idx) => {
      marks.push(makeText(`${v.symbol}: ${v.description}`, slot.x + 48, slot.y + 334 + idx * 44, 24, { maxWidth: slot.width - 96, fill: theme.ink, backgroundFill: bg, targetId: 'equation' }));
    });
    return marks;
  }
  if (id === 'code') {
    const cb = slide.visualData?.codeBlock ?? { language: 'ts', code: 'const ok = validateScene(scene);', highlightLines: [1] };
    const lines = cb.code.split(/\r?\n/u).slice(0, 10);
    const codeBg = '#0F172A';
    const boxH = Math.min(slot.height, Math.max(220, lines.length * 42 + 84));
    const boxY = slot.y + Math.max(0, Math.round((slot.height - boxH) * 0.36));
    const marks: Mark[] = [panelBox({ ...slot, y: boxY, height: boxH }, codeBg, radius, 'code', theme.border)];
    marks.push(makeText(cb.language.toUpperCase(), slot.x + slot.width - 32, boxY + 42, 20, { align: 'end', weight: 700, fontFamily: 'mono', fill: '#94A3B8', backgroundFill: codeBg, targetId: 'code' }));
    lines.forEach((line, idx) => {
      const ly = boxY + 72 + idx * 42;
      const hl = cb.highlightLines?.includes(idx + 1);
      if (hl) marks.push({ kind: 'rect', x: slot.x + 20, y: ly - 26, width: slot.width - 40, height: 38, radius: 6, fill: '#1E293B', targetId: 'code' });
      marks.push(makeText(String(idx + 1).padStart(2, ' '), slot.x + 36, ly, 22, { fontFamily: 'mono', tabularNums: true, fill: '#94A3B8', backgroundFill: hl ? '#1E293B' : codeBg, targetId: 'code' }));
      marks.push(makeText(line, slot.x + 92, ly, 22, { fontFamily: 'mono', fill: '#F8FAFC', maxWidth: slot.width - 132, backgroundFill: hl ? '#1E293B' : codeBg, targetId: 'code' }));
    });
    return marks;
  }
  if (id === 'research-method') {
    const r = slide.visualData?.research ?? (vi ? {
      question: 'Câu hỏi nghiên cứu', method: 'Nghiên cứu đối chứng', sample: 'n = 120',
      results: 'Kết quả đã kiểm chứng', limitation: 'Phạm vi giới hạn', source: 'Bộ dữ liệu tổng hợp',
    } : {
      question: 'Research question', method: 'Controlled study', sample: 'n = 120',
      results: 'Verified outcome', limitation: 'Scope bounded', source: 'Synthetic dataset',
    });
    const marks: Mark[] = [];
    const gap = 20;
    const heroFill = theme.accentSoft;
    const heroInk = contrastTextFor(heroFill);
    const heroLabelColor = theme.isDark ? theme.coverAccent : theme.accentAccessible;
    const resultLines = wrapMeasuredText(r.results, slot.width - 96, 28, 600).slice(0, 3);
    const heroH = Math.min(200, Math.max(132, resultLines.length * 38 + 86));
    const heroY = slot.y + 8;
    marks.push(panelBox({ x: slot.x, y: heroY, width: slot.width, height: heroH }, heroFill, radius, 'research', theme.border));
    marks.push({ kind: 'rect', x: slot.x, y: heroY, width: 6, height: heroH, radius: 0, fill: theme.accent, targetId: 'research' });
    marks.push(makeText(vi ? 'KẾT QUẢ CHÍNH' : 'KEY FINDING', slot.x + 32, heroY + 42, 20, {
      weight: 700, fill: heroLabelColor, backgroundFill: heroFill, targetId: 'research',
    }));
    marks.push(...wrapTextLines(r.results, slot.x + 32, heroY + 86, slot.width - 64, 28, 38, 3, {
      weight: 600, fill: heroInk, backgroundFill: heroFill, targetId: 'research',
    }));

    const midY = heroY + heroH + gap;
    const colW = (slot.width - gap * 2) / 3;
    const midFields: Array<[string, string]> = vi
      ? [['Câu hỏi', r.question], ['Phương pháp', r.method], ['Mẫu', r.sample]]
      : [['Question', r.question], ['Method', r.method], ['Sample', r.sample]];
    const maxMidLines = Math.max(1, ...midFields.map(([, val]) => wrapMeasuredText(val, colW - 40, 22, 400).slice(0, 4).length));
    const footH = 104;
    const maxMidAvail = Math.max(150, slot.y + slot.height - midY - footH - gap);
    const midH = Math.min(maxMidAvail, Math.max(152, maxMidLines * 31 + 100));
    midFields.forEach(([label, val], idx) => {
      const cx = slot.x + idx * (colW + gap);
      marks.push(surfaceBox({ x: cx, y: midY, width: colW, height: midH }, theme, 'research'));
      marks.push(makeText(label!, cx + 20, midY + 46, 24, {
        weight: 700, fill: theme.accentAccessible, backgroundFill: bg, targetId: 'research',
      }));
      marks.push(...wrapTextLines(val!, cx + 20, midY + 88, colW - 40, 22, 31, 4, {
        fill: theme.ink, backgroundFill: bg, targetId: 'research',
      }));
    });

    const footY = midY + midH + gap;
    const footBg = mixHex(theme.surface, theme.background, 0.5);
    const footTracks = [
      { label: vi ? 'Giới hạn' : 'Limitation', val: r.limitation, x: slot.x, width: colW * 2 + gap },
      { label: vi ? 'Nguồn' : 'Source', val: r.source, x: slot.x + colW * 2 + gap * 2, width: colW },
    ];
    for (const track of footTracks) {
      marks.push(panelBox({ x: track.x, y: footY, width: track.width, height: footH }, footBg, radius, 'research', theme.border));
      marks.push(makeText(track.label, track.x + 20, footY + 36, 20, {
        weight: 700, fill: theme.muted, backgroundFill: footBg, targetId: 'research',
      }));
      marks.push(...wrapTextLines(track.val, track.x + 20, footY + 68, track.width - 40, 21, 28, 2, {
        fill: theme.ink, backgroundFill: footBg, targetId: 'research',
      }));
    }
    return marks;
  }
  if (id === 'citation-list') {
    const cites = (slide.visualData?.citations ?? [
      { key: '[1]', authors: vi ? 'Tác giả, A.' : 'Author, A.', year: 2025, title: vi ? 'Tài liệu tham khảo chính' : 'Primary Reference', venue: vi ? 'Hội nghị' : 'Conf' },
    ]).slice(0, 6);
    const size = cites.length <= 3 ? 25 : 22;
    const lineH = Math.round(size * 1.4);
    const textX = slot.x + 104;
    const textW = Math.max(240, slot.width - 140);
    const entries = cites.map((c) => {
      const body = `${c.authors} (${c.year}). ${c.title}. ${c.venue}.`;
      const lines = wrapMeasuredText(body, textW, size, 400).slice(0, 2);
      return { key: c.key, body, lines, height: Math.max(44, lines.length * lineH + 22) };
    });
    const totalH = entries.reduce((sum, e) => sum + e.height, 0);
    const boxH = Math.min(slot.height, Math.max(180, totalH + 64));
    const boxY = slot.y + Math.round((slot.height - boxH) / 2);
    const marks: Mark[] = [surfaceBox({ ...slot, y: boxY, height: boxH }, theme, 'citations')];
    let cy = boxY + 56;
    entries.forEach((entry, idx) => {
      marks.push(makeText(entry.key, slot.x + 36, cy, size, {
        weight: 700, fill: theme.accentAccessible, backgroundFill: bg, targetId: 'citations',
      }));
      marks.push(...wrapTextLines(entry.body, textX, cy, textW, size, lineH, 2, {
        fill: theme.ink, backgroundFill: bg, targetId: 'citations',
      }));
      if (idx < entries.length - 1) {
        marks.push({
          kind: 'line', x1: slot.x + 36, y1: cy + entry.height - 28,
          x2: slot.x + slot.width - 36, y2: cy + entry.height - 28,
          stroke: theme.border, strokeWidth: 1, targetId: 'citations',
        });
      }
      cy += entry.height;
    });
    return marks;
  }
  if (id === 'bilingual') return compileBilingual(slide, slot, theme);
  if (id === 'academic-poster') {
    const items = slide.items?.slice(0, 6) ?? [];
    const w = (slot.width - 48) / 3;
    const h = (slot.height - 24) / 2;
    const marks: Mark[] = [];
    for (let i = 0; i < Math.max(3, items.length); i++) {
      const it = items[i] ?? { id: String(i), title: `${vi ? 'Phần' : 'Section'} ${i + 1}`, body: vi ? 'Khối áp phích' : 'Poster block' };
      const x = slot.x + (i % 3) * (w + 24);
      const y = slot.y + Math.floor(i / 3) * (h + 24);
      marks.push(surfaceBox({ x, y, width: w, height: h }, theme, 'poster'));
      marks.push(makeText(it.title, x + 24, y + 46, 24, { weight: 700, fill: theme.accentAccessible, maxWidth: w - 48, backgroundFill: bg, targetId: 'poster' }));
      marks.push(...wrapTextLines(it.body, x + 24, y + 86, w - 48, 22, 30, 4, { fill: theme.ink, backgroundFill: bg, targetId: 'poster' }));
    }
    return marks;
  }
  return undefined;
}

function compileMediaOrEditorial(slide: Slide, slot: Rect, locale: LocaleTag, theme: SlideThemeSpec): Mark[] | undefined {
  const id = slide.template?.id;
  const vi = locale === 'vi-VN';
  const bg = surfaceFill(theme);
  const radius = theme.surfaceStyle === 'swiss-sharp' ? 0 : theme.radius;
  if (id === 'section') return [makeText(slide.visualData?.sectionNumber ?? '01', slot.x, slot.y + 72, 68, {
    weight: 700, fill: theme.coverAccent, backgroundFill: theme.coverBg, targetId: 'title',
  })];
  if (id === 'headline2') {
    const light = slide.layout === 'light' || slide.layout === 'manifesto';
    const manifesto = slide.layout === 'manifesto';
    const accent = light ? theme.accent : theme.coverAccent;
    const ink = light ? theme.ink : theme.coverInk;
    const muted = light ? theme.muted : theme.coverMuted;
    const bg = manifesto ? theme.background : light ? theme.background : theme.coverBg;
    const items = slide.items?.slice(0, 3) ?? [];
    const marks: Mark[] = manifesto && items.length > 0
      ? []
      : [{ kind: 'rect', x: slot.x, y: slot.y + (manifesto ? 12 : 0), width: manifesto ? 140 : 180, height: manifesto ? 5 : 6, radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 3, fill: accent, targetId: 'title' }];
    if (items.length) {
      const top = slot.y + (manifesto ? 52 : 44);
      const gap = 36;
      const colW = (slot.width - gap * (items.length - 1)) / items.length;
      if (!manifesto) {
        marks.push({ kind: 'rect', x: slot.x, y: top - 16, width: slot.width, height: 1, radius: 0, fill: light ? theme.border : theme.coverMuted, opacity: 0.4, targetId: 'body' });
      }
      items.forEach((item, idx) => {
        const ix = slot.x + idx * (colW + gap);
        if (manifesto) {
          marks.push({ kind: 'rect', x: ix, y: top - 8, width: 36, height: 4, radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 2, fill: accent, targetId: 'item:' + item.id });
        }
        marks.push(makeText(item.title, ix, top + 24, 26, { weight: 700, maxWidth: colW, fill: ink, backgroundFill: bg, targetId: 'item:' + item.id }));
        if (item.body.trim()) {
          marks.push(...wrapTextLines(item.body, ix, top + 62, colW, 22, 30, 2, { fill: muted, backgroundFill: bg, targetId: 'item:' + item.id }));
        }
      });
    } else if (manifesto && slide.visualData?.sourceLabel?.trim()) {
      marks.push(makeText(slide.visualData.sourceLabel.trim(), slot.x, slot.y + 60, 24, {
        weight: 600, maxWidth: slot.width, fill: muted, backgroundFill: bg, targetId: 'body', textRole: 'chart',
      }));
    }
    return marks;
  }
  if (id === 'user_testimonial') {
    const quoteBg = theme.coverBg;
    const quoteText = '“' + (slide.body || slide.title || (vi ? 'Trích dẫn nghiên cứu đã xác minh.' : 'Verified study quote.')) + '”';
    const quoteSize = 36;
    const quoteLineH = 52;
    const quoteLines = wrapMeasuredText(quoteText, slot.width - 144, quoteSize, 600, theme.displayFont).slice(0, 5);
    const boxH = Math.min(slot.height, Math.max(240, quoteLines.length * quoteLineH + 176));
    const boxY = slot.y + Math.max(12, Math.round((slot.height - boxH) * 0.34));
    const marks: Mark[] = [
      panelBox({ ...slot, y: boxY, height: boxH }, quoteBg, radius, 'quote', theme.border),
      { kind: 'rect', x: slot.x, y: boxY, width: 8, height: boxH, radius: 0, fill: theme.coverAccent, targetId: 'quote' },
    ];
    marks.push(...wrapTextLines(quoteText, slot.x + 68, boxY + 92, slot.width - 144, quoteSize, quoteLineH, 5, {
      weight: 600, fontFamily: theme.displayFont, fill: theme.coverInk, backgroundFill: quoteBg, targetId: 'quote',
    }));
    marks.push(makeText('— ' + (slide.visualData?.sourceLabel ?? (vi ? 'Nguồn trích dẫn' : 'Attributed Source')), slot.x + 68, boxY + boxH - 46, 24, {
      fill: theme.coverMuted, maxWidth: slot.width - 144, backgroundFill: quoteBg, targetId: 'quote',
    }));
    return marks;
  }
  if (id === 'text') {
    const items = slide.items?.slice(0, 3) ?? [];
    const marks: Mark[] = [surfaceBox(slot, theme, 'body')];
    items.forEach((it, idx) => {
      const y = slot.y + 64 + idx * 140;
      marks.push({ kind: 'rect', x: slot.x + 28, y: y - 22, width: 5, height: 76, fill: theme.series[idx % theme.series.length]!, targetId: 'body' });
      marks.push(makeText(it.title, slot.x + 50, y, 28, { weight: 700, maxWidth: slot.width - 96, fill: theme.ink, backgroundFill: bg, targetId: 'body' }));
      marks.push(...wrapTextLines(it.body, slot.x + 50, y + 42, slot.width - 96, 24, 34, 2, { fill: theme.muted, backgroundFill: bg, targetId: 'body' }));
    });
    return marks;
  }
  if (id === 'product_laptop') {
    const marks: Mark[] = [];
    const frameW = slot.width * 0.64;
    const frameH = slot.height - 48;
    const frameBg = theme.isDark ? '#070B14' : '#0F172A';
    marks.push({ kind: 'rect', x: slot.x, y: slot.y, width: frameW, height: frameH, radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 20, fill: frameBg, stroke: theme.border, strokeWidth: 2, targetId: 'artwork' });
    marks.push({ kind: 'rect', x: slot.x + 28, y: slot.y + 28, width: frameW - 56, height: frameH - 64, radius: 8, fill: theme.surface, targetId: 'artwork' });
    marks.push(makeText(vi ? 'Khung hiển thị thiết bị' : 'Device Viewport', slot.x + frameW / 2, slot.y + frameH / 2, 30, { align: 'middle', weight: 700, fill: theme.ink, backgroundFill: theme.surface, targetId: 'artwork' }));
    const cx = slot.x + frameW + 32;
    (slide.items ?? []).slice(0, 3).forEach((it, idx) => {
      marks.push(makeText(`• ${it.title}`, cx, slot.y + 64 + idx * 112, 24, { weight: 700, maxWidth: slot.width - frameW - 40, fill: theme.ink, backgroundFill: theme.background, targetId: 'artwork' }));
      marks.push(makeText(it.body, cx, slot.y + 100 + idx * 112, 20, { fill: theme.muted, maxWidth: slot.width - frameW - 40, backgroundFill: theme.background, targetId: 'artwork' }));
    });
    return marks;
  }
  if (id === 'image' && (slide.layout === 'photo-split-left' || slide.layout === 'photo-split-right')) {
    const meta = slide.visualData?.mediaMeta;
    const sha = meta?.assetSha256 ?? slide.items?.[0]?.imageAssetSha256 ?? slide.reference?.images?.[0];
    const caption = meta?.caption ?? slide.items?.[0]?.body ?? slide.items?.[0]?.title ?? '';
    const hasCaption = Boolean(caption.trim());
    const imgH = hasCaption ? Math.max(120, slot.height - 52) : slot.height;
    const effectiveMask = meta?.mask ?? slide.items?.[0]?.imageMask;
    const maskProps = resolveMaskProps(effectiveMask, radius);
    const isSymmetric = effectiveMask === 'circle' || effectiveMask === 'diamond';
    const imgW = isSymmetric ? Math.min(slot.width, imgH) : slot.width;
    const finalH = isSymmetric ? imgW : imgH;
    const imgX = slot.x + Math.round((slot.width - imgW) / 2);
    const imgY = slot.y + (isSymmetric ? Math.round((imgH - finalH) / 2) : 0);
    const marks: Mark[] = [];
    if (sha) {
      marks.push({
        kind: 'image',
        targetId: 'artwork',
        sharedKey: editorialPhotoKey,
        assetSha256: sha,
        alt: meta?.alt,
        x: imgX,
        y: imgY,
        width: imgW,
        height: finalH,
        crop: meta?.crop,
        fit: meta?.fit ?? 'cover',
        ...maskProps,
      });
    } else {
      marks.push(surfaceBox({ x: imgX, y: imgY, width: imgW, height: finalH }, theme, 'artwork'));
      marks.push(makeText(meta?.alt ?? (vi ? 'Hình ảnh biên tập' : 'Editorial Media'), imgX + imgW / 2, imgY + finalH / 2 + 10, 26, {
        align: 'middle', weight: 600, maxWidth: Math.max(64, imgW - 64), fill: theme.muted, backgroundFill: bg, targetId: 'artwork', textRole: 'chart',
      }));
    }
    if (hasCaption) {
      marks.push(makeText(caption.trim(), slot.x, slot.y + imgH + 34, 22, {
        weight: 600, maxWidth: slot.width, fill: theme.muted, backgroundFill: theme.background, targetId: 'artwork', textRole: 'chart',
      }));
    }
    return marks;
  }
  if (id === 'collage' && (slide.items?.length === 3 || slide.items?.length === 4)) {
    const items = slide.items;
    const gap = 24;
    const meta = slide.visualData?.mediaMeta;
    const marks: Mark[] = [];
    const rects: Rect[] = items.length === 3
      ? (() => {
          const leftW = Math.round((slot.width - gap) * 0.52);
          const rightW = slot.width - leftW - gap;
          const rightH = Math.round((slot.height - gap) / 2);
          return [
            { x: slot.x, y: slot.y, width: leftW, height: slot.height },
            { x: slot.x + leftW + gap, y: slot.y, width: rightW, height: rightH },
            { x: slot.x + leftW + gap, y: slot.y + rightH + gap, width: rightW, height: slot.height - rightH - gap },
          ];
        })()
      : (() => {
          const leftW = Math.round((slot.width - gap) * 0.48);
          const rightW = slot.width - leftW - gap;
          const topH = Math.round((slot.height - gap) * 0.52);
          const botH = slot.height - topH - gap;
          const halfRightW = Math.round((rightW - gap) / 2);
          return [
            { x: slot.x, y: slot.y, width: leftW, height: slot.height },
            { x: slot.x + leftW + gap, y: slot.y, width: rightW, height: topH },
            { x: slot.x + leftW + gap, y: slot.y + topH + gap, width: halfRightW, height: botH },
            { x: slot.x + leftW + gap + halfRightW + gap, y: slot.y + topH + gap, width: rightW - halfRightW - gap, height: botH },
          ];
        })();
    items.forEach((it, i) => {
      const attachedSha = it.imageAssetSha256 ?? (i === 0 ? meta?.assetSha256 : undefined) ?? slide.reference?.images?.[i];
      renderMediaTile(
        marks,
        rects[i]!,
        it,
        attachedSha,
        it.imageMask ?? meta?.mask ?? 'rounded',
        meta?.fit ?? 'cover',
        i === 0 ? meta?.crop : undefined,
        it.title,
        theme,
        bg,
        radius,
      );
    });
    return marks;
  }
  if (id === 'image' || id === 'collage' || id === 'textgrid_photos' || id === 'textgrid_carousel' || id === 'logogrid' || id === 'team' || id === 'long_bio' || id === 'contactus' || id === 'video') {
    const items = (slide.items ?? []).slice(0, id === 'collage' || id === 'textgrid_photos' ? 6 : id === 'image' || id === 'video' || id === 'long_bio' || id === 'contactus' ? 2 : 4);
    const cols = id === 'image' || id === 'video' ? 1 : id === 'long_bio' || id === 'contactus' ? 2 : Math.min(3, Math.max(2, items.length));
    const gap = 24;
    const w = (slot.width - gap * (cols - 1)) / cols;
    const rows = Math.max(1, Math.ceil(Math.max(1, items.length) / cols));
    const h = (slot.height - gap * (rows - 1)) / rows;
    const meta = slide.visualData?.mediaMeta;
    const marks: Mark[] = [];
    for (let i = 0; i < Math.max(1, items.length); i++) {
      const it = items[i] ?? { id: String(i), title: id, body: vi ? 'Chú thích phương tiện' : 'Media caption' };
      const x = slot.x + (i % cols) * (w + gap);
      const y = slot.y + Math.floor(i / cols) * (h + gap);
      const attachedSha = it.imageAssetSha256 ?? (i === 0 ? meta?.assetSha256 : undefined) ?? slide.reference?.images?.[i];
      const badge = id === 'video'
        ? (vi ? '▶ Ảnh bìa video cục bộ' : '▶ Local Video Poster')
        : id === 'logogrid'
          ? (vi ? 'Vị trí biểu trưng' : 'Logo Slot')
          : id === 'team'
            ? (vi ? 'Chân dung' : 'Portrait')
            : it.title;
      const defaultMask = id === 'team' ? 'circle' : undefined;
      renderMediaTile(
        marks,
        { x, y, width: w, height: h },
        it,
        attachedSha,
        it.imageMask ?? meta?.mask ?? defaultMask,
        meta?.fit ?? 'cover',
        i === 0 ? meta?.crop : undefined,
        badge,
        theme,
        bg,
        radius,
      );
    }
    return marks;
  }
  if (id === 'authoring') {
    const hasAuthoredContent = Boolean(
      slide.shapes?.length
      || slide.items?.length
      || slide.reference?.images?.length
      || slide.rows.length
      || slide.visualData?.mediaMeta?.assetSha256,
    );
    if (hasAuthoredContent || slide.layout === 'blank' || slide.layout === 'freeform') {
      return [];
    }
    const marks: Mark[] = [surfaceBox(slot, theme, 'widget')];
    const msg = vi ? 'Khung soạn thảo tự do truyền thống' : 'Classic freeform authoring canvas';
    marks.push(makeText(msg, slot.x + slot.width / 2, slot.y + slot.height / 2, 26, {
      align: 'middle', weight: 600, maxWidth: slot.width - 96, fill: theme.ink, backgroundFill: bg, targetId: 'widget',
    }));
    return marks;
  }
  if (id === 'slidePlaceholder' || id === 'web-view') {
    const marks: Mark[] = [surfaceBox(slot, theme, 'widget')];
    const msg = id === 'slidePlaceholder'
      ? (slide.visualData?.placeholder?.message ?? (vi ? 'Khối giữ chỗ chờ tạo nội dung hoàn chỉnh' : 'Draft placeholder awaiting final generation'))
      : (slide.visualData?.mediaMeta?.url ?? (vi ? 'Thẻ tham chiếu web ngoại tuyến (đã tắt mạng)' : 'Offline web reference card (network disabled)'));
    marks.push(makeText(msg, slot.x + slot.width / 2, slot.y + slot.height / 2, 26, {
      align: 'middle', weight: 600, maxWidth: slot.width - 96, fill: theme.ink, backgroundFill: bg, targetId: 'widget',
    }));
    return marks;
  }
  return undefined;
}

export function compileWidgetOrAcademicTemplate(
  slide: Slide,
  slot: Rect,
  locale: LocaleTag,
  theme: SlideThemeSpec = resolveSlideTheme(),
  sharedKpiValueKey?: string,
): Mark[] | undefined {
  switch (slide.template?.id) {
    case 'big-numbers':
      return compileKpiGrid(slide, slot, locale, false, theme);
    case 'action-number':
      return compileKpiGrid(slide, slot, locale, true, theme, sharedKpiValueKey);
    case 'thermometer':
    case 'countdown':
    case 'timer':
      return compileGaugeOrCountdown(slide, slot, locale, slide.template.id, theme);
    case 'roi_calculator':
      return compileCalculator(slide, slot, locale, theme);
    default:
      return compileAcademicExtension(slide, slot, locale, theme) ?? compileMediaOrEditorial(slide, slot, locale, theme);
  }
}
