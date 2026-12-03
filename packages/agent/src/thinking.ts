import { rawBriefRequestSchema } from '@slideforge/contracts';
import type {
  EvidenceType,
  ExportTarget,
  FocalPoint,
  GenerationRequest,
  GenerationResult,
  LocaleTag,
  MissingDataStrategy,
  PresentationMode,
  RawBriefRequest,
  SlideDensity,
  SlidePurpose,
  VisualData,
} from '@slideforge/contracts';
import { StudioError } from '@slideforge/service';
import type { Studio } from '@slideforge/service';

type DeckTheme = NonNullable<GenerationRequest['theme']>;

export type DeckType = 'talk' | 'report' | 'data_review' | 'technical_explainer' | 'proposal';

export type NarrativeArcCandidate = {
  id: string;
  name: string;
  beats: SlidePurpose[];
  rationale: string;
};

export type SlideThinkingSpec = {
  index: number;
  purpose: SlidePurpose;
  takeaway: string;
  body: string;
  evidenceType: EvidenceType;
  focalPoint: FocalPoint;
  density: SlideDensity;
  relationToPrev: string;
  relationToNext: string;
  intent: GenerationRequest['slides'][number]['intent'];
  layout?: string;
  exactTitleLocked: boolean;
  missingDataStrategy: MissingDataStrategy;
  items: Array<{ title: string; body: string }>;
  rows: Array<{ label: string; value: number }>;
  visualData?: VisualData;
  notes: string;
};

export type DeckThinkingPlan = {
  requestId: string;
  locale: LocaleTag;
  audience: string;
  presentationMode: PresentationMode;
  deckType: DeckType;
  exportTarget: ExportTarget;
  inferredTheme: DeckTheme;
  deckTitle: string;
  deckSubtitle: string;
  verifiedFacts: string[];
  unknowns: string[];
  narrativeArcOptions: NarrativeArcCandidate[];
  chosenArc: NarrativeArcCandidate;
  slides: SlideThinkingSpec[];
};

const PROMPT_PREFIX_RE = /^(?:(?:give|deliver|prepare|create|write|build|make|draft|turn|explain)\s+(?:a|an|the|these)?\s*(?:\d+[-\s]*(?:minute|min|slide|slides)\s+)?(?:(?:lightning\s+)?talk|presentation|deck|(?:self[-\s]?read(?:ing)?\s+)?(?:data\s+|technical\s+)?brief|report|proposal|(?:dense\s+workshop\s+)?notes|overview)\s*(?:for|to|on|about|into)?\s*(?:[^:.,]{0,60}?\s+(?:on|about|for|to)\s+)?|(?:viết|tạo|chuẩn\s+bị|trình\s+bày|giải\s+thích|chuyển)\s+(?:bài\s+nói|báo\s+cáo(?:\s+tự\s+đọc|\s+dữ\s+liệu)?|deck|slide|đề\s+xuất|kiến\s+trúc|ghi\s+chú(?:\s+dài\s+sau)?)\s*(?:\d+\s*(?:slide|phút)\s*)?(?:trình\s+bày\s+|về\s+|cho\s+|thành\s+[^:.,]{0,50}?(?:về|cho)\s+)?)/iu;

const UNKNOWN_RE = /(?:^|[\s,.;:(])(?:pending|not\s+yet|has\s+not\s+started|no\s+(?:(?:measurements|observations)\s+(?:have\s+been|were)\s+collected|[\w\s-]{1,25}\s+(?:metrics|data|roi))|not\s+finalized|tbd|survey\s+closes|chưa\s+có|chưa\s+thu\s+thập|chưa\s+chạy\s+thử|chưa\s+chốt|đang\s+thu\s+thập|thiếu\s+số\s+liệu)(?=$|[\s,.;:)])/iu;

function isUnconfirmed(text: string): boolean {
  return UNKNOWN_RE.test(text) ||
    /\b(?:expected|projected|estimated|forecast)\b[^.!?]*\d/iu.test(text) ||
    /(?:d\u1ef1 ki\u1ebfn|\u01b0\u1edbc t\u00ednh|d\u1ef1 b\u00e1o)[^.!?]*\d/iu.test(text);
}

function calendarDate(label: string, locale: LocaleTag): number | undefined {
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(label);
  const local = locale === 'vi-VN' ? /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/u.exec(label) : null;
  if (!iso && !local) return undefined;
  const [year, month, day] = iso ? iso.slice(1).map(Number) : local!.slice(1).reverse().map(Number);
  const time = Date.UTC(year!, month! - 1, day!);
  const date = new Date(time);
  return date.getUTCFullYear() === year && date.getUTCMonth() + 1 === month && date.getUTCDate() === day ? time : undefined;
}

const METRIC_PAIR_RE = /(\d+(?:\.\d+)?\s*(?:ms|s|h|%|phút|tuần|weeks?|hours?|lượt)?)\s*(?:->|→|to|xuống|từ)\s*(\d+(?:\.\d+)?\s*(?:ms|s|h|%|phút|tuần|weeks?|hours?|lượt)?)/giu;

