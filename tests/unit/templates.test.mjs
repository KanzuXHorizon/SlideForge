import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { planSlide } from '../../packages/layout/dist/index.js';
import {
  extensionTemplates,
  referenceTemplates,
  sampleSlideForTemplate,
  templateRegistry,
} from '../../packages/templates/dist/index.js';
import { hitTestScene } from '../../packages/scene/dist/index.js';
import { critiqueSlideDesign } from '../../packages/quality/dist/index.js';
import { matrixFor } from '../../packages/motion/dist/index.js';
import { evaluateCalculator, validateChartData, validateDiagramGraph } from '../../packages/visuals/dist/index.js';
import { Studio } from '../../packages/service/dist/index.js';
import { compileSlide } from '../../packages/service/dist/compile.js';

const data = {
  title: 'Evidence overview',
  body: 'Qualitative and quantitative results',
  rows: [],
};
const item = (index) => ({ id: String(index), title: `Research item ${index}`, body: 'Validated results for the current cohort.', icon: 'check' });

test('priority focus retains short and wrapped Vietnamese details and diagnoses excess items', () => {
  const studio = new Studio(':memory:');
  try {
    const draft = {
      id: 'priority-review',
      title: 'Mỗi lần làm một việc',
      body: 'Hoàn thành công việc quan trọng trước.',
      rows: [],
      template: { id: 'stackDiagram' },
      layout: 'priority-focus',
      items: [
        { id: 'focus', title: 'Đọc tài liệu', body: 'Tập trung đọc hết một chương.', state: 'active' },
        { id: '1', title: 'Tin nhắn', body: 'Đọc sau.' },
        { id: '2', title: 'Luyện tiếng Anh', body: 'Đọc lại các ghi chú tiếng Việt và sửa những lỗi phát âm khó nhận thấy.' },
        { id: '3', title: 'Chuẩn bị bài', body: 'Lên dàn ý.' },
        { id: '4', title: 'Sắp xếp tài liệu', body: 'Cất tài liệu.' },
      ],
    };
    const text = compileSlide(draft, undefined, 'vi-VN').marks.filter(({ kind }) => kind === 'text');
    const copy = text.map(({ text: line }) => line).join(' ');
    for (const { title, body } of draft.items) {
      assert.ok(copy.includes(title), title);
      assert.ok(copy.includes(body), body);
    }
    assert.ok(text.every(({ truncated, letterSpacing }) => !truncated && !letterSpacing));
    assert.equal(studio.checkDraftSlide(draft, 'vi-VN').issue, undefined);
    assert.ok(studio.inspectQuality({ ...draft, items: [...draft.items, item(6)] }, 'vi-VN')
      .diagnostics.some(({ code }) => code === 'LAYOUT_OVERFLOW'));
    assert.ok(studio.inspectQuality({ ...draft, layout: 'compare-neutral' }, 'vi-VN')
      .diagnostics.some(({ code }) => code === 'LAYOUT_OVERFLOW'));
  } finally {
    studio.close();
  }
});

test('deck preflight reports the actual repeated run and includes every blocking code', () => {
  const studio = new Studio(':memory:');
  try {
    const created = studio.execute({ operation: 'createDeck', requestId: 'repeat-run', title: 'Composition review' });
    const ids = [created.slides[0].id, ...[2, 3, 4].map((index) => `00000000-0000-4000-8000-00000000000${index}`)];
    const commands = ids.flatMap((slideId, index) => [
      ...(index ? [{ operation: 'addSlide', slideId, afterId: ids[index - 1] }] : []),
      { operation: 'updateSlide', slideId, title: `Independent slide ${index + 1}`, body: 'Short projection text.' },
    ]);
    const lastId = ids.at(-1);
    commands.push(
      { operation: 'switchTemplate', slideId: lastId, template: { id: 'stackDiagram' } },
      { operation: 'updateSlide', slideId: lastId, layout: 'compare-neutral' },
    );
    const updated = studio.execute({
      operation: 'batch_commands', deckId: created.id, requestId: 'repeat-run-slides',
      expectedRevision: created.revision, commands,
    });
    const report = studio.preflightDeck(updated.id);
    const finding = report.deckFindings.find(({ code }) => code === 'MONOTONOUS_COMPOSITION_FINGERPRINT');
    assert.match(finding.message, /top-left:open-unboxed:standard/u);
    assert.deepEqual(finding.slideIds, ids.slice(0, 3));
    assert.ok(report.rubric.hardFailures.includes('INCOMPLETE_COMPARISON'));
  } finally {
    studio.close();
  }
});

