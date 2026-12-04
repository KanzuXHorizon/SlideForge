import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { ArchiveError, localeTagSchema, maxArchiveBytes, maxImageBytes, Studio, StudioError } from '@slideforge/service';
import { analyzeBrief, briefToGenerationRequest, generateOffline, repairSlideOffline } from '@slideforge/agent';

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

async function readBody(request: IncomingMessage, limit: number) {
  if (Number(request.headers['content-length']) > limit) throw new StudioError('invalid', 'Request exceeds the allowed size.');
  const buffers: Buffer[] = [];
  let bytes = 0;
  for await (const part of request.iterator({ destroyOnReturn: false })) {
    if (!Buffer.isBuffer(part)) throw new StudioError('invalid', 'Invalid request encoding.');
    bytes += part.length;
    if (bytes > limit) { request.resume(); throw new StudioError('invalid', 'Request exceeds the allowed size.'); }
    buffers.push(part);
  }
  return Buffer.concat(buffers, bytes);
}

async function parseRequest(request: IncomingMessage): Promise<unknown> {
  if (request.headers['content-type']?.split(';')[0] !== 'application/json') {
    throw new StudioError('invalid', 'Use application/json.');
  }
  const body = await readBody(request, 48 * 1024);
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(body));
  } catch {
    throw new StudioError('invalid', 'Malformed JSON.');
  }
}

const uuid = '[0-9a-f-]{36}';
const deckPath = new RegExp(`^/api/decks/(${uuid})$`, 'i');
const purgeDeckPath = new RegExp(`^/api/decks/(${uuid})/purge$`, 'i');
const historyPath = new RegExp(`^/api/decks/(${uuid})/history$`, 'i');
const preflightPath = new RegExp(`^/api/decks/(${uuid})/preflight$`, 'i');
const slideCritiquePath = new RegExp(`^/api/decks/(${uuid})/slides/(${uuid})/critique$`, 'i');
const slideChoreographPath = new RegExp(`^/api/decks/(${uuid})/slides/(${uuid})/choreograph$`, 'i');
const slidePath = new RegExp(`^/api/decks/(${uuid})/slides/(${uuid})/svg$`, 'i');
const translationPath = new RegExp(`^/api/decks/(${uuid})/slides/(${uuid})/translation$`, 'i');
const presentationPath = new RegExp(`^/api/present/(${uuid})$`, 'i');
const sessionPath = new RegExp(`^/api/presentation-sessions/(${uuid})(?:/(end|action))?$`, 'i');
const sessionPreviewPath = new RegExp(`^/api/presentation-sessions/(${uuid})/slides/(${uuid})/svg$`, 'i');
const audienceBrowserPath = /^\/audience\/([a-f0-9]{48})$/u;
const audiencePath = /^\/api\/audience\/([a-f0-9]{48})\/(state|svg)$/u;
const browserPath = new RegExp(`^/(?:deck|present|rehearse)/${uuid}$`, 'i');

function svg(response: ServerResponse, document: string) {
  response.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'none'; style-src 'unsafe-inline'; font-src data:; img-src data:; frame-ancestors 'none'");
  return respond(response, 200, 'image/svg+xml; charset=utf-8', document);
}

