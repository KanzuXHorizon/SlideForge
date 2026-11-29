import { z } from 'zod';

const entityId = z.uuid();
const requestId = z.string().regex(/^[A-Za-z0-9_-]{1,80}$/);
// eslint-disable-next-line no-control-regex -- XML 1.0 permits tab, LF and CR in text.
const displayText = z.string().regex(/^[\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]*$/u, 'Contains an unsupported control character.');
const deckTitle = displayText.trim().min(1).max(100);
const slideTitle = displayText.max(100);
const slideBody = displayText.max(320);
const rows = z.array(z.strictObject({
  label: displayText.trim().min(1).max(24).regex(/^[^\t\r\n]+$/u, 'Use a single-line category.'),
  value: z.number().min(-1e9).max(1e9),
})).max(6);

const slideSchema = z.strictObject({
  id: entityId,
  title: slideTitle,
  body: slideBody,
  rows,
});

export const deckSchema = z.strictObject({
  version: z.literal(1),
  id: entityId,
  revision: z.number().int().positive(),
  title: deckTitle,
  slides: z.array(slideSchema).min(1).max(200),
}).refine(({ slides }) => new Set(slides.map(({ id }) => id)).size === slides.length, 'Slide identities must be unique.');

const sha256 = z.string().regex(/^[a-f0-9]{64}$/);
export const nativeManifestSchema = z.strictObject({
  format: z.literal('slideforge'), version: z.literal(1), deckSha256: sha256, provenanceSha256: sha256,
});
export const nativeProvenanceSchema = z.strictObject({ version: z.literal(1), generator: z.literal('SlideForge') });
export type NativeManifest = z.infer<typeof nativeManifestSchema>;

const slideCommand = z.discriminatedUnion('operation', [
  z.strictObject({ operation: z.literal('updateText'), slideId: entityId, title: slideTitle, body: slideBody }),
  z.strictObject({ operation: z.literal('updateDataset'), slideId: entityId, rows }),
]);

const revisionGuard = { deckId: entityId, expectedRevision: z.number().int().positive(), requestId };
const historyCommand = z.strictObject({ operation: z.enum(['undo', 'redo']) });

export const commandSchema = z.discriminatedUnion('operation', [
  z.strictObject({ operation: z.literal('createDeck'), title: deckTitle, requestId }),
  z.strictObject({ operation: z.literal('restoreRevision'), ...revisionGuard, revision: z.number().int().positive() }),
  z.strictObject({
    operation: z.literal('batch_commands'),
    ...revisionGuard,
    commands: z.union([z.tuple([historyCommand]), z.array(slideCommand).min(1).max(40)]),
  }),
]);

export type Deck = z.infer<typeof deckSchema>;
export type Slide = Deck['slides'][number];
export type Command = z.infer<typeof commandSchema>;
export type SlideCommand = z.infer<typeof slideCommand>;
export type DeckSummary = Pick<Deck, 'id' | 'title' | 'revision'>;
export type HistoryState = { revision: number; canUndo: boolean; canRedo: boolean };

export class StudioError extends Error {
  constructor(readonly code: 'invalid' | 'missing' | 'conflict', message: string) {
    super(message);
  }
}
