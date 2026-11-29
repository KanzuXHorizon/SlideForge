import type { LocaleTag, Slide } from '@slideforge/contracts';
import type { Mark, Rect } from '@slideforge/scene';
import { formatNum, makeText, PALETTE, panelBox, wrapTextLines } from './shared.js';

export function evaluateCalculator(calc: NonNullable<NonNullable<Slide['visualData']>['calculator']>): { value: number | null; error?: string } {
  const a = calc.inputs[0]?.value ?? 0;
  const b = calc.inputs[1]?.value ?? 0;
  if (b === 0) return { value: null, error: 'Division by zero is undefined' };
  if (calc.formula === 'roi') return { value: ((a - b) / b) * 100 };
  if (calc.formula === 'margin') return { value: (a - b) / a * 100 };
  return { value: ((a - b) / Math.abs(b)) * 100 };
}

function compileKpiGrid(slide: Slide, slot: Rect, locale: LocaleTag, single: boolean): Mark[] {
  const metrics = slide.visualData?.metrics ?? [
    { label: 'Sample Size', value: 1420, unit: 'n', delta: '+12%', context: 'Verified records' },
    { label: 'Error Delta', value: -3.5, unit: '%', delta: 'p < 0.05', context: 'Control comparison' },
    { label: 'Missing', value: 0, unit: '%', delta: '0.0', context: 'No missing fields' },
  ];
  const shown = single ? metrics.slice(0, 1) : metrics.slice(0, 6);
  const gap = 24;
  const cols = single ? 1 : Math.min(3, shown.length);
  const w = (slot.width - gap * (cols - 1)) / cols;
  const rows = Math.ceil(shown.length / cols);
  const h = (slot.height - gap * (rows - 1)) / rows;
  const marks: Mark[] = [];
  shown.forEach((m, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = slot.x + col * (w + gap);
    const y = slot.y + row * (h + gap);
    marks.push(panelBox({ x, y, width: w, height: h }, PALETTE.card, 18, 'kpi'));
    marks.push(makeText(m.label, x + 32, y + 52, 26, { weight: 700, fill: PALETTE.muted, maxWidth: w - 64, backgroundFill: PALETTE.card, targetId: 'kpi' }));
    const num = `${formatNum(locale, m.value)}${m.unit ? ' ' + m.unit : ''}`;
    marks.push(makeText(num, x + 32, y + (single ? 190 : 140), single ? 88 : 58, { weight: 700, fill: m.value < 0 ? PALETTE.accent : PALETTE.ink, maxWidth: w - 64, backgroundFill: PALETTE.card, targetId: 'kpi' }));
    if (m.delta || m.context) {
      marks.push(makeText([m.delta, m.context].filter(Boolean).join(' · '), x + 32, y + h - 36, 22, { fill: PALETTE.blue, weight: 600, maxWidth: w - 64, backgroundFill: PALETTE.card, targetId: 'kpi' }));
    }
  });
  return marks;
}

