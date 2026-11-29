import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { Studio, StudioError } from '@slideforge/service';

const dbPath = process.env.SLIDEFORGE_DB ?? join(
  process.env.LOCALAPPDATA ?? process.env.XDG_DATA_HOME ?? join(homedir(), '.local', 'share'),
  'SlideForge', 'studio.sqlite',
);
mkdirSync(dirname(dbPath), { recursive: true });
const assets = new URL('../../studio/dist/', import.meta.url);
const shell = readFileSync(new URL('index.html', assets));
const studio = new Studio(dbPath);
const cookieName = 'slideforge_session';
const session = randomBytes(32).toString('hex');
const digest = (value: string) => createHash('sha256').update(value).digest();
const sessionDigest = digest(session);
let host = '';
let origin = '';

function respond(response: ServerResponse, status: number, type: string, body: string | Buffer) {
  response.writeHead(status, { 'Content-Type': type });
  response.end(body);
}

function json(response: ServerResponse, status: number, data: unknown) {
  respond(response, status, 'application/json; charset=utf-8', JSON.stringify(data));
}

async function parseRequest(request: IncomingMessage): Promise<unknown> {
  if (request.headers['content-type']?.split(';')[0] !== 'application/json') {
    throw new StudioError('invalid', 'Use application/json.');
  }
  const limit = 48 * 1024;
  if (Number(request.headers['content-length']) > limit) throw new StudioError('invalid', 'Command exceeds 48 KiB.');
  const buffers: Buffer[] = [];
  let bytes = 0;
  for await (const part of request.iterator({ destroyOnReturn: false })) {
    if (!Buffer.isBuffer(part)) throw new StudioError('invalid', 'Invalid request encoding.');
    bytes += part.length;
    if (bytes > limit) { request.resume(); throw new StudioError('invalid', 'Command exceeds 48 KiB.'); }
    buffers.push(part);
  }
  try {
    return JSON.parse(Buffer.concat(buffers).toString('utf8'));
  } catch {
    throw new StudioError('invalid', 'Malformed JSON.');
  }
}

const uuid = '[0-9a-f-]{36}';
const deckPath = new RegExp(`^/api/decks/(${uuid})$`, 'i');
const historyPath = new RegExp(`^/api/decks/(${uuid})/history$`, 'i');
const slidePath = new RegExp(`^/api/decks/(${uuid})/slides/(${uuid})/svg$`, 'i');
const presentationPath = new RegExp(`^/api/present/(${uuid})$`, 'i');
const browserPath = new RegExp(`^/(?:deck|present)/${uuid}$`, 'i');

async function route(request: IncomingMessage, response: ServerResponse) {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  response.setHeader('Referrer-Policy', 'no-referrer');
  response.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; font-src data:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'");
  if (request.headers.host !== host || (request.headers.origin && request.headers.origin !== origin)) {
    return json(response, 403, { error: 'Origin denied.' });
  }

  const path = request.url?.split('?')[0] ?? '';
  const method = request.method;
  if (method === 'GET' && path === '/favicon.ico') {
    response.writeHead(204);
    return response.end();
  }
  if (method === 'GET' && (path === '/' || browserPath.test(path))) {
    response.setHeader('Set-Cookie', `${cookieName}=${session}; Path=/; HttpOnly; SameSite=Strict`);
    return respond(response, 200, 'text/html; charset=utf-8', shell);
  }
  if (method === 'GET' && /^\/assets\/[\w.-]+\.(js|css)$/.test(path)) {
    const type = path.endsWith('.js') ? 'text/javascript' : 'text/css';
    try {
      return respond(response, 200, type, readFileSync(new URL(path.slice(1), assets)));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      return json(response, 404, { error: 'Asset not found.' });
    }
  }

  const token = request.headers.cookie?.match(/(?:^|;\s*)slideforge_session=([a-f0-9]{64})(?:;|$)/)?.[1];
  if (!token || !timingSafeEqual(digest(token), sessionDigest)) {
    return json(response, 403, { error: 'Open the local studio to start a session.' });
  }
  if (method === 'POST' && path === '/api/commands') {
    if (request.headers.origin !== origin) return json(response, 403, { error: 'Origin required.' });
    return json(response, 200, studio.execute(await parseRequest(request)));
  }
  if (method === 'GET') {
    if (path === '/api/decks') return json(response, 200, studio.list());
    const deck = deckPath.exec(path)?.[1];
    if (deck) return json(response, 200, studio.get(deck));
    const history = historyPath.exec(path)?.[1];
    if (history) return json(response, 200, studio.history(history));
    const presentation = presentationPath.exec(path)?.[1];
    if (presentation) {
      const { slides } = studio.get(presentation);
      return json(response, 200, slides.map(({ id }) => id));
    }
    const [, deckId, slideId] = slidePath.exec(path) ?? [];
    if (deckId && slideId) {
      response.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; font-src data:; img-src data:; frame-ancestors 'none'");
      const params = new URLSearchParams(request.url?.split('?')[1]);
      const t = params.get('t');
      if (t !== null && (!/^\d{1,6}$/u.test(t) || Number(t) > 120_000)) {
        throw new StudioError('invalid', 'Frame time must be an integer from 0 to 120000 ms.');
      }
      const frame = t === null ? undefined : { timeMs: Number(t), reduced: params.get('reduced') === '1' };
      return respond(response, 200, 'image/svg+xml; charset=utf-8', studio.slideSvg(deckId, slideId, frame));
    }
  }
  return json(response, 404, { error: 'Page not found.' });
}

const server = createServer({ requestTimeout: 15_000, headersTimeout: 10_000 }, (request, response) => {
  route(request, response).catch((error: unknown) => {
    if (error instanceof StudioError) {
      const status = { invalid: 400, missing: 404, conflict: 409 }[error.code];
      json(response, status, { error: error.message, code: error.code });
    } else {
      console.error('SlideForge could not serve a local request.');
      json(response, 500, { error: 'Local operation failed.' });
    }
  });
});

server.listen(Number(process.env.SLIDEFORGE_PORT ?? 4173), '127.0.0.1', () => {
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Expected a loopback TCP listener.');
  host = `127.0.0.1:${address.port}`;
  origin = `http://${host}`;
  console.log(origin);
});

process.once('SIGINT', () => server.close(() => studio.close()));
process.once('SIGTERM', () => server.close(() => studio.close()));
