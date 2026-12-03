import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import JSZip from 'jszip';
import { chromium } from 'playwright';
import { Studio } from '../packages/service/dist/index.js';

const uid = (seed) => {
  const h = createHash('sha256').update(seed).digest('hex');
  return [h.slice(0, 8), h.slice(8, 12), '5' + h.slice(13, 16), '8' + h.slice(17, 20), h.slice(20, 32)].join('-');
};
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

async function exportWithPowerPoint(pptxPath, outDir) {
  await mkdir(outDir, { recursive: true });
  const absPptx = resolve(pptxPath);
  const absOut = resolve(outDir);
  assert.ok(existsSync(absPptx), `Missing PPTX: ${absPptx}`);
  const psFile = join(tmpdir(), `sf-corpus-${Date.now()}-${Math.random().toString(36).slice(2)}.ps1`);
  const ps = `$ErrorActionPreference = 'Stop'
$ppt = $null
$pres = $null
try {
  $ppt = New-Object -ComObject PowerPoint.Application
  $ppt.DisplayAlerts = 1
  $pres = $ppt.Presentations.Open('${absPptx.replaceAll("'", "''")}', $true, $false, $false)
  $pres.Export('${absOut.replaceAll("'", "''")}', 'PNG', 1920, 1080)
  Write-Output ("OK|" + $ppt.Version + "|" + $pres.Slides.Count)
} finally {
  if ($pres -ne $null) { try { $pres.Close() } catch {} }
  if ($ppt -ne $null) { try { $ppt.Quit() } catch {} }
  [System.GC]::Collect()
  [System.GC]::WaitForPendingFinalizers()
}
`;
  await writeFile(psFile, ps, 'utf8');
  try {
    return execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', psFile], {
      encoding: 'utf8',
      timeout: 120_000,
    }).trim();
  } finally {
    await rm(psFile, { force: true }).catch(() => {});
  }
}

