import { resolveTableData, tableLimits, type LocaleTag, type Slide } from '@slideforge/contracts';
import type { Mark, Rect, TableGrid } from '@slideforge/scene';
import {
  contrastTextFor,
  formatNum,
  makeText,
  resolveSlideTheme,
  surfaceBox,
  surfaceFill,
  type SlideThemeSpec,
} from './shared.js';

export function compileTable(slide: Slide, slot: Rect, locale: LocaleTag, theme: SlideThemeSpec): Mark[] {
  const table = resolveTableData(slide, locale);
  const cols = table.headers.length;
  const rows = table.rows.slice(0, tableLimits.displayedRows);
  const source = slide.visualData?.sourceLabel?.trim();
  const omittedRows = table.rows.length - rows.length;
  const rowLimit = omittedRows ? (locale === 'vi-VN'
    ? `Hiển thị ${rows.length}/${table.rows.length} dòng`
    : `Showing ${rows.length} of ${table.rows.length} rows`) : undefined;
  const footer = [source, rowLimit].filter(Boolean).join(' · ');
  const sourceReserve = footer ? 42 : 0;
  const colW = (slot.width - 48) / Math.max(1, cols);
  const rowH = Math.min(72, (slot.height - 48 - sourceReserve) / (rows.length + 1));
  const tableBoxH = Math.min(slot.height, Math.round(48 + (rows.length + 1) * rowH + sourceReserve));
  const x0 = slot.x + 24;
  const y0 = slot.y + 24;
  const grid: TableGrid = {
    x: x0, y: y0, width: slot.width - 48, height: (rows.length + 1) * rowH,
    rowHeight: rowH, omittedRows, border: theme.border, rows: [],
  };
  const marks: Mark[] = [{ ...surfaceBox({ ...slot, height: tableBoxH }, theme, 'table'), tableGrid: grid }];
  const headerFill = theme.accent;
  const headerInk = contrastTextFor(headerFill);
  marks.push({
    kind: 'rect', x: x0, y: y0, width: slot.width - 48, height: rowH,
    radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 10, fill: headerFill, targetId: 'table',
  });
  function addCell(row: TableGrid['rows'][number], ci: number, text: string, y: number, bg: string, color: string, bold: boolean, size: number, numeric = false) {
    const align = table.align?.[ci] ?? 'left';
    const al = align === 'right' ? 'end' : align === 'center' ? 'middle' : 'start';
    const tx = al === 'end' ? x0 + (ci + 1) * colW - 18 : al === 'middle' ? x0 + ci * colW + colW / 2 : x0 + ci * colW + 18;
    row.push({ text, align, fill: bg, color, bold });
    marks.push(makeText(text, tx, y + rowH / 2 + 8, size, { align: al, weight: bold ? 700 : 400, tabularNums: numeric || al === 'end',
      fill: color, maxWidth: colW - 28, backgroundFill: bg, targetId: 'table' }));
  }
  const header: TableGrid['rows'][number] = [];
  grid.rows.push(header);
  table.headers.forEach((text, ci) => addCell(header, ci, text, y0, headerFill, headerInk, true, 24));
  rows.forEach((row, ri) => {
    const ry = y0 + (ri + 1) * rowH;
    const isHighlighted = table.highlightRow === ri;
    const isSummary = Boolean(table.summaryRow) && ri === table.rows.length - 1;
    const bg = isHighlighted ? theme.accentSoft : ri % 2 === 0 ? theme.background : theme.surfaceAlt;
    const cellInk = isHighlighted ? contrastTextFor(theme.accentSoft) : theme.ink;
    marks.push({ kind: 'rect', x: x0, y: ry, width: slot.width - 48, height: rowH, fill: bg, targetId: 'table' });
    if (isSummary) {
      marks.push({ kind: 'line', x1: x0, y1: ry, x2: x0 + slot.width - 48, y2: ry, stroke: theme.ink, strokeWidth: 2, targetId: 'table' });
    } else {
      marks.push({ kind: 'line', x1: x0, y1: ry + rowH, x2: x0 + slot.width - 48, y2: ry + rowH, stroke: theme.border, strokeWidth: 1, targetId: 'table' });
    }
    const gridRow: TableGrid['rows'][number] = [];
    grid.rows.push(gridRow);
    table.headers.forEach((_, ci) => {
      const cell = row[ci];
      const text = cell === null || cell === undefined ? '—' : typeof cell === 'number' ? formatNum(locale, cell, 12) : cell;
      addCell(gridRow, ci, text, ry, bg, cellInk, ci === 0 || isHighlighted || isSummary, 22, typeof cell === 'number');
    });
  });
  const gridParts = marks.length;
  if (footer) {
    marks.push(makeText(footer, x0, y0 + (rows.length + 1) * rowH + 30, 20, {
      fill: theme.muted, maxWidth: slot.width - 48, backgroundFill: surfaceFill(theme), targetId: 'table', textRole: 'chart',
    }));
  }
  return marks.map((mark, index) => index < gridParts ? { ...mark, tableGridPart: true } : mark);
}