test('a chart with no supplied data stays empty and fails validation until data is entered', () => {
  const studio = new Studio(':memory:');
  try {
    const draft = { ...data, template: { id: 'chart_column' }, rows: [] };
    const empty = compileSlide(draft, undefined, 'vi-VN');
    assert.ok(empty.marks.every(({ targetId }) => targetId !== 'chart'));
    const chart = empty.marks.filter(({ targetId }) => targetId === 'chart-empty');
    assert.equal(chart.length, 1);
    assert.equal(chart[0].text, 'Chưa có dữ liệu biểu đồ');
    assert.ok(studio.inspectQuality(draft).diagnostics.some(({ code }) => code === 'MISSING_DATA'));
    assert.equal(studio.checkDraftSlide(draft, 'en-US').issue, 'MISSING_DATA');
    const withData = { ...draft, rows: [{ label: 'Khởi điểm', value: 0 }, { label: 'Tháng sau', value: 14 }] };
    assert.ok(studio.inspectQuality(withData, 'vi-VN').ok);
    assert.ok(compileSlide(withData, undefined, 'vi-VN').marks.some((mark) => mark.kind === 'text' && mark.text === 'Tháng sau'));
  } finally {
    studio.close();
  }
});

test('applying a theme preset keeps the existing brand and slide master', () => {
  const studio = new Studio(':memory:');
  try {
    const created = studio.execute({ operation: 'createDeck', requestId: 'theme-preset-deck', title: 'Branded presentation' });
    const brand = { organization: 'Research lab' };
    const master = { footer: { left: 'Research lab' } };
    const updated = studio.execute({
      operation: 'batch_commands', deckId: created.id, requestId: 'brand-setup', expectedRevision: created.revision,
      commands: [{ operation: 'updateTheme', theme: { id: 'academic-professional', name: 'Academic', brand, master } }],
    });
    const themed = studio.execute({
      operation: 'batch_commands', deckId: updated.id, requestId: 'change-preset', expectedRevision: updated.revision,
      commands: [{ operation: 'applyTheme', theme: { id: 'minimal-swiss', name: 'Minimal Swiss' } }],
    });
    assert.equal(themed.theme.id, 'minimal-swiss');
    assert.deepEqual(themed.theme.brand, brand);
    assert.deepEqual(themed.theme.master, master);
  } finally {
    studio.close();
  }
});

test('the catalog offers applicable variants and word clouds fit when split in either direction', () => {
  const studio = new Studio(':memory:');
  try {
    for (const id of ['flow_chart', 'vennDiagram', 'orgchart']) {
      assert.deepEqual(studio.getTemplate(id).supportedLayouts, ['default', 'split-left', 'split-right']);
    }
    assert.deepEqual(studio.getTemplate('user_testimonial').supportedLayouts, ['default']);
    for (const locale of ['en-US', 'vi-VN']) {
      const slide = sampleSlideForTemplate('wordCloud', locale);
      for (const layout of ['split-left', 'split-right']) {
        const candidate = { ...slide, layout };
        assert.ok(studio.inspectQuality(candidate, locale).ok, `${locale} ${layout}`);
        const text = compileSlide(candidate, undefined, locale).marks
          .filter(({ targetId, kind }) => targetId === 'chart' && kind === 'text');
        assert.ok(text.every(({ truncated }) => !truncated), `${locale} ${layout}`);
        const copy = text.map(({ text: line }) => line).join(' ');
        for (const { title } of slide.items) assert.ok(copy.includes(title), title);
      }
    }
  } finally {
    studio.close();
  }
});

