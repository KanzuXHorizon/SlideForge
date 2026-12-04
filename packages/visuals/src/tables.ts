import { resolveTableData, tableLimits, type LocaleTag, type Slide } from '@slideforge/contracts';
import { measureText, type FontWeight } from '@slideforge/design-tokens';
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

function computeProportionalColWidths(
  headers: string[],
  rows: Array<Array<string | number | null>>,
  locale: LocaleTag,
  availW: number,
  headerSize: number,
  bodySize: number,
): number[] {
  const cols = Math.max(1, headers.length);
  if (cols === 1) return [availW];
  const pad = 36;
  const minW = Math.min(Math.max(115, availW * 0.13), Math.floor(availW / cols));
  const maxW = Math.max(availW / cols, availW * 0.6);
  const desired = headers.map((header, ci) => {
    const headerW = measureText(header.normalize('NFC'), headerSize, 700).width + pad;
    let maxCellW = headerW;
    for (const row of rows) {
      const cell = row[ci];
      const text = cell === null || cell === undefined ? '—' : typeof cell === 'number' ? formatNum(locale, cell, 12) : cell;
      const w = measureText(text.normalize('NFC'), bodySize, ci === 0 ? 600 : 400).width + pad;
      if (w > maxCellW) maxCellW = w;
    }
    return Math.max(minW, Math.min(availW * 0.72, maxCellW));
  });

  // Iterative water-filling so min/max column bounds hold and widths sum strictly to availW.
  const widths = new Array<number>(cols).fill(0);
  const fixed = new Array<boolean>(cols).fill(false);
  let remainingW = availW;
  let remainingDesired = desired.reduce((sum, w) => sum + w, 0);

  for (let iter = 0; iter < cols; iter += 1) {
    let clampedAny = false;
    for (let ci = 0; ci < cols; ci += 1) {
      if (fixed[ci]) continue;
      const raw = remainingDesired > 0 ? (desired[ci]! / remainingDesired) * remainingW : remainingW / Math.max(1, cols - iter);
      if (raw < minW) {
        widths[ci] = minW;
        fixed[ci] = true;
        clampedAny = true;
      } else if (raw > maxW) {
        widths[ci] = maxW;
        fixed[ci] = true;
        clampedAny = true;
      }
    }
    if (!clampedAny) break;
    remainingW = availW - widths.reduce((sum, w, ci) => sum + (fixed[ci] ? w : 0), 0);
    remainingDesired = desired.reduce((sum, w, ci) => sum + (fixed[ci] ? 0 : w), 0);
  }

  for (let ci = 0; ci < cols; ci += 1) {
    if (!fixed[ci]) {
      widths[ci] = remainingDesired > 0 ? (desired[ci]! / remainingDesired) * remainingW : remainingW / Math.max(1, cols);
    }
  }
  const rounded = widths.map((w) => Math.round(w));
  const diff = availW - rounded.reduce((sum, w) => sum + w, 0);
  if (diff !== 0) {
    let widest = 0;
    for (let ci = 1; ci < cols; ci += 1) if (rounded[ci]! > rounded[widest]!) widest = ci;
    rounded[widest] = Math.max(minW, rounded[widest]! + diff);
  }
  return rounded;
}

