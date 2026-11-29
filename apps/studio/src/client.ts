import type { Command, Deck, DeckSummary, HistoryState } from '@slideforge/contracts';

export function deckUrl(id: string) { return `/deck/${id}`; }
export function svgUrl(deck: string, slide: string) { return `/api/decks/${deck}/slides/${slide}/svg`; }

async function request<T>(url: string, body?: Command): Promise<T> {
  const response = await fetch(url, body && {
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
export function getDeck(id: string) { return request<Deck>(`/api/decks/${id}`); }
export function getHistory(id: string) { return request<HistoryState>(`/api/decks/${id}/history`); }
export function getPresentation(id: string) { return request<string[]>(`/api/present/${id}`); }
