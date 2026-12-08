import { closeSync, fstatSync, lstatSync, openSync, readFileSync } from 'node:fs';
import { extname, isAbsolute, resolve } from 'node:path';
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
  content: Array<
    | { type: 'text'; text: string }
    | { type: 'image'; data: string; mimeType: string }
    | { type: 'resource_link'; uri: string; name: string; mimeType: string; size?: number }
  >;
  structuredContent: Record<string, unknown>;
  isError?: boolean;
};

const maxToolTextChars = 60_000;

function serializeToolText(summary: string, data: Record<string, unknown>): string {
  const json = JSON.stringify(data);
  if (json.length <= maxToolTextChars) return `${summary}\n${json}`;
  return `${summary}\n${json.slice(0, maxToolTextChars)}… [truncated ${json.length - maxToolTextChars} chars; full payload in structuredContent]`;
}

export function ok(
  summary: string,
  data: Record<string, unknown>,
  textData: Record<string, unknown> = data,
): ToolResult {
  return { content: [{ type: 'text', text: serializeToolText(summary, textData) }], structuredContent: data };
}

export type ToolAnnotations = {
  readOnlyHint: boolean;
  destructiveHint: boolean;
  openWorldHint: boolean;
  idempotentHint?: boolean;
};

function recoveryHintForCode(code: string): string {
  switch (code) {
    case 'conflict':
      return 'Fetch the latest deck revision via get_deck (or pass a fresh requestId if the requestId collided) and retry.';
    case 'missing':
      return 'Verify deckId, slideId, or asset references with list_decks, get_deck, or list_assets before retrying.';
    case 'invalid':
      return 'Adjust the payload to satisfy template, layout, or schema constraints; inspect get_template or get_context if needed.';
    case 'locked':
      return 'Preserve lockedElements or unlock the target element explicitly before editing.';
    case 'forbidden':
    case 'unsupported':
      return 'Check server permissions, export directory configuration, or capability availability via list_capabilities.';
    default:
      return 'Inspect tool inputs and deck state via get_deck or get_context before retrying.';
  }
}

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
        if (error instanceof z.ZodError) {
          const issues = error.issues.slice(0, 8).map((issue) => ({
            path: issue.path.join('.') || '(root)',
            message: issue.message,
          }));
          const summary = `Invalid arguments for ${name}: ${issues.map((i) => `${i.path}: ${i.message}`).join('; ')}`;
          return {
            ...ok(summary, {
              code: 'invalid_input',
              message: summary,
              issues,
              recoveryHint: 'Fix the listed parameter(s) to match the tool schema and retry.',
            }),
            isError: true,
          };
        }
        const known = error instanceof StudioError;
        const code = known ? error.code : 'local_failure';
        const message = known ? error.message : 'Local operation failed.';
        return {
          ...ok(message, {
            code,
            message,
            recoveryHint: recoveryHintForCode(code),
          }),
          isError: true,
        };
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

export function readLocalImportFile(
  filePath: string,
  maxBytes: number,
  allowedExtensions: readonly string[],
): Buffer {
  if (filePath.includes('\0') || !isAbsolute(filePath) || filePath.startsWith('\\\\') || filePath.startsWith('//')) {
    throw new StudioError('invalid', 'filePath must be an absolute local file path.');
  }
  const ext = extname(filePath).toLowerCase();
  if (!allowedExtensions.includes(ext)) {
    throw new StudioError('invalid', `Unsupported file extension. Expected one of: ${allowedExtensions.join(', ')}.`);
  }
  let fd: number;
  try {
    fd = openSync(filePath, 'r');
  } catch (error) {
    const code = (error as NodeJS.ErrnoException)?.code;
    if (code === 'ENOENT' || code === 'ENOTDIR') throw new StudioError('missing', 'File not found.');
    if (code === 'EACCES' || code === 'EPERM') throw new StudioError('invalid', 'File cannot be read.');
    throw error;
  }
  try {
    const stats = fstatSync(fd);
    if (!stats.isFile()) {
      throw new StudioError('invalid', 'filePath must point to a regular file.');
    }
    if (stats.size <= 0) {
      throw new StudioError('invalid', 'File is empty.');
    }
    if (stats.size > maxBytes) {
      throw new StudioError('invalid', `File exceeds maximum size of ${maxBytes} bytes.`);
    }
    return readFileSync(fd);
  } finally {
    closeSync(fd);
  }
}

export function validateLocalOutputPath(
  outputPath: string,
  allowedExtensions: readonly string[],
): string {
  if (outputPath.includes('\0') || !isAbsolute(outputPath) || outputPath.startsWith('\\\\') || outputPath.startsWith('//')) {
    throw new StudioError('invalid', 'outputPath must be an absolute local file path.');
  }
  if (/(?:^|[\\/])\.\.(?:[\\/]|$)/u.test(outputPath)) {
    throw new StudioError('invalid', 'outputPath must not contain parent directory traversal segments.');
  }
  const resolved = resolve(outputPath);
  const ext = extname(resolved).toLowerCase();
  if (!allowedExtensions.includes(ext)) {
    throw new StudioError('invalid', `Unsupported outputPath extension. Expected one of: ${allowedExtensions.join(', ')}.`);
  }
  try {
    const stats = lstatSync(resolved);
    if (stats.isDirectory() || stats.isSymbolicLink()) {
      throw new StudioError('invalid', 'outputPath must point to a regular file path, not a directory or symbolic link.');
    }
  } catch (error) {
    const code = (error as NodeJS.ErrnoException)?.code;
    if (code && code !== 'ENOENT' && !(error instanceof StudioError)) {
      throw new StudioError('invalid', 'outputPath cannot be accessed.');
    }
    if (error instanceof StudioError) throw error;
  }
  return resolved;
}
