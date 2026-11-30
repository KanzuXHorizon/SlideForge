import { mkdir, writeFile } from 'node:fs/promises';
import { sampleSlideForTemplate, describeTemplate, templateRegistry } from '../packages/templates/dist/index.js';
import { stackItemRange } from '../packages/contracts/dist/index.js';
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
  findings,
};
await mkdir('artifacts', { recursive: true });
await writeFile('artifacts/layout-variant-audit.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify({ cases, unchanged: report.unchanged, failed: report.failed }));
if (findings.length) process.exitCode = 1;
