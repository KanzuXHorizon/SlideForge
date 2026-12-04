import { chartKpiComposition, linkedStatisticValueKey, waterfallStages, type LocaleTag, type Slide } from '@slideforge/contracts';
import { chartSeriesColor, chartSeriesDash, measureText, seriesRoleColor, wrapMeasuredText } from '@slideforge/design-tokens';
import type { Mark, Rect } from '@slideforge/scene';
import { verticalValueAxis } from './chart-axis.js';
import { endpointGutter, endpointMarks } from './line-labels.js';
import {
  contrastTextFor,
  extractCategoriesAndSeries,
  formatMeasure,
  formatNum,
  formatPercentPoints,
  hasPrefixedTarget,
  makeText,
  plotBox,
  resolveSlideTheme,
  slideMotionTargets,
  type SlideThemeSpec,
} from './shared.js';

export type DataValidationIssue = { code: 'INVALID_PIE_VALUE' | 'NON_MONOTONIC_FUNNEL' | 'MISSING_DATA'; message: string };

function hasChartInput(slide: Slide): boolean {
  const visual = slide.visualData;
  switch (slide.template?.id) {
    case 'chart_column':
    case 'compare_vertical_bars':
    case 'chart_bar':
    case 'compare_horizontal_bars':
    case 'arrow_bars':
    case 'chart_line':
    case 'chart_area':
    case 'heatmap':
    case 'radar':
      return visual?.series?.length
        ? visual.series.some(({ values }) => values.some((value) => value !== null))
        : slide.rows.length > 0;
    case 'chart_waterfall':
      return waterfallStages(slide).length > 0;
    case 'chart_pie':
    case 'slicechart':
    case 'radial_bar_chart':
    case 'compare_radial_bars':
    case 'compare_circles':
    case 'visual_percentage':
    case 'compare_vertical_pictograph':
      return slide.rows.length > 0;
    case 'xygraph':
      return Boolean(visual?.points?.length);
    case 'boxplot':
      return Boolean(visual?.boxes?.length);
    case 'histogram':
      return Boolean(visual?.bins?.length);
    case 'world_map':
      return Boolean(visual?.regions?.length);
    case 'wordCloud':
      return Boolean(slide.items?.some(({ title }) => title.trim()));
    default:
      return true;
  }
}

export function validateChartData(slide: Slide): DataValidationIssue[] {
  if (!hasChartInput(slide)) return [{ code: 'MISSING_DATA', message: 'Add source data for this chart.' }];
  const issues: DataValidationIssue[] = [];
  const id = slide.template?.id;
  if (id === 'chart_pie' || id === 'slicechart') {
    const vals = slide.rows.map((r) => r.value);
    if (vals.some((v) => v < 0) || (vals.length > 0 && vals.every((v) => v === 0))) {
      issues.push({ code: 'INVALID_PIE_VALUE', message: 'Pie and ring charts require non-negative values with a positive total.' });
    }
  }
  if (id === 'funnel' || id === 'horizontal-funnel') {
    for (let i = 1; i < slide.rows.length; i++) {
      if (slide.rows[i]!.value > slide.rows[i - 1]!.value) {
        issues.push({ code: 'NON_MONOTONIC_FUNNEL', message: 'Funnel stage values increase downstream.' });
        break;
      }
    }
  }
  return issues;
}

function sourceAttributionMarks(slide: Slide, slot: Rect, theme: SlideThemeSpec, bg: string): Mark[] {
  const source = slide.visualData?.sourceLabel?.trim();
  if (!source || slot.width < 880) return [];
  return [
    makeText(source, slot.x + slot.width - 28, slot.y + 42, 20, {
      align: 'end',
      weight: 400,
      maxWidth: Math.min(540, slot.width * 0.42),
      fill: theme.muted,
      backgroundFill: bg,
      targetId: 'chart',
      textRole: 'chart',
    }),
  ];
}

function legendMarks(
  series: ReadonlyArray<{ name: string; color?: string; dash?: string }>,
  x: number,
  y: number,
  theme: SlideThemeSpec,
  bg: string,
  options: { width?: number; trend?: boolean } = {},
) {
  const marks: Mark[] = [];
  const { width, trend } = options;
  const entries = width === undefined ? series.slice(0, 5) : series;
  const denseTrend = trend && series.length > 6;
  const labelOffset = denseTrend ? 54 : trend ? 34 : 22;
  const itemGap = 22;
  const labelWidth = width === undefined ? undefined : Math.max(22,
    Math.min(240, Math.floor(width / Math.min(5, entries.length || 1)) - labelOffset - itemGap));
  let cx = x;
  let row = 0;
  entries.forEach((s, idx) => {
    const color = s.color ?? chartSeriesColor(theme, idx);
    const labelOptions = { weight: 600, fill: theme.ink, backgroundFill: bg,
      targetId: 'chart', maxWidth: labelWidth } as const;
    const measuredLabel = makeText(s.name, 0, 0, 22, labelOptions);
    const itemWidth = labelOffset + measuredLabel.bounds.width;
    if (width !== undefined && cx !== x && cx - x + itemWidth > width) {
      cx = x;
      row += 1;
    }
    const cy = y + row * 34;
    if (trend) {
      if (denseTrend || s.dash) {
        marks.push({ kind: 'line', x1: cx, x2: cx + (denseTrend ? 44 : 24), y1: cy - 7, y2: cy - 7,
          stroke: color, strokeWidth: 4, strokeDasharray: s.dash ?? chartSeriesDash(idx, series.length)?.join(' '), targetId: 'chart' });
      } else {
        marks.push({ kind: 'rect', x: cx, y: cy - 9, width: 24, height: 4, radius: 2, fill: color, targetId: 'chart' });
      }
    } else {
      marks.push({ kind: 'rect', x: cx, y: cy - 13, width: 13, height: 13, radius: 3, fill: color, targetId: 'chart' });
    }
    marks.push(makeText(measuredLabel.text, cx + labelOffset, cy, 22, labelOptions));
    cx += itemWidth + itemGap;
  });
  return { marks, extraHeight: row * 34 };
}

