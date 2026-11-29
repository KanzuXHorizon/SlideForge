import { z } from 'zod';

export const exportRequestSchema = z.strictObject({
  deckId: z.uuid(),
  expectedRevision: z.number().int().positive(),
  format: z.enum(['svg', 'png', 'pdf', 'html', 'pptx']),
  locale: z.enum(['en-US', 'vi-VN']).optional(),
  slideIds: z.array(z.uuid()).min(1).max(200).optional(),
  includeHidden: z.boolean().default(false),
  includeNotes: z.boolean().default(false),
});

export type ExportRequest = z.infer<typeof exportRequestSchema>;
export type ExportFidelity = {
  format: ExportRequest['format'] | 'slideforge';
  revision: number;
  locale: 'en-US' | 'vi-VN';
  slides: Array<{ id: string; frames: number }>;
  notesIncluded: boolean;
  diagnostics: string[];
};
export type LocalExport = { bytes: Uint8Array; mimeType: string; extension: string; fidelity: ExportFidelity };