test('first-wave templates place meaningful groups and adapt to user item counts', () => {
  assert.equal(referenceTemplates.length, 73);
  assert.equal(extensionTemplates.length, 11);
  assert.equal(templateRegistry.length, 90);
  const spec = JSON.parse(readFileSync('spec/templates.json', 'utf8'));
  const registeredIds = new Set(templateRegistry.map((t) => t.id));
  for (const ref of spec.referenceEntries) {
    assert.ok(registeredIds.has(ref.referenceId), `Missing reference entry: ${ref.referenceId}`);
  }
  for (const ext of spec.extensions) {
    assert.ok(registeredIds.has(ext.id), `Missing extension entry: ${ext.id}`);
  }

  const standard = planSlide(data);
  const cover = planSlide({ ...data, template: { id: 'cover' } });
  assert.equal(cover.tone, 'navy');
  assert.ok(cover.title[0].y > standard.title[0].y);
  const one = planSlide({ ...data, template: { id: 'cards' }, items: [item(1)] });
  const six = planSlide({ ...data, template: { id: 'cards' }, items: Array.from({ length: 6 }, (_, index) => item(index)) });
  assert.ok(one.groups[0].width > six.groups[0].width);
  assert.equal(six.groups.length, 6);
  assert.equal(six.groups[0].y, six.groups[2].y);
  assert.ok(six.groups[3].y > six.groups[0].y);
  assert.ok(six.canFit);
  const list = planSlide({ ...data, template: { id: 'list', columns: 2, marker: 'check' }, items: [item(1), item(2)] });
  assert.equal(list.groups[0].decoration, 'check');
  assert.ok(list.groups[1].x > list.groups[0].x);
  const process = planSlide({ ...data, template: { id: 'process' }, items: [item(1), item(2)] });
  assert.deepEqual(process.groups.map(({ decoration }) => decoration), ['step', 'step']);
  const icons = planSlide({ ...data, template: { id: 'icon-grid' }, items: [item(1)] });
  assert.equal(icons.groups[0].decoration, 'icon');
});

test('dashboard fits its visible chart after metrics and rejects content above template capacity', () => {
  const dashboard = { ...data, template: { id: 'dashboard' }, items: [item(1), item(2)], rows: [{ label: 'Count', value: 20 }] };
  const result = planSlide(dashboard);
  assert.equal(result.groups.length, 2);
  assert.ok(result.chartTop > result.groups[0].y + result.groups[0].height);
  assert.ok(result.canFit);
  assert.equal(planSlide({ ...dashboard, items: [item(1), item(2), item(3), item(4)] }).canFit, false);
});

test('all 73 reference templates and 11 extensions render valid quality-checked scenes in EN and VI without duplicate outputs', () => {
  const studio = new Studio(':memory:');
  try {
    const hashes = new Map();
    const targetIds = [...referenceTemplates, ...extensionTemplates].map((t) => t.id);
    for (const id of targetIds) {
      for (const locale of ['en-US', 'vi-VN']) {
        const slide = sampleSlideForTemplate(id, locale);
        const quality = studio.inspectQuality(slide, locale);
        assert.equal(quality.ok, true, `${id} (${locale}) failed quality: ${JSON.stringify(quality.diagnostics)}`);
        const deck = {
          version: 1,
          id: '00000000-0000-4000-8000-000000000001',
          revision: 1,
          title: 'Catalog check',
          sourceLocale: locale,
          slides: [slide],
        };
        const svg = studio.revisionSvg(deck, slide.id, undefined, locale);
        assert.ok(svg.includes('width="1920" height="1080"'), `${id} did not render 1920x1080`);
        if (locale === 'en-US') {
          hashes.set(id, createHash('sha256').update(svg).digest('hex'));
        }
      }
    }
    assert.equal(new Set(hashes.values()).size, targetIds.length, 'Expected distinct visual renders for every catalog entry.');
  } finally {
    studio.close();
  }
});

test('chart, calculator, and diagram semantic validators catch invalid data and cycles', () => {
  const pieIssues = validateChartData({
    id: '1', title: 'Invalid pie', body: '', template: { id: 'chart_pie' },
    rows: [{ label: 'Neg', value: -5 }, { label: 'Pos', value: 10 }],
  });
  assert.equal(pieIssues[0]?.code, 'INVALID_PIE_VALUE');

  const funnelIssues = validateChartData({
    id: '2', title: 'Non-monotonic funnel', body: '', template: { id: 'funnel' },
    rows: [{ label: 'Top', value: 40 }, { label: 'Bottom', value: 80 }],
  });
  assert.equal(funnelIssues[0]?.code, 'NON_MONOTONIC_FUNNEL');

  const divZero = evaluateCalculator({
    label: 'ROI', formula: 'roi',
    inputs: [{ name: 'Benefit', value: 100 }, { name: 'Cost', value: 0 }],
  });
  assert.equal(divZero.value, null);
  assert.ok(divZero.error);

  const cycleIssues = validateDiagramGraph({
    id: '3', title: 'Cyclic org', body: '', rows: [], template: { id: 'orgchart' },
    visualData: {
      diagram: {
        nodes: [
          { id: 'a', label: 'A', parentId: 'b' },
          { id: 'b', label: 'B', parentId: 'a' },
        ],
      },
    },
  });
  assert.equal(cycleIssues[0]?.code, 'DIAGRAM_CYCLE');
});