function compileColumnOrComparison(slide: Slide, slot: Rect, locale: LocaleTag, grouped: boolean, theme: SlideThemeSpec): Mark[] {
  const chartData = extractCategoriesAndSeries(slide, locale);
  const { categories } = chartData;
  const series = chartData.series.map((item, index) => ({
    ...item, color: item.color ?? (index === 0 ? slide.chartStyle?.accent : undefined),
  }));
  const { bg, marks } = plotBox(slot, theme, slide, 'chart');
  const sources = series.length <= 3 ? sourceAttributionMarks(slide, slot, theme, bg) : [];
  const source = sources[0];
  const legendWidth = source?.kind === 'text' ? source.bounds.x - slot.x - 60 : slot.width - 72;
  const showLegend = slide.chartStyle?.showLegend ?? series.length > 1;
  const legend = legendMarks(showLegend ? series : [], slot.x + 36, slot.y + 42, theme, bg, { width: legendWidth });
  marks.push(...legend.marks, ...sources);
  const allVals = series.flatMap((s) => s.values.filter((v): v is number => v !== null));
  const min = Math.min(0, ...allVals);
  const max = Math.max(0, ...allVals);
  // Reserve headroom above top bar & below lowest negative bar so value labels never intersect bars.
  const legendSpace = showLegend ? 36 + legend.extraHeight : 0;
  const axis = verticalValueAxis(slot, slot.y + 88 + legendSpace,
    Math.max(80, slot.height - (min < 0 ? 196 : 160) - legendSpace), min, max, locale, theme, bg);
  const zeroY = axis.position(0);
  marks.push(...axis.marks);
  const colGroupW = axis.width / Math.max(1, categories.length);
  const barCount = grouped ? series.length : 1;
  const gap = Math.min(6, colGroupW / (barCount * 4));
  const groupWidth = colGroupW - Math.min(28, colGroupW * 0.22);
  const barW = Math.min(92, (groupWidth - (barCount - 1) * gap) / barCount);
  const showValues = barCount === 1 || barW >= 44;
  const labelStride = Math.max(1, Math.ceil(70 / colGroupW));
  const finalCategory = categories.length - 1;
  categories.forEach((cat, ci) => {
    const cx = axis.x + ci * colGroupW + colGroupW / 2;
    if (ci === 0 || ci === finalCategory || (ci % labelStride === 0 && finalCategory - ci >= labelStride)) {
      marks.push(makeText(cat, cx, slot.y + slot.height - 36, 22, {
        align: 'middle', weight: 600, maxWidth: Math.max(22, Math.min(colGroupW * labelStride - 12,
          2 * (slot.x + slot.width - cx - 12))), fill: theme.ink, backgroundFill: bg, targetId: 'chart',
      }));
    }
    series.forEach((s, si) => {
      const val = s.values[ci];
      if (val === null || val === undefined) return;
      const color = s.color ?? chartSeriesColor(theme, si);
      const valueY = axis.position(val);
      const h = Math.abs(zeroY - valueY);
      const bx = cx - (barCount * barW + (barCount - 1) * gap) / 2 + si * (barW + gap);
      const by = Math.min(valueY, zeroY);
      const barRadius = theme.surfaceStyle === 'swiss-sharp' ? 0 : 5;
      if (h > 0 || !showValues) {
        marks.push({ kind: 'rect', x: bx, y: h === 0 ? zeroY - 1 : by, width: barW, height: Math.max(2, h),
          radius: barRadius, fill: color, barBaseY: zeroY, targetId: 'chart' });
      }
      if (!showValues) return;
      const labelY = val >= 0 ? by - 10 : by + h + 24;
      marks.push(makeText(formatNum(locale, val), bx + barW / 2, labelY, 22, {
        align: 'middle', weight: 700, tabularNums: true, fill: theme.ink, backgroundFill: bg, targetId: 'chart',
      }));
    });
  });
  return marks;
}