function cleanPromptFraming(text: string): string {
  let cleaned = text.trim();
  for (let i = 0; i < 2; i++) {
    const next = cleaned.replace(PROMPT_PREFIX_RE, '').trim();
    if (next === cleaned) break;
    cleaned = next;
  }
  return cleaned.replace(/^[:,\-–—]\s*/u, '').trim() || text.trim();
}

function truncateWords(text: string, maxWords: number, maxChars: number): string {
  const firstClause = text.split(/;\s+/u)[0]?.trim() || text.trim();
  const source = firstClause.split(/\s+/u).length >= 4 ? firstClause : text.trim();
  const words = source.split(/\s+/u).filter(Boolean);
  let out = words.slice(0, maxWords).join(' ');
  if (out.length > maxChars) {
    out = out.slice(0, maxChars - 1).trimEnd().replace(/[,;:\-–]+$/u, '');
  }
  return out.replace(/[,;:\-–]+$/u, '').trim();
}

function capitalizeFirst(text: string): string {
  const t = text.trim();
  if (!t) return t;
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\n+/u)
    .map((s) => s.trim())
    .filter((s) => s.length > 3);
}

function splitClauses(text: string): string[] {
  return text
    .split(/[;•]|,\s+(?=(?:and|or|with|while|because|then|và|hoặc|kèm|khiến|để)\b)/iu)
    .map((c) => c.trim())
    .filter((c) => c.length > 3);
}

function detectPresentationMode(brief: string, explicit?: PresentationMode): PresentationMode {
  if (explicit) return explicit;
  if (/\b(?:self[-\s]?read(?:ing)?|standalone|báo\s*cáo\s*tự\s*đọc|tự\s*đọc|quarterly\s+(?:operations|review|brief)|executive\s+brief)\b/iu.test(brief)) {
    return 'self_reading';
  }
  if (/\b(?:lightning\s+talk|talk|keynote|bài\s*nói|sinh\s*viên|workshop|minute|phút)\b/iu.test(brief)) {
    return 'live_talk';
  }
  return 'self_reading';
}

function detectAudience(brief: string, locale: LocaleTag, explicit?: string): string {
  if (explicit?.trim()) return explicit.trim();
  const vi = locale === 'vi-VN';
  if (/\b(?:leadership|executive|ban\s+điều\s+hành|lãnh\s+đạo|team\s+lead)\b/iu.test(brief)) {
    return vi ? 'Ban điều hành & người ra quyết định' : 'Leadership & decision makers';
  }
  if (/\b(?:engineer|developer|backend|kỹ\s+sư|lập\s+trình)\b/iu.test(brief)) {
    return vi ? 'Đội ngũ kỹ sư phần mềm' : 'Software & product engineers';
  }
  if (/\b(?:student|sinh\s+viên|năm\s+nhất)\b/iu.test(brief)) {
    return vi ? 'Sinh viên' : 'Students';
  }
  if (/\b(?:operations|vận\s+hành|warehouse|support)\b/iu.test(brief)) {
    return vi ? 'Đội ngũ vận hành' : 'Operations team';
  }
  return vi ? 'Khán giả chuyên môn' : 'Professional audience';
}

function detectDeckType(brief: string, hasRows: boolean, hasMetrics: boolean): DeckType {
  if (/\b(?:architecture|kiến\s+trúc|migration|schema|queue|hàng\s+đợi|gateway|broker|worker|database|rollback|idempotency|flow)\b/iu.test(brief)) {
    return 'technical_explainer';
  }
  if (hasRows || (hasMetrics && /\b(?:volume|monthly|học\s+kỳ|trend|xu\s+hướng|deflection|dữ\s+liệu|data\s+brief)\b/iu.test(brief))) {
    return 'data_review';
  }
  if (/\b(?:proposal|pilot|propose|đề\s+xuất|chương\s+trình|trial|thử\s+nghiệm)\b/iu.test(brief)) {
    return 'proposal';
  }
  if (/\b(?:report|quarterly|báo\s+cáo|tiến\s+độ|quý|fulfillment|status)\b/iu.test(brief)) {
    return 'report';
  }
  return 'talk';
}

function inferTheme(deckType: DeckType, presentationMode: PresentationMode, locale: LocaleTag, explicit?: DeckTheme): DeckTheme {
  if (explicit) return explicit;
  const vi = locale === 'vi-VN';
  const map: Record<DeckType, { id: string; name: string; label: string }> = {
    technical_explainer: { id: 'modern-technology', name: 'Modern Technology', label: vi ? 'KIẾN TRÚC' : 'TECH BRIEF' },
    data_review: { id: 'scientific-research', name: 'Scientific Research', label: vi ? 'DỮ LIỆU' : 'DATA BRIEF' },
    report: { id: 'editorial-premium', name: 'Editorial Premium', label: vi ? 'TIẾN ĐỘ' : 'OPS BRIEF' },
    proposal: { id: 'academic-professional', name: 'Academic Professional', label: vi ? 'ĐỀ XUẤT' : 'PROPOSAL' },
    talk: { id: 'minimal-swiss', name: 'Minimal Swiss', label: vi ? 'TRÌNH BÀY' : 'TALK' },
  };
  const picked = map[deckType];
  return {
    id: picked.id,
    name: picked.name,
    master: {
      footer: {
        left: picked.label,
        showSlideNumber: true,
        showTotalSlides: true,
      },
      suppressOn: ['cover', 'divider', 'statement', 'photo'],
    },
  };
}