function splitCellLines(
  text: string,
  maxWidth: number,
  size: number,
  weight: FontWeight,
  maxLines: number,
): string[] {
  const words = text.normalize('NFC').trim().split(/\s+/u).filter(Boolean);
  if (!words.length) return [''];
  const lines: string[] = [];
  let current = '';
  for (let idx = 0; idx < words.length; idx += 1) {
    const word = words[idx]!;
    const candidate = current ? `${current} ${word}` : word;
    if (!current || measureText(candidate, size, weight).width <= maxWidth) {
      current = candidate;
    } else if (lines.length + 1 < maxLines) {
      lines.push(current);
      current = word;
    } else {
      // Push remaining words into the final line so makeText ellipsis-truncates cleanly if still wider.
      current = `${current} ${words.slice(idx).join(' ')}`;
      break;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function compileTable(slide: Slide, slot: Rect, locale: LocaleTag, theme: SlideThemeSpec): Mark[] {
  const table = resolveTableData(slide, locale);
  const cols = Math.max(1, table.headers.length);
  const rows = table.rows.slice(0, tableLimits.displayedRows);
  const alignments = table.headers.map((_, ci) => {
    const explicit = table.align?.[ci];
    if (explicit) return explicit;
    const occupied = table.rows.map((row) => row[ci]).filter((cell) => cell !== null && cell !== undefined);
    return occupied.length > 0 && occupied.every((cell) => typeof cell === 'number') ? 'right' : 'left';
  });
  const source = slide.visualData?.sourceLabel?.trim();
  let sourceReserve = source || table.rows.length > rows.length ? 42 : 0;
  const availW = slot.width - 48;
  let availH = Math.max(180, slot.height - 48 - sourceReserve);
  const x0 = slot.x + 24;
  const y0 = slot.y + 24;

  const compactSpacious = rows.length <= 4 && availH >= 420;
  const headerSize = compactSpacious ? 26 : 22;
  const headerLineH = Math.round(headerSize * 1.32);
  const initialBodySize = compactSpacious ? 24 : rows.length >= 6 ? 20 : 21;

  function computeLayout(candidateBodySize: number, maxCellLines: number) {
    const candidateLineH = Math.round(candidateBodySize * 1.35);
    const colWidths = computeProportionalColWidths(table.headers, rows, locale, availW, headerSize, candidateBodySize);
    const colStarts: number[] = [];
    let cursorX = x0;
    for (const w of colWidths) {
      colStarts.push(cursorX);
      cursorX += w;
    }
    const headerWrapped = table.headers.map((text, ci) =>
      splitCellLines(text, Math.max(40, colWidths[ci]! - 28), headerSize, 700, 2));
    const rowWrapped = rows.map((row, ri) => {
      const isHighlighted = table.highlightRow === ri;
      const isSummary = Boolean(table.summaryRow) && ri === table.rows.length - 1;
      return table.headers.map((_, ci) => {
        const cell = row[ci];
        const text = cell === null || cell === undefined ? '—' : typeof cell === 'number' ? formatNum(locale, cell, 12) : cell;
        const bold = ci === 0 || isHighlighted || isSummary;
        return {
          raw: text,
          numeric: typeof cell === 'number',
          bold,
          lines: splitCellLines(text, Math.max(40, colWidths[ci]! - 28), candidateBodySize, bold ? 700 : 400, maxCellLines),
        };
      });
    });

    const naturalHeaderH = Math.max(52, Math.max(...headerWrapped.map((l) => l.length)) * headerLineH + 22);
    const naturalRowHeights = rowWrapped.map((cells) => {
      const maxLines = Math.max(1, ...cells.map((c) => c.lines.length));
      return Math.max(48, maxLines * candidateLineH + 22);
    });
    const minHeaderH = naturalHeaderH - 12;
    const minRowHeights = naturalRowHeights.map((height) => height - 12);
    const allMinH = minHeaderH + minRowHeights.reduce((sum, height) => sum + height, 0);
    let candidateReserve = sourceReserve;
    let candidateAvailH = availH;
    if (allMinH > candidateAvailH && !candidateReserve) {
      candidateReserve = 42;
      candidateAvailH = Math.max(180, slot.height - 48 - candidateReserve);
    }
    let usedMinH = minHeaderH;
    let shown = 0;
    for (const height of minRowHeights) {
      if (usedMinH + height > candidateAvailH) break;
      usedMinH += height;
      shown += 1;
    }
    const overflowCells = rowWrapped.slice(0, shown).reduce((count, cells) =>
      count + cells.filter((cell, ci) =>
        cell.lines.some((line) => measureText(line, candidateBodySize, cell.bold ? 700 : 400).width > Math.max(40, colWidths[ci]! - 28)),
      ).length, 0);
    return {
      bodySize: candidateBodySize,
      bodyLineH: candidateLineH,
      colWidths,
      colStarts,
      headerWrapped,
      rowWrapped,
      naturalHeaderH,
      naturalRowHeights,
      minHeaderH,
      minRowHeights,
      usedMinH,
      shown,
      sourceReserve: candidateReserve,
      availH: candidateAvailH,
      overflowCells,
    };
  }

  const attempts = [
    { size: initialBodySize, maxLines: 3 },
    { size: initialBodySize, maxLines: 4 },
    ...(initialBodySize > 20 ? [{ size: 20, maxLines: 4 }] : []),
    ...(initialBodySize > 18 ? [{ size: 18, maxLines: 4 }] : []),
  ];
  let best = computeLayout(attempts[0]!.size, attempts[0]!.maxLines);
  if (best.overflowCells > 0) {
    const baselineShown = best.shown;
    for (const attempt of attempts.slice(1)) {
      const candidate = computeLayout(attempt.size, attempt.maxLines);
      if (candidate.shown < baselineShown) continue;
      if (candidate.overflowCells < best.overflowCells) {
        best = candidate;
        if (best.overflowCells === 0) break;
      }
    }
  }

  const {
    bodySize, bodyLineH, colWidths, colStarts, headerWrapped, rowWrapped,
    naturalHeaderH, naturalRowHeights, minHeaderH, minRowHeights, usedMinH, shown,
  } = best;
  sourceReserve = best.sourceReserve;
  availH = best.availH;
  const omittedRows = table.rows.length - shown;
  const rowLimit = omittedRows ? (locale === 'vi-VN'
    ? `Hiển thị ${shown}/${table.rows.length} dòng`
    : `Showing ${shown} of ${table.rows.length} rows`) : undefined;
  const footer = [rowLimit, source].filter(Boolean).join(' · ');
  const visibleHeights = naturalRowHeights.slice(0, shown);
  const totalNaturalH = naturalHeaderH + visibleHeights.reduce((sum, h) => sum + h, 0);

  let headerH = naturalHeaderH;
  let rowHeights = visibleHeights;
  if (totalNaturalH > availH) {
    const padding = Math.floor((availH - usedMinH) / (shown + 1));
    headerH = minHeaderH + padding;
    rowHeights = minRowHeights.slice(0, shown).map((height) => height + padding);
  } else {
    // Distribute comfortable breathing room without stretching a compact table over the entire slide.
    const maxExtra = rows.length <= 4 ? 26 : 14;
    const extraPerRow = Math.min(maxExtra, Math.floor((availH - totalNaturalH) / (shown + 1)));
    headerH += extraPerRow;
    rowHeights = rowHeights.map((h) => h + extraPerRow);
  }

  const allRowHeights = [headerH, ...rowHeights];
  const gridHeight = allRowHeights.reduce((sum, h) => sum + h, 0);
  const avgRowH = gridHeight / Math.max(1, allRowHeights.length);
  const tableBoxH = Math.min(slot.height, Math.round(48 + gridHeight + sourceReserve));

  const grid: TableGrid = {
    x: x0, y: y0, width: availW, height: gridHeight,
    rowHeight: avgRowH, colWidths, rowHeights: allRowHeights,
    headerSize, bodySize,
    omittedRows, border: theme.border, rows: [],
  };
  const marks: Mark[] = [{ ...surfaceBox({ ...slot, height: tableBoxH }, theme, 'table'), tableGrid: grid }];
  const headerFill = theme.accent;
  const headerInk = contrastTextFor(headerFill);
  marks.push({
    kind: 'rect', x: x0, y: y0, width: availW, height: headerH,
    radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 10, fill: headerFill, targetId: 'table',
  });

  function addCellLines(
    row: TableGrid['rows'][number],
    ci: number,
    text: string,
    lines: string[],
    y: number,
    rh: number,
    bg: string,
    color: string,
    bold: boolean,
    size: number,
    lineHeight: number,
    numeric = false,
  ) {
    const align = alignments[ci] ?? 'left';
    const al = align === 'right' ? 'end' : align === 'center' ? 'middle' : 'start';
    const cw = colWidths[ci]!;
    const cx = colStarts[ci]!;
    const tx = al === 'end' ? cx + cw - 14 : al === 'middle' ? cx + cw / 2 : cx + 14;
    row.push({ text, align, fill: bg, color, bold });
    const count = lines.length;
    const firstBaseline = count === 1
      ? y + rh / 2 + Math.round(size * 0.34)
      : y + (rh - (count - 1) * lineHeight) / 2 + Math.round(size * 0.32);
    lines.forEach((line, li) => {
      marks.push(makeText(line, tx, firstBaseline + li * lineHeight, size, {
        align: al,
        weight: bold ? 700 : 400,
        tabularNums: numeric || al === 'end',
        fill: color,
        maxWidth: li === count - 1 ? cw - 28 : undefined,
        backgroundFill: bg,
        targetId: 'table',
      }));
    });
  }

  const header: TableGrid['rows'][number] = [];
  grid.rows.push(header);
  table.headers.forEach((text, ci) =>
    addCellLines(header, ci, text, headerWrapped[ci]!, y0, headerH, headerFill, headerInk, true, headerSize, headerLineH));

  let rowY = y0 + headerH;
  rows.slice(0, shown).forEach((row, ri) => {
    const ry = rowY;
    const rh = rowHeights[ri]!;
    rowY += rh;
    const isHighlighted = table.highlightRow === ri;
    const isSummary = Boolean(table.summaryRow) && ri === table.rows.length - 1;
    const bg = isHighlighted ? theme.accentSoft : ri % 2 === 0 ? theme.background : theme.surfaceAlt;
    const cellInk = isHighlighted ? contrastTextFor(theme.accentSoft) : theme.ink;
    marks.push({ kind: 'rect', x: x0, y: ry, width: availW, height: rh, fill: bg, targetId: 'table' });
    if (isSummary) {
      marks.push({ kind: 'line', x1: x0, y1: ry, x2: x0 + availW, y2: ry, stroke: theme.ink, strokeWidth: 2, targetId: 'table' });
    } else {
      marks.push({ kind: 'line', x1: x0, y1: ry + rh, x2: x0 + availW, y2: ry + rh, stroke: theme.border, strokeWidth: 1, targetId: 'table' });
    }
    const gridRow: TableGrid['rows'][number] = [];
    grid.rows.push(gridRow);
    rowWrapped[ri]!.forEach((cell, ci) => {
      addCellLines(gridRow, ci, cell.raw, cell.lines, ry, rh, bg, cellInk, cell.bold, bodySize, bodyLineH, cell.numeric);
    });
  });

  // Subtle column hairlines for clean scannability when rows wrap across multiple lines.
  for (let ci = 1; ci < cols; ci += 1) {
    const vx = colStarts[ci]!;
    marks.push({ kind: 'line', x1: vx, y1: y0 + headerH, x2: vx, y2: y0 + gridHeight, stroke: theme.border, strokeWidth: 0.75, targetId: 'table' });
  }

  const gridParts = marks.length;
  if (footer) {
    marks.push(makeText(footer, x0, y0 + gridHeight + 30, 20, {
      fill: theme.muted, maxWidth: availW, backgroundFill: surfaceFill(theme), targetId: 'table', textRole: 'chart',
    }));
  }
  return marks.map((mark, index) => index < gridParts ? { ...mark, tableGridPart: true } : mark);
}

function compileGantt(slide: Slide, slot: Rect, locale: LocaleTag, theme: SlideThemeSpec): Mark[] {
  const vi = locale === 'vi-VN';
  const nodes = (slide.visualData?.diagram?.nodes ?? [
    { id: 'g1', label: vi ? 'Lập kế hoạch' : 'Planning', start: 0, end: 30, status: 'done' as const },
    { id: 'g2', label: vi ? 'Thực địa' : 'Fieldwork', start: 25, end: 75, status: 'active' as const },
    { id: 'g3', label: vi ? 'Rà soát' : 'Review', start: 70, end: 100, status: 'planned' as const },
  ]).slice(0, 8);
  const bg = surfaceFill(theme);
  const marks: Mark[] = [surfaceBox(slot, theme, 'diagram')];
  const leftW = 320;
  const trackX = slot.x + leftW;
  const trackW = Math.max(200, slot.width - leftW - 64);
  const yTop = slot.y + 46;
  const rowH = Math.min(84, (slot.height - 68) / Math.max(1, nodes.length));

  const coords = nodes.flatMap((n) => [n.start, n.end]).filter((v): v is number => typeof v === 'number');
  const maxRaw = coords.length ? Math.max(...coords) : 100;
  const minRaw = coords.length ? Math.min(...coords) : 0;
  const isSmallDomain = coords.length > 0 && maxRaw <= 24;
  const unit = slide.visualData?.valueUnit?.trim() || (vi ? 'T' : 'W');

  let domainMin = 0;
  let domainMax = 100;
  const ticks: Array<{ value: number; label: string }> = [];

  if (isSmallDomain) {
    domainMin = minRaw >= 1 ? Math.floor(minRaw) : Math.floor(minRaw);
    domainMax = Math.max(domainMin + 1, Math.ceil(maxRaw));
    const span = domainMax - domainMin;
    const step = span > 10 ? Math.ceil(span / 8) : 1;
    for (let t = domainMin; t <= domainMax; t += step) {
      ticks.push({ value: t, label: `${unit}${t}` });
    }
    if (ticks.at(-1)?.value !== domainMax) {
      if (domainMax - (ticks.at(-1)?.value ?? 0) < step * 0.5 && ticks.length > 1) ticks.pop();
      ticks.push({ value: domainMax, label: `${unit}${domainMax}` });
    }
  } else {
    domainMin = 0;
    domainMax = Math.max(100, Math.ceil(maxRaw || 100));
    for (let p = 0; p <= 4; p++) {
      const val = (domainMax * p) / 4;
      ticks.push({ value: val, label: `${unit}${Math.round(val)}` });
    }
  }

  const norm = (val: number) => Math.max(0, Math.min(1, (val - domainMin) / Math.max(1e-6, domainMax - domainMin)));
  const chartBottom = yTop + nodes.length * rowH;

  ticks.forEach(({ value, label }) => {
    const gx = trackX + norm(value) * trackW;
    marks.push({ kind: 'line', x1: gx, y1: yTop, x2: gx, y2: chartBottom, stroke: theme.grid, strokeWidth: 1.5, targetId: 'diagram' });
    marks.push(makeText(label, gx, slot.y + 34, 20, { align: 'middle', tabularNums: true, fill: theme.muted, backgroundFill: bg, targetId: 'diagram' }));
  });

  nodes.forEach((n, idx) => {
    const y = yTop + idx * rowH;
    const rowBg = idx % 2 === 1 ? theme.surfaceAlt : bg;
    if (idx % 2 === 1) {
      marks.push({ kind: 'rect', x: slot.x + 16, y, width: slot.width - 32, height: rowH, radius: 6, fill: rowBg, targetId: 'diagram' });
    }
    marks.push(makeText(n.label, slot.x + 28, y + rowH / 2 + 7, 22, { weight: 600, maxWidth: leftW - 48, fill: theme.ink, backgroundFill: rowBg, targetId: 'diagram' }));

    const rawS = n.start ?? idx * 20;
    const rawE = n.end ?? (n.role === 'milestone' || n.status === 'milestone' ? rawS : rawS + 25);
    const isMilestone = n.role === 'milestone' || n.status === 'milestone' || (n.start !== undefined && n.end !== undefined && n.start === n.end);

    if (isMilestone) {
      const mx = trackX + norm(rawS) * trackW;
      const my = y + rowH / 2;
      const r = Math.min(18, Math.max(12, Math.floor((rowH - 22) / 2)));
      marks.push({
        kind: 'polygon',
        points: [[mx, my - r], [mx + r, my], [mx, my + r], [mx - r, my]],
        fill: theme.accent,
        targetId: 'diagram',
      });
      const mLabel = `${unit}${rawS}`;
      const placeLeft = norm(rawS) > 0.65;
      marks.push(makeText(mLabel, placeLeft ? mx - r - 12 : mx + r + 12, my + 7, 20, {
        align: placeLeft ? 'end' : 'start',
        weight: 700,
        tabularNums: true,
        fill: theme.accentAccessible,
        backgroundFill: rowBg,
        targetId: 'diagram',
      }));
    } else {
      const bx = trackX + norm(rawS) * trackW;
      const bw = Math.max(20, (norm(rawE) - norm(rawS)) * trackW);
      const bh = Math.max(26, rowH - 24);
      const by = y + (rowH - bh) / 2;
      const fill = n.status === 'done' ? theme.positive : n.status === 'active' ? theme.accent : (theme.series[1] ?? theme.accent);
      marks.push({
        kind: 'rect', x: bx, y: by, width: bw, height: bh,
        radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 10, fill, targetId: 'diagram',
      });
      if (isSmallDomain) {
        const rangeLabel = `${unit}${rawS}–${rawE}`;
        if (measureText(rangeLabel, 20, 600).width + 20 <= bw) {
          marks.push(makeText(rangeLabel, bx + bw / 2, by + bh / 2 + 7, 20, {
            align: 'middle', weight: 600, tabularNums: true, fill: contrastTextFor(fill), backgroundFill: fill, targetId: 'diagram',
          }));
        }
      }
    }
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