function compileHorizontalBars(slide: Slide, slot: Rect, locale: LocaleTag, rankedArrows: boolean, theme: SlideThemeSpec): Mark[] {
  const { categories, series } = extractCategoriesAndSeries(slide, locale);
  const granularChart = hasPrefixedTarget(slideMotionTargets(slide), 'chart:');
  const containerTarget = granularChart ? 'chart:container' : 'chart';
  const { bg, marks } = plotBox(slot, theme, slide, containerTarget);
  const unit = slide.visualData?.valueUnit ?? '';
  const hasSource = Boolean(slide.visualData?.sourceLabel?.trim());

  // 2-series comparison dumbbell chart
  if (slide.template?.id === 'compare_horizontal_bars' && series.length >= 2) {
    const s0 = series[0]!;
    const s1 = series[1]!;
    const c0 = s0.color ?? theme.muted;
    const c1 = s1.color ?? theme.accent;
    marks.push(...legendMarks([
      { name: s0.name, color: c0 },
      { name: s1.name, color: c1 },
    ], slot.x + 36, slot.y + 42, theme, bg).marks);
    marks.push(...sourceAttributionMarks(slide, slot, theme, bg));

    const vals0 = s0.values.map((v) => v ?? 0);
    const vals1 = s1.values.map((v) => v ?? 0);
    const all = [...vals0, ...vals1];
    const rawMin = Math.min(...all);
    const rawMax = Math.max(...all);
    const padSpan = Math.max(1, rawMax - rawMin) * 0.12;
    const min = rawMin >= 0 ? Math.max(0, rawMin - padSpan) : rawMin - padSpan;
    const max = rawMax + padSpan;
    const span = max - min || 1;

    const topY = slot.y + 88;
    const barAreaX = slot.x + 280;
    const barAreaW = slot.width - 490;
    const rowH = Math.min(88, (slot.height - 116) / Math.max(1, categories.length));
    const px = (v: number) => barAreaX + ((v - min) / span) * barAreaW;

    categories.forEach((cat, idx) => {
      const y = topY + idx * rowH;
      const midY = y + rowH / 2;
      const v0 = vals0[idx] ?? 0;
      const v1 = vals1[idx] ?? 0;
      const x0 = px(v0);
      const x1 = px(v1);
      marks.push(makeText(cat, slot.x + 28, midY + 8, 24, {
        weight: 600, maxWidth: 236, fill: theme.ink, backgroundFill: bg, targetId: 'chart',
      }));
      marks.push({
        kind: 'line', x1: barAreaX, y1: midY, x2: barAreaX + barAreaW, y2: midY,
        stroke: theme.border, strokeWidth: 1.5, targetId: 'chart',
      });
      marks.push({
        kind: 'line', x1: x0, y1: midY, x2: x1, y2: midY,
        stroke: c1, strokeWidth: 6, strokeLinecap: 'round', targetId: 'chart',
      });
      marks.push({
        kind: 'ellipse', x: x0 - 11, y: midY - 11, width: 22, height: 22,
        fill: bg, stroke: c0, strokeWidth: 3.5, targetId: 'chart',
      });
      marks.push({
        kind: 'ellipse', x: x1 - 12, y: midY - 12, width: 24, height: 24,
        fill: c1, stroke: bg, strokeWidth: 2, targetId: 'chart',
      });
      const v0Shift = x0 <= x1 ? -14 : 14;
      const v1Shift = x1 >= x0 ? 14 : -14;
      marks.push(makeText(formatMeasure(locale, v0, unit), x0 + v0Shift, midY - 14, 20, {
        align: 'middle', weight: 600, tabularNums: true, fill: theme.muted, backgroundFill: bg, targetId: 'chart', textRole: 'chart',
      }));
      marks.push(makeText(formatMeasure(locale, v1, unit), x1 + v1Shift, midY - 14, 20, {
        align: 'middle', weight: 700, tabularNums: true, fill: theme.ink, backgroundFill: bg, targetId: 'chart', textRole: 'chart',
      }));
      const delta = v1 - v0;
      const sign = delta > 0 ? '+' : delta < 0 ? '−' : '';
      const deltaText = `${sign}${formatMeasure(locale, Math.abs(delta), unit)}`;
      marks.push(makeText(deltaText, slot.x + slot.width - 28, midY + 8, 22, {
        align: 'end', weight: 700, tabularNums: true, fill: delta >= 0 ? c1 : theme.muted, backgroundFill: bg, targetId: 'chart',
      }));
    });
    return marks;
  }

  const topReserve = hasSource ? 52 : 24;
  if (hasSource) marks.push(...sourceAttributionMarks(slide, slot, theme, bg));
  const values = series[0]?.values.map((v) => v ?? 0) ?? [];
  const pairs = categories.map((label, i) => ({ label, value: values[i] ?? 0 }));
  if (rankedArrows) pairs.sort((a, b) => b.value - a.value);
  const min = Math.min(0, ...pairs.map((p) => p.value));
  const max = Math.max(0, ...pairs.map((p) => p.value));
  const span = max - min || 1;
  const barAreaX = slot.x + 280;
  const barAreaW = slot.width - 440;
  const baseline = barAreaX + barAreaW * (-min / span);
  const maxRowH = pairs.length <= 4 ? 116 : 82;
  const availH = Math.max(120, slot.height - topReserve - 28);
  const rowH = Math.min(maxRowH, availH / Math.max(1, pairs.length));
  const blockH = rowH * pairs.length;
  const startY = slot.y + topReserve + (pairs.length <= 4 ? Math.max(0, Math.round((availH - blockH) * 0.35)) : 0);
  const barPad = Math.max(10, Math.round((rowH - Math.min(62, Math.max(16, rowH - 20))) / 2));
  marks.push({ kind: 'line', x1: baseline, y1: startY, x2: baseline, y2: startY + blockH, stroke: theme.muted, strokeWidth: 2, targetId: containerTarget });
  pairs.forEach((p, idx) => {
    const barTarget = granularChart ? `chart:bar:${idx}` : 'chart';
    const y = startY + 4 + idx * rowH;
    const center = y + rowH / 2 + 8;
    const w = (Math.abs(p.value) / span) * barAreaW;
    const bx = p.value >= 0 ? baseline : baseline - w;
    const color = p.value >= 0 ? theme.series[idx % theme.series.length]! : theme.muted;
    marks.push(makeText(p.label, slot.x + 28, center, 24, { weight: 600, maxWidth: 236, fill: theme.ink, backgroundFill: bg, targetId: barTarget }));
    if (w > 2) {
      if (rankedArrows && p.value > 0) {
        const tip = Math.min(24, w * 0.25);
        marks.push({
          kind: 'polygon',
          points: [[bx, y + barPad], [bx + w - tip, y + barPad], [bx + w, y + rowH / 2], [bx + w - tip, y + rowH - barPad], [bx, y + rowH - barPad]],
          fill: color,
          targetId: barTarget,
        });
      } else {
        marks.push({
          kind: 'rect', x: bx, y: y + barPad, width: w, height: rowH - barPad * 2,
          radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 6, fill: color, barBase: baseline, targetId: barTarget,
        });
      }
    }
    marks.push(makeText(formatNum(locale, p.value), slot.x + slot.width - 28, center, 24, {
      align: 'end', weight: 700, tabularNums: true, fill: theme.ink, backgroundFill: bg, targetId: barTarget,
    }));
  });
  return marks;
}