function buildNarrativeArcs(deckType: DeckType, locale: LocaleTag): NarrativeArcCandidate[] {
  const vi = locale === 'vi-VN';
  switch (deckType) {
    case 'talk':
      return [
        {
          id: 'hook-contrast-action',
          name: vi ? 'Mở bằng câu hỏi → Đối chiếu → Quy trình → Thói quen chốt' : 'Hook → Contrast → Process → Actionable Takeaway',
          beats: ['hook', 'comparison', 'process', 'closing'],
          rationale: vi
            ? 'Phù hợp bài nói trực tiếp: tạo điểm neo nhận thức sớm, tách rõ cách làm cũ/mới và chốt bằng 1 hành động nhớ lâu.'
            : 'Best for live talks: opens with a crisp tension, contrasts mental models, shows a memorable flow, and lands on one concrete habit.',
        },
        {
          id: 'thesis-evidence-closing',
          name: vi ? 'Luận điểm → Minh họa → Tổng kết' : 'Thesis → Examples → Closing',
          beats: ['thesis', 'evidence', 'closing'],
          rationale: vi ? 'Gọn hơn nhưng thiếu bước đối chiếu trực quan.' : 'Shorter, but misses explicit contrast.',
        },
      ];
    case 'technical_explainer':
      return [
        {
          id: 'context-flow-tradeoff',
          name: vi ? 'Bối cảnh → Luồng hệ thống → So sánh & Đánh đổi → Kết luận' : 'Context → System Flow → Trade-offs → Summary',
          beats: ['context', 'architecture', 'comparison', 'closing'],
          rationale: vi
            ? 'Giúp kỹ sư nắm cơ chế tổng thể trước khi cân nhắc đánh đổi vận hành và điểm kiểm soát rủi ro.'
            : 'Grounds engineers in the mechanism and decision gates before weighing operational trade-offs.',
        },
        {
          id: 'linear-steps',
          name: vi ? 'Các bước tuần tự → Lưu ý' : 'Linear Steps → Caveats',
          beats: ['process', 'risk'],
          rationale: vi ? 'Đơn giản nhưng không thể hiện được nhánh quyết định và đánh đổi.' : 'Too linear to show branching gates and trade-offs.',
        },
      ];
    case 'data_review':
      return [
        {
          id: 'outcome-trend-unknowns-decision',
          name: vi ? 'Chỉ số chính → Xu hướng dữ liệu → Khoảng trống dữ liệu → Đề xuất' : 'Headline KPIs → Trend Evidence → Pending Data → Decision',
          beats: ['evidence', 'evidence', 'risk', 'decision'],
          rationale: vi
            ? 'Tách bạch số liệu đã kiểm chứng khỏi phần dữ liệu đang chờ để ra quyết định trung thực.'
            : 'Separates verified trend and KPI impact from pending observations before making a recommendation.',
        },
        {
          id: 'metric-dump',
          name: vi ? 'Liệt kê số liệu theo kỳ' : 'Chronological Metric Log',
          beats: ['evidence', 'closing'],
          rationale: vi ? 'Thiếu thông điệp hành động cho người đọc.' : 'Lacks decision framing.',
        },
      ];
    case 'report':
      return [
        {
          id: 'status-metrics-risks-decision',
          name: vi ? 'Tổng quan tiến độ → Kết quả đo được → Rủi ro & Chưa rõ → Phê duyệt' : 'Progress → Measured Outcomes → Risks & Unknowns → Sign-off',
          beats: ['evidence', 'comparison', 'risk', 'decision'],
          rationale: vi
            ? 'Phù hợp báo cáo tự đọc cho lãnh đạo: nhìn nhanh kết quả thật, điểm nghẽn và quyết định cần chốt.'
            : 'Ideal for standalone leadership reports: surfaces verified gains, remaining bottlenecks, and explicit sign-off.',
        },
        {
          id: 'narrative-summary',
          name: vi ? 'Tóm tắt văn bản → Kế hoạch' : 'Prose Summary → Next Steps',
          beats: ['context', 'closing'],
          rationale: vi ? 'Ít cấu trúc trực quan cho số liệu và rủi ro.' : 'Under-structures metrics and risks.',
        },
      ];
    case 'proposal':
      return [
        {
          id: 'friction-shift-plan-ask',
          name: vi ? 'Vấn đề hiện tại → Đề xuất thay đổi → Phạm vi & Mục tiêu → Đề nghị phê duyệt' : 'Friction → Proposed Shift → Scope & Targets → Approval Ask',
          beats: ['context', 'comparison', 'process', 'decision'],
          rationale: vi
            ? 'Tránh bịa ROI khi chưa chạy thử; đặt rõ mục tiêu dự kiến, ngoại lệ và quyết định cần duyệt.'
            : 'Avoids fabricated ROI on unstarted pilots; pairs clear scope with explicit target outcomes and approval criteria.',
        },
        {
          id: 'pitch-arc',
          name: vi ? 'Cơ hội → Giải pháp → Lợi ích' : 'Opportunity → Solution → Benefits',
          beats: ['thesis', 'process', 'closing'],
          rationale: vi ? 'Mang tính quảng bá hơn là đề xuất vận hành thực tế.' : 'Too pitch-like for internal operational pilots.',
        },
      ];
  }
}