test('scene selection follows z-order, transform and reveal clipping', () => {
  const back = { kind: 'rect', x: 0, y: 0, width: 900, height: 900, fill: '#fff', targetId: 'background' };
  const polygon = { kind: 'polygon', points: [[10, 10], [100, 10], [10, 100]], fill: '#234', targetId: 'detail' };
  const path = { kind: 'path', d: 'M 200 200 L 300 200 L 300 300 Z', bounds: { x: 200, y: 200, width: 100, height: 100 }, fill: '#155B98', targetId: 'arc' };
  const scene = { width: 1920, height: 1080, background: '#fff', title: 'Geometry', marks: [back, polygon, path] };
  assert.equal(hitTestScene(scene, { x: 18, y: 18 }).targetId, 'detail');
  assert.equal(hitTestScene(scene, { x: 98, y: 98 }).targetId, 'background');
  assert.equal(hitTestScene(scene, { x: 250, y: 250 }).targetId, 'arc');
  const matrix = matrixFor({ translateX: 120 }, { x: 0, y: 0 });
  const animation = new Map([['detail', { matrix, clipProgress: 0.25 }]]);
  assert.equal(hitTestScene(scene, { x: 138, y: 18 }, animation).targetId, 'detail');
  assert.equal(hitTestScene(scene, { x: 180, y: 18 }, animation).targetId, 'background');
  assert.equal(hitTestScene(scene, { x: 2200, y: 0 }, animation), undefined);
});

test('all curated catalog fixtures use authentic copy and pass quality checks across all 6 themes', () => {
  const studio = new Studio(':memory:');
  try {
    const themes = studio.listThemes();
    assert.equal(themes.length, 6);
    for (const def of templateRegistry) {
      for (const locale of ['en-US', 'vi-VN']) {
        const slide = sampleSlideForTemplate(def.id, locale);
        assert.equal(/^(Sample:|Mẫu:)/u.test(slide.title), false, `Generic sample title remains on ${def.id} (${locale})`);
      }
    }
    const targetIds = [...referenceTemplates, ...extensionTemplates].map((t) => t.id);
    for (const theme of themes) {
      for (const id of targetIds) {
        const slide = sampleSlideForTemplate(id, 'en-US');
        const quality = studio.inspectQuality(slide, 'en-US', { id: theme.id, name: theme.name, accent: theme.accent, background: theme.background });
        assert.equal(quality.ok, true, `${id} on theme ${theme.id} failed quality: ${JSON.stringify(quality.diagnostics)}`);
      }
    }
  } finally {
    studio.close();
  }
});

test('anti-slop critique flags excessive letter spacing, dead-space containers, and biased question comparisons', () => {
  const stretchedScene = {
    width: 1920,
    height: 1080,
    background: '#FFFFFF',
    title: 'Tracking test',
    marks: [
      {
        kind: 'text', x: 100, y: 160, bounds: { x: 100, y: 120, width: 400, height: 44 },
        text: 'S E T  A S I D E', fill: '#111111', backgroundFill: '#FFFFFF', size: 28, weight: 700,
        letterSpacing: 0.45, textRole: 'body',
      },
      {
        kind: 'rect', x: 100, y: 260, width: 820, height: 420, fill: '#F1F5F9', stroke: '#CBD5E1', strokeWidth: 1.5,
      },
      {
        kind: 'text', x: 124, y: 310, bounds: { x: 124, y: 284, width: 140, height: 32 },
        text: 'Tiny note', fill: '#111111', backgroundFill: '#F1F5F9', size: 28, weight: 600, textRole: 'body',
      },
    ],
  };
  const critique = critiqueSlideDesign({
    id: 'poll-1',
    title: 'Which is better — A or B?',
    body: '',
    rows: [],
    template: { id: 'stackDiagram' },
    layout: 'default',
    items: [
      { id: '1', title: 'Option A', body: 'First approach.' },
      { id: '2', title: 'Option B', body: 'Second approach.' },
    ],
  }, stretchedScene);
  const codes = critique.issues.map(({ code }) => code);
  assert.ok(codes.includes('EXCESSIVE_LETTER_SPACING'));
  assert.ok(codes.includes('UNDERUSED_PANEL'));
  assert.ok(codes.includes('BIASED_COMPARISON_ACCENT'));
});