async function route(request: IncomingMessage, response: ServerResponse) {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  response.setHeader('Referrer-Policy', 'no-referrer');
  response.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; img-src 'self' data:; font-src data:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'");
  if (request.headers.host !== host || (request.headers.origin && request.headers.origin !== origin)) {
    return json(response, 403, { error: 'Origin denied.' });
  }

  const path = request.url?.split('?')[0] ?? '';
  const method = request.method;
  if (method === 'GET' && path === '/favicon.ico') {
    response.writeHead(204);
    return response.end();
  }
  if (method === 'GET' && audienceBrowserPath.test(path)) return respond(response, 200, 'text/html; charset=utf-8', shell);
  const [, audienceToken, audienceResource] = audiencePath.exec(path) ?? [];
  if (method === 'GET' && audienceToken) {
    if (audienceResource === 'svg') return svg(response, studio.presentationSvg(audienceToken, new URLSearchParams(request.url?.split('?')[1]).get('play') === '1'));
    return json(response, 200, studio.presentations.audience(audienceToken));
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
  const purgeDeckId = purgeDeckPath.exec(path)?.[1];
  if (method === 'POST' && purgeDeckId) {
    if (request.headers.origin !== origin) return json(response, 403, { error: 'Origin required.' });
    const body = await parseRequest(request);
    const expectedRevision = body && typeof body === 'object' && !Array.isArray(body)
      ? (body as Record<string, unknown>).expectedRevision
      : undefined;
    if (typeof expectedRevision !== 'number' || !Number.isInteger(expectedRevision) || expectedRevision <= 0) {
      throw new StudioError('invalid', 'Expected a valid presentation revision.');
    }
    return json(response, 200, studio.purgeDeck(purgeDeckId, expectedRevision));
  }
  if (method === 'POST' && path === '/api/assets/import') {
    if (request.headers.origin !== origin) return json(response, 403, { error: 'Origin required.' });
    if (request.headers['content-type'] !== 'application/octet-stream') return json(response, 400, { error: 'Use a binary image file.' });
    return json(response, 200, studio.importLocalAsset(await readBody(request, maxImageBytes)));
  }
  if (method === 'POST' && path === '/api/preview') {
    if (request.headers.origin !== origin) return json(response, 403, { error: 'Origin required.' });
    const raw = await parseRequest(request);
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new StudioError('invalid', 'Provide a JSON preview payload.');
    }
    const { renderSlideId, locale: rawLocale, scope, ...batch } = raw as Record<string, unknown>;
    const slideIdParam = typeof renderSlideId === 'string' ? renderSlideId : undefined;
    const locale = typeof rawLocale === 'string' ? localeTagSchema.safeParse(rawLocale) : undefined;
    if (locale && !locale.success) throw new StudioError('invalid', 'Unsupported content language.');
    if (scope !== undefined && scope !== 'slide' && scope !== 'deck') throw new StudioError('invalid', 'Unsupported preview scope.');
    return json(response, 200, studio.previewCommands(
      { operation: 'batch_commands', ...batch },
      { renderSlideId: slideIdParam, locale: locale?.data, scope },
    ));
  }
  if (method === 'POST' && path === '/api/generate/plan') {
    const plan = analyzeBrief(await parseRequest(request));
    return json(response, 200, {
      request: briefToGenerationRequest(plan),
      unknowns: plan.unknowns,
      verifiedFacts: plan.verifiedFacts,
      storyArc: plan.chosenArc.name,
      presentationMode: plan.presentationMode,
    });
  }
  if (method === 'POST' && path === '/api/generate') {
    if (request.headers.origin !== origin) return json(response, 403, { error: 'Origin required.' });
    return json(response, 200, generateOffline(studio, await parseRequest(request)));
  }
  if (method === 'POST' && path === '/api/repair') {
    if (request.headers.origin !== origin) return json(response, 403, { error: 'Origin required.' });
    return json(response, 200, repairSlideOffline(studio, await parseRequest(request)));
  }
  const [, choreographDeckId, choreographSlideId] = slideChoreographPath.exec(path) ?? [];
  if (method === 'POST' && choreographDeckId && choreographSlideId) {
    if (request.headers.origin !== origin) return json(response, 403, { error: 'Origin required.' });
    const raw = await parseRequest(request);
    if (raw !== null && (typeof raw !== 'object' || Array.isArray(raw))) {
      throw new StudioError('invalid', 'Provide a JSON choreography payload.');
    }
    const payload = (raw ?? {}) as Record<string, unknown>;
    const style = payload.style;
    if (style !== undefined && style !== 'cinema' && style !== 'subtle' && style !== 'energetic') {
      throw new StudioError('invalid', 'Unsupported choreography style.');
    }
    const trigger = payload.trigger;
    if (trigger !== undefined && trigger !== 'onEnter' && trigger !== 'onClick') {
      throw new StudioError('invalid', 'Unsupported choreography trigger.');
    }
    return json(response, 200, studio.choreographSlide(choreographDeckId, choreographSlideId, { style, trigger }));
  }
  if (method === 'POST' && path === '/api/export') {
    if (request.headers.origin !== origin) return json(response, 403, { error: 'Origin required.' });
    const output = await studio.exportDeck(await parseRequest(request));
    return json(response, 200, {
      extension: output.extension, mimeType: output.mimeType, fidelity: output.fidelity,
      base64: Buffer.from(output.bytes).toString('base64'),
    });
  }
  const importKind = /^\/api\/import\/(native|raw|pptx)$/u.exec(path)?.[1];
  if (method === 'POST' && importKind) {
    if (request.headers.origin !== origin) return json(response, 403, { error: 'Origin required.' });
    if (request.headers['content-type'] !== 'application/octet-stream') return json(response, 400, { error: 'Use a binary presentation file.' });
    const bytes = await readBody(request, maxArchiveBytes);
    if (importKind === 'native') return json(response, 200, { deck: await studio.importNative(bytes), report: null });
    if (importKind === 'pptx') return json(response, 200, await studio.importPptx(bytes));
    const modeParam = new URLSearchParams(request.url?.split('?')[1]).get('mode');
    if (modeParam !== null && modeParam !== 'preserve-design' && modeParam !== 'smart-redesign' && modeParam !== 'visual-reference') {
      throw new StudioError('invalid', 'Unsupported RAW import workflow mode.');
    }
    return json(response, 200, await studio.importRaw(bytes, { mode: modeParam ?? 'preserve-design' }));
  }
  const [, sessionId, sessionCommand] = sessionPath.exec(path) ?? [];
  if (method === 'POST' && (path === '/api/presentation-sessions' || sessionId)) {
    if (request.headers.origin !== origin) return json(response, 403, { error: 'Origin required.' });
    if (!sessionId) return json(response, 200, studio.startPresentation(await parseRequest(request)));
    if (sessionCommand === 'action') return json(response, 200, studio.presentations.dispatch(sessionId, await parseRequest(request)));
    if (sessionCommand === 'end') {
      studio.presentations.end(sessionId);
      return json(response, 200, { closed: true });
    }
  }
  if (method === 'GET') {
    if (path === '/api/decks') {
      const trash = new URLSearchParams(request.url?.split('?')[1]).get('trash') === '1';
      return json(response, 200, studio.list(trash ? { trashedOnly: true } : undefined));
    }
    if (path === '/api/templates') return json(response, 200, studio.listTemplates());
    if (path === '/api/themes') return json(response, 200, studio.listThemes());
    if (path === '/api/icons') {
      const params = new URLSearchParams(request.url?.split('?')[1]);
      const query = params.get('q') ?? '';
      const rawLimit = Number(params.get('limit') ?? '20');
      const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(50, Math.round(rawLimit))) : 20;
      const langParam = params.get('locale');
      const locale = langParam === null ? undefined : localeTagSchema.safeParse(langParam);
      if (locale && !locale.success) throw new StudioError('invalid', 'Unsupported content language.');
      return json(response, 200, studio.searchIcons(query, limit, locale?.data));
    }
    if (sessionId && !sessionCommand) return json(response, 200, studio.presentations.presenter(sessionId));
    const [, previewSession, previewSlide] = sessionPreviewPath.exec(path) ?? [];
    if (previewSession && previewSlide) return svg(response, studio.presenterPreview(previewSession, previewSlide));
    const preflightDeckId = preflightPath.exec(path)?.[1];
    if (preflightDeckId) {
      const params = new URLSearchParams(request.url?.split('?')[1]);
      const langParam = params.get('locale');
      const locale = langParam === null ? undefined : localeTagSchema.safeParse(langParam);
      if (locale && !locale.success) throw new StudioError('invalid', 'Unsupported content language.');
      return json(response, 200, studio.preflightDeck(preflightDeckId, undefined, locale?.data));
    }
    const [, critiqueDeckId, critiqueSlideId] = slideCritiquePath.exec(path) ?? [];
    if (critiqueDeckId && critiqueSlideId) {
      const params = new URLSearchParams(request.url?.split('?')[1]);
      const langParam = params.get('locale');
      const locale = langParam === null ? undefined : localeTagSchema.safeParse(langParam);
      if (locale && !locale.success) throw new StudioError('invalid', 'Unsupported content language.');
      return json(response, 200, studio.critiqueSlide(critiqueDeckId, critiqueSlideId, locale?.data));
    }
    const deck = deckPath.exec(path)?.[1];
    if (deck) return json(response, 200, studio.get(deck));
    const history = historyPath.exec(path)?.[1];
    if (history) return json(response, 200, studio.history(history));
    const presentation = presentationPath.exec(path)?.[1];
    if (presentation) {
      const { slides } = studio.get(presentation);
      return json(response, 200, slides.filter(({ hidden, trashed }) => !hidden && !trashed).map(({ id }) => id));
    }
    const [, deckId, slideId] = slidePath.exec(path) ?? [];
    const [, translationDeck, translationSlide] = translationPath.exec(path) ?? [];
    if (translationDeck && translationSlide) return json(response, 200, studio.translation(translationDeck, translationSlide));
    if (deckId && slideId) {
      const params = new URLSearchParams(request.url?.split('?')[1]);
      const t = params.get('t');
      if (t !== null && (!/^\d{1,6}$/u.test(t) || Number(t) > 120_000)) {
        throw new StudioError('invalid', 'Frame time must be an integer from 0 to 120000 ms.');
      }
      const frame = t === null ? undefined : { timeMs: Number(t), reduced: params.get('reduced') === '1' };
      const language = params.get('locale');
      const locale = language === null ? undefined : localeTagSchema.safeParse(language);
      if (locale && !locale.success) throw new StudioError('invalid', 'Unsupported content language.');
      return svg(response, studio.slideSvg(deckId, slideId, frame, locale?.data));
    }
  }
  return json(response, 404, { error: 'Page not found.' });
}

const server = createServer({ requestTimeout: 15_000, headersTimeout: 10_000 }, (request, response) => {
  route(request, response).catch((error: unknown) => {
    if (error instanceof ArchiveError) {
      json(response, 400, { error: error.message, code: error.code });
    } else if (error instanceof StudioError) {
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