function extractVerifiedFactsAndUnknowns(brief: string, data?: RawBriefRequest['data']): { facts: string[]; unknowns: string[] } {
  const clauses = brief
    .split(/(?<=[.!?])\s+|;\s*|\n+/u)
    .map((s) => s.trim())
    .filter((s) => s.length > 3);
  const facts: string[] = [];
  const unknowns: string[] = [];

  for (const s of clauses) {
    if (isUnconfirmed(s)) {
      unknowns.push(s);
    } else if (/\d+(?:\.\d+)?/u.test(s) || METRIC_PAIR_RE.test(s)) {
      facts.push(s);
    }
  }
  if (data?.rows?.length) {
    facts.push(`Dataset series: ${data.rows.map((r) => `${r.label}=${r.value}`).join(', ')}`);
  }
  if (data?.metrics?.length) {
    for (const m of data.metrics) {
      if (m.kind === 'target' || /pending|chưa/iu.test(m.value)) {
        unknowns.push(`${m.label}: ${m.value}${m.note ? ` (${m.note})` : ''}`);
      } else {
        facts.push(`${m.label}: ${m.value}${m.baselineValue ? ` (baseline ${m.baselineValue})` : ''}`);
      }
    }
  }
  return { facts, unknowns };
}

function extractItemsFromSentence(sentence: string, maxItems = 4): Array<{ title: string; body: string }> {
  const colonIdx = sentence.indexOf(':');
  const bodyPart = colonIdx >= 0 && colonIdx < sentence.length - 8 ? sentence.slice(colonIdx + 1).trim() : sentence;
  const parts = bodyPart
    .split(/(?:,\s+|\s+(?:and|và|then|rồi|qua|tới)\s+|;)/iu)
    .map((p) => p.replace(/^(?:enforce|establish|adopt|track|include|gom|gắn|cam kết|họp)\s+/iu, (m) => m))
    .map((p) => capitalizeFirst(p.replace(/[.!?]+$/u, '').trim()))
    .filter((p) => p.length >= 4);

  if (parts.length < 2) return [];
  return parts.slice(0, maxItems).map((p) => {
    const words = p.split(/\s+/u);
    if (words.length <= 5) return { title: truncateWords(p, 5, 44), body: '' };
    return {
      title: truncateWords(words.slice(0, 4).join(' '), 4, 42),
      body: truncateWords(words.slice(4).join(' '), 14, 96),
    };
  });
}

function parseNumericWithUnit(raw: string): { num: number; unit?: string } | undefined {
  const m = raw.trim().match(/^(-?\d+(?:\.\d+)?)\s*(.*)$/u);
  if (!m) return undefined;
  const num = Number(m[1]);
  if (!Number.isFinite(num)) return undefined;
  const unit = m[2]?.trim() || undefined;
  return { num, ...(unit ? { unit } : {}) };
}

function extractInlineMetrics(brief: string): NonNullable<VisualData['metrics']> {
  const metrics: NonNullable<VisualData['metrics']> = [];
  const confirmedCopy = splitSentences(brief).filter((sentence) => !isUnconfirmed(sentence)).join('. ');
  const matches = [...confirmedCopy.matchAll(/([^.;,]{4,40}?)\s+(?:improved|dropped|reduced|tăng|giảm)\s+(?:from|từ)\s+(\d+(?:\.\d+)?)\s*(ms|s|h|%|phút|tuần|weeks?|hours?)?\s+(?:to|xuống|lên)\s+(\d+(?:\.\d+)?)\s*(ms|s|h|%|phút|tuần|weeks?|hours?)?/giu)];
  for (const m of matches.slice(0, 2)) {
    const label = capitalizeFirst(cleanPromptFraming(m[1] ?? '').slice(0, 36));
    const baseVal = Number(m[2]);
    const val = Number(m[4]);
    const unit = (m[5] || m[3] || '').trim() || undefined;
    if (Number.isFinite(val)) {
      metrics.push({
        label,
        value: val,
        ...(unit ? { unit } : {}),
        ...(Number.isFinite(baseVal) ? { baselineValue: baseVal } : {}),
        kind: 'actual',
      });
    }
  }
  return metrics;
}

function deriveDeckHeadline(brief: string, locale: LocaleTag): { title: string; subtitle: string } {
  const sentences = splitSentences(brief);
  const first = cleanPromptFraming(sentences[0] ?? brief);
  const colonIdx = first.indexOf(':');
  const core = colonIdx > 8 && colonIdx < 80 ? first.slice(0, colonIdx).trim() : first;
  const title = capitalizeFirst(truncateWords(core, locale === 'vi-VN' ? 11 : 10, 68));
  const subtitle = sentences[1]
    ? capitalizeFirst(truncateWords(cleanPromptFraming(sentences[1]), 14, 110))
    : (locale === 'vi-VN' ? 'Tóm tắt có cấu trúc từ brief' : 'Structured synthesis & key decisions');
  return { title, subtitle };
}