function compileGantt(slide: Slide, slot: Rect, locale: LocaleTag, theme: SlideThemeSpec): Mark[] {
  const vi = locale === 'vi-VN';
  const nodes = slide.visualData?.diagram?.nodes ?? [
    { id: 'g1', label: vi ? 'Lập kế hoạch' : 'Planning', start: 0, end: 30, status: 'done' as const },
    { id: 'g2', label: vi ? 'Thực địa' : 'Fieldwork', start: 25, end: 75, status: 'active' as const },
    { id: 'g3', label: vi ? 'Rà soát' : 'Review', start: 70, end: 100, status: 'planned' as const },
  ];
  const bg = surfaceFill(theme);
  const marks: Mark[] = [surfaceBox(slot, theme, 'diagram')];
  const leftW = 320;
  const trackX = slot.x + leftW;
  const trackW = slot.width - leftW - 48;
  const rowH = Math.min(88, (slot.height - 64) / Math.max(1, nodes.length));
  for (let p = 0; p <= 4; p++) {
    const gx = trackX + (trackW * p) / 4;
    marks.push({ kind: 'line', x1: gx, y1: slot.y + 40, x2: gx, y2: slot.y + slot.height - 24, stroke: theme.grid, strokeWidth: 1.5, targetId: 'diagram' });
    marks.push(makeText(`${vi ? 'T' : 'W'}${p * 4}`, gx, slot.y + 32, 20, { align: 'middle', tabularNums: true, fill: theme.muted, backgroundFill: bg, targetId: 'diagram' }));
  }
  nodes.slice(0, 6).forEach((n, idx) => {
    const y = slot.y + 52 + idx * rowH;
    const s = Math.max(0, Math.min(100, n.start ?? idx * 20)) / 100;
    const e = Math.max(s + 0.08, Math.min(1, (n.end ?? (idx * 20 + 30)) / 100));
    const fill = n.status === 'done' ? theme.positive : n.status === 'active' ? theme.accent : (theme.series[1] ?? theme.accent);
    marks.push(makeText(n.label, slot.x + 28, y + rowH / 2 + 6, 24, { weight: 600, maxWidth: leftW - 48, fill: theme.ink, backgroundFill: bg, targetId: 'diagram' }));
    marks.push({ kind: 'rect', x: trackX + s * trackW, y: y + 12, width: (e - s) * trackW, height: rowH - 24, radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 10, fill, targetId: 'diagram' });
  });
  return marks;
}

function compileCalendarMonth(slide: Slide, slot: Rect, locale: LocaleTag, theme: SlideThemeSpec): Mark[] {
  const vi = locale === 'vi-VN';
  const cal = slide.visualData?.calendar;
  const bg = surfaceFill(theme);
  const marks: Mark[] = [surfaceBox(slot, theme, 'calendar')];
  const header = `${cal?.monthLabel ?? (vi ? 'Tháng 11 2026' : 'November 2026')} (${cal?.timezone ?? 'UTC'})`;
  marks.push(makeText(header, slot.x + 32, slot.y + 46, 26, { weight: 700, fill: theme.ink, backgroundFill: bg, targetId: 'calendar' }));
  const days = vi ? ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const gridX = slot.x + 28;
  const gridY = slot.y + 72;
  const colW = (slot.width - 56) / 7;
  const rowH = (slot.height - 100) / 5;
  const eventsByDay = new Map((cal?.days ?? [
    { day: 4, events: [vi ? 'Kiểm toán' : 'Audit'] },
    { day: 15, events: [vi ? 'Rà soát' : 'Review'] },
  ]).map((d) => [d.day, d.events ?? []]));
  days.forEach((d, i) => {
    marks.push(makeText(d, gridX + i * colW + 12, gridY + 26, 20, { weight: 700, fill: theme.muted, backgroundFill: bg, targetId: 'calendar' }));
  });
  for (let cell = 0; cell < 28; cell++) {
    const dayNum = cell + 1;
    const col = cell % 7;
    const row = Math.floor(cell / 7) + 1;
    const x = gridX + col * colW + 3;
    const y = gridY + row * rowH - 20;
    const ev = eventsByDay.get(dayNum);
    const fill = ev?.length ? theme.accentSoft : theme.background;
    const numInk = contrastTextFor(fill);
    marks.push({ kind: 'rect', x, y, width: colW - 6, height: rowH - 8, radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 8, fill, stroke: theme.border, strokeWidth: 1, targetId: 'calendar' });
    marks.push(makeText(String(dayNum), x + 10, y + 28, 20, { weight: 700, tabularNums: true, fill: numInk, backgroundFill: fill, targetId: 'calendar' }));
    if (ev?.[0]) {
      marks.push(makeText(ev[0], x + 10, y + 58, 20, { fill: theme.isDark ? numInk : theme.accentAccessible, weight: 600, maxWidth: colW - 24, backgroundFill: fill, targetId: 'calendar' }));
    }
  }
  return marks;
}