function compileLineOrArea(slide: Slide, slot: Rect, locale: LocaleTag, area: boolean, theme: SlideThemeSpec): Mark[] {
  const { categories, series } = extractCategoriesAndSeries(slide, locale);
  const style = slide.chartStyle;
  const chartKpi = chartKpiComposition(slide);
  const linkedEndpoint = chartKpi?.placement === 'endpoint' ? chartKpi : undefined;
  const reference = style?.referenceLine;
  const unit = slide.visualData?.valueUnit;
  const { bg, marks } = plotBox(slot, theme, slide, 'chart');
  const showLegend = style?.showLegend ?? series.length > 1;
  const coloredSeries = series.map((item, index) => ({
    ...item,
    dash: chartKpi && series.length === 2 && index !== chartKpi.seriesIndex ? '10 7' : undefined,
    color: chartKpi
      ? (index === chartKpi.seriesIndex ? theme.accentAccessible : seriesRoleColor(theme, index, chartKpi.seriesIndex))
      : item.color ?? (index === 0 ? style?.accent : undefined) ?? seriesRoleColor(theme, index, style?.focusSeriesIndex ?? undefined),
  }));
  const sources = (chartKpi || (!style?.showEndLabels && coloredSeries.length <= 3)) ? sourceAttributionMarks(slide, slot, theme, bg) : [];
  const source = sources[0];
  const legendWidth = source?.kind === 'text' ? source.bounds.x - slot.x - 60 : slot.width - 72;
  const legend = legendMarks(showLegend ? coloredSeries : [], slot.x + 36, slot.y + 42, theme, bg, { width: legendWidth, trend: true });
  marks.push(...legend.marks, ...sources);
  if (reference) marks.push(makeText(`${reference.label} · ${formatMeasure(locale, reference.value, unit)}`,
    slot.x + 36, slot.y + (showLegend ? 80 + legend.extraHeight : 42), 22,
    { weight: 600, maxWidth: slot.width - 72, fill: theme.muted, backgroundFill: bg, targetId: 'chart' }));
  const y = slot.y + (reference && showLegend ? 116 : 82) + legend.extraHeight;
  const height = slot.y + slot.height - y - 72;
  const allVals = series.flatMap((s) => s.values.filter((v): v is number => v !== null));
  if (reference) allVals.push(reference.value);
  const min = Math.min(0, ...allVals);
  const max = Math.max(0, ...allVals);
  const endpoints = coloredSeries.flatMap((item, index) => {
    const last = item.values.findLastIndex((value, position) => value !== null && position < categories.length);
    if (last < 0) return [];
    const value = item.values[last]!;
    const current = last === categories.length - 1;
    return [{ index, last, value, current, text: `${item.name} · ${formatMeasure(locale, value, unit)}${current ? '' : ` (${categories[last]})`}` }];
  });
  const labels = linkedEndpoint
    ? endpoints.filter(({ index }) => index === linkedEndpoint.seriesIndex).map((point) => ({
      ...point, text: linkedEndpoint.stat.label,
    }))
    : style?.showEndLabels ? endpoints : [];
  const metric = linkedEndpoint && {
    text: formatMeasure(locale, linkedEndpoint.value, unit),
    sharedKey: linkedStatisticValueKey(linkedEndpoint.stat.id),
  };
  const gutter = endpointGutter(labels.map(({ text }) => text), slot.width, metric?.text);
  const lastCategoryWidth = Math.min(120, measureText(categories.at(-1) ?? '', 22, 400).width);
  const insetRight = Math.max(0, Math.ceil(lastCategoryWidth / 2) + 12 - 40 - gutter);
  const axis = verticalValueAxis({ ...slot, width: slot.width - gutter - insetRight }, y, height, min, max, locale, theme, bg);
  const plot: Rect = { x: axis.x, y, width: axis.width, height };
  const zeroY = axis.position(0);
  marks.push(...axis.marks);
  if (reference) {
    const refY = axis.position(reference.value);
    for (let x = plot.x; x < plot.x + plot.width; x += 20) {
      marks.push({ kind: 'line', x1: x, y1: refY, x2: Math.min(x + 12, plot.x + plot.width), y2: refY,
        stroke: theme.muted, strokeWidth: 2, targetId: 'chart' });
    }
  }

  const stepX = categories.length > 1 ? plot.width / (categories.length - 1) : plot.width / 2;
  const labelStride = Math.max(1, Math.ceil(100 / Math.max(1, stepX)));
  const finalCategory = categories.length - 1;
  categories.forEach((cat, i) => {
    if (i !== finalCategory && i !== 0 && (i % labelStride !== 0 || finalCategory - i < labelStride)) return;
    const cx = categories.length > 1 ? plot.x + i * stepX : plot.x + plot.width / 2;
    const maxWidth = Math.max(1, Math.min(stepX * labelStride - 16, 2 * (cx - slot.x - 12),
      2 * (slot.x + slot.width - cx - 12)));
    marks.push(makeText(cat, cx, plot.y + plot.height + 36, 22, {
      align: 'middle', weight: 400, maxWidth, fill: theme.muted, backgroundFill: bg, targetId: 'chart',
    }));
  });
  coloredSeries.forEach((s, si) => {
    const color = s.color;
    const focus = style?.focusSeriesIndex;
    const muted = focus != null && coloredSeries[focus] && focus !== si;
    const opacity = muted && !chartKpi ? 0.66 : 1;
    const last = labels.find(({ index }) => index === si)?.last;
    let segment: Array<{ x: number; y: number; index: number }> = [];
    const flush = () => {
      if (segment.length >= 2) {
        const d = segment.map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(' ');
        if (area) {
          const areaD = `${d} L ${segment.at(-1)!.x.toFixed(1)} ${zeroY.toFixed(1)} L ${segment[0]!.x.toFixed(1)} ${zeroY.toFixed(1)} Z`;
          marks.push({ kind: 'path', d: areaD, fill: color, opacity: 0.22 * opacity, bounds: plot, targetId: 'chart' });
        }
        marks.push({ kind: 'path', d, stroke: color, strokeWidth: focus === si ? 6 : 4, strokeLinejoin: 'round',
          strokeLinecap: 'round', strokeDasharray: s.dash ?? chartSeriesDash(si, coloredSeries.length)?.join(' '),
          opacity, bounds: plot, targetId: 'chart' });
      }
      for (const pt of segment) {
        const endLabel = pt.index === last;
        const radius = endLabel ? 9 : 6;
        marks.push({ kind: 'ellipse', x: pt.x - radius, y: pt.y - radius,
          width: 2 * radius, height: 2 * radius, fill: endLabel ? color : bg, stroke: color, strokeWidth: 3, opacity, targetId: 'chart' });
      }
      segment = [];
    };
    s.values.forEach((val, ci) => {
      if (val === null || val === undefined) {
        flush();
        return;
      }
      const x = categories.length > 1 ? plot.x + ci * stepX : plot.x + plot.width / 2;
      const y = axis.position(val);
      segment.push({ x, y, index: ci });
    });
    flush();
  });
  marks.push(...endpointMarks(labels.map(({ text, value, current }) => ({
    text, current: current && categories.length > 1, y: axis.position(value),
    ...(metric && { color: theme.accentAccessible, metric }),
  })),
    plot, gutter, theme, bg));
  return marks;
}

function compileWaterfall(slide: Slide, slot: Rect, locale: LocaleTag, theme: SlideThemeSpec): Mark[] {
  const stages = waterfallStages(slide);
  if (!stages.length) return [];
  let running = 0;
  const steps = stages.map((stage) => {
    const start = stage.kind === 'change' ? running : 0;
    if ('value' in stage) running += stage.value;
    return { label: stage.label, start, end: running, value: 'value' in stage ? stage.value : running, role: stage.kind };
  });
  if (steps.at(-1)?.role !== 'total') {
    steps.push({ label: locale === 'vi-VN' ? 'Tổng' : 'Total', start: 0, end: running, value: running, role: 'total' });
  }

  const { bg, marks } = plotBox(slot, theme, slide, 'chart');
  marks.push(...sourceAttributionMarks(slide, slot, theme, bg));
  const boundsVals = steps.flatMap((s) => [s.start, s.end, 0]);
  const domain = [Math.min(...boundsVals), Math.max(...boundsVals)] as const;
  let axis = verticalValueAxis(slot, slot.y + 82, Math.max(80, slot.height - 192), ...domain, locale, theme, bg);
  const labels = steps.map(({ label }) => wrapMeasuredText(label, axis.width / steps.length - 10, 22, 600));
  const bottomReserve = 28 * Math.max(0, ...labels.map((lines) => lines.length - 1));
  if (bottomReserve) {
    axis = verticalValueAxis(slot, slot.y + 82, Math.max(80, slot.height - 192 - bottomReserve), ...domain, locale, theme, bg);
  }
  marks.push(...axis.marks);
  const colW = axis.width / steps.length;
  const barW = Math.min(110, colW * 0.58);
  const center = (index: number) => axis.x + (index + 0.5) * colW;
  for (const [index, step] of steps.slice(0, -1).entries()) {
    const y = axis.position(step.end);
    marks.push({
      kind: 'line', x1: center(index) + barW / 2, y1: y,
      x2: center(index + 1) - barW / 2, y2: y, stroke: theme.muted, strokeWidth: 1.5, targetId: 'chart',
    });
  }
  steps.forEach((step, idx) => {
    const cx = center(idx);
    const y1 = axis.position(step.start);
    const y2 = axis.position(step.end);
    const top = Math.min(y1, y2);
    const height = Math.abs(y2 - y1);
    const isChange = step.role === 'change';
    const subtotal = step.role === 'subtotal';
    const fill = isChange ? (step.value < 0 ? theme.negative : theme.positive) : step.role === 'opening' ? theme.muted : theme.ink;
    if (height > 0) {
      marks.push({ kind: 'rect', x: cx - barW / 2, y: top, width: barW, height, barBaseY: y1,
        radius: isChange && theme.surfaceStyle !== 'swiss-sharp' ? 4 : 0, fill: subtotal ? 'none' : fill,
        stroke: subtotal ? fill : undefined, strokeWidth: subtotal ? 3 : undefined, targetId: 'chart' });
    } else {
      marks.push({ kind: 'line', x1: cx - barW / 2, y1, x2: cx + barW / 2, y2,
        stroke: fill, strokeWidth: 3, targetId: 'chart' });
    }
    const sign = step.value < 0 ? '−' : isChange && step.value > 0 ? '+' : '';
    const labelY = step.value < 0 ? Math.max(y1, y2) + 26 : top - 10;
    marks.push(makeText(sign + formatMeasure(locale, Math.abs(step.value), slide.visualData?.valueUnit), cx, labelY, 22, {
      align: 'middle', weight: 700, tabularNums: true, fill: theme.ink, backgroundFill: bg, targetId: 'chart',
    }));
    marks.push(...labels[idx]!.map((line, index) => makeText(line, cx, slot.y + slot.height - 36 - bottomReserve + index * 28, 22, {
      align: 'middle', weight: 600, fill: theme.ink, backgroundFill: bg, targetId: 'chart',
    })));
  });
  return marks;
}