function buildDiagramFromSentence(sentence: string, locale: LocaleTag, hasDecision: boolean): VisualData['diagram'] {
  const vi = locale === 'vi-VN';
  const rawSteps = sentence
    .replace(/^[^:]{0,45}:\s*/u, '')
    .split(/(?:->|→|,|\b(?:qua|tới|then|and|before|trước\s+khi|with)\b)/iu)
    .map((s) => capitalizeFirst(s.replace(/[.!?]+$/u, '').trim()))
    .filter((s) => s.length >= 4 && s.length <= 60)
    .slice(0, 5);

  const labels = rawSteps.length >= 3
    ? rawSteps
    : (vi ? ['Tiếp nhận', 'Kiểm tra điều kiện', 'Xử lý chính', 'Hoàn tất'] : ['Intake', 'Validation Gate', 'Core Execution', 'Commit']);

  if (hasDecision && labels.length >= 3) {
    const gateIdx = Math.min(labels.length - 2, 1);
    const nodes = labels.map((lbl, idx) => ({
      id: `n${idx + 1}`,
      label: truncateWords(lbl, 4, 28),
      role: idx === 0 ? ('start' as const) : idx === gateIdx ? ('decision' as const) : idx === labels.length - 1 ? ('end' as const) : ('step' as const),
      variant: 'icon-above' as const,
      status: idx === gateIdx ? ('active' as const) : ('planned' as const),
    }));
    const edges: Array<{ from: string; to: string; label?: string }> = [];
    for (let i = 0; i < nodes.length - 1; i++) {
      const curr = nodes[i]!;
      const next = nodes[i + 1]!;
      const startNode = nodes[0]!;
      if (i === gateIdx) {
        edges.push({ from: curr.id, to: next.id, label: vi ? 'Đạt' : 'Pass' });
        edges.push({ from: curr.id, to: startNode.id, label: vi ? 'Hoàn tác' : 'Rollback' });
      } else {
        edges.push({ from: curr.id, to: next.id });
      }
    }
    return { nodes, edges };
  }

  return {
    nodes: labels.map((lbl, idx) => ({
      id: `n${idx + 1}`,
      label: truncateWords(lbl, 4, 28),
      role: idx === 0 ? ('start' as const) : idx === labels.length - 1 ? ('end' as const) : ('step' as const),
      variant: 'icon-above' as const,
      status: idx === 0 ? ('active' as const) : ('planned' as const),
    })),
    edges: labels.slice(1).map((_, idx) => ({ from: `n${idx + 1}`, to: `n${idx + 2}` })),
  };
}