function compileCalendarWeek(slide: Slide, slot: Rect, locale: LocaleTag, theme: SlideThemeSpec): Mark[] {
  const vi = locale === 'vi-VN';
  const events = slide.visualData?.calendar?.weekEvents ?? [
    { day: 'Mon', startHour: 9, endHour: 11, title: vi ? 'Họp lab' : 'Lab sync' },
    { day: 'Wed', startHour: 13, endHour: 15, title: vi ? 'Rà soát' : 'Review' },
    { day: 'Fri', startHour: 10, endHour: 12, title: vi ? 'Hội thảo' : 'Seminar' },
  ];
  const bg = surfaceFill(theme);
  const marks: Mark[] = [surfaceBox(slot, theme, 'calendar')];
  const dayKeys = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  const days = vi ? ['T2', 'T3', 'T4', 'T5', 'T6'] : dayKeys;
  const colW = (slot.width - 140) / days.length;
  const top = slot.y + 68;
  const bodyH = slot.height - 96;
  const radius = theme.surfaceStyle === 'swiss-sharp' ? 0 : 10;
  days.forEach((d, idx) => {
    const x = slot.x + 100 + idx * colW;
    marks.push(makeText(d, x + colW / 2, slot.y + 44, 24, { align: 'middle', weight: 700, fill: theme.ink, backgroundFill: bg, targetId: 'calendar' }));
    marks.push({ kind: 'rect', x: x + 4, y: top, width: colW - 8, height: bodyH, radius, fill: theme.background, stroke: theme.border, strokeWidth: 1, targetId: 'calendar' });
  });
  for (const hour of [8, 12, 16]) {
    const hy = top + ((hour - 8) / 10) * bodyH;
    marks.push(makeText(`${hour}:00`, slot.x + 86, hy + 20, 20, { align: 'end', tabularNums: true, fill: theme.muted, backgroundFill: bg, targetId: 'calendar' }));
  }
  events.forEach((ev, idx) => {
    const byKey = dayKeys.indexOf(ev.day);
    const byLabel = days.indexOf(ev.day);
    const di = Math.max(0, byKey >= 0 ? byKey : byLabel);
    const x = slot.x + 108 + di * colW;
    const y = top + (Math.max(0, ev.startHour - 8) / 10) * bodyH;
    const h = Math.max(44, ((ev.endHour - ev.startHour) / 10) * bodyH);
    const fill = theme.series[idx % theme.series.length]!;
    const txtFill = contrastTextFor(fill);
    marks.push({ kind: 'rect', x, y, width: colW - 16, height: h, radius, fill, targetId: 'calendar' });
    marks.push(makeText(ev.title, x + 12, y + 32, 22, { weight: 700, fill: txtFill, maxWidth: colW - 36, backgroundFill: fill, targetId: 'calendar' }));
  });
  return marks;
}

