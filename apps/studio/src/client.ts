import type { AudienceSnapshot, Command, Deck, DeckSummary, GenerationRequest, GenerationResult, HistoryState, LocaleTag, MotionTimeline, RawBriefRequest, PresentationAction, PresenterSnapshot, SlideCommand, TemplateListing, TranslationStatus } from '@slideforge/contracts';
import type { AssetDescriptor, ExportRequest, LocalExport, ReportRefresh } from '@slideforge/contracts';

export type IconListing = {
  id: string;
  title: string;
  categories: string[];
};

export type PreviewResult = {
  deckId: string;
  expectedRevision: number;
  slides: Array<{
    slideId: string;
    quality: { ok: boolean; diagnostics: Array<{ code: string; message: string }> };
    renderSha256: string;
  }>;
  renderedPreview?: { slideId: string; locale: LocaleTag; svg: string };
  reportRefresh?: ReportRefresh;
};

export type ThemeListing = {
  id: string;
  name: string;
  description: string;
  isDark: boolean;
  background: string;
  surface: string;
  ink: string;
  accent: string;
  headerStyle: string;
  surfaceStyle: string;
  series: readonly string[];
};

export type AuditIssue = {
  category: 'structure' | 'communication' | 'design';
  severity: 'error' | 'warning' | 'info';
  code: string;
  message: string;
  suggestion?: string;
};

export type CritiqueData = {
  technicalStatus: 'checks-passed' | 'issues-found';
  designReview: 'heuristic-unreviewed';
  metrics: {
    projectionWords: number;
    textMarks: number;
    shapeMarks: number;
    contrastFailures: number;
    overflowIssues: number;
  };
  issues: AuditIssue[];
  recommendedVariants: Array<'default' | 'split-left' | 'split-right'>;
};

export type PreflightData = {
  deckId: string;
  revision: number;
  ready: boolean;
  designReview: CritiqueData['designReview'];
  blockingCount: number;
  warningCount: number;
  storyAudit: {
    templateDiversity: number;
    maxConsecutiveSameTemplate: number;
    hasCoverSlide: boolean;
    notesCoverage: number;
    slidesAudited: number;
  };
  rubric?: {
    total: number;
    hardFailures: string[];
    dimensions: Record<string, number>;
  };
  slideCritiques: Array<{ slideId: string; title: string; templateId: string; critique: CritiqueData }>;
  deckFindings: Array<AuditIssue & { slideIds?: string[] }>;
};

export function deckUrl(id: string) { return `/deck/${id}`; }
export function svgUrl(deck: string, slide: string) { return `/api/decks/${deck}/slides/${slide}/svg`; }

async function request<T>(url: string, body?: unknown): Promise<T> {
  const response = await fetch(url, body === undefined ? undefined : {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? 'The local studio could not complete the request.');
  return data;
}

export function execute(command: Command) { return request<Deck>('/api/commands', command); }
export function purgeDeck(deckId: string, expectedRevision: number) {
  return request<{ id: string; purged: true }>(`/api/decks/${deckId}/purge`, { expectedRevision });
}
export async function importLocalImage(file: File): Promise<AssetDescriptor> {
  const response = await fetch('/api/assets/import', {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream' },
    body: file,
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? 'The local image could not be imported.');
  return result;
}
export function listDecks(trash = false) { return request<DeckSummary[]>(trash ? '/api/decks?trash=1' : '/api/decks'); }
export function listTemplates() { return request<TemplateListing[]>('/api/templates'); }
export function listThemes() { return request<ThemeListing[]>('/api/themes'); }
export function searchIcons(query = '', limit = 20, locale?: LocaleTag) {
  const params = new URLSearchParams();
  if (query) params.set('q', query);
  params.set('limit', String(limit));
  if (locale) params.set('locale', locale);
  return request<IconListing[]>(`/api/icons?${params.toString()}`);
}
export function previewCommands(input: {
  deckId: string;
  expectedRevision: number;
  requestId: string;
  commands: SlideCommand[];
  renderSlideId?: string;
  locale?: LocaleTag;
}) {
  return request<PreviewResult>('/api/preview', { ...input, ...(input.renderSlideId ? { scope: 'slide' } : {}) });
}
export function getDeck(id: string) { return request<Deck>(`/api/decks/${id}`); }
export function getHistory(id: string) { return request<HistoryState>(`/api/decks/${id}/history`); }
export function getTranslation(deck: string, slide: string) {
  return request<TranslationStatus>(`/api/decks/${deck}/slides/${slide}/translation`);
}
export function getDeckPreflight(deck: string, locale?: LocaleTag) {
  const qs = locale ? `?locale=${locale}` : '';
  return request<PreflightData>(`/api/decks/${deck}/preflight${qs}`);
}
export function getSlideCritique(deck: string, slide: string, locale?: LocaleTag) {
  const qs = locale ? `?locale=${locale}` : '';
  return request<CritiqueData>(`/api/decks/${deck}/slides/${slide}/critique${qs}`);
}
export function choreographSlide(
  deckId: string,
  slideId: string,
  options: { style?: 'cinema' | 'subtle' | 'energetic'; trigger?: 'onEnter' | 'onClick' } = {},
) {
  return request<MotionTimeline>(`/api/decks/${deckId}/slides/${slideId}/choreograph`, options);
}
export function getPresentation(id: string) { return request<string[]>(`/api/present/${id}`); }
export type BriefPlanReview = {
  request: GenerationRequest;
  unknowns: string[];
  verifiedFacts: string[];
  storyArc: string;
  presentationMode: 'live_talk' | 'self_reading';
};

export function reviewBrief(brief: RawBriefRequest) {
  return request<BriefPlanReview>('/api/generate/plan', brief);
}
export function generateOutline(outline: GenerationRequest) { return request<GenerationResult>('/api/generate', outline); }
export function repairSlide(payload: {
  deckId: string;
  expectedRevision: number;
  slideId: string;
  requestId: string;
  dryRun?: boolean;
  scope?: 'auto' | 'layout' | 'template';
}) {
  return request<{
    status: 'repaired' | 'unchanged' | 'quality-failed';
    deck?: Deck;
    attempts: string[];
    issue?: string;
    applied?: boolean;
    diff?: {
      before: { template: string; layout: string; score: number };
      after: { template: string; layout: string; score: number };
      preservedLocks: number;
    };
  }>('/api/repair', payload);
}
export function requestExport(options: ExportRequest) {
  return request<Omit<LocalExport, 'bytes'> & { base64: string }>('/api/export', options);
}

export function startSession(input: { deckId: string; expectedRevision: number; slideId?: string; locale?: LocaleTag }) {
  return request<PresenterSnapshot>('/api/presentation-sessions', input);
}
export function presenterSession(id: string) { return request<PresenterSnapshot>(`/api/presentation-sessions/${id}`); }
export function sendPresenterAction(id: string, action: PresentationAction) {
  return request<PresenterSnapshot>(`/api/presentation-sessions/${id}/action`, action);
}
export function closePresenter(id: string) {
  return request<{ closed: true }>(`/api/presentation-sessions/${id}/end`, {});
}
export function audienceSession(token: string) { return request<AudienceSnapshot>(`/api/audience/${token}/state`); }