function compileGaugeOrCountdown(slide: Slide, slot: Rect, locale: LocaleTag, kind: 'thermometer' | 'countdown' | 'timer'): Mark[] {
  const dark = kind === 'countdown';
  const bg = dark ? '#243B5E' : PALETTE.card;
  const fg = dark ? PALETTE.navyText : PALETTE.ink;
  const marks: Mark[] = [panelBox(slot, bg, 18, 'widget')];
  if (kind === 'thermometer') {
    const pct = Math.max(0, Math.min(100, slide.visualData?.metrics?.[0]?.value ?? 74));
    const label = slide.visualData?.metrics?.[0]?.label ?? 'Progress';
    marks.push(makeText(`${label}: ${formatNum(locale, pct)}%`, slot.x + 48, slot.y + 92, 34, { weight: 700, backgroundFill: bg, targetId: 'widget' }));
    marks.push({ kind: 'rect', x: slot.x + 48, y: slot.y + 150, width: slot.width - 96, height: 64, radius: 32, fill: '#CBD5E1', targetId: 'widget' });
    marks.push({ kind: 'rect', x: slot.x + 48, y: slot.y + 150, width: Math.max(32, (slot.width - 96) * pct / 100), height: 64, radius: 32, fill: PALETTE.accent, targetId: 'widget' });
    marks.push(makeText('0%', slot.x + 48, slot.y + 256, 22, { fill: PALETTE.muted, backgroundFill: bg, targetId: 'widget' }));
    marks.push(makeText('100%', slot.x + slot.width - 48, slot.y + 256, 22, { align: 'end', fill: PALETTE.muted, backgroundFill: bg, targetId: 'widget' }));
    return marks;
  }
  const cd = slide.visualData?.countdown ?? { targetLabel: kind === 'countdown' ? 'Deadline' : 'Session Timer', remaining: '05:00', timezone: 'UTC', frozen: true };
  marks.push(makeText(cd.targetLabel, slot.x + slot.width / 2, slot.y + 112, 30, { align: 'middle', weight: 700, fill: fg, backgroundFill: bg, targetId: 'widget' }));
  marks.push(makeText(cd.remaining, slot.x + slot.width / 2, slot.y + slot.height * 0.56, 84, { align: 'middle', weight: 700, fill: fg, backgroundFill: bg, targetId: 'widget' }));
  marks.push(makeText(`${cd.timezone} · ${cd.frozen ? 'Static export snapshot' : 'Live'}`, slot.x + slot.width / 2, slot.y + slot.height - 48, 22, { align: 'middle', fill: dark ? PALETTE.navyMuted : PALETTE.muted, backgroundFill: bg, targetId: 'widget' }));
  return marks;
}