function arcPath(cx: number, cy: number, rOuter: number, rInner: number, a0: number, a1: number): string {
  const large = a1 - a0 > Math.PI ? 1 : 0;
  const x0 = cx + rOuter * Math.cos(a0);
  const y0 = cy + rOuter * Math.sin(a0);
  const x1 = cx + rOuter * Math.cos(a1);
  const y1 = cy + rOuter * Math.sin(a1);
  if (rInner <= 0) {
    return `M ${cx.toFixed(1)} ${cy.toFixed(1)} L ${x0.toFixed(1)} ${y0.toFixed(1)} A ${rOuter} ${rOuter} 0 ${large} 1 ${x1.toFixed(1)} ${y1.toFixed(1)} Z`;
  }
  const ix1 = cx + rInner * Math.cos(a1);
  const iy1 = cy + rInner * Math.sin(a1);
  const ix0 = cx + rInner * Math.cos(a0);
  const iy0 = cy + rInner * Math.sin(a0);
  return `M ${x0.toFixed(1)} ${y0.toFixed(1)} A ${rOuter} ${rOuter} 0 ${large} 1 ${x1.toFixed(1)} ${y1.toFixed(1)} L ${ix1.toFixed(1)} ${iy1.toFixed(1)} A ${rInner} ${rInner} 0 ${large} 0 ${ix0.toFixed(1)} ${iy0.toFixed(1)} Z`;
}

function compilePieOrDonut(slide: Slide, slot: Rect, locale: LocaleTag, donut: boolean, theme: SlideThemeSpec): Mark[] {
  const rows = slide.rows;
  const { bg, marks } = plotBox(slot, theme, slide, 'chart');
  const valid = rows.every((r) => r.value >= 0);
  const total = rows.reduce((s, r) => s + Math.max(0, r.value), 0);
  if (!valid || total <= 0) {
    marks.push(makeText(locale === 'vi-VN' ? 'Dữ liệu biểu đồ tròn phải không âm và có tổng dương.' : 'Pie data must be non-negative with positive total.',
      slot.x + slot.width / 2, slot.y + slot.height / 2, 26, { align: 'middle', weight: 600, fill: theme.negative, backgroundFill: bg, targetId: 'chart' }));
    return marks;
  }
  const rOuter = Math.min(slot.height * 0.4, slot.width * 0.24, 240);
  const rInner = donut ? rOuter * 0.56 : 0;
  const cx = slot.x + slot.width * 0.34;
  const cy = slot.y + slot.height / 2;
  let angle = -Math.PI / 2;
  rows.forEach((row, idx) => {
    const share = row.value / total;
    const sweep = Math.max(0.01, share * Math.PI * 2);
    const color = theme.series[idx % theme.series.length]!;
    marks.push({
      kind: 'path',
      d: arcPath(cx, cy, rOuter, rInner, angle, angle + sweep - 0.015),
      fill: color,
      bounds: { x: cx - rOuter, y: cy - rOuter, width: rOuter * 2, height: rOuter * 2 },
      targetId: 'chart',
    });
    const ly = slot.y + 80 + idx * 66;
    const lx = slot.x + slot.width * 0.62;
    marks.push({ kind: 'rect', x: lx, y: ly - 22, width: 28, height: 28, radius: 6, fill: color, targetId: 'chart' });
    marks.push(makeText(`${row.label}: ${formatNum(locale, row.value)} (${formatPercentPoints(locale, share * 100, 0)})`, lx + 42, ly, 24, {
      weight: 600, tabularNums: true, maxWidth: slot.width * 0.34, fill: theme.ink, backgroundFill: bg, targetId: 'chart',
    }));
    angle += sweep;
  });
  if (donut) {
    marks.push(makeText(formatNum(locale, total), cx, cy + 12, 34, { align: 'middle', weight: 700, tabularNums: true, fill: theme.ink, backgroundFill: bg, targetId: 'chart' }));
  }
  return marks;
}

function compileRadialBars(slide: Slide, slot: Rect, locale: LocaleTag, theme: SlideThemeSpec): Mark[] {
  const rows = slide.rows;
  const { bg, marks } = plotBox(slot, theme, slide, 'chart');
  const max = Math.max(1, ...rows.map((r) => Math.abs(r.value)));
  const cx = slot.x + slot.width * 0.35;
  const cy = slot.y + slot.height / 2;
  const maxR = Math.min(slot.height * 0.42, slot.width * 0.25, 240);
  const ringStep = maxR / Math.max(2, rows.length + 1);
  rows.forEach((row, idx) => {
    const rOuter = maxR - idx * ringStep;
    const rInner = Math.max(24, rOuter - ringStep * 0.72);
    const sweep = Math.max(0.2, Math.abs(row.value) / max * Math.PI * 1.75);
    const color = theme.series[idx % theme.series.length]!;
    marks.push({
      kind: 'path',
      d: arcPath(cx, cy, rOuter, rInner, -Math.PI / 2, -Math.PI / 2 + sweep),
      fill: color,
      bounds: { x: cx - rOuter, y: cy - rOuter, width: rOuter * 2, height: rOuter * 2 },
      targetId: 'chart',
    });
    const ly = slot.y + 84 + idx * 62;
    const lx = slot.x + slot.width * 0.64;
    marks.push({ kind: 'rect', x: lx, y: ly - 20, width: 24, height: 24, radius: 5, fill: color, targetId: 'chart' });
    marks.push(makeText(`${row.label}: ${formatNum(locale, row.value)}`, lx + 36, ly, 24, {
      weight: 600, tabularNums: true, maxWidth: slot.width * 0.32, fill: theme.ink, backgroundFill: bg, targetId: 'chart',
    }));
  });
  return marks;
}

