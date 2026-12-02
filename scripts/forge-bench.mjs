import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import JSZip from 'jszip';
import { chromium } from 'playwright';
import { generateOffline } from '../packages/agent/dist/index.js';
import { Studio } from '../packages/service/dist/index.js';

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

async function renderContactSheet(title, slidePngBuffers, outPath) {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1600, height: 1080 } });
    const cards = slidePngBuffers.map((buf, idx) => {
      const b64 = Buffer.from(buf).toString('base64');
      return `<figure><figcaption>Slide ${idx + 1}</figcaption><img src="data:image/png;base64,${b64}"></figure>`;
    }).join('');
    await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>
      body{margin:0;padding:24px;background:#0F172A;color:#F8FAFC;font:16px/1.4 system-ui,sans-serif}
      h1{margin:0 0 16px;font-size:20px;font-weight:700}
      .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}
      figure{margin:0;background:#1E293B;padding:10px;border-radius:8px;border:1px solid #334155}
      figcaption{font-size:13px;font-weight:600;color:#CBD5E1;margin-bottom:6px}
      img{display:block;width:100%;aspect-ratio:16/9;border-radius:4px;background:#fff}
    </style></head><body><h1>${title}</h1><div class="grid">${cards}</div></body></html>`);
    await page.locator('img').evaluateAll((imgs) => Promise.all(imgs.map((img) => img.decode())));
    await page.screenshot({ path: outPath, fullPage: true });
  } finally {
    await browser.close();
  }
}

/**
 * Straightforward, topic-agnostic mapping from benchmark prompt specs into
 * the public `GenerationRequest` contract (no per-slide hand-picked templates).
 */
function buildGenerationRequest(caseId, runTag) {
  const reqId = `bench-${caseId}-${runTag}`.replace(/[^A-Za-z0-9_-]/g, '-').slice(0, 80);
  switch (caseId) {
    case 'aif101':
      return {
        requestId: reqId,
        title: 'ĐỀ CƯƠNG FINAL DEMO — NHÓM 15',
        subtitle: 'Bài đăng truyền thông CLB FPTU TP.HCM (AIF101)',
        locale: 'vi-VN',
        includeCover: false,
        slides: [
          {
            title: 'ĐỀ CƯƠNG FINAL DEMO — NHÓM 15: Bài đăng truyền thông CLB FPTU TP.HCM',
            body: 'Phạm vi thu hẹp 1 tuần: 01 bài đăng sự kiện (120–150 chữ + 01 ảnh hợp lệ) từ 01 Event Brief chuẩn.',
            intent: 'auto',
            rows: [],
            items: [
              { title: 'Giọng văn khô / lố trend', body: 'Dễ rơi vào văn mẫu hoặc bắt trend gượng, lệch chất sinh viên FPTU.' },
              { title: 'Sai thông tin 5W1H', body: 'Dễ nhầm ngày giờ, địa điểm, link đăng ký khi truyền tay nhiều người.' },
              { title: 'Rủi ro bản quyền ảnh', body: 'Ảnh mạng thiếu nguồn hoặc dính bản quyền gây ảnh hưởng uy tín CLB.' },
              { title: 'Phạm vi 1 tuần', body: '01 Event Brief chuẩn -> 01 bài đăng sự kiện (120–150 chữ) + 01 ảnh hợp lệ.' },
            ],
          },
          {
            title: 'Câu khẳng định đo được & Baseline',
            body: 'Biến số cố định: cùng 01 Event Brief, cùng 01 cặp thành viên, cùng Rubric 5 điểm. Lưu ý: baseline ~120 phút chưa có số liệu đo sau.',
            intent: 'comparison',
            rows: [
              { label: 'Trước (thủ công)', value: 120 },
              { label: 'Mục tiêu Sau (AI)', value: 45 },
            ],
            items: [
              { title: 'Trước (Thủ công)', body: 'Thời gian ~120 phút/bài; Chất lượng chưa ổn định (<4/5); Độ chính xác 5W1H dễ sai; Rà soát ảnh cảm tính.' },
              { title: 'Mục tiêu Sau (Có AI)', body: 'Thời gian <=45 phút/bài; Rubric >=4/5; 0 lỗi sai 5W1H; 100% ảnh hợp lệ + bộ lọc.' },
            ],
          },
          {
            title: 'Sơ đồ AI Workflow & Bộ lọc con người',
            body: '3 nguyên tắc Nếu... thì...: Chống ảo giác, Văn hóa FPTU, Bản quyền ảnh.',
            intent: 'process',
            rows: [],
            items: [
              { title: '1. Event Brief ẩn danh', body: 'Chuẩn 5W1H, thay dữ liệu nội bộ bằng placeholder.' },
              { title: '2. Prompt RCTF + Tinh chỉnh 3 vòng', body: 'Soạn và tinh chỉnh qua ChatGPT / Gemini.' },
              { title: '3. Khóa nguồn đối chiếu', body: 'Dùng NotebookLM đối chiếu lại 5W1H từ Event Brief.' },
              { title: '4. Bộ lọc con người (3 nguyên tắc)', body: 'Nếu sai 5W1H -> sửa/xóa; Nếu lệch giọng -> chỉnh; Nếu ảnh thiếu nguồn -> đổi.' },
            ],
          },
          {
            title: 'Rủi ro Demo & Phương án xử lý',
            body: '4 kịch bản dự phòng (Plan B) giữ demo 6 phút chủ động, đúng giờ và bảo mật dữ liệu nội bộ.',
            intent: 'auto',
            rows: [],
            items: [
              { title: 'Mất mạng', body: 'Không truy cập AI / NotebookLM -> Dùng bộ ảnh chụp & file PDF backup offline.' },
              { title: 'AI ảo giác lúc demo', body: 'Sinh sai 5W1H trên màn hình -> Chỉ lỗi & sửa trực tiếp theo nguyên tắc Nếu... thì...' },
              { title: 'Cháy giờ 6 phút', body: 'Thao tác kéo dài -> Chỉ demo live Vòng 2, nhắc mốc 4p30s.' },
              { title: 'Lộ dữ liệu nội bộ', body: 'Tên thật, SĐT, link nội bộ -> Ẩn danh 100% thành placeholder trước khi nhập.' },
            ],
          },
          {
            title: 'Phân vai 5 thành viên & Peer Feedback',
            body: 'Timeline 6 phút trình bày + 3 phút Q&A. Đã chỉnh sửa sau Peer Feedback: thêm ẩn danh dữ liệu, cố định cặp người đo, thu gọn demo live còn 1 vòng.',
            intent: 'timeline',
            rows: [],
            items: [
              { title: 'Nguyễn Q. Đạt (1p)', body: 'Mở đầu, 3 nỗi đau & Phạm vi 1 tuần' },
              { title: 'Nguyễn T. Hảo (2p)', body: 'AI Workflow & Demo live Vòng 2' },
              { title: 'Nguyễn B. Thiên (1p)', body: 'Câu khẳng định đo được & Baseline' },
              { title: 'Ngân G. Hòa (1p)', body: 'Bộ lọc con người & Rủi ro Demo (mốc 4p30s)' },
              { title: 'Trương M. Quân (1p)', body: 'Tổng kết, Peer Feedback & +3p Q&A' },
            ],
          },
        ],
      };
    case 'business-01':
      return {
        requestId: reqId,
        title: 'Quarterly Leadership Review',
        subtitle: 'Synthetic quarterly revenue vs Q4 target (USD thousand)',
        locale: 'en-US',
        slides: [
          {
            title: 'Q4 revenue reached 140k USD, 10k short of 150k target',
            body: 'Synthetic quarterly trajectory across Q1–Q4 with Q4 target benchmark.',
            intent: 'auto',
            rows: [
              { label: 'Q1', value: 100 },
              { label: 'Q2', value: 120 },
              { label: 'Q3', value: 105 },
              { label: 'Q4', value: 140 },
              { label: 'Q4 Target', value: 150 },
            ],
            items: [],
          },
          {
            title: 'Target comparison: Actual 140k vs 150k USD plan',
            body: 'Q4 grew +35k over Q3 after a Q3 dip, leaving a -10k gap to the 150k target.',
            intent: 'comparison',
            rows: [],
            items: [
              { title: 'Q4 Actual: 140k USD', body: 'Up from 105k in Q3 (+33.3% QoQ), second consecutive half-year gain.' },
              { title: 'Q4 Target: 150k USD', body: 'Remaining variance of -10k USD (-6.7% vs target).' },
            ],
          },
          {
            title: 'Key operational risks: Supplier delay and customer churn',
            body: 'Unscored qualitative risks identified for leadership review.',
            intent: 'auto',
            rows: [],
            items: [
              { title: 'Supplier delay', body: 'Lead-time slippage impacts fulfillment velocity and Q4 close.' },
              { title: 'Customer churn', body: 'Retention pressure offsets new logo expansion.' },
            ],
          },
          {
            title: 'Immediate next steps to close the 10k target gap',
            body: 'Focused actions across supply chain and retention.',
            intent: 'process',
            rows: [],
            items: [
              { title: '1. Audit supplier SLAs', body: 'Mitigate delivery bottlenecks before next quarter.' },
              { title: '2. Target at-risk renewals', body: 'Prioritize retention outreach on high-value accounts.' },
              { title: '3. Track weekly run-rate', body: 'Review revenue pacing against 150k USD benchmark.' },
            ],
          },
        ],
      };
    case 'academic-02':
      return {
        requestId: reqId,
        title: 'Thử nghiệm học từ vựng',
        subtitle: 'Thiết kế thử nghiệm tối giản (20 sinh viên, 2 tuần, 10 từ/ngày)',
        locale: 'vi-VN',
        slides: [
          {
            title: 'Mục tiêu & thiết kế thử nghiệm',
            body: '20 sinh viên tham gia trong 2 tuần, học 10 từ/ngày; hiện chưa có kết quả đo.',
            intent: 'auto',
            rows: [],
            items: [
              { title: 'Quy mô mẫu: 20 sinh viên', body: 'Theo dõi liên tục trong 2 tuần (14 ngày).' },
              { title: 'Nhịp độ: 10 từ/ngày', body: 'Tổng mục tiêu tiếp xúc 140 từ/sinh viên.' },
              { title: 'Trạng thái: Chưa có kết quả', body: 'Chỉ trình bày thiết kế nghiên cứu, không suy diễn kết quả.' },
            ],
          },
          {
            title: 'Phương pháp triển khai 2 tuần',
            body: 'Quy trình chuẩn hóa từ sàng lọc đầu vào đến kiểm tra sau thử nghiệm.',
            intent: 'process',
            rows: [],
            items: [
              { title: '1. Kiểm tra đầu vào', body: 'Đo vốn từ nền trước khi bắt đầu.' },
              { title: '2. Học 10 từ/ngày', body: 'Thực hành hằng ngày theo danh sách cố định trong 2 tuần.' },
              { title: '3. Kiểm tra sau 2 tuần', body: 'Đánh giá ghi nhớ cuối kỳ khi hoàn tất thu thập.' },
            ],
          },
          {
            title: 'Kế hoạch đo lường & hạn chế nghiên cứu',
            body: 'Xác định chỉ số theo dõi dự kiến và giới hạn cỡ mẫu.',
            intent: 'comparison',
            rows: [],
            items: [
              { title: 'Kế hoạch đo', body: 'So sánh điểm trước/sau thử nghiệm và tỷ lệ hoàn thành 10 từ/ngày.' },
              { title: 'Hạn chế', body: 'Cỡ mẫu nhỏ (20 sinh viên), thời gian ngắn (2 tuần), chưa có dữ liệu kết quả.' },
            ],
          },
        ],
      };
    case 'timeline-01':
      return {
        requestId: reqId,
        title: 'Workshop Schedule (30 Minutes)',
        subtitle: 'Five timed segments totaling 30 minutes',
        locale: 'en-US',
        includeCover: false,
        slides: [
          {
            title: '30-minute workshop pacing across 5 segments',
            body: 'Intro 3m, explain 7m, activity 12m, discuss 5m, Q&A 3m (total 30 min).',
            intent: 'process',
            rows: [],
            items: [
              { title: 'Intro (3m)', body: 'Frame workshop goals and agenda.' },
              { title: 'Explain (7m)', body: 'Walk through core method.' },
              { title: 'Activity (12m)', body: 'Hands-on team exercise.' },
              { title: 'Discuss (5m)', body: 'Debrief findings.' },
              { title: 'Q&A (3m)', body: 'Open audience questions.' },
            ],
          },
        ],
      };
    default:
      throw new Error(`Unknown benchmark case: ${caseId}`);
  }
}

async function runCase(caseId, runTag) {
  const t0 = performance.now();
  const outDir = join('artifacts', 'forge-upgrade', caseId, runTag);
  await mkdir(outDir, { recursive: true });
  const studio = new Studio(':memory:');
  try {
    const req = buildGenerationRequest(caseId, runTag);
    await writeFile(join(outDir, 'request.json'), JSON.stringify(req, null, 2));
    const result = generateOffline(studio, req);
    await writeFile(join(outDir, 'generation-result.json'), JSON.stringify(result, null, 2));

    if (result.status !== 'created') {
      return { caseId, runTag, status: result.status, issue: result.issue, outDir };
    }
    const { deck, trace } = result;
    const locale = deck.sourceLocale ?? 'en-US';
    const validation = studio.validateDeck(deck.id, deck.revision, [locale]);
    const preflight = studio.preflightDeck(deck.id, deck.revision, locale);

    const pngExport = await studio.exportDeck({
      deckId: deck.id,
      expectedRevision: deck.revision,
      format: 'png',
      locale,
      includeHidden: false,
      includeNotes: false,
    });
    const pngBuffers = [];
    if (pngExport.mimeType === 'image/png') {
      const buf = Buffer.from(pngExport.bytes);
      pngBuffers.push(buf);
      await writeFile(join(outDir, 'slide-001.png'), buf);
    } else {
      const pngZip = await JSZip.loadAsync(pngExport.bytes);
      const pngNames = Object.keys(pngZip.files).filter((n) => n.endsWith('.png')).sort();
      for (const name of pngNames) {
        const buf = await pngZip.file(name).async('nodebuffer');
        pngBuffers.push(buf);
        await writeFile(join(outDir, name), buf);
      }
    }

    const pdfExport = await studio.exportDeck({
      deckId: deck.id,
      expectedRevision: deck.revision,
      format: 'pdf',
      locale,
      includeHidden: false,
      includeNotes: false,
    });
    await writeFile(join(outDir, 'deck.pdf'), pdfExport.bytes);

    const pptxExport = await studio.exportDeck({
      deckId: deck.id,
      expectedRevision: deck.revision,
      format: 'pptx',
      locale,
      includeHidden: false,
      includeNotes: true,
    });
    await writeFile(join(outDir, 'deck.pptx'), pptxExport.bytes);

    const contactPath = join(outDir, 'contact-sheet.png');
    await renderContactSheet(`${caseId} (${runTag}) — ${deck.slides.length} slides`, pngBuffers, contactPath);

    const report = {
      caseId,
      runTag,
      status: result.status,
      slideCount: deck.slides.length,
      templatesUsed: deck.slides.map((s) => ({ id: s.id, template: s.template, layout: s.layout ?? 'default', title: s.title })),
      trace,
      validationOk: validation.ok,
      validationSlides: validation.slides,
      preflightReady: preflight.ready,
      blockingCount: preflight.blockingCount,
      warningCount: preflight.warningCount,
      storyAudit: preflight.storyAudit,
      rubric: preflight.rubric,
      deckFindings: preflight.deckFindings,
      slideCritiques: preflight.slideCritiques.map((c) => ({
        slideId: c.slideId,
        templateId: c.templateId,
        technicalStatus: c.critique.technicalStatus,
        metrics: c.critique.metrics,
        issues: c.critique.issues,
      })),
      artifacts: {
        pdfSha256: sha256(pdfExport.bytes),
        pptxSha256: sha256(pptxExport.bytes),
        contactSheetSha256: sha256(await readFile(contactPath)),
        slidePngCount: pngBuffers.length,
      },
      durationMs: Math.round(performance.now() - t0),
    };
    await writeFile(join(outDir, 'report.json'), JSON.stringify(report, null, 2));
    return report;
  } finally {
    studio.close();
  }
}

const args = process.argv.slice(2);
const runTag = args.find((a) => a.startsWith('--run='))?.slice(6) ?? 'run';
const cases = args.filter((a) => !a.startsWith('--'));
const targetCases = cases.length ? cases : ['aif101'];
const summaries = [];
for (const c of targetCases) {
  summaries.push(await runCase(c, runTag));
}
console.log(JSON.stringify(summaries, null, 2));