test('deck preflight catches unresolved slidePlaceholder, >1/3 template overuse, and duplicate non-logo images', () => {
  const studio = new Studio(':memory:');
  try {
    const logoBytes = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 24"><rect width="64" height="24" fill="#0F766E"/></svg>', 'utf8');
    const photoBytes = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80"><rect width="120" height="80" fill="#1D4ED8"/><circle cx="60" cy="40" r="22" fill="#F8FAFC"/></svg>', 'utf8');
    const logoAsset = studio.importLocalAsset(logoBytes);
    const photoAsset = studio.importLocalAsset(photoBytes);

    const created = studio.execute({ operation: 'createDeck', title: 'Rhythm Audit Deck', locale: 'en-US', requestId: 'rhythm-c1' });
    const s1 = created.slides[0].id;
    const s2 = '00000000-0000-4000-8000-000000000502';
    const s3 = '00000000-0000-4000-8000-000000000503';
    const s4 = '00000000-0000-4000-8000-000000000504';
    const s5 = '00000000-0000-4000-8000-000000000505';
    const s6 = '00000000-0000-4000-8000-000000000506';

    let deck = studio.execute({
      operation: 'batch_commands',
      deckId: created.id,
      expectedRevision: created.revision,
      requestId: 'rhythm-build-bad',
      commands: [
        { operation: 'applyTheme', theme: { id: 'minimal-swiss', name: 'Minimal Swiss', brand: { organization: 'Studio Lab', primaryLogoSha256: logoAsset.sha256, logoPlacement: 'top-right' } } },
        { operation: 'switchTemplate', slideId: s1, template: { id: 'title' } },
        { operation: 'updateSlide', slideId: s1, title: 'Quarterly Planning Review', body: 'Team roadmap' },
        { operation: 'addSlide', slideId: s2, template: { id: 'textBoxGrid' } },
        { operation: 'updateSlide', slideId: s2, title: 'Context One', body: 'Summary A' },
        { operation: 'addSlide', slideId: s3, template: { id: 'slidePlaceholder' } },
        { operation: 'updateSlide', slideId: s3, title: 'Pending Metrics', body: 'TBD' },
        { operation: 'addSlide', slideId: s4, template: { id: 'textBoxGrid' } },
        { operation: 'updateSlide', slideId: s4, title: 'Context Two', body: 'Summary B' },
        { operation: 'updateVisualData', slideId: s4, visualData: { mediaMeta: { assetSha256: photoAsset.sha256, fit: 'cover' } } },
        { operation: 'addSlide', slideId: s5, template: { id: 'image' } },
        { operation: 'updateSlide', slideId: s5, title: 'Repeated Photo Evidence', body: 'Same photo reused' },
        { operation: 'updateVisualData', slideId: s5, visualData: { mediaMeta: { assetSha256: photoAsset.sha256, fit: 'cover' } } },
        { operation: 'addSlide', slideId: s6, template: { id: 'textBoxGrid' } },
        { operation: 'updateSlide', slideId: s6, title: 'Context Three', body: 'Summary C' },
      ],
    });

    let report = studio.preflightDeck(deck.id, deck.revision, 'en-US');
    let codes = report.deckFindings.map((f) => f.code);
    assert.ok(codes.includes('UNRESOLVED_PLACEHOLDER_SLIDE'), JSON.stringify(codes));
    assert.ok(codes.includes('DOMINANT_TEMPLATE_OVERUSE'), JSON.stringify(codes));
    assert.ok(codes.includes('DUPLICATE_NON_LOGO_IMAGE'), JSON.stringify(codes));

    // Switching placeholder away, varying stackDiagram layout modes, and using unique photos clears all three warnings
    // even when brand.primaryLogoSha256 appears across multiple slides.
    deck = studio.execute({
      operation: 'batch_commands',
      deckId: deck.id,
      expectedRevision: deck.revision,
      requestId: 'rhythm-build-fixed',
      commands: [
        { operation: 'switchTemplate', slideId: s2, template: { id: 'stackDiagram' } },
        { operation: 'setSlideLayout', slideId: s2, layout: 'compare-neutral' },
        { operation: 'switchTemplate', slideId: s3, template: { id: 'stackDiagram' } },
        { operation: 'setSlideLayout', slideId: s3, layout: 'priority-focus' },
        { operation: 'updateVisualData', slideId: s4, visualData: {} },
        { operation: 'switchTemplate', slideId: s4, template: { id: 'stackDiagram' } },
        { operation: 'setSlideLayout', slideId: s4, layout: 'before-after' },
        { operation: 'switchTemplate', slideId: s6, template: { id: 'headline2' } },
        { operation: 'setSlideLayout', slideId: s6, layout: 'manifesto' },
      ],
    });

    report = studio.preflightDeck(deck.id, deck.revision, 'en-US');
    codes = report.deckFindings.map((f) => f.code);
    assert.ok(!codes.includes('UNRESOLVED_PLACEHOLDER_SLIDE'), JSON.stringify(codes));
    assert.ok(!codes.includes('DOMINANT_TEMPLATE_OVERUSE'), JSON.stringify(codes));
    assert.ok(!codes.includes('DUPLICATE_NON_LOGO_IMAGE'), JSON.stringify(codes));
  } finally {
    studio.close();
  }
});