function compileScatter(slide: Slide, slot: Rect, locale: LocaleTag, theme: SlideThemeSpec): Mark[] {
  const points = slide.visualData?.points ?? [];
  const { bg, marks } = plotBox(slot, theme, slide, 'chart');
  const plot: Rect = { x: slot.x + 110, y: slot.y + 48, width: slot.width - 200, height: slot.height - 116 };
  const xs = points.map((p) => p.x).concat([0]);
  const ys = points.map((p) => p.y).concat([0]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const sx = (x: number) => plot.x + plot.width * ((x - minX) / (maxX - minX || 1));
  const sy = (y: number) => plot.y + plot.height * ((maxY - y) / (maxY - minY || 1));
  marks.push({ kind: 'line', x1: plot.x, y1: sy(0), x2: plot.x + plot.width, y2: sy(0), stroke: theme.ink, strokeWidth: 2, targetId: 'chart' });
  marks.push({ kind: 'line', x1: sx(0), y1: plot.y, x2: sx(0), y2: plot.y + plot.height, stroke: theme.ink, strokeWidth: 2, targetId: 'chart' });
  marks.push(makeText(formatNum(locale, minX), plot.x, plot.y + plot.height + 32, 22, { fill: theme.muted, backgroundFill: bg, targetId: 'chart' }));
  marks.push(makeText(formatNum(locale, maxX), plot.x + plot.width, plot.y + plot.height + 32, 22, { align: 'end', fill: theme.muted, backgroundFill: bg, targetId: 'chart' }));
  points.forEach((pt, idx) => {
    const px = sx(pt.x);
    const py = sy(pt.y);
    const r = Math.min(24, Math.max(10, (pt.size ?? 14) * 0.8));
    marks.push({ kind: 'ellipse', x: px - r, y: py - r, width: r * 2, height: r * 2, fill: theme.series[idx % theme.series.length]!, opacity: 0.85, targetId: 'chart' });
    if (pt.label) {
      const placeLeft = px > plot.x + plot.width - 90;
      marks.push(makeText(pt.label, placeLeft ? px - r - 8 : px + r + 8, py + 8, 22, {
        align: placeLeft ? 'end' : 'start', weight: 600, fill: theme.ink, backgroundFill: bg, targetId: 'chart',
      }));
    }
  });
  return marks;
}

function compileProportionalCircles(slide: Slide, slot: Rect, locale: LocaleTag, theme: SlideThemeSpec): Mark[] {
  const rows = slide.rows;
  const { bg, marks } = plotBox(slot, theme, slide, 'chart');
  const max = Math.max(1, ...rows.map((r) => Math.max(0, r.value)));
  const colW = (slot.width - 64) / rows.length;
  const maxR = Math.min(colW * 0.36, slot.height * 0.32, 140);
  const cy = slot.y + slot.height * 0.44;
  rows.forEach((row, idx) => {
    const cx = slot.x + 32 + idx * colW + colW / 2;
    const r = Math.max(14, maxR * Math.sqrt(Math.max(0, row.value) / max));
    const color = theme.series[idx % theme.series.length]!;
    marks.push({ kind: 'ellipse', x: cx - r, y: cy - r, width: r * 2, height: r * 2, fill: color, targetId: 'chart' });
    marks.push(makeText(row.label, cx, slot.y + slot.height - 64, 24, { align: 'middle', weight: 600, maxWidth: colW - 12, fill: theme.ink, backgroundFill: bg, targetId: 'chart' }));
    marks.push(makeText(formatNum(locale, row.value), cx, slot.y + slot.height - 30, 22, { align: 'middle', fill: theme.muted, backgroundFill: bg, targetId: 'chart' }));
  });
  return marks;
}

function compilePictograph(slide: Slide, slot: Rect, locale: LocaleTag, theme: SlideThemeSpec): Mark[] {
  const rows = slide.rows.slice(0, 3);
  const { bg, marks } = plotBox(slot, theme, slide, 'chart');
  const rowH = Math.min(130, (slot.height - 80) / rows.length);
  rows.forEach((row, ri) => {
    const clamped = Math.max(0, Math.min(100, row.value));
    const filled = Math.round(clamped / 10);
    const y = slot.y + 36 + ri * rowH;
    marks.push(makeText(`${row.label}: ${formatPercentPoints(locale, row.value)}`, slot.x + 36, y + 40, 24, {
      weight: 600, maxWidth: 340, fill: theme.ink, backgroundFill: bg, targetId: 'chart',
    }));
    for (let i = 0; i < 10; i++) {
      marks.push({
        kind: 'rect', x: slot.x + 420 + i * 74, y: y + 10, width: 52, height: 52,
        radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 10,
        fill: i < filled ? theme.series[ri % theme.series.length]! : theme.border,
        targetId: 'chart',
      });
    }
  });
  marks.push(makeText(locale === 'vi-VN' ? 'Quy ước làm tròn: mỗi ô = 10% (làm tròn gần nhất)' : 'Rounding policy: 1 icon = 10% (nearest integer)',
    slot.x + 36, slot.y + slot.height - 22, 20, { fill: theme.muted, backgroundFill: bg, targetId: 'chart' }));
  return marks;
}

function compileHeatmap(slide: Slide, slot: Rect, locale: LocaleTag, theme: SlideThemeSpec): Mark[] {
  const { categories, series } = extractCategoriesAndSeries(slide, locale);
  const { bg, marks } = plotBox(slot, theme, slide, 'chart');
  const cols = categories.length;
  const rows = series.length;
  const leftPad = 170;
  const topPad = 70;
  const cellW = Math.min(260, (slot.width - leftPad - 48) / Math.max(1, cols));
  const cellH = Math.min(100, (slot.height - topPad - 70) / Math.max(1, rows));
  const vals = series.flatMap((s) => s.values.filter((v): v is number => v !== null));
  const min = Math.min(0, ...vals);
  const max = Math.max(1, ...vals);
  categories.forEach((cat, ci) => {
    marks.push(makeText(cat, slot.x + leftPad + ci * cellW + cellW / 2, slot.y + 44, 22, {
      align: 'middle', weight: 700, fill: theme.ink, backgroundFill: bg, targetId: 'chart',
    }));
  });
  series.forEach((s, ri) => {
    const ry = slot.y + topPad + ri * cellH;
    marks.push(makeText(s.name, slot.x + leftPad - 18, ry + cellH / 2 + 8, 22, {
      align: 'end', weight: 600, maxWidth: 140, fill: theme.ink, backgroundFill: bg, targetId: 'chart',
    }));
    categories.forEach((_, ci) => {
      const val = s.values[ci];
      const cx = slot.x + leftPad + ci * cellW;
      const ratio = val === null || val === undefined ? -1 : (val - min) / (max - min || 1);
      const fill = ratio < 0
        ? theme.surfaceAlt
        : ratio > 0.66
          ? theme.accent
          : ratio > 0.33
            ? theme.series[1]!
            : theme.accentSoft;
      const txtFill = contrastTextFor(fill);
      marks.push({
        kind: 'rect', x: cx + 4, y: ry + 4, width: cellW - 8, height: cellH - 8,
        radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 8, fill, targetId: 'chart',
      });
      marks.push(makeText(val === null || val === undefined ? (locale === 'vi-VN' ? 'Không có' : 'N/A') : formatNum(locale, val), cx + cellW / 2, ry + cellH / 2 + 8, 22, {
        align: 'middle', weight: 700, tabularNums: true, fill: txtFill, backgroundFill: fill, targetId: 'chart',
      }));
    });
  });
  return marks;
}

function compileRadar(slide: Slide, slot: Rect, locale: LocaleTag, theme: SlideThemeSpec): Mark[] {
  const { categories, series } = extractCategoriesAndSeries(slide, locale);
  const { bg, marks } = plotBox(slot, theme, slide, 'chart');
  const cx = slot.x + slot.width * 0.38;
  const cy = slot.y + slot.height / 2;
  const radius = Math.min(slot.height * 0.36, 210);
  const count = Math.max(3, categories.length);
  const maxVal = Math.max(100, ...series.flatMap((s) => s.values.filter((v): v is number => v !== null)));
  for (const ring of [0.33, 0.66, 1]) {
    marks.push({ kind: 'ellipse', x: cx - radius * ring, y: cy - radius * ring, width: radius * 2 * ring, height: radius * 2 * ring, fill: 'none', stroke: theme.grid, strokeWidth: 1.5, targetId: 'chart' });
  }
  categories.forEach((cat, i) => {
    const angle = -Math.PI / 2 + (i * Math.PI * 2) / count;
    const ax = cx + radius * Math.cos(angle);
    const ay = cy + radius * Math.sin(angle);
    marks.push({ kind: 'line', x1: cx, y1: cy, x2: ax, y2: ay, stroke: theme.grid, strokeWidth: 1.5, targetId: 'chart' });
    const lx = cx + (radius + 32) * Math.cos(angle);
    const ly = cy + (radius + 32) * Math.sin(angle) + 8;
    marks.push(makeText(cat, lx, ly, 22, { align: 'middle', weight: 600, fill: theme.ink, backgroundFill: bg, targetId: 'chart' }));
  });
  series.forEach((s, si) => {
    const color = s.color ?? theme.series[si % theme.series.length]!;
    const pts = categories.map((_, i) => {
      const val = Math.max(0, s.values[i] ?? 0) / maxVal;
      const angle = -Math.PI / 2 + (i * Math.PI * 2) / count;
      return [cx + radius * val * Math.cos(angle), cy + radius * val * Math.sin(angle)] as const;
    });
    marks.push({ kind: 'polygon', points: pts, fill: color, opacity: 0.25, stroke: color, strokeWidth: 3, targetId: 'chart' });
  });
  marks.push(...legendMarks(series, slot.x + slot.width * 0.66, slot.y + 80, theme, bg).marks);
  return marks;
}

function compileBoxplot(slide: Slide, slot: Rect, locale: LocaleTag, theme: SlideThemeSpec): Mark[] {
  const boxes = slide.visualData?.boxes ?? [];
  const { bg, marks } = plotBox(slot, theme, slide, 'chart');
  const plot: Rect = { x: slot.x + 110, y: slot.y + 52, width: slot.width - 150, height: slot.height - 124 };
  const min = Math.min(...boxes.map((b) => b.min));
  const max = Math.max(...boxes.map((b) => b.max));
  const span = max - min || 1;
  const toY = (v: number) => plot.y + plot.height * ((max - v) / span);
  marks.push({ kind: 'line', x1: plot.x, y1: plot.y, x2: plot.x, y2: plot.y + plot.height, stroke: theme.ink, strokeWidth: 2, targetId: 'chart' });
  const colW = plot.width / boxes.length;
  boxes.forEach((b, idx) => {
    const cx = plot.x + idx * colW + colW / 2;
    const boxW = Math.min(90, colW * 0.45);
    const boxFill = theme.series[idx % theme.series.length]!;
    marks.push({ kind: 'line', x1: cx, y1: toY(b.max), x2: cx, y2: toY(b.min), stroke: theme.ink, strokeWidth: 3, targetId: 'chart' });
    marks.push({
      kind: 'rect', x: cx - boxW / 2, y: toY(b.q3), width: boxW, height: Math.max(4, toY(b.q1) - toY(b.q3)),
      radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 6, fill: boxFill, targetId: 'chart',
    });
    marks.push({ kind: 'line', x1: cx - boxW / 2, y1: toY(b.median), x2: cx + boxW / 2, y2: toY(b.median), stroke: contrastTextFor(boxFill), strokeWidth: 3, targetId: 'chart' });
    marks.push(makeText(`${b.label} (${formatNum(locale, b.median)})`, cx, plot.y + plot.height + 34, 22, {
      align: 'middle', weight: 600, fill: theme.ink, backgroundFill: bg, targetId: 'chart',
    }));
  });
  return marks;
}

function compileHistogram(slide: Slide, slot: Rect, locale: LocaleTag, theme: SlideThemeSpec): Mark[] {
  const bins = slide.visualData?.bins ?? [];
  const { bg, marks } = plotBox(slot, theme, slide, 'chart');
  const plot: Rect = { x: slot.x + 110, y: slot.y + 52, width: slot.width - 150, height: slot.height - 124 };
  const drawTop = plot.y + 36;
  const drawHeight = Math.max(80, plot.height - 38);
  const max = Math.max(1, ...bins.map((b) => b.count));
  const binW = plot.width / bins.length;
  bins.forEach((bin, idx) => {
    const h = (bin.count / max) * drawHeight;
    const bx = plot.x + idx * binW + 2;
    const by = drawTop + drawHeight - h;
    marks.push({ kind: 'rect', x: bx, y: by, width: binW - 4, height: Math.max(2, h), fill: theme.series[1] ?? theme.accent, targetId: 'chart' });
    marks.push(makeText(formatNum(locale, bin.count), bx + (binW - 4) / 2, by - 10, 22, {
      align: 'middle', weight: 700, fill: theme.ink, backgroundFill: bg, targetId: 'chart',
    }));
    marks.push(makeText(bin.label, bx + (binW - 4) / 2, plot.y + plot.height + 34, 22, {
      align: 'middle', weight: 600, fill: theme.ink, backgroundFill: bg, targetId: 'chart',
    }));
  });
  return marks;
}

function compileWordCloud(slide: Slide, slot: Rect, theme: SlideThemeSpec): Mark[] {
  const terms = (slide.items ?? []).map(({ title }) => title.trim()).filter(Boolean);
  const { bg, marks } = plotBox(slot, theme, slide, 'chart');
  const cols = Math.min(3, terms.length);
  const colWidth = slot.width / cols;
  const rowHeight = slot.height / Math.ceil(terms.length / cols);
  terms.forEach((term, idx) => {
    const size = Math.max(24, 48 - idx * 3);
    const lineHeight = size + 8;
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const cx = slot.x + (col + 0.5) * colWidth;
    const cy = slot.y + (row + 0.5) * rowHeight;
    const lines = wrapMeasuredText(term, colWidth - 32, size, 700);
    const limit = Math.max(1, Math.floor((rowHeight - 20) / lineHeight));
    const visible = lines.slice(0, limit);
    const baseline = cy - (visible.length - 1) * lineHeight / 2 + size * 0.3;
    visible.forEach((text, line) => {
      const mark = makeText(text, cx, baseline + line * lineHeight, size, {
        align: 'middle', weight: 700, fill: theme.series[idx % theme.series.length]!, backgroundFill: bg, targetId: 'chart',
      });
      marks.push(lines.length > limit && line === visible.length - 1 ? { ...mark, truncated: true } : mark);
    });
  });
  return marks;
}

function compileWorldMap(slide: Slide, slot: Rect, locale: LocaleTag, theme: SlideThemeSpec): Mark[] {
  const regions = slide.visualData?.regions ?? [];
  const byIso = new Map(regions.map((r) => [r.iso, r]));
  const { marks } = plotBox(slot, theme, slide, 'chart');
  const mapBoxes: Array<{ iso: 'NA' | 'SA' | 'EU' | 'AF' | 'AS' | 'OC'; x: number; y: number; w: number; h: number }> = [
    { iso: 'NA', x: 0.08, y: 0.14, w: 0.22, h: 0.30 },
    { iso: 'SA', x: 0.16, y: 0.50, w: 0.14, h: 0.34 },
    { iso: 'EU', x: 0.42, y: 0.14, w: 0.18, h: 0.22 },
    { iso: 'AF', x: 0.42, y: 0.40, w: 0.18, h: 0.36 },
    { iso: 'AS', x: 0.64, y: 0.14, w: 0.28, h: 0.38 },
    { iso: 'OC', x: 0.74, y: 0.58, w: 0.16, h: 0.22 },
  ];
  for (const b of mapBoxes) {
    const region = byIso.get(b.iso);
    const fill = region ? theme.accent : theme.surfaceAlt;
    const textFill = contrastTextFor(fill);
    const rx = slot.x + b.x * slot.width;
    const ry = slot.y + b.y * slot.height;
    const rw = b.w * slot.width;
    const rh = b.h * slot.height;
    marks.push({ kind: 'rect', x: rx, y: ry, width: rw, height: rh, radius: theme.surfaceStyle === 'swiss-sharp' ? 0 : 14, fill, stroke: theme.border, strokeWidth: 1, targetId: 'chart' });
    const label = region ? `${b.iso}: ${formatNum(locale, region.value)}` : b.iso;
    marks.push(makeText(label, rx + rw / 2, ry + rh / 2 + 8, 22, {
      align: 'middle', weight: 700, fill: textFill, backgroundFill: fill, targetId: 'chart',
    }));
  }
  return marks;
}

export function compileChartTemplate(
  slide: Slide,
  slot: Rect,
  locale: LocaleTag,
  theme: SlideThemeSpec = resolveSlideTheme(),
): Mark[] | undefined {
  if (!hasChartInput(slide)) return [makeText(
    locale === 'vi-VN' ? 'Chưa có dữ liệu biểu đồ' : 'No chart data',
    slot.x + slot.width / 2, slot.y + slot.height / 2, 28,
    { align: 'middle', fill: theme.muted, backgroundFill: theme.background, targetId: 'chart-empty' },
  )];
  switch (slide.template?.id) {
    case 'chart_column':
    case 'compare_vertical_bars':
      return compileColumnOrComparison(slide, slot, locale, true, theme);
    case 'chart_bar':
    case 'compare_horizontal_bars':
      return compileHorizontalBars(slide, slot, locale, false, theme);
    case 'arrow_bars':
      return compileHorizontalBars(slide, slot, locale, true, theme);
    case 'chart_line':
      return compileLineOrArea(slide, slot, locale, false, theme);
    case 'chart_area':
      return compileLineOrArea(slide, slot, locale, true, theme);
    case 'chart_waterfall':
      return compileWaterfall(slide, slot, locale, theme);
    case 'chart_pie':
      return compilePieOrDonut(slide, slot, locale, false, theme);
    case 'slicechart':
      return compilePieOrDonut(slide, slot, locale, true, theme);
    case 'radial_bar_chart':
    case 'compare_radial_bars':
      return compileRadialBars(slide, slot, locale, theme);
    case 'xygraph':
      return compileScatter(slide, slot, locale, theme);
    case 'compare_circles':
      return compileProportionalCircles(slide, slot, locale, theme);
    case 'visual_percentage':
    case 'compare_vertical_pictograph':
      return compilePictograph(slide, slot, locale, theme);
    case 'heatmap':
      return compileHeatmap(slide, slot, locale, theme);
    case 'radar':
      return compileRadar(slide, slot, locale, theme);
    case 'boxplot':
      return compileBoxplot(slide, slot, locale, theme);
    case 'histogram':
      return compileHistogram(slide, slot, locale, theme);
    case 'wordCloud':
      return compileWordCloud(slide, slot, theme);
    case 'world_map':
      return compileWorldMap(slide, slot, locale, theme);
    default:
      return undefined;
  }
}