async function renderContactSheet(page, title, slidePngPaths, outPath) {
  const cards = [];
  for (const [idx, p] of slidePngPaths.entries()) {
    const b64 = (await readFile(p)).toString('base64');
    cards.push(`<figure><figcaption>Slide ${idx + 1}</figcaption><img src="data:image/png;base64,${b64}"></figure>`);
  }
  await page.setViewportSize({ width: 1600, height: 1080 });
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>
    body{margin:0;padding:24px;background:#0F172A;color:#F8FAFC;font:16px/1.4 system-ui,sans-serif}
    h1{margin:0 0 16px;font-size:20px;font-weight:700}
    .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}
    figure{margin:0;background:#1E293B;padding:10px;border-radius:8px;border:1px solid #334155}
    figcaption{font-size:13px;font-weight:600;color:#CBD5E1;margin-bottom:6px}
    img{display:block;width:100%;aspect-ratio:16/9;border-radius:4px;background:#fff}
  </style></head><body><h1>${title}</h1><div class="grid">${cards.join('')}</div></body></html>`);
  await page.locator('img').evaluateAll((imgs) => Promise.all(imgs.map((img) => img.decode())));
  await page.screenshot({ path: outPath, fullPage: true });
}

async function renderSideBySide(page, title, canonicalPngs, pptDir, outPath) {
  const pptFiles = (await readdir(pptDir)).filter((f) => /^Slide\d+\.png$/iu.test(f));
  const rows = [];
  for (let i = 0; i < canonicalPngs.length; i++) {
    const cB64 = (await readFile(canonicalPngs[i])).toString('base64');
    const pName = pptFiles.find((f) => f.toLowerCase() === `slide${i + 1}.png`);
    const pB64 = pName ? (await readFile(join(pptDir, pName))).toString('base64') : '';
    rows.push(`<div class="row">
      <div class="cell"><span>Canonical PNG — Slide ${i + 1}</span><img src="data:image/png;base64,${cB64}"></div>
      <div class="cell ppt"><span>PowerPoint 16.0 COM — Slide ${i + 1}</span>${pB64 ? `<img src="data:image/png;base64,${pB64}">` : '<em>missing</em>'}</div>
    </div>`);
  }
  await page.setViewportSize({ width: 1500, height: 2200 });
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>
    body{margin:0;padding:24px;background:#0F172A;color:#F8FAFC;font:15px/1.4 system-ui,sans-serif}
    h1{margin:0 0 16px;font-size:20px;font-weight:700}
    .row{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px;padding-bottom:14px;border-bottom:1px solid #1E293B}
    .cell{background:#1E293B;padding:10px;border-radius:8px;border:1px solid #334155}
    .cell.ppt{border-color:#0EA5E9}
    span{display:block;font-size:13px;font-weight:600;color:#CBD5E1;margin-bottom:6px}
    img{display:block;width:100%;aspect-ratio:16/9;border-radius:4px;background:#fff}
  </style></head><body><h1>${title}</h1>${rows.join('')}</body></html>`);
  await page.locator('img').evaluateAll((imgs) => Promise.all(imgs.map((img) => img.decode())));
  await page.screenshot({ path: outPath, fullPage: true });
}

function buildEditorialGeometrySvg() {
  // Original geometric architectural composition (golden ratio grid & warm terracotta focal disc, zero wireframe UI boxes)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="820" height="540" viewBox="0 0 820 540">
    <rect width="820" height="540" rx="16" fill="#F2ECE1" stroke="#D6CFC2" stroke-width="2"/>
    <line x1="64" y1="90" x2="756" y2="90" stroke="#D6CFC2" stroke-width="1.5"/>
    <line x1="64" y1="450" x2="756" y2="450" stroke="#D6CFC2" stroke-width="1.5"/>
    <line x1="330" y1="54" x2="330" y2="486" stroke="#D6CFC2" stroke-width="1.5"/>
    <rect x="64" y="114" width="242" height="312" rx="12" fill="#292524"/>
    <circle cx="185" cy="270" r="76" fill="#9A3412"/>
    <circle cx="185" cy="270" r="34" fill="#FAF7F2" opacity="0.92"/>
    <rect x="358" y="114" width="398" height="146" rx="12" fill="#FAF7F2" stroke="#D6CFC2" stroke-width="2"/>
    <rect x="386" y="144" width="84" height="8" rx="4" fill="#9A3412"/>
    <rect x="386" y="170" width="310" height="16" rx="4" fill="#292524" opacity="0.82"/>
    <rect x="386" y="202" width="230" height="12" rx="4" fill="#57534E" opacity="0.55"/>
    <rect x="358" y="280" width="188" height="146" rx="12" fill="#E8DFD0"/>
    <rect x="568" y="280" width="188" height="146" rx="12" fill="#9A3412" opacity="0.14" stroke="#9A3412" stroke-width="2"/>
    <circle cx="662" cy="353" r="32" fill="#9A3412"/>
  </svg>`;
}

function buildDeck(studio, spec) {
  let deck = studio.execute({
    operation: 'createDeck',
    title: spec.title,
    locale: spec.locale,
    requestId: `${spec.slug}-create`,
  });
  const commands = [{ operation: 'applyTheme', theme: spec.theme }];
  const slideIds = [deck.slides[0].id];
  for (let i = 1; i < spec.slides.length; i++) {
    const sid = uid(`${spec.slug}-s-${i}`);
    slideIds.push(sid);
    commands.push({ operation: 'addSlide', slideId: sid, afterId: slideIds[i - 1] });
  }
  spec.slides.forEach((s, idx) => {
    const slideId = slideIds[idx];
    commands.push({ operation: 'switchTemplate', slideId, template: s.template });
    if (s.layout) commands.push({ operation: 'setSlideLayout', slideId, layout: s.layout });
    commands.push({ operation: 'updateSlide', slideId, title: s.title, body: s.body ?? '' });
    if (s.items?.length) commands.push({ operation: 'updateSmartItems', slideId, items: s.items });
    if (s.rows?.length) commands.push({ operation: 'updateDataset', slideId, rows: s.rows });
    if (s.chartStyle) commands.push({ operation: 'updateChartStyle', slideId, style: s.chartStyle });
    if (s.visualData) commands.push({ operation: 'updateVisualData', slideId, visualData: s.visualData });
    if (s.notes) commands.push({ operation: 'updateNotes', slideId, notes: s.notes });
    for (const shape of s.shapes ?? []) {
      commands.push({ operation: 'insertElement', slideId, element: shape });
    }
  });
  for (let i = 0; i < commands.length; i += 30) {
    deck = studio.execute({
      operation: 'batch_commands',
      deckId: deck.id,
      expectedRevision: deck.revision,
      requestId: `${spec.slug}-batch-${i}`,
      commands: commands.slice(i, i + 30),
    });
  }
  return deck;
}

function corpusSpecs(editorialSvgSha) {
  return [
    {
      slug: 'executive-finance-en',
      title: 'Annual Grant & Operating Review',
      locale: 'en-US',
      theme: { id: 'academic-professional', name: 'Academic Professional' },
      slides: [
        {
          template: { id: 'title' },
          title: 'Annual Grant & Operating Review',
          body: 'Synthetic financial walkthrough with cumulative waterfall verification.',
          notes: 'Frame scope and synthetic fiscal controls.',
        },
        {
          template: { id: 'big-numbers' },
          title: 'The grant has $50k left after Q3',
          body: 'Synthetic portfolio figures through the end of Q3.',
          visualData: {
            metrics: [
              { label: 'Opening Grant', value: 240, unit: 'k USD', context: 'Approved annual allocation' },
              { label: 'Spent through Q3', value: 190, unit: 'k USD', context: '79% of the annual grant' },
              { label: 'Available for Q4', value: 50, unit: 'k USD', emphasis: 'hero' },
            ],
          },
          notes: 'The portfolio table reconciles 240 thousand USD allocated, 190 spent and 50 remaining. Spending is 79% of the allocation, rounded to a whole percent.',
        },
        {
          template: { id: 'chart_waterfall' },
          title: 'Grant allocation bridge',
          body: 'Separate synthetic example with a partner contribution.',
          visualData: {
            valueUnit: 'k USD',
            sourceLabel: 'Synthetic partner-funded scenario',
            waterfall: [
              { kind: 'opening', label: 'Opening', value: 240 },
              { kind: 'change', label: 'Equipment', value: -65 },
              { kind: 'change', label: 'Match', value: 45 },
              { kind: 'subtotal', label: 'Mid-Year' },
              { kind: 'change', label: 'Fieldwork', value: -30 },
              { kind: 'total', label: 'Closing' },
            ],
          },
          notes: 'Walk through the subtotal and final balance.',
        },
        {
          template: { id: 'table-v2' },
          title: 'Department variance summary',
          body: '',
          visualData: {
            sourceLabel: 'Synthetic Q3 portfolio · USD thousands',
            table: {
              headers: ['Division', 'Allocated', 'Spent', 'Remaining'],
              rows: [
                ['Compute', 110, 92, 18],
                ['Fieldwork', 80, 58, 22],
                ['Equipment', 50, 40, 10],
                ['Total Portfolio', 240, 190, 50],
              ],
              align: ['left', 'right', 'right', 'right'],
              summaryRow: true,
            },
          },
          notes: 'Point to Total Portfolio summary row.',
        },
        {
          template: { id: 'headline2' },
          layout: 'light',
          title: 'Clear numbers build trust.',
          body: 'Explicit subtotals, units, and source labels eliminate ambiguity.',
          items: [
            { id: uid('ef-c1'), title: 'Verify math', body: 'Derive totals from typed changes.' },
            { id: uid('ef-c2'), title: 'Label units', body: 'Always state currency and scope.' },
          ],
          visualData: { subtitle: 'SUMMARY PRINCIPLE' },
          notes: 'Close financial review.',
        },
      ],
    },
    {
      slug: 'scientific-research-vi',
      title: 'Nghiên cứu Độ cô đọng Trang chiếu',
      locale: 'vi-VN',
      theme: { id: 'scientific-research', name: 'Scientific Research' },
      slides: [
        {
          template: { id: 'title' },
          title: 'Ảnh hưởng của mật độ chữ đến khả năng ghi nhớ',
          body: 'Báo cáo minh họa tổng hợp (dữ liệu giả lập kiểm thử hệ thống).',
          items: [
            { id: uid('sr-c1'), title: 'Phương pháp', body: 'Thử nghiệm đối chứng 2 nhóm' },
            { id: uid('sr-c2'), title: 'Ngôn ngữ', body: 'Tiếng Việt có dấu đầy đủ' },
          ],
          notes: 'Giới thiệu câu hỏi nghiên cứu.',
        },
        {
          template: { id: 'research-method' },
          title: 'Thiết kế thực nghiệm đối chứng',
          body: 'Cấu trúc hóa câu hỏi, phương pháp, mẫu và giới hạn.',
          visualData: {
            research: {
              question: 'Trang chiếu ít chữ hơn có tăng điểm nhớ ý chính không?',
              method: 'Hai nhóm nghe cùng bài giảng 15 phút với hai bộ trang chiếu.',
              sample: 'n = 48 (dữ liệu tổng hợp)',
              results: 'Nhóm trang chiếu cô đọng trả lời đúng cao hơn ở bài kiểm tra nhanh.',
              limitation: 'Mẫu minh họa tổng hợp, không đại diện nghiên cứu thực địa.',
              source: 'Bộ dữ liệu kiểm thử tổng hợp SlideForge',
            },
          },
          notes: 'Nêu rõ kết quả và giới hạn dữ liệu.',
        },
        {
          template: { id: 'chart_line' },
          layout: 'split-left',
          title: 'Tỷ lệ ghi nhớ theo tuần',
          body: 'Tuần 3 không thu thập dữ liệu nên giữ khoảng trống rõ ràng.',
          chartStyle: { showEndLabels: true, showLegend: false, focusSeriesIndex: 0, referenceLine: { label: 'Ngưỡng mục tiêu', value: 70 } },
          visualData: {
            valueUnit: '%',
            sourceLabel: 'Dữ liệu tổng hợp minh họa',
            categories: ['Tuần 1', 'Tuần 2', 'Tuần 3', 'Tuần 4', 'Tuần 5'],
            series: [
              { name: 'Cô đọng', values: [86, 82, null, 79, 80] },
              { name: 'Dày đặc', values: [75, 62, null, 50, 44] },
            ],
          },
          notes: 'Giải thích khoảng trống Tuần 3.',
        },
        {
          template: { id: 'table-v2' },
          title: 'So sánh chỉ số trình bày',
          body: 'Các giá trị tổng hợp minh họa phục vụ kiểm thử bảng biểu.',
          visualData: {
            sourceLabel: 'Bảng tổng hợp kiểm thử (mẫu)',
            table: {
              headers: ['Chỉ tiêu', 'Cô đọng', 'Dày đặc'],
              rows: [
                ['Số từ trung bình / trang', 28, 114],
                ['Cỡ chữ thân tối thiểu (px)', 30, 18],
                ['Thời gian quét ý chính (giây)', 3.2, 11.5],
              ],
              align: ['left', 'right', 'right'],
              highlightRow: 2,
            },
          },
          notes: 'Đọc các con số với đơn vị rõ ràng.',
        },
        {
          template: { id: 'citation-list' },
          title: 'Tài liệu tham khảo minh họa',
          body: 'Nguồn mẫu kiểm thử cấu trúc trích dẫn học thuật.',
          visualData: {
            citations: [
              { key: '[1]', authors: 'Nguyễn, A.', year: 2025, title: 'Nguyên tắc thiết kế bài giảng trực quan', venue: 'Tạp chí Giáo dục (Mẫu)' },
              { key: '[2]', authors: 'Trần, B.', year: 2024, title: 'Tải nhận thức trong trình chiếu học thuật', venue: 'Hội thảo Sư phạm (Mẫu)' },
            ],
          },
          notes: 'Tổng kết nguồn tham khảo.',
        },
      ],
    },
    {
      slug: 'editorial-story-en',
      title: 'Designing Calm Visual Stories',
      locale: 'en-US',
      theme: { id: 'editorial-premium', name: 'Editorial Premium' },
      slides: [
        {
          template: { id: 'title' },
          title: 'Designing Calm Visual Stories',
          body: 'Why warm typography and deliberate restraint outperform clutter.',
          notes: 'Open with calm editorial thesis.',
        },
        {
          template: { id: 'standard' },
          title: 'Pair editorial prose with clear geometry',
          body: 'A single structured visual anchors the reader without competing with the headline.',
          shapes: [{
            id: uid('ed-shape-2'),
            shape: 'image',
            geometry: { x: 1020, y: 240, width: 820, height: 540 },
            fill: '#FFFFFF',
            assetSha256: editorialSvgSha,
          }],
          notes: 'Contrast editorial whitespace with deliberate grid geometry.',
        },
        {
          template: { id: 'user_testimonial' },
          title: 'Editorial principle',
          body: 'Perfection is achieved, not when there is nothing more to add, but when there is nothing left to take away.',
          visualData: { sourceLabel: 'Antoine de Saint-Exupéry (classic design maxim)' },
          notes: 'Pause after the quotation.',
        },
        {
          template: { id: 'headline2' },
          layout: 'manifesto',
          title: 'Leave room for the story.',
          body: 'Open ivory margins and serif hierarchy let the audience focus on meaning.',
          visualData: { subtitle: 'EDITORIAL CRAFT' },
          notes: 'Close calmly.',
        },
      ],
    },
    {
      slug: 'technical-architecture-en',
      title: 'SlideForge Engine Architecture',
      locale: 'en-US',
      theme: { id: 'modern-technology', name: 'Modern Technology' },
      slides: [
        {
          template: { id: 'title' },
          title: 'SlideForge Scene & MCP Pipeline',
          body: 'Single-authority compilation from semantic commands to verified outputs.',
          items: [
            { id: uid('ta-c1'), title: 'Clients', body: 'Studio UI & MCP SDK' },
            { id: uid('ta-c2'), title: 'Authority', body: 'SQLite CAS revisions' },
          ],
          notes: 'Open with single scene compiler architecture.',
        },
        {
          template: { id: 'architecture' },
          title: 'Typed request & validation flow',
          body: 'Every client mutation routes through revision checks and layout gates.',
          visualData: {
            diagram: {
              nodes: [
                { id: 'cli', label: 'MCP / Studio', role: 'api' },
                { id: 'svc', label: 'Studio Service', role: 'service' },
                { id: 'val', label: 'Layout Fits?', role: 'decision' },
                { id: 'db', label: 'SQLite Store', role: 'database' },
                { id: 'rep', label: 'Repair Slide', role: 'process' },
              ],
              edges: [
                { from: 'cli', to: 'svc', label: 'CAS' },
                { from: 'svc', to: 'val' },
                { from: 'val', to: 'db', label: 'Commit' },
                { from: 'val', to: 'rep', label: 'Reflow' },
              ],
            },
          },
          notes: 'Walk through CAS guard and repair path.',
        },
        {
          template: { id: 'code' },
          layout: 'split-left',
          title: 'Atomic batch command contract',
          body: 'Idempotency and revision locks reject stale concurrent edits.',
          visualData: {
            codeBlock: {
              language: 'ts',
              code: "const deck = studio.execute({\n  operation: 'batch_commands',\n  deckId,\n  expectedRevision: 3,\n  requestId: 'req-001',\n  commands: [{ operation: 'updateText', slideId, title, body }]\n});",
              highlightLines: [4, 5],
            },
          },
          notes: 'Highlight expectedRevision and requestId.',
        },
        {
          template: { id: 'chart_column' },
          layout: 'split-right',
          title: 'Illustrative compile latency (ms)',
          body: 'Synthetic timing distribution across slide complexity tiers.',
          visualData: {
            valueUnit: 'ms',
            sourceLabel: 'Local synthetic timing benchmark',
            categories: ['Cover', 'Cards', 'Flowchart', 'Chart'],
            series: [{ name: 'Compile p50', values: [4.2, 5.1, 7.8, 6.4] }],
          },
          notes: 'Highlight sub-10ms scene compilation.',
        },
        {
          template: { id: 'textBoxGrid' },
          layout: 'bento',
          title: 'Architectural guarantees across four layers',
          body: '',
          items: [
            { id: uid('ta-i1'), icon: 'shield-check', state: 'active', accentColor: '#2563EB', title: 'Strict Zod runtime validation at every trust boundary', body: 'Invalid commands reject atomically without partial state drift.' },
            { id: uid('ta-i2'), icon: 'layers', title: 'Single scene graph', body: 'SVG, PNG, PDF, PPTX read one IR.' },
            { id: uid('ta-i3'), icon: 'lock', title: 'Private notes', body: 'Notes stay out of audience builds.' },
            { id: uid('ta-i4'), icon: 'check-circle-2', title: 'Parity verified', body: '67 MCP & Studio actions tested.' },
          ],
          notes: 'Summarize 4-item bento guarantees.',
        },
      ],
    },
    {
      slug: 'keynote-launch-vi',
      title: 'Trình Chiếu Hội Trường Tối',
      locale: 'vi-VN',
      theme: { id: 'dark-professional', name: 'Dark Professional' },
      slides: [
        {
          template: { id: 'title' },
          title: 'Quy trình Tạo Slide Chuyên Nghiệp',
          body: 'Từ ý tưởng cô đọng đến kiểm chứng trực quan trên màn hình lớn.',
          notes: 'Mở đầu bài trình bày hội trường tối.',
        },
        {
          template: { id: 'step_chevrons' },
          title: 'Bốn bước biên soạn chuẩn',
          body: 'Luôn kiểm tra bản dựng thực tế trước khi xuất bản.',
          items: [
            { id: uid('dk-1'), icon: 'compass', title: 'Lập kế hoạch', body: 'Xác định thông điệp cốt lõi.' },
            { id: uid('dk-2'), icon: 'layout-grid', title: 'Chọn bố cục', body: 'Khớp cấu trúc thông tin.' },
            { id: uid('dk-3'), icon: 'eye', title: 'Kiểm tra ảnh', body: 'Soát lỗi chữ và tương phản.' },
            { id: uid('dk-4'), icon: 'check-circle-2', title: 'Hoàn thiện', body: 'Xuất tệp và ghi chú riêng.' },
          ],
          notes: 'Giải thích từng bước trong quy trình.',
        },
        {
          template: { id: 'action-number' },
          title: 'Độ tương phản trên nền tối',
          body: 'Giữ tỷ lệ tương phản đạt chuẩn WCAG AA cho mọi nhãn dữ liệu.',
          visualData: {
            metrics: [{ label: 'Tỷ lệ tương phản tối thiểu', value: 4.5, unit: ':1', context: 'Chữ thân trên nền tối #0B1220' }],
          },
          notes: 'Nhấn mạnh độ đọc trên máy chiếu hội trường.',
        },
        {
          template: { id: 'headline2' },
          layout: 'manifesto',
          title: 'Rõ ràng tạo nên sức thuyết phục.',
          body: 'Ánh sáng, tỷ lệ và trật tự thị giác dẫn dắt sự chú ý của khán giả.',
          visualData: { subtitle: 'THÔNG ĐIỆP KẾT' },
          notes: 'Kết thúc bài thuyết trình.',
        },
      ],
    },
    {
      slug: 'classroom-workshop-en',
      title: 'Less Is More Workshop',
      locale: 'en-US',
      theme: { id: 'minimal-swiss', name: 'Minimal Swiss' },
      slides: [
        {
          template: { id: 'stackDiagram' },
          layout: 'compare-clean',
          title: 'Less Is More',
          body: 'Look at these two ways to express the exact same rule.',
          items: [
            { id: uid('cw-1a'), badge: 'A', accentColor: '#64748B', title: 'Option A', body: 'When you study, choose one task and finish it before you start another one.' },
            { id: uid('cw-1b'), badge: 'B', accentColor: '#0F766E', title: 'Option B', body: 'Finish one task before starting another.' },
          ],
          visualData: { subtitle: 'Which one is easier to read — A or B?' },
          notes: 'Let audience compare Option A vs Option B.',
        },
        {
          template: { id: 'textgrid_vertical_icons' },
          layout: 'open-metaphor',
          title: 'Too much. Too fast.',
          body: 'What went wrong in my first presentation on smartphone notifications.',
          items: [
            { id: uid('cw-2a'), icon: 'layers', accentColor: '#0F766E', title: 'Too much information', body: 'Prepared too many facts and numbers for one short talk.' },
            { id: uid('cw-2b'), icon: 'gauge', accentColor: '#D97706', title: 'Nervous & too fast', body: 'Spoke quickly under pressure and forgot planned details.' },
            { id: uid('cw-2c'), icon: 'users', state: 'active', accentColor: '#0369A1', title: "Teacher's feedback", body: 'Slow down and look at the audience more while speaking.' },
          ],
          visualData: { subtitle: 'Lesson learned: A good talk is about what people understand, not how much we say.' },
          notes: 'Explain cause -> delivery -> teacher feedback.',
        },
        {
          template: { id: 'stackDiagram' },
          layout: 'priority-focus',
          title: 'One task at a time',
          body: 'Pick one important task, finish it cleanly, and leave the rest for later.',
          items: [
            { id: uid('cw-3a'), state: 'active', badge: 'FOCUS NOW', icon: 'book-open', title: 'Homework first', body: 'Give full attention to one primary study task until it is done.' },
            { id: uid('cw-3b'), icon: 'message-square', title: 'Messages', body: 'Check after finishing.' },
            { id: uid('cw-3c'), icon: 'languages', title: 'English practice', body: 'Next scheduled block.' },
            { id: uid('cw-3d'), icon: 'clipboard-check', title: 'Review & pack bag', body: 'Final wrap-up tonight.' },
          ],
          notes: 'Keep focus on the single primary task.',
        },
        {
          template: { id: 'stackDiagram' },
          layout: 'visual-before-after',
          title: 'Keep what matters',
          body: 'Remove extra words so you have time to look up and explain clearly.',
          items: [
            { id: uid('cw-4a'), badge: 'BEFORE', title: 'Too many words', body: 'Audience reads dense paragraphs instead of listening.' },
            { id: uid('cw-4b'), badge: 'AFTER', icon: 'lightbulb', title: 'One clear idea', body: 'One clean picture leaves time to speak calmly.' },
          ],
          visualData: { visualComparison: { beforeLines: 9, afterHeadline: 'One Focused Idea', afterIcon: 'lightbulb' } },
          notes: 'Contrast word-wall slide with single anchor.',
        },
        {
          template: { id: 'headline2' },
          layout: 'manifesto',
          title: 'Do less. Do it better.',
          body: 'Less does not mean doing nothing — keep what is essential, one task and one idea at a time.',
          visualData: { subtitle: 'KEY TAKEAWAY' },
          notes: 'Close workshop.',
        },
      ],
    },
  ];
}

async function main() {
  const args = process.argv.slice(2);
  const tag = (args.find((a) => a.startsWith('--tag='))?.slice(6) ?? 'baseline').replace(/[^A-Za-z0-9_-]/g, '');
  const withPpt = args.includes('--ppt');
  const root = join('artifacts', 'intent-design-corpus', tag);
  await mkdir(root, { recursive: true });

  const studio = new Studio(':memory:');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 1080 }, deviceScaleFactor: 1 });
  try {
    const editorialAsset = studio.importLocalAsset(Buffer.from(buildEditorialGeometrySvg(), 'utf8'));
    const specs = corpusSpecs(editorialAsset.sha256);
    const results = [];
    for (const spec of specs) {
      const outDir = join(root, spec.slug);
      await mkdir(outDir, { recursive: true });
      const deck = buildDeck(studio, spec);
      const validation = studio.validateDeck(deck.id, deck.revision, [spec.locale]);
      const preflight = studio.preflightDeck(deck.id, deck.revision, spec.locale);
      const slidePngs = [];
      const pngBytes = await studio.exportDeck({
        deckId: deck.id,
        expectedRevision: deck.revision,
        format: 'png',
        locale: spec.locale,
      });
      if (pngBytes.mimeType === 'image/png') {
        const p = join(outDir, 'slide-01.png');
        await writeFile(p, pngBytes.bytes);
        slidePngs.push(p);
      } else {
        const zip = await JSZip.loadAsync(pngBytes.bytes);
        const names = Object.keys(zip.files).filter((n) => n.endsWith('.png')).sort();
        for (const [idx, name] of names.entries()) {
          const p = join(outDir, `slide-${String(idx + 1).padStart(2, '0')}.png`);
          await writeFile(p, await zip.file(name).async('nodebuffer'));
          slidePngs.push(p);
        }
      }
      const contactPath = join(outDir, 'contact-sheet.png');
      await renderContactSheet(page, `${spec.title} (${tag} · ${spec.theme.id} · ${spec.locale})`, slidePngs, contactPath);

      const pptxOut = await studio.exportDeck({
        deckId: deck.id,
        expectedRevision: deck.revision,
        format: 'pptx',
        locale: spec.locale,
        includeNotes: true,
      });
      const pptxPath = join(outDir, `${spec.slug}.pptx`);
      await writeFile(pptxPath, pptxOut.bytes);

      let comOut = null;
      let comparisonPath = null;
      if (withPpt) {
        const pptDir = join(outDir, 'ppt');
        comOut = await exportWithPowerPoint(pptxPath, pptDir);
        comparisonPath = join(outDir, 'comparison.png');
        await renderSideBySide(page, `${spec.slug} (${tag}) — Canonical vs PowerPoint 16.0`, slidePngs, pptDir, comparisonPath);
      }

      results.push({
        slug: spec.slug,
        theme: spec.theme.id,
        locale: spec.locale,
        slides: deck.slides.length,
        validationOk: validation.ok,
        preflightReady: preflight.ready,
        blockingCount: preflight.blockingCount,
        warningCount: preflight.warningCount,
        designFindings: {
          deck: preflight.deckFindings.filter(({ severity }) => severity !== 'info'),
          slides: preflight.slideCritiques.flatMap(({ title, templateId, critique }, index) => {
            const issues = critique.issues.filter(({ severity }) => severity !== 'info');
            return issues.length ? [{ slideNumber: index + 1, title, templateId, issues }] : [];
          }),
        },
        rubricTotal: preflight.rubric.total,
        pptxSha256: sha256(pptxOut.bytes),
        contactSheetPath: contactPath,
        ...(comparisonPath ? { comparisonPath, comOut } : {}),
      });
    }
    const summary = { tag, generatedAt: new Date().toISOString(), decks: results };
    await writeFile(join(root, 'summary.json'), JSON.stringify(summary, null, 2));
    console.log(JSON.stringify(summary, null, 2));
  } finally {
    await browser.close();
    studio.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
