import { McpServer } from '@modelcontextprotocol/server';
import type { Studio } from '@slideforge/service';
import { createToolRegistrar } from './helpers.js';
import { registerResourcesAndPrompts } from './resources.js';
import { registerReadTools } from './tools-read.js';
import { registerWriteTools } from './tools-write.js';

export function createMcpServer(studio: Studio, exportDirectory?: string) {
  const server = new McpServer({ name: 'slideforge', version: '0.1.0' });
  const available: string[] = [];
  const tool = createToolRegistrar(server, available);
  registerReadTools(tool, studio, available, exportDirectory !== undefined);
  registerWriteTools(tool, studio, exportDirectory);
  registerResourcesAndPrompts(server, studio);
  return server;
}
