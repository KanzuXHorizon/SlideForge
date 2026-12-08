import { createHash, timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { NodeStreamableHTTPServerTransport } from '@modelcontextprotocol/node';
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';
import type { Studio } from '@slideforge/service';
import { createMcpServer } from './server.js';

export async function connectStdio(studio: Studio, exportDirectory?: string) {
  const server = createMcpServer(studio, exportDirectory);
  await server.connect(new StdioServerTransport());
  return server;
}

async function json(request: IncomingMessage): Promise<unknown> {
  const maxBytes = 256 * 1024;
  if (Number(request.headers['content-length']) > maxBytes) throw new Error('Body too large.');
  let size = 0;
  const parts: Buffer[] = [];
  for await (const part of request.iterator({ destroyOnReturn: false })) {
    if (!Buffer.isBuffer(part)) throw new Error('Invalid body.');
    size += part.length;
    if (size > maxBytes) {
      request.resume();
      throw new Error('Body too large.');
    }
    parts.push(part);
  }
  return JSON.parse(Buffer.concat(parts).toString('utf8'));
}

function refuse(response: ServerResponse, status: number, message: string) {
  response.writeHead(status, { 'Content-Type': 'application/json' });
  response.end(JSON.stringify({ error: message }));
}

export function loopbackMcp(studio: Studio, secret: string) {
  if (secret.length < 24 || secret.length > 256 || !/^[!-~]+$/u.test(secret)) {
    throw new Error('Set a strong local MCP bearer token.');
  }
  const digest = (text: string) => createHash('sha256').update(text).digest();
  const expected = digest('Bearer ' + secret);
  const http = createServer({ headersTimeout: 8_000, requestTimeout: 12_000 }, (request, response) => {
    void dispatch(request, response).catch(() => {
      if (!response.headersSent) refuse(response, 500, 'Protocol operation failed.');
      else if (!response.writableEnded) response.end();
    });
  });

  async function dispatch(request: IncomingMessage, response: ServerResponse) {
    const address = http.address();
    const authority = address && typeof address !== 'string' ? `127.0.0.1:${address.port}` : '';
    const origin = request.headers.origin;
    response.setHeader('Cache-Control', 'no-store');
    if (request.headers.host !== authority || (origin && origin !== 'http://' + authority)) {
      return refuse(response, 403, 'Origin or host denied.');
    }
    if (!timingSafeEqual(expected, digest(request.headers.authorization ?? ''))) {
      return refuse(response, 401, 'Valid local bearer token required.');
    }
    if (request.url !== '/mcp') return refuse(response, 404, 'Endpoint not found.');
    if (request.method !== 'POST') {
      response.setHeader('Allow', 'POST');
      return refuse(response, 405, 'This stateless endpoint uses POST.');
    }
    let body: unknown;
    try {
      body = await json(request);
    } catch {
      return refuse(response, 400, 'Invalid or oversized JSON body.');
    }
    const server = createMcpServer(studio, undefined, { allowLocalOutputPaths: false });
    const transport = new NodeStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    try {
      await server.connect(transport);
      await transport.handleRequest(request, response, body);
    } finally {
      await server.close();
    }
  }

  return http;
}
