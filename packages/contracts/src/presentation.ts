import { z } from 'zod';

export const presentationGenreSchema = z.enum([
  'executive-finance',
  'scientific-academic',
  'editorial-story',
  'technical-architecture',
  'keynote-launch',
  'classroom-workshop',
]);
export const colorStrategySchema = z.enum([
  'tonal-ramp',
  'semantic-split',
  'monochrome-accent',
  'editorial-warm',
]);
export const densityModeSchema = z.enum(['airy', 'balanced', 'analytical']);
export const artDirectionSchema = z.strictObject({
  genre: presentationGenreSchema,
  colorStrategy: colorStrategySchema,
  density: densityModeSchema,
  accentBudget: z.union([z.literal(1), z.literal(2)]).default(1),
});
export type PresentationGenre = z.infer<typeof presentationGenreSchema>;
export type ColorStrategy = z.infer<typeof colorStrategySchema>;
export type DensityMode = z.infer<typeof densityModeSchema>;
export type ArtDirection = z.infer<typeof artDirectionSchema>;

export const presentationRequestSchema = z.strictObject({
  deckId: z.uuid(),
  expectedRevision: z.number().int().positive(),
  slideId: z.uuid().optional(),
  locale: z.enum(['en-US', 'vi-VN']).optional(),
});

const expectedSeq = z.number().int().positive();
export const presentationActionSchema = z.discriminatedUnion('action', [
  z.strictObject({ action: z.enum(['next', 'previous', 'pause', 'resume', 'resetTimer']), expectedSeq }),
  z.strictObject({ action: z.literal('jump'), expectedSeq, slideId: z.uuid() }),
  z.strictObject({ action: z.literal('screen'), expectedSeq, screen: z.enum(['slide', 'black', 'white']) }),
]);

export type PresentationAction = z.infer<typeof presentationActionSchema>;
export type Screen = 'slide' | 'black' | 'white';
export type AudienceSnapshot = {
  seq: number;
  frameSeq: number;
  slideId: string;
  stage: number;
  stageCount: number;
  index: number;
  count: number;
  screen: Screen;
};
export type PresenterSnapshot = AudienceSnapshot & {
  sessionId: string;
  audienceToken: string;
  timerMs: number;
  paused: boolean;
  notes: string;
  revision: number;
  slides: Array<{ id: string; title: string }>;
};