function compileKanbanOrTasks(slide: Slide, slot: Rect, locale: LocaleTag, horizontalTasks: boolean, theme: SlideThemeSpec): Mark[] {
  const vi = locale === 'vi-VN';
  const lanes = slide.visualData?.kanban ?? [
    { lane: vi ? 'Kế hoạch' : 'Planned', cards: [{ title: vi ? 'Xác định chỉ số' : 'Define metrics', percent: 25 }] },
    { lane: vi ? 'Đang làm' : 'Active', cards: [{ title: vi ? 'Kiểm tra bố cục' : 'Verify layout', percent: 70 }] },
    { lane: vi ? 'Hoàn thành' : 'Complete', cards: [{ title: vi ? 'Kiểm tra trước xuất' : 'Preflight checks', percent: 100, done: true }] },
  ];
  const bg = surfaceFill(theme);
  const radius = theme.surfaceStyle === 'swiss-sharp' ? 0 : 12;
  if (horizontalTasks) {
    const rowH = (slot.height - 24 * (lanes.length - 1)) / Math.max(1, lanes.length);
    const marks: Mark[] = [];
    lanes.forEach((lane, li) => {
      const y = slot.y + li * (rowH + 24);
      marks.push(surfaceBox({ x: slot.x, y, width: slot.width, height: rowH }, theme, 'tasks'));
      marks.push(makeText(lane.lane, slot.x + 28, y + 48, 26, { weight: 700, maxWidth: 280, fill: theme.ink, backgroundFill: bg, targetId: 'tasks' }));
      const cardW = (slot.width - 360) / Math.max(1, lane.cards.length);
      lane.cards.forEach((c, ci) => {
        const cx = slot.x + 330 + ci * cardW;
        marks.push({ kind: 'rect', x: cx, y: y + 20, width: cardW - 18, height: rowH - 40, radius, fill: theme.background, stroke: theme.border, strokeWidth: 1.5, targetId: 'tasks' });
        const badge = c.done ? '✓' : `${c.percent ?? 0}%`;
        marks.push(makeText(`${badge} ${c.title}`, cx + 18, y + rowH / 2 + 8, 22, { weight: 600, maxWidth: cardW - 48, fill: theme.ink, backgroundFill: theme.background, targetId: 'tasks' }));
      });
    });
    return marks;
  }
  const gap = 24;
  const colW = (slot.width - gap * (lanes.length - 1)) / Math.max(1, lanes.length);
  const marks: Mark[] = [];
  lanes.forEach((lane, li) => {
    const x = slot.x + li * (colW + gap);
    marks.push(surfaceBox({ x, y: slot.y, width: colW, height: slot.height }, theme, 'kanban'));
    marks.push(makeText(lane.lane, x + 24, slot.y + 46, 26, { weight: 700, maxWidth: colW - 48, fill: theme.ink, backgroundFill: bg, targetId: 'kanban' }));
    lane.cards.slice(0, 4).forEach((card, ci) => {
      const cy = slot.y + 76 + ci * 124;
      marks.push({ kind: 'rect', x: x + 20, y: cy, width: colW - 40, height: 104, radius, fill: theme.background, stroke: theme.border, strokeWidth: 1.5, targetId: 'kanban' });
      marks.push(makeText(card.title, x + 36, cy + 44, 24, { weight: 700, maxWidth: colW - 72, fill: theme.ink, backgroundFill: theme.background, targetId: 'kanban' }));
      const tag = card.done ? (vi ? 'Xong' : 'Done') : card.percent !== undefined ? `${card.percent}%` : (card.tag ?? (vi ? 'Mở' : 'Open'));
      marks.push(makeText(tag, x + 36, cy + 80, 20, { fill: card.done ? theme.positive : theme.accentAccessible, weight: 600, tabularNums: true, backgroundFill: theme.background, targetId: 'kanban' }));
    });
  });
  return marks;
}

export function compileTableOrPlanningTemplate(
  slide: Slide,
  slot: Rect,
  locale: LocaleTag,
  theme: SlideThemeSpec = resolveSlideTheme(),
): Mark[] | undefined {
  switch (slide.template?.id) {
    case 'table-v2':
      return compileTable(slide, slot, locale, theme);
    case 'gantt_chart':
      return compileGantt(slide, slot, locale, theme);
    case 'calendar-month':
      return compileCalendarMonth(slide, slot, locale, theme);
    case 'calendar-week':
      return compileCalendarWeek(slide, slot, locale, theme);
    case 'kanban':
      return compileKanbanOrTasks(slide, slot, locale, false, theme);
    case 'horizontal-task-list':
      return compileKanbanOrTasks(slide, slot, locale, true, theme);
    default:
      return undefined;
  }
}