test('negative boundaries: 0.25em tracking and compare-neutral clear anti-slop warnings, and long badges expand dynamically', () => {
  const cleanScene = {
    width: 1920,
    height: 1080,
    background: '#FAF7F2',
    title: 'Clear boundaries',
    marks: [
      { kind: 'text', x: 80, y: 110, bounds: { x: 80, y: 86, width: 240, height: 28 }, text: 'OPTION QUESTION', size: 22, letterSpacing: 0.25, fill: '#1C1917', backgroundFill: '#FAF7F2', targetId: 'subtitle', textRole: 'chart' },
      { kind: 'text', x: 80, y: 185, bounds: { x: 80, y: 132, width: 640, height: 60 }, text: 'Which is easier — A or B?', size: 54, fill: '#1C1917', backgroundFill: '#FAF7F2', targetId: 'title', textRole: 'heading' },
    ],
  };
  const cleanCritique = critiqueSlideDesign({
    id: 'poll-clean',
    title: 'Which is easier — A or B?',
    body: '',
    rows: [],
    template: { id: 'stackDiagram' },
    layout: 'compare-neutral',
    items: [
      { id: '1', title: 'Option A', body: 'Dense sentence.', badge: 'OPTION ALPHA LONG' },
      { id: '2', title: 'Option B', body: 'Clean phrase.', badge: 'OPTION BETA LONG' },
    ],
  }, cleanScene);
  const codes = cleanCritique.issues.map(({ code }) => code);
  assert.ok(!codes.includes('EXCESSIVE_LETTER_SPACING'));
  assert.ok(!codes.includes('BIASED_COMPARISON_ACCENT'));

  const neutralCompiled = compileSlide({
    id: 'neutral-badge-fit',
    title: 'Long badge fit',
    body: '',
    rows: [],
    template: { id: 'stackDiagram' },
    layout: 'compare-neutral',
    items: [
      { id: '1', title: 'Option A', body: 'First option.', badge: 'OPTION ALPHA' },
      { id: '2', title: 'Option B', body: 'Second option.', badge: 'OPTION BETA' },
    ],
  });
  const badgePill = neutralCompiled.marks.find((m) => m.kind === 'rect' && m.height === 42 && m.targetId === 'diagram');
  assert.ok(badgePill && badgePill.width > 120, `Expected dynamically sized badge pill > 120px, got ${badgePill?.width}`);
  assert.ok(!neutralCompiled.marks.some((m) => m.kind === 'text' && m.truncated));
});

