import { z } from 'zod';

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
