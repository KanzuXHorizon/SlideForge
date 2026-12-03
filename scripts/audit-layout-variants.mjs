import { mkdir, writeFile } from 'node:fs/promises';
import { sampleSlideForTemplate, describeTemplate, templateRegistry } from '../packages/templates/dist/index.js';
import { stackItemRange } from '../packages/contracts/dist/index.js';
import { slideThemeList } from '../packages/design-tokens/dist/index.js';
import { inspectSceneQuality } from '../packages/quality/dist/index.js';
import { compileSlide } from '../packages/service/dist/compile.js';
import { Studio } from '../packages/service/dist/index.js';

const studio = new Studio(':memory:');
const findings = [];
let cases = 0;
try {
  for (const { id } of templateRegistry) {
    const layouts = (describeTemplate(id).supportedLayouts ?? []).filter((layout) => layout !== 'default');
    for (const locale of ['en-US', 'vi-VN']) {
      const original = sampleSlideForTemplate(id, locale);
      for (const layout of layouts) {
        const slide = { ...original, layout };
        if (id === 'stackDiagram') slide.items = slide.items?.slice(0, stackItemRange(layout).max);
        const baseline = compileSlide({ ...slide, layout: 'default' }, undefined, locale);
        const candidate = compileSlide(slide, undefined, locale);
        const unchanged = JSON.stringify(baseline) === JSON.stringify(candidate);
        const result = studio.inspectQuality(slide, locale);
        const codes = [...new Set(result.diagnostics.map(({ code }) => code))];
        if (candidate.marks.some((mark) => mark.kind === 'text' && mark.truncated)) codes.push('TRUNCATED_VISUAL_TEXT');
        if (unchanged || codes.length) findings.push({ id, layout, locale, unchanged, codes });
        cases += 1;
      }
    }
  }
} finally {
  studio.close();
}
const report = {
  cases,
  unchanged: findings.filter(({ unchanged }) => unchanged).length,
  failed: findings.filter(({ codes }) => codes.length).length,
  boundaryChecks: [],
  findings,
};

// Boundary checks: long Vietnamese copy, max-item adaptive layouts, and empty chart MISSING_DATA
const boundaryStudio = new Studio(':memory:');
try {
  const longViItems = Array.from({ length: 5 }, (_, idx) => ({
    id: `00000000-0000-4000-8000-00000000050${idx}`,
    title: idx === 0 ? 'Nhiệm vụ ưu tiên số một trong buổi ôn tập' : `Đầu việc bổ trợ ${idx}`,
    body: 'Tập trung hoàn thiện từng nội dung có kiểm chứng rõ ràng trước khi chuyển sang phần tiếp theo của bài trình bày.',
    ...(idx === 0 ? { state: 'active' } : {}),
  }));
  for (const [id, layout, count] of [
    ['stackDiagram', 'priority-focus', 5],
    ['stackDiagram', 'compare-neutral', 2],
    ['textBoxGrid', 'bento', 4],
    ['textgrid_vertical_icons', 'open-metaphor', 3],
  ]) {
    const slide = {
      id: `boundary-${id}-${layout}`,
      title: 'Kiểm thử biên nội dung tiếng Việt dài',
      body: 'Đảm bảo các khung chữ tự động xuống dòng mà không tràn hoặc cắt bớt ký tự.',
      rows: [],
      template: { id },
      layout,
      items: longViItems.slice(0, count),
    };
    const res = boundaryStudio.inspectQuality(slide, 'vi-VN');
    const scene = compileSlide(slide, undefined, 'vi-VN');
    const truncated = scene.marks.some((m) => m.kind === 'text' && m.truncated);
    report.boundaryChecks.push({ id, layout, count, ok: res.ok && !truncated, codes: res.diagnostics.map((d) => d.code) });
    if (!res.ok || truncated) findings.push({ id, layout, locale: 'vi-VN', unchanged: false, codes: [...res.diagnostics.map((d) => d.code), ...(truncated ? ['TRUNCATED_VISUAL_TEXT'] : [])] });
  }
  for (const chartId of ['chart_column', 'chart_line', 'chart_waterfall', 'chart_pie']) {
    const emptyChart = { id: `empty-${chartId}`, title: 'Biểu đồ trống', body: '', rows: [], template: { id: chartId } };
    const res = boundaryStudio.inspectQuality(emptyChart, 'vi-VN');
    const hasMissing = res.diagnostics.some((d) => d.code === 'MISSING_DATA');
    report.boundaryChecks.push({ id: chartId, layout: 'empty', ok: hasMissing, codes: res.diagnostics.map((d) => d.code) });
    if (!hasMissing) findings.push({ id: chartId, layout: 'empty', locale: 'vi-VN', unchanged: false, codes: ['EXPECTED_MISSING_DATA'] });
  }
} finally {
  boundaryStudio.close();
}

report.failed = findings.filter(({ codes }) => codes.length).length;
report.themeChecks = { cases: 0, findings: [] };
const themeCases = [
  ...slideThemeList.map(({ id }) => ({ id })),
  { id: 'editorial-premium', background: '#101722' },
  { id: 'dark-professional', background: '#FFFFFF' },
];
for (const theme of themeCases) {
  for (const id of ['orgchart', 'flow_chart', 'architecture', 'hub_and_spoke', 'chart_column', 'chart_line', 'chart_waterfall', 'chart_pie', 'big-numbers', 'table-v2']) {
    for (const locale of ['en-US', 'vi-VN']) {
      const scene = compileSlide(sampleSlideForTemplate(id, locale), undefined, locale, theme);
      const codes = [...new Set(inspectSceneQuality(scene).map(({ code }) => code))];
      report.themeChecks.cases += 1;
      if (codes.length) report.themeChecks.findings.push({ id, locale, theme, codes });
    }
  }
}
await mkdir('artifacts', { recursive: true });
await writeFile('artifacts/layout-variant-audit.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify({ cases, unchanged: report.unchanged, failed: report.failed, boundaries: report.boundaryChecks.length,
  themeCases: report.themeChecks.cases, themeFailures: report.themeChecks.findings.length }));
if (findings.length || report.themeChecks.findings.length) process.exitCode = 1;