test('proportional duration timeline sizes segments by duration, separates Q&A, validates sums, and marks unscaled sequences', () => {
  const studio = new Studio(':memory:');
  try {
    const aifTimelineSlide = {
      id: 'timeline-prop-1',
      title: 'Phân vai 5 thành viên & Peer Feedback',
      body: '6 phút trình bày + 3 phút Q&A',
      rows: [],
      template: { id: 'timeline' },
      visualData: {
        timeline: {
          mode: 'proportional',
          unit: 'phút',
          totalDuration: 6,
          segments: [
            { id: 's1', label: 'Nguyễn Q. Đạt', detail: 'Mở đầu & Phạm vi', duration: 1, kind: 'main' },
            { id: 's2', label: 'Nguyễn T. Hảo', detail: 'AI Workflow & Demo', duration: 2, kind: 'main' },
            { id: 's3', label: 'Nguyễn B. Thiên', detail: 'Baseline & KPI', duration: 1, kind: 'main' },
            { id: 's4', label: 'Ngân G. Hòa', detail: 'Bộ lọc & Rủi ro', duration: 1, kind: 'main' },
            { id: 's5', label: 'Trương M. Quân', detail: 'Tổng kết', duration: 1, kind: 'main' },
            { id: 'qa', label: 'Hỏi đáp (Q&A)', detail: 'Phản biện nhóm', duration: 3, kind: 'qa' },
          ],
          sidePanel: {
            title: 'Đã chỉnh sửa sau Peer Feedback',
            bullets: [
              'Thêm ẩn danh dữ liệu thành placeholder',
              'Cố định cặp người đo kiểm, Brief & Rubric',
              'Thu gọn demo live còn 1 vòng (Vòng 2)',
            ],
          },
        },
      },
    };

    const scene = compileSlide(aifTimelineSlide, undefined, 'vi-VN');
    const segBars = scene.marks.filter((m) => m.kind === 'rect' && m.targetId?.startsWith('timeline-seg:'));
    assert.equal(segBars.length, 6, 'Expected 6 proportional segment bars (5 main + 1 Q&A)');
    const s1Bar = segBars.find((m) => m.targetId === 'timeline-seg:s1');
    const s2Bar = segBars.find((m) => m.targetId === 'timeline-seg:s2');
    const qaBar = segBars.find((m) => m.targetId === 'timeline-seg:qa');
    assert.ok(s1Bar && s2Bar && qaBar);
    // 2p segment must be ~2x width of 1p segment; 3p Q&A must be ~3x width of 1p segment
    assert.ok(Math.abs(s2Bar.width / s1Bar.width - 2) < 0.15, `Expected 2:1 ratio, got ${s2Bar.width}/${s1Bar.width}`);
    assert.ok(Math.abs(qaBar.width / s1Bar.width - 3) < 0.2, `Expected 3:1 Q&A ratio, got ${qaBar.width}/${s1Bar.width}`);
    const quality = studio.inspectQuality(aifTimelineSlide, 'vi-VN');
    assert.equal(quality.ok, true, JSON.stringify(quality.diagnostics));
    assert.ok(!scene.marks.some((m) => m.kind === 'text' && m.truncated));

    // Perturbation test with unrelated durations (3 / 7 / 2)
    const workshopSlide = {
      id: 'timeline-prop-2',
      title: 'Workshop Pacing',
      body: '12-minute module breakdown',
      rows: [],
      template: { id: 'timeline' },
      visualData: {
        timeline: {
          mode: 'proportional',
          unit: 'min',
          totalDuration: 12,
          segments: [
            { id: 'a', label: 'Setup', duration: 3 },
            { id: 'b', label: 'Deep Dive', duration: 7 },
            { id: 'c', label: 'Debrief', duration: 2 },
          ],
        },
      },
    };
    const wScene = compileSlide(workshopSlide, undefined, 'en-US');
    const wBars = wScene.marks.filter((m) => m.kind === 'rect' && m.targetId?.startsWith('timeline-seg:'));
    assert.equal(wBars.length, 3);
    const ratioBA = wBars[1].width / wBars[0].width;
    assert.ok(Math.abs(ratioBA - 7 / 3) < 0.15, `Expected 7/3 ratio, got ${ratioBA}`);
    assert.equal(studio.inspectQuality(workshopSlide, 'en-US').ok, true);

    // Ordered sequence without durations explicitly discloses not-to-scale
    const unscaledSlide = sampleSlideForTemplate('timeline', 'en-US');
    const unscaledScene = compileSlide(unscaledSlide, undefined, 'en-US');
    assert.ok(unscaledScene.marks.some((m) => m.kind === 'text' && /not to time scale/i.test(m.text)),
      'Expected explicit not-to-scale disclosure on unscaled sequence timeline');

    // EN proportional timeline with Q&A uses English summary ("main")
    const enQaScene = compileSlide({
      ...workshopSlide,
      visualData: {
        timeline: {
          ...workshopSlide.visualData.timeline,
          totalDuration: 15,
          segments: [
            ...workshopSlide.visualData.timeline.segments,
            { id: 'q', label: 'Q&A', duration: 3, kind: 'qa' },
          ],
        },
      },
    }, undefined, 'en-US');
    assert.ok(enQaScene.marks.some((m) => m.kind === 'text' && /\b12 min main \+ 3 min Q&A = 15 min\b/.test(m.text)),
      'Expected English proportional summary with main + Q&A');

    // Mismatched totalDuration is flagged
    const badSumSlide = {
      ...workshopSlide,
      visualData: { timeline: { ...workshopSlide.visualData.timeline, totalDuration: 99 } },
    };
    const badQuality = studio.inspectQuality(badSumSlide, 'en-US');
    assert.ok(badQuality.diagnostics.some((d) => d.code === 'TIMELINE_DURATION_MISMATCH'), JSON.stringify(badQuality));
  } finally {
    studio.close();
  }
});

