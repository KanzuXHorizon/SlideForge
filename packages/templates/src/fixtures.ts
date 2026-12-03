import type { LocaleTag, Slide, SmartItem, TemplateChoice } from '@slideforge/contracts';

function item(index: number, title: string, body: string, icon: 'circle' | 'check' | 'diamond' = 'check'): SmartItem {
  return { id: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`, title, body, icon };
}

type CopyPair = { enTitle: string; viTitle: string; enBody: string; viBody: string };

const CURATED_COPY: Record<TemplateChoice['id'], CopyPair> = {
  'big-numbers': {
    enTitle: 'Q4 Clinical Telemetry Summary',
    viTitle: 'Tổng quan chỉ số thử nghiệm quý 4',
    enBody: 'Key sample size, effect delta, and audit completeness across regional test sites.',
    viBody: 'Quy mô mẫu, mức chênh lệch hiệu ứng và độ đầy đủ dữ liệu tại các điểm đo.',
  },
  title: {
    enTitle: 'Bilingual Presentation Systems',
    viTitle: 'Hệ thống trình bày song ngữ chuẩn mực',
    enBody: 'Deterministic layout engineering, live quantitative charts, and accessible typography.',
    viBody: 'Kỹ thuật dàn trang tất định, biểu đồ dữ liệu trực tiếp và kiểu chữ dễ đọc.',
  },
  cover: {
    enTitle: 'Annual Research Briefing 2026',
    viTitle: 'Báo cáo nghiên cứu thường niên 2026',
    enBody: 'Empirical benchmarks across academic, engineering, and editorial presentation workflows.',
    viBody: 'Đánh giá thực nghiệm trên các quy trình học thuật, kỹ thuật và biên tập.',
  },
  agenda: {
    enTitle: 'Session Roadmap & Milestones',
    viTitle: 'Lộ trình phiên họp và các mốc chính',
    enBody: 'Four structured review blocks covering scope, empirical results, and release sign-off.',
    viBody: 'Bốn phần rà soát trọng tâm gồm phạm vi, kết quả đo đạc và nghiệm thu phát hành.',
  },
  text: {
    enTitle: 'Core Architectural Principles',
    viTitle: 'Nguyên tắc kiến trúc cốt lõi',
    enBody: 'Scene-graph compilation guarantees visual fidelity from live canvas to PPTX export.',
    viBody: 'Biên dịch đồ thị cảnh đảm bảo tính nhất quán từ trình soạn thảo tới xuất PPTX.',
  },
  textlist: {
    enTitle: 'Validation Gate Checklist',
    viTitle: 'Danh mục kiểm định chất lượng',
    enBody: 'Automated geometry, contrast, and bilingual text metrics verified prior to export.',
    viBody: 'Kiểm tra tự động hình học, tương phản màu và độ dài văn bản song ngữ.',
  },
  textBoxGrid: {
    enTitle: 'Regional Study Findings',
    viTitle: 'Kết quả khảo sát theo khu vực',
    enBody: 'Comparative performance synthesis across four field deployment cohorts.',
    viBody: 'Tổng hợp hiệu suất đối chiếu qua bốn nhóm triển khai thực địa.',
  },
  textgrid_vertical_icons: {
    enTitle: 'Platform Trust Guarantees',
    viTitle: 'Cam kết độ tin cậy nền tảng',
    enBody: 'Offline-first persistence, strict schema checks, and zero silent font substitution.',
    viBody: 'Lưu trữ cục bộ ngoại tuyến, kiểm tra lược đồ chặt chẽ và bảo toàn phông chữ.',
  },
  textgrid_carousel: {
    enTitle: 'Field Photography Highlights',
    viTitle: 'Tư liệu hình ảnh thực địa',
    enBody: 'Sequential visual artifacts captured during acoustic and environmental calibration.',
    viBody: 'Chuỗi hình ảnh ghi nhận trong quá trình hiệu chuẩn âm học và môi trường.',
  },
  textgrid_photos: {
    enTitle: 'Hardware Prototype Revisions',
    viTitle: 'Các phiên bản mẫu phần cứng',
    enBody: 'Side-by-side inspection of enclosure tolerances and sensor mounting geometry.',
    viBody: 'So sánh trực quan dung sai vỏ máy và cấu trúc gắn cảm biến.',
  },
  image: {
    enTitle: 'Full-Bleed Field Observation',
    viTitle: 'Quan sát thực địa toàn khung',
    enBody: 'High-resolution visual record paired with provenance metadata and scale bar.',
    viBody: 'Bản ghi hình ảnh độ phân giải cao kèm thông tin nguồn gốc và thước tỷ lệ.',
  },
  collage: {
    enTitle: 'Laboratory Apparatus Gallery',
    viTitle: 'Thư viện thiết bị phòng thí nghiệm',
    enBody: 'Multi-angle photographic documentation of calibration rigs and sample trays.',
    viBody: 'Tư liệu đa góc chụp về giá hiệu chuẩn và khay mẫu thử nghiệm.',
  },
  headline2: {
    enTitle: 'Zero Unintended Overlap at 1080p',
    viTitle: 'Không chồng lấn khung chữ ở chuẩn 1080p',
    enBody: 'Measured font advance width governs every wrap, pill, chart label, and container.',
    viBody: 'Độ rộng ký tự đo thực tế điều phối mọi dòng ngắt, nhãn biểu đồ và khung chứa.',
  },
  section: {
    enTitle: 'Empirical Evaluation & Evidence',
    viTitle: 'Đánh giá thực nghiệm và bằng chứng',
    enBody: 'Part one: cross-theme legibility, contrast audits, and latency measurements.',
    viBody: 'Phần một: khả năng đọc liên chủ đề, kiểm tra tương phản và đo độ trễ.',
  },
  wordCloud: {
    enTitle: 'Reviewer Feedback Themes',
    viTitle: 'Chủ đề phản hồi nổi bật',
    enBody: 'Most frequently cited terms across 180 peer evaluations weighted by prominence.',
    viBody: 'Các khái niệm được nhắc đến nhiều nhất qua 180 lượt đánh giá đồng cấp.',
  },
  product_laptop: {
    enTitle: 'Studio Workspace Release Preview',
    viTitle: 'Bản xem trước không gian Studio',
    enBody: 'Live dual-pane editor combining direct canvas manipulation and MCP tool telemetry.',
    viBody: 'Trình biên tập hai khung kết hợp chỉnh sửa trực tiếp và giám sát công cụ MCP.',
  },
  vennDiagram: {
    enTitle: 'Design & Engineering Convergence',
    viTitle: 'Giao điểm Thiết kế và Kỹ thuật',
    enBody: 'Shared constraints where editorial clarity meets deterministic verification.',
    viBody: 'Vùng giao thoa giữa tính mạch lạc biên tập và kiểm chứng tất định.',
  },
  xygraph: {
    enTitle: 'Latency vs Rendering Fidelity',
    viTitle: 'Độ trễ và độ trung thực kết xuất',
    enBody: 'Quadrant distribution benchmarking native compilation modes against baseline.',
    viBody: 'Phân bố bốn góc phần tư giữa các chế độ biên dịch và mốc chuẩn.',
  },
  swot_diagram: {
    enTitle: 'Architecture Tradeoff Matrix',
    viTitle: 'Ma trận đánh đổi kiến trúc',
    enBody: 'Balanced assessment of local-first deployment strengths, risks, and upside.',
    viBody: 'Đánh giá cân bằng điểm mạnh, rủi ro và cơ hội khi triển khai cục bộ.',
  },
  thermometer: {
    enTitle: 'Release Readiness Index',
    viTitle: 'Chỉ số sẵn sàng phát hành',
    enBody: 'Cumulative completion ratio against mandatory quality gate benchmarks.',
    viBody: 'Tỷ lệ hoàn thành tích lũy theo các tiêu chuẩn chất lượng bắt buộc.',
  },
  countdown: {
    enTitle: 'Conference Submission Window',
    viTitle: 'Thời hạn nộp bài hội nghị',
    enBody: 'Frozen UTC timestamp snapshot preserved cleanly inside static exports.',
    viBody: 'Mốc thời gian UTC tĩnh được bảo toàn nguyên vẹn khi xuất tệp.',
  },
  timer: {
    enTitle: 'Live Defense Q&A Pacing',
    viTitle: 'Điều phối thời gian hỏi đáp',
    enBody: 'Presenter-controlled countdown synced cleanly with speaker view.',
    viBody: 'Bộ đếm ngược đồng bộ trực tiếp với màn hình điều phối viên.',
  },
  arrow_bars: {
    enTitle: 'Throughput Gain by Optimization',
    viTitle: 'Tăng trưởng thông lượng theo tối ưu',
    enBody: 'Ranked comparative speedup from highest impact improvement to baseline.',
    viBody: 'Xếp hạng mức cải thiện hiệu năng từ tác động cao nhất đến thấp nhất.',
  },
  radial_bar_chart: {
    enTitle: 'Coverage Across Quality Pillars',
    viTitle: 'Độ phủ theo các trụ cột chất lượng',
    enBody: 'Polar comparison of accessibility, localization, export parity, and speed.',
    viBody: 'Đối chiếu hướng tâm về khả năng tiếp cận, bản địa hóa và xuất tệp.',
  },
  pyramid: {
    enTitle: 'Evidence Hierarchy Framework',
    viTitle: 'Tháp phân cấp bằng chứng',
    enBody: 'Foundational deterministic checks supporting reproducible executive decisions.',
    viBody: 'Các lớp kiểm chứng nền tảng hỗ trợ quyết định điều hành nhất quán.',
  },
  funnel: {
    enTitle: 'Manuscript Screening Pipeline',
    viTitle: 'Quy trình sàng lọc bản thảo',
    enBody: 'Sequential filtering from initial intake through peer verification and print.',
    viBody: 'Các bước lọc tuần tự từ tiếp nhận ban đầu đến kiểm duyệt và xuất bản.',
  },
  target: {
    enTitle: 'Concentric Impact Horizons',
    viTitle: 'Các tầng tác động đồng tâm',
    enBody: 'Nested alignment connecting immediate team adoption to institutional scale.',
    viBody: 'Liên kết đa tầng từ ứng dụng nhóm cốt lõi đến mở rộng toàn tổ chức.',
  },
  visual_percentage: {
    enTitle: 'Cohort Verification Completion',
    viTitle: 'Tỷ lệ hoàn tất kiểm định mẫu',
    enBody: 'Unit pictogram scale calibrated at 10% per block with explicit rounding note.',
    viBody: 'Biểu đồ ký hiệu quy ước mỗi ô tương ứng 10% kèm ghi chú làm tròn.',
  },
  dashboard: {
    enTitle: 'Operational Telemetry & Delta',
    viTitle: 'Giám sát vận hành và chênh lệch',
    enBody: 'Unified view pairing qualitative milestones with regional delta metrics.',
    viBody: 'Góc nhìn tổng hợp giữa mốc công việc và biến thiên số liệu khu vực.',
  },
  chart_line: {
    enTitle: 'Multi-Year Latency Trend (ms)',
    viTitle: 'Xu hướng độ trễ đa niên (ms)',
    enBody: 'Longitudinal comparison across test sites with missing 2024 sensor reading preserved.',
    viBody: 'So sánh theo chuỗi thời gian, giữ nguyên khoảng trống dữ liệu năm 2024.',
  },
  chart_column: {
    enTitle: 'Quarterly Variance by Region',
    viTitle: 'Biến động chỉ số theo quý',
    enBody: 'Grouped column comparison of observed field measurements vs reference baseline.',
    viBody: 'Biểu đồ cột nhóm đối chiếu số đo thực tế và đường mốc chuẩn.',
  },
  chart_bar: {
    enTitle: 'Regional Throughput Comparison',
    viTitle: 'So sánh thông lượng theo vùng',
    enBody: 'Horizontal bar encoding positive and negative deviations from zero baseline.',
    viBody: 'Biểu đồ thanh ngang thể hiện mức tăng giảm so với ngưỡng chuẩn.',
  },
  chart_waterfall: {
    enTitle: 'Cumulative Variance Bridge',
    viTitle: 'Cầu nối biến thiên tích lũy',
    enBody: 'Step-by-step attribution from starting baseline through positive and negative shifts.',
    viBody: 'Phân rã từng bước từ giá trị đầu kỳ qua các yếu tố cộng trừ đến tổng cuối.',
  },
  chart_area: {
    enTitle: 'Cumulative Adoption Trajectory',
    viTitle: 'Quỹ đạo mở rộng tích lũy',
    enBody: 'Filled area trend contrasting continuous deployment volume across twin clusters.',
    viBody: 'Biểu đồ miền theo dõi khối lượng triển khai trên hai cụm máy chủ.',
  },
  chart_pie: {
    enTitle: 'Dataset Composition Share',
    viTitle: 'Cơ cấu thành phần tập dữ liệu',
    enBody: 'Proportional breakdown across field captures, lab runs, and archival benchmarks.',
    viBody: 'Tỷ trọng phân bổ giữa mẫu thực địa, phòng thí nghiệm và kho lưu trữ.',
  },
  gantt_chart: {
    enTitle: '16-Week Delivery Schedule',
    viTitle: 'Tiến độ triển khai 16 tuần',
    enBody: 'Phase timing across protocol design, field sampling, and independent audit.',
    viBody: 'Lịch trình các giai đoạn thiết kế, thu thập mẫu và kiểm toán độc lập.',
  },
  compare_circles: {
    enTitle: 'Relative Cohort Footprint',
    viTitle: 'Tương quan quy mô nhóm mẫu',
    enBody: 'Area-proportional circles illustrating sample volume without axis distortion.',
    viBody: 'Hình tròn tỷ lệ theo diện tích giúp so sánh trực quan quy mô mẫu.',
  },
  compare_radial_bars: {
    enTitle: 'Benchmark Category Allocation',
    viTitle: 'Phân bổ điểm chuẩn theo hạng mục',
    enBody: 'Radial arc gauges comparing verified output share across three evaluation suites.',
    viBody: 'So sánh cung tròn tỷ trọng đạt chuẩn trên ba bộ kiểm thử độc lập.',
  },
  compare_vertical_bars: {
    enTitle: 'Observed vs Baseline Deltas',
    viTitle: 'Đối chiếu thực đo và mốc chuẩn',
    enBody: 'Paired vertical columns highlighting positive overshoot and negative variance.',
    viBody: 'Cặp cột đứng làm nổi bật mức vượt ngưỡng và chênh lệch âm.',
  },
  compare_horizontal_bars: {
    enTitle: 'Site Performance Head-to-Head',
    viTitle: 'Đối chiếu hiệu suất giữa các điểm',
    enBody: 'Clean horizontal baseline split for rapid executive visual scanning.',
    viBody: 'Thanh ngang phân tách rõ ràng giúp đọc nhanh chênh lệch từng điểm.',
  },
  compare_vertical_pictograph: {
    enTitle: 'Proportional Achievement Icons',
    viTitle: 'Biểu tượng tỷ lệ hoàn thành',
    enBody: 'Segmented pictogram comparing completion rates across primary test domains.',
    viBody: 'Ký hiệu phân đoạn đối chiếu tỷ lệ hoàn thành giữa các miền thử nghiệm.',
  },
  slicechart: {
    enTitle: 'Allocation Ring Summary',
    viTitle: 'Biểu đồ vòng phân bổ nguồn lực',
    enBody: 'Donut ring isolating center total beside clearly ranked categorical slices.',
    viBody: 'Biểu đồ vòng hiển thị tổng số ở tâm kèm chú giải phân loại rõ nét.',
  },
  step_chevrons: {
    enTitle: 'End-to-End Verification Flow',
    viTitle: 'Luồng kiểm chứng đầu cuối',
    enBody: 'Directional chevron sequence guiding work from hypothesis to publication.',
    viBody: 'Chuỗi mũi tên định hướng quy trình từ giả thuyết đến công bố.',
  },
  step_boxes: {
    enTitle: 'Four-Stage Review Protocol',
    viTitle: 'Quy trình thẩm định bốn bước',
    enBody: 'Numbered milestone cards linking accountable steps with brief outcomes.',
    viBody: 'Thẻ đánh số liên kết rõ ràng từng bước thực hiện và kết quả bàn giao.',
  },
  step_circular: {
    enTitle: 'Continuous Calibration Loop',
    viTitle: 'Chu trình hiệu chuẩn liên tục',
    enBody: 'Ordered stages arranged around an iterative measurement ring.',
    viBody: 'Các bước nối tiếp quanh vòng lặp đo lường và hiệu chỉnh liên tục.',
  },
  hub_and_spoke: {
    enTitle: 'Central Scene Engine Topology',
    viTitle: 'Cấu trúc lõi đồ thị cảnh trung tâm',
    enBody: 'Unified scene hub feeding UI preview, accessibility audit, and multi-format export.',
    viBody: 'Trung tâm dữ liệu cảnh cung cấp đồng bộ cho trình xem, kiểm tra và xuất tệp.',
  },
  flow_chart: {
    enTitle: 'Automated Quality Gate Routing',
    viTitle: 'Điều phối cổng kiểm định tự động',
    enBody: 'Decision branching separating validated drafts from overflow remediation paths.',
    viBody: 'Nhánh quyết định tách riêng bản nháp đạt chuẩn và luồng xử lý tràn chữ.',
  },
  timeline: {
    enTitle: 'Program Evolution Timeline',
    viTitle: 'Dòng thời gian phát triển chương trình',
    enBody: 'Chronological milestone markers alternating cleanly above and below the axis.',
    viBody: 'Các dấu mốc thời gian bố trí xen kẽ trên dưới trục chính rõ ràng.',
  },
  cycle_diagram: {
    enTitle: 'Iterative Improvement Cycle',
    viTitle: 'Vòng lặp cải tiến liên tục',
    enBody: 'Closed feedback loop reinforcing measurement, critique, and targeted repair.',
    viBody: 'Vòng phản hồi khép kín kết hợp đo đạc, phản biện và sửa lỗi gốc.',
  },
  connection_diagram: {
    enTitle: 'Multi-Source Evidence Synthesis',
    viTitle: 'Tổng hợp bằng chứng đa nguồn',
    enBody: 'Converging independent telemetry streams into a single canonical deck artifact.',
    viBody: 'Hợp nhất các luồng dữ liệu độc lập thành một bộ bài thuyết trình chuẩn.',
  },
  roi_calculator: {
    enTitle: 'Program Return Model',
    viTitle: 'Mô hình tính hiệu suất chương trình',
    enBody: 'Live deterministic calculation comparing annualized benefit against operating cost.',
    viBody: 'Tính toán tất định đối chiếu lợi ích thường niên với chi phí vận hành.',
  },
  journey: {
    enTitle: 'Authoring Experience Journey',
    viTitle: 'Hành trình trải nghiệm biên tập',
    enBody: 'Four-phase progression from initial outline drafting through live delivery.',
    viBody: 'Bốn giai đoạn từ phác thảo dàn ý đến trình chiếu trực tiếp.',
  },
  contactus: {
    enTitle: 'Research Consortium Contacts',
    viTitle: 'Thông tin liên hệ nhóm nghiên cứu',
    enBody: 'Direct academic correspondence, repository links, and verification inquiry desk.',
    viBody: 'Kênh liên hệ học thuật, kho mã nguồn và đầu mối kiểm định dữ liệu.',
  },
  long_bio: {
    enTitle: 'Principal Investigator Profile',
    viTitle: 'Hồ sơ chủ nhiệm đề tài',
    enBody: 'Focused background summary highlighting systems architecture and typography research.',
    viBody: 'Tóm tắt chuyên môn về kiến trúc hệ thống và nghiên cứu kiểu chữ.',
  },
  logogrid: {
    enTitle: 'Participating Research Partners',
    viTitle: 'Các đơn vị hợp tác nghiên cứu',
    enBody: 'Balanced institutional emblem grid with standardized safe padding.',
    viBody: 'Lưới biểu trưng các đơn vị tham gia với khoảng đệm cân đối.',
  },
  team: {
    enTitle: 'Core Engineering & Design Team',
    viTitle: 'Đội ngũ kỹ thuật và thiết kế',
    enBody: 'Cross-functional contributors spanning layout engines, motion, and localization.',
    viBody: 'Các thành viên phụ trách bố cục, chuyển động và bản địa hóa.',
  },
  orgchart: {
    enTitle: 'Governance & Review Structure',
    viTitle: 'Cơ cấu điều phối và thẩm định',
    enBody: 'Clear reporting tree linking research leadership with specialized audit leads.',
    viBody: 'Sơ đồ phân cấp giữa ban điều hành và các nhóm thẩm định chuyên môn.',
  },
  video: {
    enTitle: 'Embedded Simulation Recording',
    viTitle: 'Tư liệu ghi hình mô phỏng',
    enBody: 'Local poster frame with accessible caption and offline playback fallback.',
    viBody: 'Khung hình đại diện cục bộ kèm chú thích và chế độ xem ngoại tuyến.',
  },
  'table-v2': {
    enTitle: 'Cross-Site Quantitative Matrix',
    viTitle: 'Bảng số liệu đối chiếu liên điểm',
    enBody: 'Tabular numeric alignment contrasting sample size, mean score, and delta.',
    viBody: 'Bảng số liệu căn lề thẳng hàng giữa cỡ mẫu, điểm trung bình và biến thiên.',
  },
  slidePlaceholder: {
    enTitle: 'Pending Telemetry Confirmation',
    viTitle: 'Chờ xác nhận dữ liệu thực đo',
    enBody: 'Explicit lifecycle placeholder marking unverified sections before release.',
    viBody: 'Thẻ đánh dấu trạng thái bản nháp trước khi hoàn tất kiểm chứng.',
  },
  stackDiagram: {
    enTitle: 'Tiered Architecture Comparison',
    viTitle: 'So sánh các lớp kiến trúc',
    enBody: 'Side-by-side capability pillars spotlighting the recommended baseline tier.',
    viBody: 'Các trụ cột đối chiếu năng lực với điểm nhấn vào cấu hình khuyến nghị.',
  },
  user_testimonial: {
    enTitle: 'Independent Peer Endorsement',
    viTitle: 'Đánh giá từ hội đồng thẩm định',
    enBody: 'Attributed field quote highlighting bilingual accuracy and zero layout clipping.',
    viBody: 'Trích dẫn ghi nhận độ chính xác song ngữ và không lỗi cắt khung chữ.',
  },
  'calendar-month': {
    enTitle: 'Milestone Audit Schedule',
    viTitle: 'Lịch kiểm toán các cột mốc',
    enBody: 'Monthly overview pinpointing kickoff, field calibration, and sign-off dates.',
    viBody: 'Tổng quan tháng đánh dấu ngày khởi động, hiệu chuẩn và nghiệm thu.',
  },
  'calendar-week': {
    enTitle: 'Weekly Research Cadence',
    viTitle: 'Nhịp độ làm việc hàng tuần',
    enBody: 'Time-blocked lab synchronization, data verification, and seminar schedule.',
    viBody: 'Phân bổ khung giờ họp nhóm, kiểm tra dữ liệu và hội thảo chuyên đề.',
  },
  kanban: {
    enTitle: 'Release Gate Status Board',
    viTitle: 'Bảng trạng thái cổng phát hành',
    enBody: 'Column tracking across backlog scope, active verification, and signed gates.',
    viBody: 'Theo dõi tiến độ qua ba cột kế hoạch, đang kiểm thử và đã hoàn tất.',
  },
  'horizontal-task-list': {
    enTitle: 'Workstream Execution Tracks',
    viTitle: 'Các nhánh triển khai song song',
    enBody: 'Horizontal lane tracker detailing progress percentages across delivery tracks.',
    viBody: 'Theo dõi tỷ lệ hoàn thành công việc trên từng nhánh triển khai.',
  },
  authoring: {
    enTitle: 'Freeform Spatial Workspace',
    viTitle: 'Không gian dàn trang tự do',
    enBody: 'Direct geometric placement mode preserving exact user-defined coordinates.',
    viBody: 'Chế độ đặt phần tử tự do giữ nguyên chính xác tọa độ người dùng chọn.',
  },
  'web-view': {
    enTitle: 'Archived Specification Snapshot',
    viTitle: 'Bản lưu ngoại tuyến tài liệu chuẩn',
    enBody: 'Offline-safe reference pointer preserving canonical source URL without network fetches.',
    viBody: 'Liên kết tham chiếu ngoại tuyến an toàn, không thực hiện truy vấn mạng.',
  },
  'action-number': {
    enTitle: 'Headline Replication Benchmark',
    viTitle: 'Chỉ số tái lập trọng tâm',
    enBody: 'Single hero statistic framed by verified experimental context and source line.',
    viBody: 'Một con số chủ đạo nổi bật kèm ngữ cảnh kiểm chứng và trích nguồn.',
  },
  world_map: {
    enTitle: 'Global Benchmark Distribution',
    viTitle: 'Phân bổ điểm chuẩn toàn cầu',
    enBody: 'Regional telemetry intensity mapped across North America, Europe, and Asia-Pacific.',
    viBody: 'Mật độ dữ liệu đo đạc tại Bắc Mỹ, Châu Âu, Nam Mỹ và Châu Á.',
  },
  'horizontal-funnel': {
    enTitle: 'Horizontal Conversion Progression',
    viTitle: 'Phễu chuyển đổi theo chiều ngang',
    enBody: 'Left-to-right stage narrowing quantifying throughput retention at each gate.',
    viBody: 'Thu hẹp dần từ trái sang phải thể hiện tỷ lệ giữ lại qua từng bước.',
  },
  sequence: {
    enTitle: 'Ordered Execution Sequence',
    viTitle: 'Trình tự thực thi có thứ tự',
    enBody: 'Explicitly numbered step blocks establishing unambiguous causality.',
    viBody: 'Các khối đánh số thứ tự minh bạch làm rõ quan hệ nhân quả.',
  },
  gears: {
    enTitle: 'Coupled System Subsystems',
    viTitle: 'Các phân hệ liên kết đồng bộ',
    enBody: 'Interlocking mechanics connecting tokens, layout planning, and export fidelity.',
    viBody: 'Cơ chế phối hợp giữa token thiết kế, lập kế hoạch bố cục và xuất tệp.',
  },
  puzzle: {
    enTitle: 'Complementary Platform Modules',
    viTitle: 'Các mô-đun nền tảng bổ trợ',
    enBody: 'Modular boundaries uniting storage, MCP orchestration, and local editing.',
    viBody: 'Các thành phần mô-đun kết nối lưu trữ, MCP và trình soạn thảo.',
  },
  math: {
    enTitle: 'Weighted Energy Balance Model',
    viTitle: 'Mô hình cân bằng năng lượng có trọng số',
    enBody: 'Symbolic formulation pairing Unicode notation with explicit variable definitions.',
    viBody: 'Biểu diễn công thức toán học rõ nét kèm giải thích từng biến số.',
  },
  code: {
    enTitle: 'Deterministic Scene Compiler',
    viTitle: 'Trình biên dịch đồ thị cảnh tất định',
    enBody: 'Highlighted TypeScript excerpt demonstrating pure functional layout planning.',
    viBody: 'Đoạn mã TypeScript minh họa bước lập kế hoạch bố cục thuần túy.',
  },
  'research-method': {
    enTitle: 'Experimental Protocol Summary',
    viTitle: 'Tóm tắt phương pháp thực nghiệm',
    enBody: 'Six-panel structured abstract detailing question, method, sample, and limits.',
    viBody: 'Sáu ô tóm tắt cấu trúc gồm câu hỏi, phương pháp, cỡ mẫu và giới hạn.',
  },
  'citation-list': {
    enTitle: 'Primary Technical References',
    viTitle: 'Tài liệu tham khảo học thuật chính',
    enBody: 'Numbered bibliography formatted consistently for academic defense decks.',
    viBody: 'Danh mục trích dẫn đánh số chuẩn mực cho bài trình bày nghiên cứu.',
  },
  architecture: {
    enTitle: 'Single-Authority Service Topology',
    viTitle: 'Kiến trúc dịch vụ thẩm quyền đơn nhất',
    enBody: 'Schema-validated pipeline linking client commands to transactional state and renderers.',
    viBody: 'Luồng xử lý chuẩn hóa từ lệnh người dùng tới trạng thái giao dịch và kết xuất.',
  },
  heatmap: {
    enTitle: 'Cross-Metric Sensitivity Heatmap',
    viTitle: 'Bản đồ nhiệt độ nhạy chỉ số',
    enBody: 'Matrix encoding intensity across four conditions with accessible contrast labels.',
    viBody: 'Ma trận biểu diễn cường độ qua bốn điều kiện kèm nhãn tương phản cao.',
  },
  radar: {
    enTitle: 'Multi-Axis Capability Profile',
    viTitle: 'Hồ sơ năng lực đa trục',
    enBody: 'Five-dimension polygon contrasting Model A and Model B evaluation scores.',
    viBody: 'Đa giác năm chiều đối chiếu điểm số đánh giá giữa Mô hình A và B.',
  },
  boxplot: {
    enTitle: 'Cohort Dispersion & Median Shift',
    viTitle: 'Phân tán mẫu và dịch chuyển trung vị',
    enBody: 'Quartile distribution comparing control baseline against treatment cohorts.',
    viBody: 'Phân bố tứ phân vị đối chiếu nhóm đối chứng với hai nhóm thử nghiệm.',
  },
  histogram: {
    enTitle: 'Latency Frequency Distribution',
    viTitle: 'Phân bố tần suất độ trễ',
    enBody: 'Binned observation counts demonstrating centered performance concentration.',
    viBody: 'Biểu đồ tần suất theo khoảng cho thấy mức độ tập trung hiệu năng.',
  },
  bilingual: {
    enTitle: 'Side-by-Side Bilingual Parity',
    viTitle: 'Đối chiếu song ngữ song song',
    enBody: 'Synchronized English and Vietnamese frames sharing identical underlying metrics.',
    viBody: 'Hai khung tiếng Anh và tiếng Việt đồng bộ dùng chung số liệu gốc.',
  },
  'academic-poster': {
    enTitle: 'Conference Poster Grid Overview',
    viTitle: 'Tổng quan áp phích hội nghị',
    enBody: 'Six structured research cards condensed cleanly for projection readability.',
    viBody: 'Sáu khối nghiên cứu cô đọng được tối ưu để trình chiếu rõ nét.',
  },
  standard: {
    enTitle: 'Structured Brief & Key Chart',
    viTitle: 'Tóm tắt trọng tâm và biểu đồ',
    enBody: 'Clean synthesis pairing narrative context with an inline quantitative chart.',
    viBody: 'Kết hợp mạch lạc nội dung diễn giải với biểu đồ định lượng trực tiếp.',
  },
  list: {
    enTitle: 'Numbered Key Findings',
    viTitle: 'Các phát hiện chính theo thứ tự',
    enBody: 'Two-column numbered points ordered by verified impact and priority.',
    viBody: 'Danh sách đánh số hai cột sắp xếp theo mức độ ưu tiên kiểm chứng.',
  },
  cards: {
    enTitle: 'Four Pillars of Verification',
    viTitle: 'Bốn trụ cột kiểm định chất lượng',
    enBody: 'Equal-height summary cards balancing concise headlines with supporting notes.',
    viBody: 'Bốn thẻ tóm tắt cân đối giữa tiêu đề ngắn gọn và giải thích súc tích.',
  },
  'icon-grid': {
    enTitle: 'Built-In Capabilities Overview',
    viTitle: 'Tổng quan năng lực tích hợp',
    enBody: 'Symbolic icon cards highlighting verified workflows across offline editing.',
    viBody: 'Thẻ biểu tượng trực quan giới thiệu các tính năng làm việc ngoại tuyến.',
  },
  process: {
    enTitle: 'Sequential Quality Workflow',
    viTitle: 'Quy trình đảm bảo chất lượng',
    enBody: 'Four connected execution stages moving from authored draft to release audit.',
    viBody: 'Bốn giai đoạn liên kết chặt chẽ từ bản nháp đầu tới kiểm toán phát hành.',
  },
};

export function sampleSlideForTemplate(id: TemplateChoice['id'], locale: LocaleTag = 'en-US'): Slide {
  const vi = locale === 'vi-VN';
  const baseId = '00000000-0000-4000-8000-000000000101';
  const template: TemplateChoice = id === 'list' || id === 'textlist' ? { id, columns: 2, marker: 'number' } : { id };
  const label = (enText: string, viText: string) => (vi ? viText : enText);
  const copy = CURATED_COPY[id];
  const common: Slide = {
    id: baseId,
    title: vi ? copy.viTitle : copy.enTitle,
    body: vi ? copy.viBody : copy.enBody,
    rows: [],
    template,
    items: [
      item(1, label('Scope Definition', 'Xác định phạm vi'), label('Baseline cohort validation', 'Kiểm định nhóm đối chứng'), 'check'),
      item(2, label('Field Calibration', 'Hiệu chuẩn thực địa'), label('Observed site variance', 'Biến thiên thực địa'), 'diamond'),
      item(3, label('Peer Review', 'Rà soát độc lập'), label('Zero blocking findings', 'Không còn lỗi chặn'), 'circle'),
      item(4, label('Release Sign-off', 'Nghiệm thu phát hành'), label('Documented provenance', 'Ghi nhận nguồn gốc'), 'check'),
    ],
  };

  switch (id) {
    case 'standard':
      return { ...common, rows: [{ label: 'Hà Nội', value: 24 }, { label: 'Huế', value: 38 }] };
    case 'vennDiagram': {
      const sets = [
        item(1, label('Editorial design and information hierarchy', 'Thiết kế biên tập và phân cấp thông tin'),
          label('Make the claim and evidence easy to scan.', 'Giúp người đọc dễ nhận ra luận điểm và bằng chứng.')),
        item(2, label('Engineering validation and deterministic layout', 'Kiểm chứng kỹ thuật và bố cục tất định'),
          label('Measure text, geometry, and output across formats.', 'Đo văn bản, hình học và kết quả ở nhiều định dạng.')),
      ];
      return { ...common, items: sets, visualData: {
        venn: { intersections: [{
          setIds: sets.map(({ id }) => id),
          label: label('Readable evidence with verifiable placement', 'Bằng chứng dễ đọc với vị trí có thể kiểm chứng'),
        }] },
      } };
    }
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
        chartStyle: { showEndLabels: true, showLegend: false, focusSeriesIndex: 0,
          referenceLine: { value: 30, label: label('Review threshold', 'Ngưỡng rà soát') } },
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
        visualData: { waterfall: [
          { kind: 'opening', label: label('Opening', 'Đầu kỳ'), value: 100 },
          { kind: 'change', label: label('Intake', 'Bổ sung'), value: 45 },
          { kind: 'subtotal', label: label('Before exits', 'Trước khi rút') },
          { kind: 'change', label: label('Exits', 'Rút ra'), value: -25 },
          { kind: 'change', label: label('Adjustment', 'Điều chỉnh'), value: 15 },
          { kind: 'total', label: label('Closing', 'Cuối kỳ') },
        ] },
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
          { label: label('Field', 'Thực địa'), value: 45 },
          { label: label('Lab', 'Phòng thí nghiệm'), value: 30 },
          { label: label('Archive', 'Kho lưu trữ'), value: 25 },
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
            headers: [label('Region', 'Khu vực'), label('Samples', 'Số mẫu'), label('Mean', 'Trung bình'), label('Delta', 'Chênh lệch')],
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
              { id: 't1', label: label('Protocol Design', 'Thiết kế quy trình'), lane: label('Phase 1', 'Giai đoạn 1'), start: 0, end: 4.8, status: 'done' },
              { id: 't2', label: label('Field Sampling', 'Thu thập mẫu'), lane: label('Phase 2', 'Giai đoạn 2'), start: 4, end: 11.2, status: 'active' },
              { id: 't3', label: label('Final Audit', 'Kiểm toán cuối kỳ'), lane: label('Phase 3', 'Giai đoạn 3'), start: 11.2, end: 16, status: 'planned' },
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
      return {
        ...common,
        visualData: {
          diagram: {
            nodes: [
              { id: 'draft', label: label('Draft slide', 'Trang nháp'), role: 'start' },
              { id: 'check', label: label('Does it fit?', 'Vừa khung?'), role: 'decision' },
              { id: 'review', label: label('Review draft', 'Duyệt bản nháp'), role: 'end' },
              { id: 'reflow', label: label('Reflow content', 'Sắp xếp lại'), role: 'step' },
            ],
            edges: [
              { from: 'draft', to: 'check', label: label('Measure', 'Đo lường') },
              { from: 'check', to: 'review', label: label('Fits', 'Vừa') },
              { from: 'check', to: 'reflow', label: label('Overflow', 'Bị tràn') },
            ],
          },
        },
      };
    case 'orgchart':
    case 'hub_and_spoke':
    case 'connection_diagram':
    case 'architecture':
      return {
        ...common,
        visualData: {
          diagram: {
            nodes: [
              { id: 'n1', label: label('Input Source', 'Nguồn dữ liệu'), role: 'hub', ports: ['in', 'out'] },
              { id: 'n2', label: label('Validation', 'Kiểm định'), role: 'decision', parentId: 'n1', ports: ['pass', 'fail'] },
              { id: 'n3', label: label('Scene Graph', 'Đồ thị cảnh'), role: 'step', parentId: 'n2', ports: ['svg'] },
              { id: 'n4', label: label('Exporter', 'Xuất bản'), role: 'end', parentId: 'n2', ports: ['pptx'] },
            ],
            edges: [
              { from: 'n1', to: 'n2', label: label('schema', 'lược đồ') },
              { from: 'n2', to: 'n3', label: label('valid', 'hợp lệ') },
              { from: 'n2', to: 'n4', label: label('render', 'kết xuất') },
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
