import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const MAX_DOWNLOAD_BYTES = 8 * 1024 * 1024;
const DEFAULT_USER_AGENT = 'SlideForgeMediaHelper/1.0 (+https://github.com/KanzuXHorizon/SlideForge)';
const WATERMARK_BLOCKLIST = /(?:shutterstock|gettyimages|istockphoto|alamy|dreamstime|123rf|depositphotos|vecteezy|watermark|comp-image|preview-watermarked)/iu;
const ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export function detectImageMime(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return undefined;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47
      && buffer[4] === 0x0d && buffer[5] === 0x0a && buffer[6] === 0x1a && buffer[7] === 0x0a) {
    return 'image/png';
  }
  if (buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP') {
    return 'image/webp';
  }
  return undefined;
}

function extForMime(mime) {
  if (mime === 'image/png') return 'png';
  if (mime === 'image/webp') return 'webp';
  return 'jpg';
}

function slugify(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/gu, '-').replace(/^-|-$/gu, '').slice(0, 40) || 'stock-image';
}

export function isWatermarkFreeCandidate(candidate, options = {}) {
  const minWidth = options.minWidth ?? 800;
  const orientation = options.orientation ?? 'landscape';
  if (!candidate || typeof candidate.downloadUrl !== 'string') return false;
  if (!/^https:\/\//iu.test(candidate.downloadUrl)) return false;
  const haystack = `${candidate.downloadUrl} ${candidate.sourceUrl ?? ''} ${candidate.title ?? ''} ${candidate.author ?? ''}`;
  if (WATERMARK_BLOCKLIST.test(haystack)) return false;
  if (candidate.mime && !ALLOWED_MIMES.has(candidate.mime.toLowerCase())) return false;
  const w = Number(candidate.width ?? 0);
  const h = Number(candidate.height ?? 0);
  if (!Number.isFinite(w) || !Number.isFinite(h) || w < minWidth || h < 400) return false;
  const ratio = w / h;
  if (orientation === 'landscape' && ratio < 1.05) return false;
  if (orientation === 'portrait' && ratio > 0.95) return false;
  if (orientation === 'square' && (ratio < 0.75 || ratio > 1.33)) return false;
  return true;
}

export function scoreCandidate(candidate, options = {}) {
  const orientation = options.orientation ?? 'landscape';
  const w = Number(candidate.width ?? 0);
  const h = Number(candidate.height ?? 1);
  const ratio = w / h;
  const targetRatio = orientation === 'portrait' ? 0.75 : orientation === 'square' ? 1 : 16 / 9;
  const ratioPenalty = Math.abs(ratio - targetRatio) * 20;
  const resScore = Math.min(40, (w / 1920) * 30 + (h / 1080) * 10);
  const licenseBoost = /cc0|public domain|unsplash|pexels/iu.test(candidate.license ?? '') ? 15 : 5;
  return Number((resScore + licenseBoost - ratioPenalty).toFixed(2));
}

export function parseArgs(argv) {
  const args = {
    query: '',
    provider: 'auto',
    orientation: 'landscape',
    minWidth: 800,
    count: 1,
    out: 'artifacts/media',
    dryRun: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    const next = argv[i + 1];
    if (flag === '--query' && next !== undefined) { args.query = next; i++; }
    else if (flag === '--provider' && next !== undefined) { args.provider = next; i++; }
    else if (flag === '--orientation' && next !== undefined) { args.orientation = next; i++; }
    else if (flag === '--min-width' && next !== undefined) { args.minWidth = Math.max(200, Number(next) || 800); i++; }
    else if (flag === '--count' && next !== undefined) { args.count = Math.max(1, Math.min(6, Number(next) || 1)); i++; }
    else if (flag === '--out' && next !== undefined) { args.out = next; i++; }
    else if (flag === '--dry-run') { args.dryRun = true; }
  }
  return args;
}

async function fetchJson(url, headers = {}) {
  const response = await fetch(url, {
    headers: { 'User-Agent': DEFAULT_USER_AGENT, Accept: 'application/json', ...headers },
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status} from ${new URL(url).hostname}`);
  return response.json();
}

async function queryUnsplash(query, orientation, count, accessKey) {
  const orientParam = orientation === 'any' ? '' : `&orientation=${encodeURIComponent(orientation === 'square' ? 'squarish' : orientation)}`;
  const url = `https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&per_page=${Math.max(count * 3, 8)}${orientParam}`;
  const data = await fetchJson(url, { Authorization: `Client-ID ${accessKey}` });
  return (data.results ?? []).map((item) => ({
    provider: 'unsplash',
    title: item.alt_description || item.description || query,
    author: item.user?.name || 'Unsplash contributor',
    license: 'Unsplash License (watermark-free)',
    sourceUrl: item.links?.html || 'https://unsplash.com',
    downloadUrl: item.urls?.regular || item.urls?.full,
    width: item.width,
    height: item.height,
    mime: 'image/jpeg',
  }));
}

async function queryPexels(query, orientation, count, apiKey) {
  const orientParam = orientation === 'any' ? '' : `&orientation=${encodeURIComponent(orientation)}`;
  const url = `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=${Math.max(count * 3, 8)}${orientParam}`;
  const data = await fetchJson(url, { Authorization: apiKey });
  return (data.photos ?? []).map((item) => ({
    provider: 'pexels',
    title: item.alt || query,
    author: item.photographer || 'Pexels contributor',
    license: 'Pexels License (watermark-free)',
    sourceUrl: item.url || 'https://www.pexels.com',
    downloadUrl: item.src?.large2x || item.src?.large || item.src?.original,
    width: item.width,
    height: item.height,
    mime: 'image/jpeg',
  }));
}

async function queryWikimedia(query, count) {
  const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(query)}&gsrlimit=${Math.max(count * 5, 12)}&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=1920&format=json`;
  const data = await fetchJson(url);
  const pages = Object.values(data?.query?.pages ?? {});
  return pages.flatMap((page) => {
    const info = page?.imageinfo?.[0];
    if (!info) return [];
    const meta = info.extmetadata ?? {};
    const license = meta.LicenseShortName?.value || 'Wikimedia Commons';
    const rawAuthor = meta.Artist?.value ? String(meta.Artist.value).replace(/<[^>]+>/gu, '').trim() : 'Wikimedia contributor';
    return [{
      provider: 'wikimedia',
      title: String(page.title ?? query).replace(/^File:/u, '').replace(/\.[a-z0-9]+$/iu, ''),
      author: rawAuthor.slice(0, 120),
      license,
      sourceUrl: info.descriptionurl || info.url,
      downloadUrl: info.thumburl || info.url,
      width: info.thumbwidth || info.width,
      height: info.thumbheight || info.height,
      mime: info.mime,
    }];
  });
}

async function queryOpenverse(query, count) {
  const url = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}&license_type=all-cc,cc0,pdm&page_size=${Math.max(count * 4, 12)}`;
  const data = await fetchJson(url);
  return (data.results ?? []).map((item) => ({
    provider: 'openverse',
    title: item.title || query,
    author: item.creator || 'Openverse contributor',
    license: `${item.license ?? 'CC'} ${item.license_version ?? ''}`.trim(),
    sourceUrl: item.foreign_landing_url || item.url,
    downloadUrl: item.url,
    width: item.width,
    height: item.height,
    mime: undefined,
  }));
}

export async function searchStockImages(options) {
  const { query, provider = 'auto', orientation = 'landscape', minWidth = 800, count = 1 } = options;
  const unsplashKey = process.env.UNSPLASH_ACCESS_KEY;
  const pexelsKey = process.env.PEXELS_API_KEY;
  const raw = [];
  const errors = [];

  const tryProvider = async (label, fn) => {
    try { raw.push(...await fn()); }
    catch (err) { errors.push(`${label}: ${err instanceof Error ? err.message : String(err)}`); }
  };

  if (provider === 'unsplash') {
    if (!unsplashKey) throw new Error('UNSPLASH_ACCESS_KEY is required when --provider unsplash is specified.');
    await tryProvider('unsplash', () => queryUnsplash(query, orientation, count, unsplashKey));
  } else if (provider === 'pexels') {
    if (!pexelsKey) throw new Error('PEXELS_API_KEY is required when --provider pexels is specified.');
    await tryProvider('pexels', () => queryPexels(query, orientation, count, pexelsKey));
  } else if (provider === 'wikimedia') {
    await tryProvider('wikimedia', () => queryWikimedia(query, count));
  } else if (provider === 'openverse') {
    await tryProvider('openverse', () => queryOpenverse(query, count));
  } else {
    if (unsplashKey) await tryProvider('unsplash', () => queryUnsplash(query, orientation, count, unsplashKey));
    if (pexelsKey && raw.length < count) await tryProvider('pexels', () => queryPexels(query, orientation, count, pexelsKey));
    if (raw.length < count) await tryProvider('wikimedia', () => queryWikimedia(query, count));
    if (raw.length < count) await tryProvider('openverse', () => queryOpenverse(query, count));
  }

  const candidates = raw
    .filter((item) => isWatermarkFreeCandidate(item, { minWidth, orientation }))
    .map((item) => ({ ...item, score: scoreCandidate(item, { orientation }) }))
    .sort((a, b) => b.score - a.score);

  const unique = [];
  const seenUrls = new Set();
  for (const c of candidates) {
    if (seenUrls.has(c.downloadUrl)) continue;
    seenUrls.add(c.downloadUrl);
    unique.push(c);
    if (unique.length >= count) break;
  }
  return { candidates: unique, errors };
}

async function downloadAndVerify(candidate, outDir, slugBase) {
  const response = await fetch(candidate.downloadUrl, {
    headers: { 'User-Agent': DEFAULT_USER_AGENT },
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`Download failed (${response.status})`);
  const arrayBuf = await response.arrayBuffer();
  if (arrayBuf.byteLength > MAX_DOWNLOAD_BYTES) {
    throw new Error(`Image exceeds ${MAX_DOWNLOAD_BYTES} bytes limit`);
  }
  const buffer = Buffer.from(arrayBuf);
  const mime = detectImageMime(buffer);
  if (!mime || !ALLOWED_MIMES.has(mime)) {
    throw new Error('Downloaded bytes are not a valid PNG, JPEG, or WebP image');
  }
  const sha256 = createHash('sha256').update(buffer).digest('hex');
  const ext = extForMime(mime);
  const filename = `${slugBase}-${sha256.slice(0, 8)}.${ext}`;
  const filePath = join(outDir, filename);
  const metaPath = join(outDir, `${slugBase}-${sha256.slice(0, 8)}.meta.json`);
  const record = {
    filePath,
    metaPath,
    sha256,
    mime,
    bytes: buffer.length,
    width: candidate.width,
    height: candidate.height,
    provider: candidate.provider,
    title: candidate.title,
    author: candidate.author,
    license: candidate.license,
    sourceUrl: candidate.sourceUrl,
  };
  writeFileSync(filePath, buffer);
  writeFileSync(metaPath, JSON.stringify(record, null, 2));
  return record;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.query.trim()) {
    console.error('Usage: node scripts/fetch-stock-image.mjs --query "<keywords>" [--provider auto|wikimedia|openverse|unsplash|pexels] [--orientation landscape|portrait|square|any] [--min-width 800] [--count 1] [--out artifacts/media] [--dry-run]');
    process.exitCode = 2;
    return;
  }
  const { candidates, errors } = await searchStockImages(opts);
  if (opts.dryRun) {
    console.log(JSON.stringify({ query: opts.query, dryRun: true, count: candidates.length, candidates, errors }, null, 2));
    return;
  }
  const outDir = resolve(process.cwd(), opts.out);
  mkdirSync(outDir, { recursive: true });
  const slugBase = slugify(opts.query);
  const saved = [];
  for (const candidate of candidates) {
    try {
      saved.push(await downloadAndVerify(candidate, outDir, slugBase));
    } catch (err) {
      errors.push(`${candidate.provider}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  console.log(JSON.stringify({ query: opts.query, dryRun: false, count: saved.length, items: saved, errors }, null, 2));
  if (saved.length === 0) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
