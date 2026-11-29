import { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { StudioError } from '@slideforge/service';
import type { Studio } from '@slideforge/service';

export const readHints = { readOnlyHint: true, destructiveHint: false, openWorldHint: false } as const;
export const changeHints = { readOnlyHint: false, destructiveHint: false, openWorldHint: false, idempotentHint: true } as const;
export const destructiveHints = { readOnlyHint: false, destructiveHint: true, openWorldHint: false, idempotentHint: true } as const;

export const deckInput = z.strictObject({ deckId: z.uuid(), revision: z.number().int().positive().optional() });
export const slideInput = deckInput.extend({ slideId: z.uuid() });
export const reqId = z.string().regex(/^[A-Za-z0-9_-]{1,80}$/);
export const revisionWrite = { deckId: z.uuid(), expectedRevision: z.number().int().positive(), requestId: reqId };

export type ToolResult = {
  [field: string]: unknown;
  content: Array<{ type: 'text'; text: string }>;
  structuredContent: Record<string, unknown>;
  isError?: boolean;
};

export function ok(summary: string, data: Record<string, unknown>): ToolResult {
  return { content: [{ type: 'text', text: summary }], structuredContent: data };
}

export type ToolAnnotations = {
  readOnlyHint: boolean;
  destructiveHint: boolean;
  openWorldHint: boolean;
  idempotentHint?: boolean;
};

export function createToolRegistrar(server: McpServer, available: string[]) {
  return function tool<S extends z.ZodObject>(
    name: string,
    description: string,
    inputSchema: S,
    annotations: ToolAnnotations,
    run: (input: z.output<S>) => ToolResult | Promise<ToolResult>,
  ) {
    available.push(name);
    const protocolSchema: z.ZodObject = inputSchema;
    server.registerTool(name, { description, inputSchema: protocolSchema, annotations }, async (input) => {
      try {
        return await run(inputSchema.parse(input));
      } catch (error) {
        const known = error instanceof StudioError;
        const message = known ? error.message : 'Local operation failed.';
        return { ...ok(message, { code: known ? error.code : 'local_failure', message }), isError: true };
      }
    });
  };
}

export function getDeck(studio: Studio, { deckId, revision }: z.output<typeof deckInput>) {
  return revision === undefined ? studio.get(deckId) : studio.getRevision(deckId, revision);
}

export function getSlide(studio: Studio, input: z.output<typeof slideInput>) {
  const found = getDeck(studio, input).slides.find(({ id }) => id === input.slideId);
  if (!found) throw new StudioError('missing', 'Slide not found.');
  return found;
}