export function analyzeBrief(input: unknown): DeckThinkingPlan {
  const parsed = rawBriefRequestSchema.safeParse(input);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    throw new StudioError('invalid', `Invalid brief request${first ? ` (${first.path.join('.') || 'root'}: ${first.message})` : ''}.`);
  }
  const req = parsed.data;
  const vi = req.locale === 'vi-VN';
  const presentationMode = detectPresentationMode(req.brief, req.presentationMode);
  const audience = detectAudience(req.brief, req.locale, req.audience);
  const hasRows = Boolean(req.data?.rows?.length);
  const hasMetrics = Boolean(req.data?.metrics?.length) || /\d+(?:\.\d+)?\s*%|\d+ms|\d+h\b/iu.test(req.brief);
  const deckType = detectDeckType(req.brief, hasRows, hasMetrics);
  const exportTarget: ExportTarget = req.exportTarget ?? 'pptx';
  const inferredTheme = inferTheme(deckType, presentationMode, req.locale, req.theme);
  const { facts, unknowns } = extractVerifiedFactsAndUnknowns(req.brief, req.data);
  const narrativeArcOptions = buildNarrativeArcs(deckType, req.locale);
  const chosenArc = narrativeArcOptions[0]!;
  const { title: deckTitle, subtitle: deckSubtitle } = deriveDeckHeadline(req.brief, req.locale);

  const sentences = splitSentences(req.brief).map(cleanPromptFraming).filter(Boolean);
  const targetBodyCount = req.slideCount ? Math.max(2, req.slideCount - 1) : Math.max(3, Math.min(5, chosenArc.beats.length));
  const densityDefault: SlideDensity = presentationMode === 'live_talk' ? 'sparse' : 'balanced';

  const slides: SlideThinkingSpec[] = [];
  const usedSentences = new Set<number>();

  const pickSentence = (pattern: RegExp, fallbackIdx: number): string => {
    const foundIdx = sentences.findIndex((s, i) => !usedSentences.has(i) && pattern.test(s));
    if (foundIdx >= 0) {
      usedSentences.add(foundIdx);
      return sentences[foundIdx]!;
    }
    const avail = sentences.findIndex((_, i) => !usedSentences.has(i));
    const idx = avail >= 0 ? avail : Math.min(fallbackIdx, Math.max(0, sentences.length - 1));
    usedSentences.add(idx);
    return sentences[idx] ?? req.brief;
  };

  for (let i = 0; i < targetBodyCount; i++) {
    const purpose = chosenArc.beats[i] ?? (i === targetBodyCount - 1 ? 'closing' : 'evidence');
    const isLast = i === targetBodyCount - 1;
    const lockedTitle = req.lockedTitles?.[isLast ? 0 : i + 1];

    let evidenceType: EvidenceType = 'qualitative';
    let focalPoint: FocalPoint = 'headline';
    let intent: SlideThinkingSpec['intent'] = 'auto';
    let layout: string | undefined;
    let missingDataStrategy: MissingDataStrategy = 'none';
    let items: Array<{ title: string; body: string }> = [];
    let rows: Array<{ label: string; value: number }> = [];
    let visualData: VisualData | undefined;
    let sentence = '';
    let takeaway = '';
    let body = '';

    if (purpose === 'hook' || purpose === 'context') {
      sentence = pickSentence(/\b(?:fail|stall|because|phân tán|ngợp|why|tại sao|context|vấn đề)\b/iu, i);
      const clauses = splitClauses(sentence);
      takeaway = lockedTitle ?? capitalizeFirst(truncateWords(clauses[0] ?? sentence, presentationMode === 'live_talk' ? 10 : 13, 84));
      if (clauses.length >= 2) {
        items = clauses.slice(0, 3).map((c) => ({
          title: capitalizeFirst(truncateWords(c, 5, 42)),
          body: presentationMode === 'live_talk' ? '' : capitalizeFirst(truncateWords(c, 12, 92)),
        }));
      } else {
        body = capitalizeFirst(truncateWords(sentence, 18, 120));
      }
      focalPoint = items.length >= 2 ? 'takeaway' : 'headline';
    } else if (purpose === 'comparison') {
      sentence = pickSentence(/\b(?:contrast|versus|vs|compare|between|so sánh|phân biệt|đánh đổi|trade-off|before|after)\b/iu, i);
      intent = 'comparison';
      evidenceType = 'comparison';
      focalPoint = 'comparison';
      layout = 'compare-neutral';
      takeaway = lockedTitle ?? (vi ? 'Hai phương án cần đối chiếu' : 'Two options to compare');
      const pairMatch = sentence.match(/(?:between|giữa)\s+([^,.;]+?)\s+(?:and|và)\s+([^,.;]+)/iu);
      if (pairMatch && pairMatch[1] && pairMatch[2]) {
        items = [
          { title: capitalizeFirst(truncateWords(pairMatch[1], 6, 48)), body: '' },
          { title: capitalizeFirst(truncateWords(pairMatch[2], 6, 48)), body: '' },
        ];
      } else {
        intent = 'statement';
        evidenceType = 'qualitative';
        focalPoint = 'headline';
        layout = 'light';
        takeaway = lockedTitle ?? capitalizeFirst(truncateWords(sentence, 11, 86));
      }
    } else if (purpose === 'architecture') {
      sentence = pickSentence(/\b(?:gateway|broker|worker|queue|database|migration|dual-write|backfill|swap|rollback|flow|luồng|bước)\b/iu, i);
      intent = 'flowchart';
      evidenceType = 'topology';
      focalPoint = 'diagram';
      const hasDecision = /\b(?:decision|gate|rollback|idempotency|kiểm tra|ngoại lệ)\b/iu.test(req.brief);
      visualData = { diagram: buildDiagramFromSentence(sentence, req.locale, hasDecision) };
      takeaway = lockedTitle ?? capitalizeFirst(truncateWords(sentence.split(':')[0] ?? sentence, 10, 82));
      body = '';
    } else if (purpose === 'process') {
      sentence = pickSentence(/\b(?:step|stage|rollout|fix|four|three|3 bước|4 bước|quy trình|chuẩn hóa|proposed|parts)\b/iu, i);
      intent = 'process';
      evidenceType = 'process';
      focalPoint = 'diagram';
      items = extractItemsFromSentence(sentence, 4);
      if (items.length < 2) {
        intent = 'statement';
        evidenceType = 'qualitative';
        focalPoint = 'headline';
        layout = 'light';
        body = vi
          ? 'Chưa có quy trình cụ thể trong brief — các bước đề xuất cần được thống nhất.'
          : 'Proposed steps pending alignment — no explicit workflow provided in the brief.';
        items = [];
      } else if (items.length === 2) {
        intent = 'auto';
      }
      takeaway = lockedTitle ?? capitalizeFirst(truncateWords(sentence.split(':')[0] ?? sentence, 10, 82));
    } else if (purpose === 'evidence') {
      if (hasRows && !slides.some((s) => s.rows.length > 0)) {
        rows = req.data!.rows!;
        const periodLabel = /^(?:(?:Q|T|HK|quý\s+|tháng\s+|week\s+)\d{1,2}(?:\s+\d{4})?|(?:19|20)\d{2}(?:-\d{2})?)$/iu;
        const dates = rows.map(({ label }) => calendarDate(label.trim(), req.locale));
        const orderedDates = dates.every((time, index) => time !== undefined && (index === 0 || time > (dates[index - 1] ?? Infinity)));
        evidenceType = rows.length > 1 && (orderedDates || rows.every(({ label }) => periodLabel.test(label.trim()))) ? 'trend' : 'comparison';
        focalPoint = 'chart';
        layout = presentationMode === 'self_reading' ? 'split-left' : 'default';
        const first = rows[0]!;
        const last = rows.at(-1)!;
        const number = new Intl.NumberFormat(req.locale, { maximumSignificantDigits: 21 });
        const firstValue = number.format(first.value);
        const lastValue = number.format(last.value);
        if (rows.length === 1) {
          takeaway = lockedTitle ?? (vi ? `Giá trị ghi nhận là ${firstValue}` : `Reported value of ${firstValue}`);
          sentence = `${first.label} (${firstValue})`;
        } else if (evidenceType === 'trend') {
          takeaway = lockedTitle ?? (first.value === last.value
            ? (vi ? `Mục đầu và cuối đều ở mức ${firstValue}` : `Both endpoints at ${firstValue}`)
            : (vi ? `Từ ${firstValue} ở mục đầu đến ${lastValue} ở mục cuối` : `From ${firstValue} at the first entry to ${lastValue} at the last`));
          sentence = `${first.label} (${firstValue}) → ${last.label} (${lastValue})`;
        } else {
          const max = Math.max(...rows.map(({ value }) => value));
          const leaders = rows.filter(({ value }) => value === max);
          const label = leaders[0]!.label.trim();
          takeaway = lockedTitle ?? (leaders.length === 1 && label.length <= 48
            ? (vi ? `${label} cao nhất với ${number.format(max)}` : `${label} leads at ${number.format(max)}`)
            : (vi ? 'So sánh các giá trị ghi nhận' : 'Comparing reported values'));
          sentence = rows.map(({ label, value }) => `${label} (${number.format(value)})`).join(' · ');
        }
      } else {
        const metrics: NonNullable<VisualData['metrics']> = [];
        for (const m of req.data?.metrics ?? []) {
          const parsedVal = parseNumericWithUnit(m.value);
          if (!parsedVal) continue;
          const parsedBase = m.baselineValue ? parseNumericWithUnit(m.baselineValue) : undefined;
          metrics.push({
            label: m.label,
            value: parsedVal.num,
            ...(parsedVal.unit ? { unit: parsedVal.unit } : {}),
            ...(parsedBase ? { baselineValue: parsedBase.num } : {}),
            ...(m.delta ? { delta: m.delta } : {}),
            kind: m.kind === 'achieved' ? 'actual' : (m.kind ?? 'actual'),
            ...(m.note ? { context: m.note } : {}),
          });
        }
        if (metrics.length === 0) {
          metrics.push(...extractInlineMetrics(req.brief));
        }

        if (metrics.length > 0) {
          intent = 'kpi';
          evidenceType = 'metric';
          focalPoint = 'number';
          visualData = { metrics };
          takeaway = lockedTitle ?? (vi ? 'Các chỉ số đã kiểm chứng và phần đang chờ' : 'Verified outcomes and pending measurements');
          body = presentationMode === 'self_reading'
            ? (vi ? 'Tách rõ số liệu thực tế và chỉ số chưa chốt.' : 'Separates achieved results from pending data.')
            : '';
        } else {
          sentence = pickSentence(/\d+/u, i);
          missingDataStrategy = unknowns.length > 0 ? 'qualitative_rephrase' : 'none';
          evidenceType = unknowns.length > 0 ? 'missing' : 'qualitative';
          focalPoint = 'takeaway';
          takeaway = lockedTitle ?? capitalizeFirst(truncateWords(sentence, 10, 82));
          items = extractItemsFromSentence(sentence, 3);
          if (items.length === 0) body = capitalizeFirst(truncateWords(sentence, 18, 120));
        }
      }
    } else if (purpose === 'risk') {
      sentence = pickSentence(/\b(?:risk|bottleneck|edge case|exception|ngoại lệ|rủi ro|chưa có|pending|survey)\b/iu, i);
      evidenceType = unknowns.length > 0 ? 'missing' : 'qualitative';
      missingDataStrategy = unknowns.length > 0 ? 'mark_missing' : 'none';
      focalPoint = 'takeaway';
      takeaway = lockedTitle ?? (unknowns.length > 0
        ? (vi ? 'Rủi ro và dữ liệu còn thiếu cần lưu ý' : 'Key risks and unverified data gaps')
        : (vi ? 'Ngoại lệ và điểm nghẽn cần kiểm soát' : 'Edge cases and operational constraints'));
      const riskItems = unknowns.length > 0 ? unknowns.slice(0, 3) : splitClauses(sentence).slice(0, 3);
      if (riskItems.length >= 2) {
        items = riskItems.map((r, idx) => ({
          title: unknowns.length > 0
            ? (vi ? `Thiếu dữ liệu #${idx + 1}` : `Data gap #${idx + 1}`)
            : (vi ? `Lưu ý #${idx + 1}` : `Constraint #${idx + 1}`),
          body: capitalizeFirst(truncateWords(r, 15, 105)),
        }));
      } else {
        items = [];
        body = capitalizeFirst(truncateWords(riskItems[0] ?? sentence, 22, 160));
      }
    } else {
      // decision or closing
      const unusedIdx = sentences.findIndex((s, idx) => !usedSentences.has(idx) && /\b(?:recommend|approval|sign-off|habit|tomorrow|đề xuất|phê duyệt|quyết định|lời khuyên|mở rộng|trade-off|đánh đổi)\b/iu.test(s));
      if (unusedIdx >= 0) {
        usedSentences.add(unusedIdx);
        sentence = sentences[unusedIdx]!;
      } else {
        sentence = purpose === 'closing'
          ? (vi ? 'Tổng kết điểm chính và bước hành động tiếp theo' : 'Core takeaway and immediate next step')
          : (vi ? 'Đề xuất quyết định và điều kiện triển khai' : 'Recommended decision and next-step criteria');
      }
      intent = purpose === 'closing' ? 'statement' : 'auto';
      layout = purpose === 'closing' ? 'light' : 'priority-focus';
      focalPoint = purpose === 'closing' ? 'headline' : 'takeaway';
      takeaway = lockedTitle ?? capitalizeFirst(truncateWords(sentence, 11, 86));
      const decisionClauses = splitClauses(sentence);
      if (purpose === 'decision' && (decisionClauses.length >= 2 || unknowns.length > 0)) {
        const secondClause = decisionClauses[1] ?? unknowns[0]!;
        items = [
          { title: capitalizeFirst(truncateWords(decisionClauses[0] ?? sentence, 5, 42)), body: capitalizeFirst(truncateWords(decisionClauses[0] ?? sentence, 14, 96)) },
          { title: unknowns.length > 0 && !decisionClauses[1] ? (vi ? 'Dữ liệu cần đối soát' : 'Pending verification') : capitalizeFirst(truncateWords(secondClause, 5, 42)), body: capitalizeFirst(truncateWords(secondClause, 14, 96)) },
        ];
      } else if (purpose === 'decision') {
        intent = 'statement';
        layout = 'light';
        focalPoint = 'headline';
        body = capitalizeFirst(truncateWords(sentence, 20, 140));
      } else {
        body = '';
      }
    }

    const prevPurpose = i === 0 ? 'cover' : slides[i - 1]!.purpose;
    const nextPurpose = isLast ? 'end' : (chosenArc.beats[i + 1] ?? 'closing');
    const relationToPrev = `Follows ${prevPurpose}`;
    const relationToNext = `Leads into ${nextPurpose}`;
    const notes = [
      `[${purpose.toUpperCase()} | ${presentationMode}]`,
      sentence || takeaway,
      unknowns.length > 0 && missingDataStrategy !== 'none'
        ? (vi ? `Lưu ý thiếu dữ liệu: ${unknowns[0]}` : `Missing data note: ${unknowns[0]}`)
        : '',
    ].filter(Boolean).join(' ');

    slides.push({
      index: i + 1,
      purpose,
      takeaway,
      body,
      evidenceType,
      focalPoint,
      density: densityDefault,
      relationToPrev,
      relationToNext,
      intent,
      ...(layout ? { layout } : {}),
      exactTitleLocked: Boolean(lockedTitle),
      missingDataStrategy,
      items,
      rows,
      ...(visualData ? { visualData } : {}),
      notes,
    });
  }

  return {
    requestId: req.requestId,
    locale: req.locale,
    audience,
    presentationMode,
    deckType,
    exportTarget,
    inferredTheme,
    deckTitle,
    deckSubtitle,
    verifiedFacts: facts,
    unknowns,
    narrativeArcOptions,
    chosenArc,
    slides,
  };
}