test('critique flags redundant title/subtitle/body copy while allowing distinct signposting', () => {
  const echoSlide = {
    id: 'redundant-1',
    title: 'Sơ đồ AI Workflow và Bộ lọc con người',
    body: 'Sơ đồ AI Workflow và Bộ lọc con người.',
    rows: [],
    template: { id: 'standard' },
    visualData: { subtitle: 'Quy trình 4 bước từ Event Brief đến Bộ lọc' },
  };
  const echoScene = compileSlide(echoSlide, undefined, 'vi-VN');
  const echoCritique = critiqueSlideDesign(echoSlide, echoScene, [], 'vi-VN');
  assert.ok(echoCritique.issues.some((i) => i.code === 'REDUNDANT_COPY'),
    `Expected REDUNDANT_COPY for echoed title/body: ${JSON.stringify(echoCritique.issues)}`);

  const dupSubSlide = {
    id: 'redundant-2',
    title: 'Key Risks & Mitigation Plan',
    body: 'Four operational risks and offline fallbacks',
    rows: [],
    template: { id: 'standard' },
    visualData: { subtitle: 'Four operational risks and offline fallbacks.' },
  };
  const dupScene = compileSlide(dupSubSlide, undefined, 'en-US');
  const dupCritique = critiqueSlideDesign(dupSubSlide, dupScene, [], 'en-US');
  assert.ok(dupCritique.issues.some((i) => i.code === 'REDUNDANT_COPY'),
    `Expected REDUNDANT_COPY for echoed body/subtitle: ${JSON.stringify(dupCritique.issues)}`);

  const cleanSlide = {
    id: 'non-redundant-1',
    title: 'Revenue grew 33% QoQ in Q4',
    body: 'Driven by enterprise renewals across APAC.',
    rows: [],
    template: { id: 'standard' },
    visualData: { subtitle: 'Q4 OVERVIEW' },
  };
  const cleanScene = compileSlide(cleanSlide, undefined, 'en-US');
  const cleanCritique = critiqueSlideDesign(cleanSlide, cleanScene, [], 'en-US');
  assert.ok(!cleanCritique.issues.some((i) => i.code === 'REDUNDANT_COPY'),
    `Unexpected REDUNDANT_COPY on distinct copy: ${JSON.stringify(cleanCritique.issues)}`);
});

test('critique flags TIMELINE_SCALE_MISMATCH on mismatched totalDuration and clears aligned sums', () => {
  const badTimeline = {
    id: 'tl-mismatch-1',
    title: 'Session Schedule',
    body: 'Allocated block timing across three stages.',
    rows: [],
    template: { id: 'timeline' },
    visualData: {
      timeline: {
        mode: 'proportional',
        unit: 'min',
        totalDuration: 30,
        segments: [
          { id: 's1', label: 'Intro', duration: 5, kind: 'main' },
          { id: 's2', label: 'Build', duration: 10, kind: 'main' },
        ],
      },
    },
  };
  const badScene = compileSlide(badTimeline, undefined, 'en-US');
  const badCritique = critiqueSlideDesign(badTimeline, badScene, [], 'en-US');
  assert.ok(badCritique.issues.some((i) => i.code === 'TIMELINE_SCALE_MISMATCH'),
    `Expected TIMELINE_SCALE_MISMATCH, got ${JSON.stringify(badCritique.issues)}`);

  const okTimeline = {
    ...badTimeline,
    visualData: { timeline: { ...badTimeline.visualData.timeline, totalDuration: 15 } },
  };
  const okScene = compileSlide(okTimeline, undefined, 'en-US');
  const okCritique = critiqueSlideDesign(okTimeline, okScene, [], 'en-US');
  assert.ok(!okCritique.issues.some((i) => i.code === 'TIMELINE_SCALE_MISMATCH'),
    `Unexpected TIMELINE_SCALE_MISMATCH on matching sum: ${JSON.stringify(okCritique.issues)}`);
});
