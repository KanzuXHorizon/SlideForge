import type { AudienceSnapshot, Command, Deck, DeckSummary, HistoryState, PresentationAction, PresenterSnapshot, TemplateListing } from '@slideforge/contracts';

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
export function listDecks() { return request<DeckSummary[]>('/api/decks'); }
export function listTemplates() { return request<TemplateListing[]>('/api/templates'); }
export function getDeck(id: string) { return request<Deck>(`/api/decks/${id}`); }
export function getHistory(id: string) { return request<HistoryState>(`/api/decks/${id}/history`); }
export function getPresentation(id: string) { return request<string[]>(`/api/present/${id}`); }

export function startSession(input: { deckId: string; expectedRevision: number; slideId?: string }) {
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
