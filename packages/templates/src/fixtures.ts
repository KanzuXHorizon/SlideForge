import type { LocaleTag, Slide, SmartItem, TemplateChoice } from '@slideforge/contracts';

function item(index: number, title: string, body: string, icon: 'circle' | 'check' | 'diamond' = 'check'): SmartItem {
  return { id: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`, title, body, icon };
}

export function sampleSlideForTemplate(id: TemplateChoice['id'], locale: LocaleTag = 'en-US'): Slide {
  const vi = locale === 'vi-VN';
  const baseId = '00000000-0000-4000-8000-000000000101';
  const template: TemplateChoice = id === 'list' || id === 'textlist' ? { id, columns: 2, marker: 'number' } : { id };
  const label = (enText: string, viText: string) => (vi ? viText : enText);
  const common: Slide = {
    id: baseId,
    title: label(`Sample: ${id}`, `Mẫu: ${id}`),
    body: label('Measured academic layout with verified semantic structure.', 'Bố cục học thuật đo đạc chính xác và có cấu trúc rõ ràng.'),
    rows: [],
    template,
    items: [
      item(1, label('Primary Metric', 'Chỉ số chính'), label('Baseline cohort validation', 'Kiểm định nhóm đối chứng'), 'check'),
      item(2, label('Field Sample', 'Mẫu thực địa'), label('Observed field variance', 'Biến thiên thực địa'), 'diamond'),
      item(3, label('Review Step', 'Bước rà soát'), label('Independent check passed', 'Đạt kiểm tra độc lập'), 'circle'),
      item(4, label('Final Sign-off', 'Xác nhận cuối'), label('Documented provenance', 'Ghi nhận nguồn gốc'), 'check'),
    ],
  };

  switch (id) {
    case 'dashboard':
      return {
        ...common,
        items: common.items!.slice(0, 2),
        rows: [
          { label: label('Baseline', 'Mốc chuẩn'), value: 24 },
          { label: label('Observed', 'Thực đo'), value: 42 },
        ],
      };
    case 'big-numbers':
      return {
        ...common,
        visualData: {
          metrics: [
            { label: label('Cohort Size', 'Cỡ mẫu'), value: 1420, unit: 'n', delta: '+12%', context: label('Across 4 sites', 'Tại 4 địa điểm') },
            { label: label('Net Delta', 'Chênh lệch'), value: -4.2, unit: '%', delta: 'p < 0.05', context: label('Control vs treatment', 'Đối chứng và thử nghiệm') },
            { label: label('Missing Rate', 'Tỷ lệ thiếu'), value: 0, unit: '%', delta: '0.0', context: label('Complete records', 'Hồ sơ đầy đủ') },
          ],
        },
      };
    case 'action-number':
      return {
        ...common,
        visualData: {
          metrics: [{ label: label('Replication Score', 'Điểm tái lập'), value: 94.6, unit: '%', delta: '+8.4 pts', context: label('Verified across independent runs', 'Kiểm chứng qua các lần chạy độc lập') }],
          sourceLabel: label('Source: Synthetic Lab Benchmark 2026', 'Nguồn: Kiểm chuẩn tổng hợp 2026'),
        },
      };
    case 'thermometer':
      return { ...common, visualData: { metrics: [{ label: label('Completion', 'Tiến độ'), value: 78, unit: '%', delta: '78 / 100' }] } };
    case 'countdown':
      return { ...common, visualData: { countdown: { targetLabel: label('Submission Deadline', 'Hạn nộp báo cáo'), remaining: '14d 06h 25m', timezone: 'UTC+07:00', frozen: true } } };
    case 'timer':
      return { ...common, visualData: { countdown: { targetLabel: label('Seminar Q&A', 'Thảo luận'), remaining: '05:00', timezone: 'UTC+07:00', frozen: true } } };
    case 'roi_calculator':
      return {
        ...common,
        visualData: {
          calculator: {
            label: label('Annualized Program Return', 'Hiệu suất chương trình'),
            formula: 'roi',
            inputs: [
              { name: label('Benefit', 'Lợi ích'), value: 185, unit: 'kUSD' },
              { name: label('Cost', 'Chi phí'), value: 120, unit: 'kUSD' },
            ],
            resultUnit: '%',
          },
        },
      };
    case 'chart_column':
    case 'chart_bar':
    case 'compare_vertical_bars':
    case 'compare_horizontal_bars':
    case 'arrow_bars':
      return {
        ...common,
        rows: [
          { label: 'Hà Nội', value: 42 },
          { label: 'Huế', value: -14 },
          { label: 'Đà Nẵng', value: 28 },
          { label: 'Cần Thơ', value: 0 },
        ],
        visualData: {
          categories: ['Q1', 'Q2', 'Q3', 'Q4'],
          series: [
            { name: label('Observed', 'Thực đo'), values: [42, -14, 28, 36] },
            { name: label('Baseline', 'Mốc chuẩn'), values: [30, 12, 22, 28] },
          ],
          valueUnit: '%',
        },
      };
    case 'chart_line':
    case 'chart_area':
      return {
        ...common,
        visualData: {
          categories: ['2022', '2023', '2024', '2025', '2026'],
          series: [
            { name: label('Site A', 'Điểm A'), values: [18, 26, null, 34, 48] },
            { name: label('Site B', 'Điểm B'), values: [12, 19, 24, 29, 35] },
          ],
          valueUnit: 'ms',
        },
      };
    case 'chart_waterfall':
      return {
        ...common,
        rows: [
          { label: 'Start', value: 100 },
          { label: 'Gain', value: 45 },
          { label: 'Loss', value: -25 },
          { label: 'Adjust', value: 15 },
        ],
      };
    case 'chart_pie':
    case 'slicechart':
    case 'compare_circles':
    case 'visual_percentage':
    case 'compare_vertical_pictograph':
    case 'radial_bar_chart':
    case 'compare_radial_bars':
      return {
        ...common,
        rows: [
          { label: 'Field', value: 45 },
          { label: 'Lab', value: 30 },
          { label: 'Archive', value: 25 },
        ],
        visualData: { chartMode: id === 'slicechart' ? 'donut' : 'pie', valueUnit: '%' },
      };
    case 'xygraph':
      return {
        ...common,
        visualData: {
          chartMode: 'quadrant',
          points: [
            { x: -35, y: 20, label: 'P1', size: 14 },
            { x: 40, y: 55, label: 'P2', size: 20 },
            { x: 25, y: -30, label: 'P3', size: 12 },
            { x: -15, y: -25, label: 'P4', size: 16 },
          ],
        },
      };
    case 'heatmap':
      return {
        ...common,
        visualData: {
          categories: ['M1', 'M2', 'M3', 'M4'],
          series: [
            { name: 'R1', values: [12, 48, null, 85] },
            { name: 'R2', values: [64, 22, 71, 39] },
            { name: 'R3', values: [90, 15, 52, 60] },
          ],
        },
      };
    case 'radar':
      return {
        ...common,
        visualData: {
          categories: ['Accuracy', 'Speed', 'Clarity', 'Recall', 'Safety'],
          series: [
            { name: 'Model A', values: [88, 74, 92, 81, 95] },
            { name: 'Model B', values: [72, 85, 78, 76, 82] },
          ],
        },
      };
    case 'boxplot':
      return {
        ...common,
        visualData: {
          boxes: [
            { label: 'Control', min: 10, q1: 22, median: 34, q3: 46, max: 60 },
            { label: 'Cohort A', min: 18, q1: 31, median: 44, q3: 58, max: 74 },
            { label: 'Cohort B', min: 25, q1: 38, median: 52, q3: 66, max: 82 },
          ],
        },
      };
    case 'histogram':
      return {
        ...common,
        visualData: {
          bins: [
            { label: '0-20', count: 6 },
            { label: '20-40', count: 14 },
            { label: '40-60', count: 24 },
            { label: '60-80', count: 15 },
            { label: '80-100', count: 7 },
          ],
        },
      };
    case 'world_map':
      return {
        ...common,
        visualData: {
          regions: [
            { iso: 'NA', name: 'North America', value: 42 },
            { iso: 'EU', name: 'Europe', value: 58 },
            { iso: 'AS', name: 'Asia-Pacific', value: 76 },
            { iso: 'SA', name: 'South America', value: 29 },
          ],
        },
      };
    case 'table-v2':
      return {
        ...common,
        visualData: {
          table: {
            headers: ['Region', 'Samples', 'Mean', 'Delta'],
            rows: [
              ['Hà Nội', 120, 42.5, '+4.2%'],
              ['Huế', 84, 38.1, '-1.5%'],
              ['Cần Thơ', 96, 44.0, '+2.8%'],
            ],
            align: ['left', 'right', 'right', 'right'],
            heatmap: false,
          },
        },
      };
    case 'gantt_chart':
      return {
        ...common,
        visualData: {
          diagram: {
            nodes: [
              { id: 't1', label: 'Protocol Design', lane: 'Phase 1', start: 0, end: 30, status: 'done' },
              { id: 't2', label: 'Field Sampling', lane: 'Phase 2', start: 25, end: 70, status: 'active' },
              { id: 't3', label: 'Final Audit', lane: 'Phase 3', start: 70, end: 100, status: 'planned' },
            ],
          },
        },
      };
    case 'calendar-month':
      return {
        ...common,
        visualData: {
          calendar: {
            monthLabel: label('November 2026', 'Tháng 11, 2026'),
            timezone: 'Asia/Ho_Chi_Minh',
            days: [
              { day: 3, events: ['Kickoff'] },
              { day: 12, events: ['Field check'] },
              { day: 21, events: ['Review'] },
            ],
          },
        },
      };
    case 'calendar-week':
      return {
        ...common,
        visualData: {
          calendar: {
            timezone: 'Asia/Ho_Chi_Minh',
            weekEvents: [
              { day: 'Mon', startHour: 9, endHour: 11, title: 'Lab sync' },
              { day: 'Wed', startHour: 13, endHour: 15, title: 'Data audit' },
              { day: 'Fri', startHour: 10, endHour: 12, title: 'Seminar' },
            ],
          },
        },
      };
    case 'kanban':
      return {
        ...common,
        visualData: {
          kanban: [
            { lane: 'Backlog', cards: [{ title: 'Scope metrics', tag: 'Plan' }] },
            { lane: 'In Progress', cards: [{ title: 'Verify layout', tag: 'G2', percent: 65 }] },
            { lane: 'Done', cards: [{ title: 'Preflight checks', tag: 'G0', done: true }] },
          ],
        },
      };
    case 'horizontal-task-list':
      return {
        ...common,
        visualData: {
          kanban: [
            { lane: 'Track A', cards: [{ title: 'Collect dataset', percent: 100, done: true }, { title: 'Run validation', percent: 75 }] },
            { lane: 'Track B', cards: [{ title: 'Localize UI', percent: 50 }, { title: 'Audit exports', percent: 30 }] },
          ],
        },
      };
    case 'flow_chart':
    case 'orgchart':
    case 'hub_and_spoke':
    case 'connection_diagram':
    case 'architecture':
      return {
        ...common,
        visualData: {
          diagram: {
            nodes: [
              { id: 'n1', label: 'Input Source', role: 'hub', ports: ['in', 'out'] },
              { id: 'n2', label: 'Validation', role: 'decision', parentId: 'n1', ports: ['pass', 'fail'] },
              { id: 'n3', label: 'Scene Graph', role: 'step', parentId: 'n2', ports: ['svg'] },
              { id: 'n4', label: 'Exporter', role: 'end', parentId: 'n2', ports: ['pptx'] },
            ],
            edges: [
              { from: 'n1', to: 'n2', label: 'schema' },
              { from: 'n2', to: 'n3', label: 'valid' },
              { from: 'n2', to: 'n4', label: 'render' },
            ],
          },
        },
      };
    case 'math':
      return {
        ...common,
        visualData: {
          equation: {
            latex: 'E = mc^2 + \\sum_{i=1}^{n} w_i x_i',
            caption: label('Weighted energy balance equation', 'Phương trình cân bằng trọng số'),
            variables: [
              { symbol: 'w_i', description: label('Normalized sample weight', 'Trọng số mẫu chuẩn hóa') },
              { symbol: 'x_i', description: label('Measured observation', 'Giá trị quan sát thực đo') },
            ],
          },
        },
      };
    case 'code':
      return {
        ...common,
        visualData: {
          codeBlock: {
            language: 'typescript',
            code: 'export function compileScene(slide: Slide): Scene {\n  const plan = planSlide(slide);\n  return renderTokens(plan);\n}',
            highlightLines: [2],
          },
        },
      };
    case 'research-method':
      return {
        ...common,
        visualData: {
          research: {
            question: label('How does layout constraint checking reduce overlap?', 'Kiểm tra ràng buộc giúp giảm chồng chéo ra sao?'),
            method: label('Deterministic font measurement + bounding checks', 'Đo phông chữ tất định và kiểm tra khung bao'),
            sample: 'n = 180 synthetic + 18 reference slides',
            results: label('0 unintended collisions across 1080p frames', '0 lỗi chồng chéo ngoài ý muốn ở 1080p'),
            limitation: label('Single-line legend truncation above 6 series', 'Giới hạn chú giải khi vượt 6 chuỗi'),
            source: 'SlideForge Internal Verification Suite',
          },
        },
      };
    case 'citation-list':
      return {
        ...common,
        visualData: {
          citations: [
            { key: '[1]', authors: 'Nguyen, T. & Tran, H.', year: 2025, title: 'Deterministic Slide Scene Graphs', venue: 'DocEng' },
            { key: '[2]', authors: 'Le, M.', year: 2026, title: 'Bilingual Typography Metrics for Presentations', venue: 'UIWA' },
          ],
        },
      };
    case 'bilingual':
      return {
        ...common,
        visualData: {
          bilingual: {
            primaryLocale: 'en-US',
            secondaryLocale: 'vi-VN',
            primaryTitle: 'Bilingual Research Summary',
            primaryBody: 'Key metrics remain invariant across English and Vietnamese views.',
            secondaryTitle: 'Tóm tắt nghiên cứu song ngữ',
            secondaryBody: 'Các chỉ số chính giữ nguyên giá trị giữa bản tiếng Anh và tiếng Việt.',
          },
        },
      };
    case 'slidePlaceholder':
      return {
        ...common,
        visualData: {
          placeholder: { state: 'draft', message: label('Awaiting dataset confirmation before final compile.', 'Đang chờ xác nhận dữ liệu trước khi kết xuất cuối.'), canRetry: true },
        },
      };
    default:
      return common;
  }
}