function compileCalculator(slide: Slide, slot: Rect, locale: LocaleTag): Mark[] {
  const calc = slide.visualData?.calculator ?? {
    label: 'Program Return',
    formula: 'roi' as const,
    inputs: [{ name: 'Benefit', value: 180, unit: 'k' }, { name: 'Cost', value: 120, unit: 'k' }],
    resultUnit: '%',
  };
  const evaluated = evaluateCalculator(calc);
  const marks: Mark[] = [panelBox(slot, PALETTE.card, 18, 'calculator')];
  const leftW = slot.width * 0.54;
  calc.inputs.forEach((inp, idx) => {
    const y = slot.y + 44 + idx * 108;
    marks.push({ kind: 'rect', x: slot.x + 32, y, width: leftW, height: 84, radius: 12, fill: PALETTE.paper, stroke: PALETTE.cardBorder, strokeWidth: 1.5, targetId: 'calculator' });
    marks.push(makeText(inp.name, slot.x + 56, y + 52, 26, { weight: 600, backgroundFill: PALETTE.paper, targetId: 'calculator' }));
    marks.push(makeText(`${formatNum(locale, inp.value)}${inp.unit ? ' ' + inp.unit : ''}`, slot.x + 32 + leftW - 24, y + 52, 28, { align: 'end', weight: 700, backgroundFill: PALETTE.paper, targetId: 'calculator' }));
  });
  const rx = slot.x + leftW + 64;
  const rw = slot.width - leftW - 96;
  marks.push({ kind: 'rect', x: rx, y: slot.y + 44, width: rw, height: slot.height - 88, radius: 16, fill: PALETTE.ink, targetId: 'calculator' });
  marks.push(makeText(calc.label, rx + 32, slot.y + 104, 26, { weight: 700, fill: PALETTE.navyMuted, maxWidth: rw - 64, backgroundFill: PALETTE.ink, targetId: 'calculator' }));
  const resultLabel = evaluated.value === null ? 'Error (÷0)' : `${formatNum(locale, evaluated.value)}${calc.resultUnit ?? ''}`;
  marks.push(makeText(resultLabel, rx + 32, slot.y + 220, 64, { weight: 700, fill: PALETTE.navyText, maxWidth: rw - 64, backgroundFill: PALETTE.ink, targetId: 'calculator' }));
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

function compileAcademicExtension(slide: Slide, slot: Rect): Mark[] | undefined {
  const id = slide.template?.id;
  if (id === 'math') {
    const eq = slide.visualData?.equation ?? { latex: 'y = \\beta_0 + \\beta_1 x + \\epsilon', caption: 'Linear regression model' };
    const marks: Mark[] = [panelBox(slot, PALETTE.card, 18, 'equation')];
    marks.push({ kind: 'rect', x: slot.x + 48, y: slot.y + 48, width: slot.width - 96, height: 180, radius: 14, fill: PALETTE.paper, stroke: PALETTE.cardBorder, strokeWidth: 2, targetId: 'equation' });
    marks.push(makeText(formatMathDisplay(eq.latex), slot.x + slot.width / 2, slot.y + 154, 42, { align: 'middle', weight: 700, maxWidth: slot.width - 144, backgroundFill: PALETTE.paper, targetId: 'equation' }));
    if (eq.caption) {
      marks.push(makeText(eq.caption, slot.x + 48, slot.y + 276, 26, { weight: 600, fill: PALETTE.muted, maxWidth: slot.width - 96, backgroundFill: PALETTE.card, targetId: 'equation' }));
    }
    (eq.variables ?? []).slice(0, 4).forEach((v, idx) => {
      marks.push(makeText(`${v.symbol}: ${v.description}`, slot.x + 48, slot.y + 334 + idx * 44, 24, { maxWidth: slot.width - 96, backgroundFill: PALETTE.card, targetId: 'equation' }));
    });
    return marks;
  }
  if (id === 'code') {
    const cb = slide.visualData?.codeBlock ?? { language: 'ts', code: 'const ok = validateScene(scene);', highlightLines: [1] };
    const lines = cb.code.split(/\r?\n/u).slice(0, 10);
    const marks: Mark[] = [panelBox(slot, '#142536', 18, 'code')];
    marks.push(makeText(cb.language.toUpperCase(), slot.x + slot.width - 32, slot.y + 42, 20, { align: 'end', weight: 700, fill: PALETTE.navyMuted, backgroundFill: '#142536', targetId: 'code' }));
    lines.forEach((line, idx) => {
      const ly = slot.y + 72 + idx * 42;
      const hl = cb.highlightLines?.includes(idx + 1);
      if (hl) marks.push({ kind: 'rect', x: slot.x + 20, y: ly - 26, width: slot.width - 40, height: 38, radius: 6, fill: '#223B54', targetId: 'code' });
      marks.push(makeText(String(idx + 1).padStart(2, ' '), slot.x + 36, ly, 22, { fill: '#94A3B8', backgroundFill: hl ? '#223B54' : '#142536', targetId: 'code' }));
      marks.push(makeText(line, slot.x + 92, ly, 22, { fill: PALETTE.navyText, maxWidth: slot.width - 132, backgroundFill: hl ? '#223B54' : '#142536', targetId: 'code' }));
    });
    return marks;
  }
  if (id === 'research-method') {
    const r = slide.visualData?.research ?? {
      question: 'Research question', method: 'Controlled study', sample: 'n = 120',
      results: 'Verified outcome', limitation: 'Scope bounded', source: 'Synthetic dataset',
    };
    const entries = [
      ['Question', r.question], ['Method', r.method], ['Sample', r.sample],
      ['Results', r.results], ['Limitation', r.limitation], ['Source', r.source],
    ];
    const w = (slot.width - 48) / 3;
    const h = (slot.height - 24) / 2;
    const marks: Mark[] = [];
    entries.forEach(([k, v], idx) => {
      const x = slot.x + (idx % 3) * (w + 24);
      const y = slot.y + Math.floor(idx / 3) * (h + 24);
      marks.push(panelBox({ x, y, width: w, height: h }, PALETTE.card, 16, 'research'));
      marks.push(makeText(k!, x + 24, y + 46, 24, { weight: 700, fill: PALETTE.accent, backgroundFill: PALETTE.card, targetId: 'research' }));
      marks.push(...wrapTextLines(v!, x + 24, y + 90, w - 48, 22, 32, 3, { backgroundFill: PALETTE.card, targetId: 'research' }));
    });
    return marks;
  }
  if (id === 'citation-list') {
    const cites = slide.visualData?.citations ?? [
      { key: '[1]', authors: 'Author, A.', year: 2025, title: 'Primary Reference', venue: 'Conf' },
    ];
    const marks: Mark[] = [panelBox(slot, PALETTE.card, 18, 'citations')];
    cites.slice(0, 6).forEach((c, idx) => {
      const y = slot.y + 64 + idx * 82;
      marks.push(makeText(`${c.key} ${c.authors} (${c.year}). ${c.title}. ${c.venue}.`, slot.x + 36, y, 22, { maxWidth: slot.width - 72, backgroundFill: PALETTE.card, targetId: 'citations' }));
    });
    return marks;
  }
  if (id === 'bilingual') {
    const bi = slide.visualData?.bilingual ?? {
      primaryLocale: 'en-US' as const, secondaryLocale: 'vi-VN' as const,
      primaryTitle: slide.title || 'English', primaryBody: slide.body || 'Primary content',
      secondaryTitle: 'Tiếng Việt', secondaryBody: 'Nội dung song ngữ',
    };
    const w = (slot.width - 24) / 2;
    const marks: Mark[] = [
      panelBox({ x: slot.x, y: slot.y, width: w, height: slot.height }, PALETTE.card, 18, 'bilingual'),
      panelBox({ x: slot.x + w + 24, y: slot.y, width: w, height: slot.height }, PALETTE.card, 18, 'bilingual'),
      makeText(bi.primaryLocale, slot.x + 32, slot.y + 46, 20, { weight: 700, fill: PALETTE.blue, backgroundFill: PALETTE.card, targetId: 'bilingual' }),
      makeText(bi.primaryTitle, slot.x + 32, slot.y + 96, 32, { weight: 700, maxWidth: w - 64, backgroundFill: PALETTE.card, targetId: 'bilingual' }),
      ...wrapTextLines(bi.primaryBody, slot.x + 32, slot.y + 150, w - 64, 26, 38, 5, { backgroundFill: PALETTE.card, targetId: 'bilingual' }),
      makeText(bi.secondaryLocale, slot.x + w + 56, slot.y + 46, 20, { weight: 700, fill: PALETTE.accent, backgroundFill: PALETTE.card, targetId: 'bilingual' }),
      makeText(bi.secondaryTitle, slot.x + w + 56, slot.y + 96, 32, { weight: 700, maxWidth: w - 64, backgroundFill: PALETTE.card, targetId: 'bilingual' }),
      ...wrapTextLines(bi.secondaryBody, slot.x + w + 56, slot.y + 150, w - 64, 26, 38, 5, { backgroundFill: PALETTE.card, targetId: 'bilingual' }),
    ];
    return marks;
  }
  if (id === 'academic-poster') {
    const items = slide.items?.slice(0, 6) ?? [];
    const w = (slot.width - 48) / 3;
    const h = (slot.height - 24) / 2;
    const marks: Mark[] = [];
    for (let i = 0; i < Math.max(3, items.length); i++) {
      const it = items[i] ?? { id: String(i), title: `Section ${i + 1}`, body: 'Poster block' };
      const x = slot.x + (i % 3) * (w + 24);
      const y = slot.y + Math.floor(i / 3) * (h + 24);
      marks.push(panelBox({ x, y, width: w, height: h }, PALETTE.card, 12, 'poster'));
      marks.push(makeText(it.title, x + 24, y + 46, 24, { weight: 700, fill: PALETTE.blue, maxWidth: w - 48, backgroundFill: PALETTE.card, targetId: 'poster' }));
      marks.push(...wrapTextLines(it.body, x + 24, y + 86, w - 48, 22, 30, 4, { backgroundFill: PALETTE.card, targetId: 'poster' }));
    }
    return marks;
  }
  return undefined;
}

function compileMediaOrEditorial(slide: Slide, slot: Rect): Mark[] | undefined {
  const id = slide.template?.id;
  if (id === 'title' || id === 'cover' || id === 'section' || id === 'headline2') {
    const marks: Mark[] = [];
    if (id === 'section') {
      marks.push(makeText(slide.visualData?.sectionNumber ?? '01', slot.x, slot.y + 72, 64, { weight: 700, fill: PALETTE.accentSoft, backgroundFill: PALETTE.navy, targetId: 'title' }));
    } else if (id === 'headline2') {
      marks.push({ kind: 'rect', x: slot.x, y: slot.y + 24, width: 220, height: 10, radius: 5, fill: PALETTE.accentSoft, targetId: 'title' });
    }
    return marks;
  }
  if (id === 'user_testimonial') {
    const marks: Mark[] = [panelBox(slot, PALETTE.ink, 20, 'quote')];
    marks.push(makeText('“' + (slide.body || slide.title || 'Verified study quote.') + '”', slot.x + 56, slot.y + 112, 34, { weight: 600, fill: PALETTE.navyText, maxWidth: slot.width - 112, backgroundFill: PALETTE.ink, targetId: 'quote' }));
    marks.push(makeText('— ' + (slide.visualData?.sourceLabel ?? 'Attributed Source'), slot.x + 56, slot.y + slot.height - 56, 24, { fill: PALETTE.navyMuted, maxWidth: slot.width - 112, backgroundFill: PALETTE.ink, targetId: 'quote' }));
    return marks;
  }
  if (id === 'text') {
    const items = slide.items?.slice(0, 3) ?? [];
    const marks: Mark[] = [panelBox(slot, PALETTE.card, 18, 'body')];
    items.forEach((it, idx) => {
      const y = slot.y + 64 + idx * 140;
      marks.push(makeText(it.title, slot.x + 40, y, 28, { weight: 700, maxWidth: slot.width - 80, backgroundFill: PALETTE.card, targetId: 'body' }));
      marks.push(...wrapTextLines(it.body, slot.x + 40, y + 42, slot.width - 80, 24, 34, 2, { fill: PALETTE.muted, backgroundFill: PALETTE.card, targetId: 'body' }));
    });
    return marks;
  }
  if (id === 'product_laptop') {
    const marks: Mark[] = [];
    const frameW = slot.width * 0.64;
    const frameH = slot.height - 48;
    marks.push({ kind: 'rect', x: slot.x, y: slot.y, width: frameW, height: frameH, radius: 20, fill: PALETTE.ink, targetId: 'artwork' });
    marks.push({ kind: 'rect', x: slot.x + 28, y: slot.y + 28, width: frameW - 56, height: frameH - 64, radius: 8, fill: PALETTE.paper, targetId: 'artwork' });
    marks.push(makeText('Device Viewport', slot.x + frameW / 2, slot.y + frameH / 2, 30, { align: 'middle', weight: 700, backgroundFill: PALETTE.paper, targetId: 'artwork' }));
    const cx = slot.x + frameW + 32;
    (slide.items ?? []).slice(0, 3).forEach((it, idx) => {
      marks.push(makeText(`• ${it.title}`, cx, slot.y + 64 + idx * 112, 24, { weight: 700, maxWidth: slot.width - frameW - 40, backgroundFill: PALETTE.paper, targetId: 'artwork' }));
      marks.push(makeText(it.body, cx, slot.y + 100 + idx * 112, 20, { fill: PALETTE.muted, maxWidth: slot.width - frameW - 40, backgroundFill: PALETTE.paper, targetId: 'artwork' }));
    });
    return marks;
  }
  if (id === 'image' || id === 'collage' || id === 'textgrid_photos' || id === 'textgrid_carousel' || id === 'logogrid' || id === 'team' || id === 'long_bio' || id === 'contactus' || id === 'video') {
    const items = (slide.items ?? []).slice(0, id === 'collage' ? 6 : id === 'image' || id === 'video' || id === 'long_bio' || id === 'contactus' ? 2 : 4);
    const cols = id === 'image' || id === 'video' ? 1 : id === 'long_bio' || id === 'contactus' ? 2 : Math.min(3, Math.max(2, items.length));
    const gap = 24;
    const w = (slot.width - gap * (cols - 1)) / cols;
    const rows = Math.max(1, Math.ceil(Math.max(1, items.length) / cols));
    const h = (slot.height - gap * (rows - 1)) / rows;
    const marks: Mark[] = [];
    for (let i = 0; i < Math.max(1, items.length); i++) {
      const it = items[i] ?? { id: String(i), title: id, body: 'Media caption' };
      const x = slot.x + (i % cols) * (w + gap);
      const y = slot.y + Math.floor(i / cols) * (h + gap);
      marks.push(panelBox({ x, y, width: w, height: h }, PALETTE.card, 16, 'artwork'));
      marks.push({ kind: 'rect', x: x + 20, y: y + 20, width: w - 40, height: Math.max(64, h - 104), radius: 12, fill: '#DCE6F2', targetId: 'artwork' });
      const badge = id === 'video' ? '▶ Local Video Poster' : id === 'logogrid' ? 'Logo Slot' : id === 'team' ? 'Portrait' : it.title;
      marks.push(makeText(badge, x + w / 2, y + Math.max(64, h - 104) / 2 + 28, 24, { align: 'middle', weight: 700, fill: PALETTE.ink, maxWidth: w - 64, backgroundFill: '#DCE6F2', targetId: 'artwork' }));
      marks.push(makeText(it.body || it.title, x + 24, y + h - 32, 22, { weight: 600, maxWidth: w - 48, backgroundFill: PALETTE.card, targetId: 'artwork' }));
    }
    return marks;
  }
  if (id === 'slidePlaceholder' || id === 'web-view' || id === 'authoring') {
    const marks: Mark[] = [panelBox(slot, PALETTE.card, 18, 'widget')];
    const msg = id === 'slidePlaceholder'
      ? (slide.visualData?.placeholder?.message ?? 'Draft placeholder awaiting final generation')
      : id === 'web-view'
        ? (slide.visualData?.mediaMeta?.url ?? 'Offline web reference card (network disabled)')
        : 'Classic freeform authoring canvas';
    marks.push(makeText(msg, slot.x + slot.width / 2, slot.y + slot.height / 2, 26, { align: 'middle', weight: 600, maxWidth: slot.width - 96, backgroundFill: PALETTE.card, targetId: 'widget' }));
    return marks;
  }
  return undefined;
}

export function compileWidgetOrAcademicTemplate(slide: Slide, slot: Rect, locale: LocaleTag): Mark[] | undefined {
  switch (slide.template?.id) {
    case 'big-numbers':
      return compileKpiGrid(slide, slot, locale, false);
    case 'action-number':
      return compileKpiGrid(slide, slot, locale, true);
    case 'thermometer':
    case 'countdown':
    case 'timer':
      return compileGaugeOrCountdown(slide, slot, locale, slide.template.id);
    case 'roi_calculator':
      return compileCalculator(slide, slot, locale);
    default:
      return compileAcademicExtension(slide, slot) ?? compileMediaOrEditorial(slide, slot);
  }
}