export function briefToGenerationRequest(plan: DeckThinkingPlan): GenerationRequest {
  return {
    requestId: plan.requestId,
    title: plan.deckTitle,
    subtitle: plan.deckSubtitle,
    locale: plan.locale,
    includeCover: true,
    presentationMode: plan.presentationMode,
    exportTarget: plan.exportTarget,
    theme: plan.inferredTheme,
    slides: plan.slides.map((s) => ({
      title: s.takeaway,
      body: s.body,
      intent: s.intent,
      ...(s.layout ? { layout: s.layout } : {}),
      purpose: s.purpose,
      evidenceType: s.evidenceType,
      focalPoint: s.focalPoint,
      density: s.density,
      relationToPrev: s.relationToPrev,
      relationToNext: s.relationToNext,
      exactTitleLocked: s.exactTitleLocked,
      missingDataStrategy: s.missingDataStrategy,
      rows: s.rows,
      notes: s.notes,
      items: s.items,
      ...(s.visualData ? { visualData: s.visualData } : {}),
    })),
  };
}

export function generateFromBrief(
  studio: Studio,
  input: unknown,
  generateFn: (studio: Studio, req: unknown) => GenerationResult,
): { plan: DeckThinkingPlan; request: GenerationRequest; result: GenerationResult } {
  const plan = analyzeBrief(input);
  const request = briefToGenerationRequest(plan);
  const result = generateFn(studio, request);
  return { plan, request, result };
}
