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
        theme: {
          id: 'scientific-research',
          name: 'FPT Orange & Clean Paper',
          accent: '#F37021',
          background: '#FFFFFF',
          master: {
            footer: {
              left: 'AIF101 — Nhóm 15',
              center: 'Final Demo • 6p + 3p Q&A',
              showSlideNumber: true,
              showTotalSlides: true,
            },
          },
        },
        slides: [
          {
            title: 'Thu hẹp phạm vi 1 tuần: 01 bài đăng sự kiện chuẩn từ Event Brief',
            body: 'Giải quyết 3 điểm nghẽn cốt lõi khi làm truyền thông CLB từ một nguồn brief thống nhất.',
            intent: 'auto',
            rows: [],
            visualData: { subtitle: 'Bài toán & Phạm vi tuần 1' },
            items: [
              { title: 'Giọng văn khô / lố trend', body: 'Dễ rơi vào văn mẫu hoặc bắt trend gượng, lệch chất sinh viên FPTU.' },
              { title: 'Sai thông tin 5W1H', body: 'Dễ nhầm ngày giờ, địa điểm, link đăng ký khi truyền tay nhiều người.' },
              { title: 'Rủi ro bản quyền ảnh', body: 'Ảnh mạng thiếu nguồn hoặc dính bản quyền gây ảnh hưởng uy tín CLB.' },
              { title: 'Đầu ra cam kết', body: '01 Event Brief chuẩn -> 01 bài đăng sự kiện (120–150 chữ) + 01 ảnh hợp lệ.' },
            ],
            notes: 'Trình bày 3 nỗi đau phổ biến khi viết bài CLB và chốt phạm vi hẹp 1 tuần.',
          },
          {
            title: 'Mục tiêu đo lường & Baseline ban đầu',
            body: 'Mốc trước AI là ~120 phút/bài; bên dưới là ngưỡng mục tiêu cần kiểm chứng, chưa phải kết quả đo thực tế.',
            intent: 'kpi',
            rows: [],
            visualData: {
              subtitle: 'Baseline ~120p vs Mục tiêu kỳ vọng',
              sourceLabel: 'Biến số cố định: 01 Event Brief · 01 cặp người đo · Rubric 5 điểm (chưa đo sau)',
              metrics: [
                {
                  id: 'kpi-time',
                  label: 'Thời gian hoàn thành',
                  baselineValue: 120,
                  baselineLabel: 'Baseline',
                  value: 45,
                  targetLabel: 'Mục tiêu AI',
                  unit: 'phút/bài',
                  comparator: '<=',
                  kind: 'target',
                  emphasis: 'hero',
                  delta: '-62.5% mục tiêu',
                },
                {
                  id: 'kpi-rubric',
                  label: 'Điểm chất lượng Rubric',
                  value: 4,
                  unit: '/5',
                  comparator: '>=',
                  kind: 'target',
                  context: 'So với mức <4/5 chưa ổn định khi làm thủ công',
                },
                {
                  id: 'kpi-5w1h',
                  label: 'Sai sót 5W1H & bản quyền',
                  value: 0,
                  unit: 'lỗi',
                  kind: 'target',
                  context: '100% ảnh có nguồn hợp lệ qua bộ lọc con người',
                },
              ],
              table: {
                headers: ['Tiêu chí', 'Trước (Thủ công)', 'Mục tiêu Sau (Có AI)'],
                rows: [
                  ['Thời gian', '~120 phút/bài', '<= 45 phút/bài'],
                  ['Rubric 5 điểm', '< 4/5 (chưa ổn định)', '>= 4/5 đạt chuẩn CLB'],
                  ['Độ chính xác 5W1H', 'Dễ sai sót khi sửa tay', '0 lỗi sau khóa nguồn'],
                  ['Bản quyền ảnh', 'Tìm cảm tính trên mạng', '100% ảnh hợp lệ + ghi nguồn'],
                ],
                align: ['left', 'left', 'left'],
              },
            },
            notes: 'Nhấn mạnh baseline là mốc hiện tại, các số >=4/5 và <=45p là mục tiêu kiểm chứng.',
          },
          {
            title: 'Quy trình AI tạo nháp & Bộ lọc con người kiểm chứng',
            body: 'AI hỗ trợ soạn thảo nhanh, nhưng con người giữ chốt chặn cuối về 5W1H, giọng văn và bản quyền.',
            intent: 'flowchart',
            rows: [],
            visualData: {
              subtitle: '4 bước thực thi + 3 nguyên tắc rẽ nhánh',
              diagram: {
                nodes: [
                  { id: 'n1', label: 'Brief ẩn danh', sublabel: 'Thay placeholder nội bộ', variant: 'icon-above', icon: 'file-text' },
                  { id: 'n2', label: 'Prompt RCTF 3 vòng', sublabel: 'ChatGPT / Gemini', variant: 'icon-above', icon: 'sparkles' },
                  { id: 'n3', label: 'Khóa nguồn đối chiếu', sublabel: 'NotebookLM 5W1H', variant: 'icon-above', icon: 'database' },
                  { id: 'n4', label: 'Human Filter Gate', sublabel: '3 nguyên tắc Nếu... thì...', variant: 'icon-above', icon: 'shield-check', status: 'active' },
                ],
                edges: [
                  { from: 'n1', to: 'n2' },
                  { from: 'n2', to: 'n3' },
                  { from: 'n3', to: 'n4' },
                ],
                rules: [
                  { condition: 'Nếu sai 5W1H', action: 'Sửa trực tiếp theo Event Brief gốc hoặc xóa chi tiết suy diễn.', icon: 'alert-circle' },
                  { condition: 'Nếu lệch giọng FPTU', action: 'Viết lại câu mở đầu tự nhiên, bỏ từ sáo trước khi chốt.', icon: 'sparkles' },
                  { condition: 'Nếu ảnh thiếu nguồn', action: 'Loại bỏ ngay và thay bằng ảnh tự chụp hoặc nguồn miễn phí hợp lệ.', icon: 'shield-check' },
                ],
              },
            },
            notes: 'Demo trực tiếp ở vòng 2 và vòng lọc con người.',
          },
          {
            title: 'Kịch bản dự phòng rủi ro trong 6 phút Demo',
            body: 'Chủ động ứng phó sự cố kỹ thuật, ảo giác AI, cháy giờ và rò rỉ dữ liệu nội bộ.',
            intent: 'table',
            rows: [],
            visualData: {
              sourceLabel: 'Plan B vận hành trực tiếp: ưu tiên ổn định demo & bảo mật dữ liệu 100%',
              table: {
                headers: ['Rủi ro', 'Dấu hiệu nhận biết', 'Phương án ứng phó tức thời'],
                rows: [
                  ['Mất mạng', 'AI / NotebookLM không tải quá 10 giây', 'Chuyển ngay sang bộ ảnh chụp & file PDF backup offline lưu sẵn'],
                  ['AI ảo giác lúc demo', 'Sinh sai ngày giờ hoặc link 5W1H trên màn hình', 'Chỉ lỗi tại chỗ và sửa trực tiếp theo nguyên tắc Nếu... thì...'],
                  ['Cháy giờ 6 phút', 'Chạm mốc 4p30s trước khi sang phần cuối', 'Chỉ demo live Vòng 2, cắt phần phụ để kịp chốt bảng đo lường'],
                  ['Lộ dữ liệu nội bộ', 'Sót tên thật, SĐT hoặc link nội bộ trong brief', 'Ẩn danh 100% thành placeholder trước khi nhập vào prompt'],
                ],
                highlightRow: 1,
              },
            },
            notes: 'Đọc lướt tình huống nguy cơ cao nhất là ảo giác 5W1H và cháy giờ.',
          },
          {
            title: 'Phân vai 5 thành viên trong 6 phút & Chỉnh sửa sau Peer Feedback',
            body: 'Chia tỷ lệ thời lượng theo đúng nhịp trình bày 6 phút chính thức và tách riêng 3 phút Q&A.',
            intent: 'timeline',
            rows: [],
            visualData: {
              timeline: {
                mode: 'proportional',
                unit: 'phút',
                totalDuration: 6,
                segments: [
                  { id: 's1', label: 'Nguyễn Q. Đạt', detail: '3 nỗi đau & Phạm vi 1 tuần', duration: 1, kind: 'main' },
                  { id: 's2', label: 'Nguyễn T. Hảo', detail: 'AI Workflow & Demo Vòng 2', duration: 2, kind: 'main' },
                  { id: 's3', label: 'Nguyễn B. Thiên', detail: 'KPI đo & Baseline', duration: 1, kind: 'main' },
                  { id: 's4', label: 'Ngân G. Hòa', detail: 'Bộ lọc & Rủi ro (4p30s)', duration: 1, kind: 'main' },
                  { id: 's5', label: 'Trương M. Quân', detail: 'Tổng kết & Feedback', duration: 1, kind: 'main' },
                  { id: 'qa', label: 'Q&A cùng hội đồng', detail: 'Giải đáp mở', duration: 3, kind: 'qa' },
                ],
                sidePanel: {
                  title: 'Cập nhật sau Peer Feedback',
                  bullets: [
                    'Bổ sung bước ẩn danh 100% dữ liệu trước khi prompt.',
                    'Cố định 01 cặp người đo và 01 Event Brief.',
                    'Thu gọn demo live còn 01 vòng để giữ mốc 4p30s.',
                  ],
                },
              },
            },
            notes: 'Chốt tổng thời lượng 6 phút chính + 3 phút Q&A và cảm ơn góp ý phản biện.',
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
            intent: 'timeline',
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
    case 'finance-01':
      return {
        requestId: reqId,
        title: 'Synthetic Financial Summary (2025 vs 2026)',
        subtitle: 'Revenue grew +30k USD while operating profit held flat at 35k USD',
        locale: 'en-US',
        includeCover: false,
        slides: [
          {
            title: '2026 operating profit remained 35k USD despite +15% revenue growth',
            body: 'Higher cost of goods (+25k) and operating expense (+5k) offset the +30k revenue gain.',
            intent: 'table',
            rows: [],
            visualData: {
              sourceLabel: 'Synthetic figures in USD thousand; Operating Profit = Revenue − COGS − OpEx',
              table: {
                headers: ['Line Item', '2025 (k USD)', '2026 (k USD)', 'YoY Delta'],
                rows: [
                  ['Revenue', 200, 230, '+30 (+15%)'],
                  ['Cost of Goods Sold (COGS)', 120, 145, '+25 (+21%)'],
                  ['Operating Expense (OpEx)', 45, 50, '+5 (+11%)'],
                  ['Derived Operating Profit', 35, 35, '0 (0%)'],
                ],
                align: ['left', 'right', 'right', 'right'],
                summaryRow: true,
              },
            },
          },
          {
            title: '2026 profit bridge: 230k revenue yields 35k operating profit',
            body: 'Cumulative bridge from gross top-line revenue down to net operating profit.',
            intent: 'waterfall',
            rows: [],
            visualData: {
              valueUnit: 'k USD',
              sourceLabel: 'Synthetic FY2026 P&L bridge (USD thousand)',
              waterfall: [
                { kind: 'opening', label: 'Revenue', value: 230 },
                { kind: 'change', label: 'COGS', value: -145 },
                { kind: 'change', label: 'OpEx', value: -50 },
                { kind: 'total', label: 'Operating Profit' },
              ],
            },
          },
          {
            title: 'Margin compression kept operating profit flat at 35k USD',
            body: 'Operating margin narrowed from 17.5% in 2025 to 15.2% in 2026; margin recovery requires COGS discipline.',
            intent: 'statement',
            rows: [],
            items: [],
          },
        ],
      };
    case 'tech-01':
      return {
        requestId: reqId,
        title: 'Event-Driven Order Architecture & Resilience',
        subtitle: 'Synchronous API gateway boundary paired with asynchronous queue workers',
        locale: 'en-US',
        includeCover: false,
        slides: [
          {
            title: 'End-to-end topology: Client through API Gateway to Workers',
            body: 'Order Service commits transactional state to DB and emits events via Queue to Worker.',
            intent: 'flowchart',
            rows: [],
            visualData: {
              diagram: {
                nodes: [
                  { id: 'client', label: 'Client', role: 'actor', icon: 'users' },
                  { id: 'gw', label: 'API Gateway', role: 'api', icon: 'shield-check' },
                  { id: 'auth', label: 'Auth Service', role: 'service', icon: 'lock' },
                  { id: 'order', label: 'Order Service', role: 'service', icon: 'server', status: 'active' },
                  { id: 'db', label: 'DB', role: 'database' },
                  { id: 'queue', label: 'Queue', role: 'queue', icon: 'layers' },
                  { id: 'worker', label: 'Worker', role: 'service', icon: 'cpu' },
                  { id: 'notify', label: 'Notification', role: 'output', icon: 'bell' },
                ],
                edges: [
                  { from: 'client', to: 'gw', label: 'HTTPS' },
                  { from: 'gw', to: 'auth', label: 'Verify' },
                  { from: 'gw', to: 'order', label: 'Create' },
                  { from: 'order', to: 'db', label: 'Write' },
                  { from: 'order', to: 'queue', label: 'Publish' },
                  { from: 'queue', to: 'worker', label: 'Consume' },
                  { from: 'worker', to: 'notify', label: 'Emit' },
                ],
              },
            },
          },
          {
            title: 'Request flow isolates fast ACK from async worker execution',
            body: 'Client receives response right after DB persistence + queue publication.',
            intent: 'process',
            rows: [],
            items: [
              { title: '1. Authenticate edge', body: 'Client calls API Gateway, which validates JWT via Auth Service.' },
              { title: '2. Persist order', body: 'Order Service writes canonical record directly to DB.' },
              { title: '3. Enqueue work', body: 'Order Service publishes event to Queue and returns 202.' },
              { title: '4. Deliver notification', body: 'Worker processes Queue message and triggers Notification.' },
            ],
          },
          {
            title: 'Failure handling relies on idempotent keys and bounded retry',
            body: 'Transient delivery failures stay safe across retries without duplicate side effects.',
            intent: 'flowchart',
            rows: [],
            visualData: {
              diagram: {
                nodes: [
                  { id: 'f1', label: 'Worker consumes event', sublabel: 'Attach idempotency key', variant: 'icon-above', icon: 'layers' },
                  { id: 'f2', label: 'Deduplicate in DB', sublabel: 'Check processed key log', variant: 'icon-above', icon: 'database', status: 'active' },
                  { id: 'f3', label: 'Dispatch Notification', sublabel: 'Record completion ack', variant: 'icon-above', icon: 'check-circle' },
                ],
                edges: [
                  { from: 'f1', to: 'f2' },
                  { from: 'f2', to: 'f3' },
                ],
                rules: [
                  { condition: 'Transient network error', action: 'Retry with exponential backoff + jitter up to max attempt cap.', icon: 'refresh-cw' },
                  { condition: 'Duplicate message delivery', action: 'Idempotency key matches DB log; skip dispatch and ack safely.', icon: 'shield-check' },
                  { condition: 'Exhausted retries', action: 'Route event cleanly to dead-letter inspection without data loss.', icon: 'alert-circle' },
                ],
              },
            },
          },
        ],
      };
    case 'timeline-02':
      return {
        requestId: reqId,
        title: '8-Week Product Delivery Plan',
        subtitle: 'Overlapping phases leading to week-8 launch milestone',
        locale: 'en-US',
        includeCover: false,
        slides: [
          {
            title: 'Weeks 1–8 delivery roadmap with overlapping Build and QA',
            body: 'True-scale weekly tracks ending in a Week 8 Launch milestone.',
            intent: 'gantt',
            rows: [],
            visualData: {
              valueUnit: 'W',
              diagram: {
                nodes: [
                  { id: 'g1', label: 'Discovery', start: 1, end: 2, status: 'done' },
                  { id: 'g2', label: 'Design', start: 2, end: 4, status: 'done' },
                  { id: 'g3', label: 'Development', start: 4, end: 7, status: 'active' },
                  { id: 'g4', label: 'QA Testing', start: 6, end: 8, status: 'planned' },
                  { id: 'g5', label: 'Launch', start: 8, end: 8, role: 'milestone', status: 'milestone' },
                ],
              },
            },
          },
        ],
      };
    case 'content-dense-01':
      return {
        requestId: reqId,
        title: 'Option Comparison Across 7 Evaluation Criteria',
        subtitle: 'Synthetic evaluation matrix scored 1 to 5 across three options',
        locale: 'en-US',
        includeCover: false,
        slides: [
          {
            title: 'Evaluation Matrix: Criteria 1–7 across Options A, B, and C',
            body: 'Structured 7-row decision matrix with explicit 1–5 scoring scale.',
            intent: 'table',
            rows: [],
            visualData: {
              sourceLabel: 'Synthetic evaluation scores out of 5 (higher = stronger fit on that criterion)',
              table: {
                headers: ['Criterion', 'Option A', 'Option B', 'Option C'],
                rows: [
                  ['Criterion 1', 1, 2, 3],
                  ['Criterion 2', 2, 3, 4],
                  ['Criterion 3', 4, 3, 2],
                  ['Criterion 4', 5, 4, 3],
                  ['Criterion 5', 2, 2, 2],
                  ['Criterion 6', 1, 5, 3],
                  ['Criterion 7', 4, 4, 4],
                ],
                align: ['left', 'right', 'right', 'right'],
              },
            },
          },
        ],
      };
    case 'stress-text-01':
      return {
        requestId: reqId,
        title: 'Kiểm định dữ liệu đa ngôn ngữ',
        subtitle: 'Kiểm tra dấu tiếng Việt và nhãn độ dài biến thiên',
        locale: 'vi-VN',
        includeCover: false,
        slides: [
          {
            title: 'Đánh giá hiệu quả quy trình kiểm định dữ liệu đa ngôn ngữ',
            body: 'Chuẩn đầu ra yêu cầu độ dài 120–150 chữ, thời gian <=45 phút và chất lượng đạt chuẩn >=4/5.',
            intent: 'kpi',
            rows: [],
            visualData: {
              sourceLabel: 'Ràng buộc nguyên văn: ≥4/5 · ≤45 phút · 120–150 chữ',
              metrics: [
                { id: 'st1', label: 'Chất lượng đầu ra', value: 4, unit: '/5', comparator: '>=', kind: 'target', emphasis: 'hero' },
                { id: 'st2', label: 'Thời gian xử lý', value: 45, unit: 'phút', comparator: '<=', kind: 'target' },
                { id: 'st3', label: 'Độ dài chuẩn', value: 135, unit: 'chữ', kind: 'target', context: 'Khung 120–150 chữ không rút gọn' },
              ],
            },
          },
          {
            title: 'Phân loại 7 nhóm dữ liệu có độ dài nhãn không đồng đều',
            body: 'Bảo toàn trọn vẹn tên nhóm tiếng Việt có dấu từ nhãn cực ngắn đến chuỗi kỹ thuật dài.',
            intent: 'table',
            rows: [],
            visualData: {
              table: {
                headers: ['Mã', 'Nhóm dữ liệu cần đối chiếu nguyên văn', 'Ngưỡng mục tiêu'],
                rows: [
                  ['N1', 'Tên viết tắt', '0 lỗi ký tự'],
                  ['N2', 'Dữ liệu bảng số thực', 'Đủ 100% đơn vị'],
                  ['N3', 'Chuỗi kiểm định câu dài tiếng Việt có dấu thanh điệu phức tạp', 'Không cắt chữ'],
                  ['N4', 'Khoảng thời gian ≤45 phút cho mỗi lượt rà soát hoàn chỉnh', 'Đúng thang đo'],
                  ['N5', 'Ngưỡng rubric ≥4/5 điểm trước khi phê duyệt xuất bản', 'Rõ trạng thái'],
                  ['N6', 'Đoạn tóm tắt 120–150 chữ giữ nguyên cấu trúc 5W1H cốt lõi', 'Khớp nguồn gốc'],
                  ['N7', 'Kiểm tra cuối', 'Đủ dấu NFC'],
                ],
                align: ['left', 'left', 'right'],
              },
            },
          },
        ],
      };
    case 'brand-01':
      return {
        requestId: reqId,
        title: 'Harborview Museum Membership',
        subtitle: 'Founding Patron Preview — Ivory & Deep Teal',
        locale: 'en-US',
        includeCover: true,
        theme: {
          id: 'editorial-premium',
          name: 'Museum Ivory & Deep Teal',
          accent: '#0F5C5C',
          background: '#FAF8F5',
        },
        slides: [
          {
            title: 'Member privileges crafted around quiet gallery access',
            body: 'Designed with calm typographic hierarchy and zero decorative stock imagery.',
            intent: 'comparison',
            rows: [],
            items: [
              { title: 'Early exhibition entry', body: 'Private Tuesday mornings before public opening hours.' },
              { title: 'Curator monographs', body: 'Quarterly print essays and archive notes included at launch.' },
            ],
          },
          {
            title: 'Founding preview reception — Date TBD',
            body: 'Event schedule remains tentative pending gallery restoration milestones; no provisional date has been set.',
            intent: 'statement',
            rows: [],
            items: [],
          },
          {
            title: 'Reserve a founding invitation notice',
            body: 'Join the curatorial dispatch list to receive the confirmed opening date once finalized.',
            intent: 'statement',
            layout: 'manifesto',
            rows: [],
            items: [],
          },
        ],
      };
    case 'education-01':
      return {
        requestId: reqId,
        title: 'Vòng tuần hoàn nước trong tự nhiên',
        subtitle: 'Bài giảng khoa học cho học sinh — 4 giai đoạn khép kín',
        locale: 'vi-VN',
        includeCover: false,
        slides: [
          {
            title: 'Chu trình khép kín của nước qua 4 giai đoạn liên tiếp',
            body: 'Nước luân chuyển không ngừng từ mặt biển lên khí quyển rồi trở lại đất liền.',
            intent: 'cycle',
            rows: [],
            visualData: { subtitle: 'Vòng tuần hoàn' },
            items: [
              { title: 'Bốc hơi', body: 'Nắng làm nóng mặt nước biển, sông hồ tạo thành hơi nước bay lên.' },
              { title: 'Ngưng tụ', body: 'Lên cao gặp lạnh, hơi nước tụ lại thành các giọt nhỏ kết nên mây.' },
              { title: 'Mưa rơi', body: 'Giọt nước đủ nặng rơi xuống mặt đất thành mưa hoặc tuyết.' },
              { title: 'Tập trung dòng chảy', body: 'Nước mưa thấm xuống đất và chảy theo sông suối quay lại biển.' },
            ],
          },
          {
            title: 'Ba động lực chính duy trì vòng tuần hoàn nước mỗi ngày',
            body: 'Năng lượng Mặt Trời và trọng lực phối hợp nhịp nhàng trong tự nhiên.',
            intent: 'auto',
            rows: [],
            items: [
              { title: 'Nhiệt Mặt Trời', body: 'Cung cấp năng lượng chuyển nước lỏng thành hơi ẩm.' },
              { title: 'Không khí lạnh trên cao', body: 'Làm hơi nước ngưng tụ thành mây trắng và mây mưa.' },
              { title: 'Trọng lực Trái Đất', body: 'Kéo hạt mưa rơi xuống và đưa dòng nước xuôi về đại dương.' },
            ],
          },
          {
            title: 'Câu hỏi thảo luận: Điều gì xảy ra nếu cây xanh trên lưu vực bị mất?',
            body: 'Suy nghĩ xem tốc độ dòng chảy bề mặt, lượng nước thấm xuống đất và nguy cơ lũ quét thay đổi ra sao.',
            intent: 'statement',
            rows: [],
            items: [],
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
