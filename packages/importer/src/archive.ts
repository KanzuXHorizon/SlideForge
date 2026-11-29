import { createHash } from 'node:crypto';
import { crc32 } from 'node:zlib';
import { fromBufferPromise } from 'yauzl';
import type { Entry, ZipFile } from 'yauzl';

const MiB = 1024 * 1024;
const limits = { compressed: 64 * MiB, expanded: 200 * MiB, entry: 50 * MiB, count: 500, ratio: 100 };
export const maxArchiveBytes = limits.compressed;

type ArchiveErrorCode = 'ZIP_INVALID' | 'ZIP_COLLISION' | 'ZIP_UNSUPPORTED' | 'ZIP_LIMIT' | 'ZIP_INTEGRITY';

export class ArchiveError extends Error {
  constructor(readonly code: ArchiveErrorCode, message: string) {
    super(message);
  }
}

type Member = { path: string; byteLength: number; sha256: string };

function safePath(path: string) {
  const stripped = path.endsWith('/') ? path.slice(0, -1) : path;
  const segments = stripped.split('/');
  if (path.length > 1024 || segments.length > 24 || segments.some((segment) =>
    !segment || segment.length > 240 || /[<>:"\\|?*\p{Cc}]|[. ]$/u.test(segment) ||
    /^(?:CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³])(?:\.|$)/iu.test(segment))) {
    throw new ArchiveError('ZIP_INVALID', 'Archive contains an unusable member path.');
  }
  return segments.map((segment) => segment.normalize('NFC').toLocaleLowerCase('en'));
}

function validateEntry(entry: Entry) {
  const unixType = (entry.externalFileAttributes >>> 16) & 0o170000;
  const directory = entry.fileName.endsWith('/');
  const expectedType = directory ? 0o040000 : 0o100000;
  if ((unixType && unixType !== expectedType) || (entry.generalPurposeBitFlag & 1) ||
    ![0, 8].includes(entry.compressionMethod) || /\.zip\/?$/iu.test(entry.fileName)) {
    throw new ArchiveError('ZIP_UNSUPPORTED', 'Archive contains an unsupported member.');
  }
  if (directory && entry.uncompressedSize !== 0) {
    throw new ArchiveError('ZIP_INVALID', 'An archive directory contains data.');
  }
  if (entry.uncompressedSize > limits.entry || entry.uncompressedSize / Math.max(1, entry.compressedSize) > limits.ratio) {
    throw new ArchiveError('ZIP_LIMIT', 'An archive member exceeds size or expansion limits.');
  }
  return directory;
}

async function consume(zip: ZipFile, entry: Entry, keep: boolean, office: boolean) {
  const hash = createHash('sha256');
  const chunks: Buffer[] = [];
  const signature = Buffer.alloc(4);
  let length = 0;
  let crc = 0;
  const stream = await zip.openReadStreamPromise(entry);
  for await (const chunk of stream) {
    if (!Buffer.isBuffer(chunk)) throw new ArchiveError('ZIP_INVALID', 'Archive stream does not contain bytes.');
    if (length < 4) chunk.copy(signature, length, 0, 4 - length);
    length += chunk.length;
    if (length > limits.entry || length > entry.uncompressedSize) {
      throw new ArchiveError('ZIP_LIMIT', 'An archive member exceeded its declared size.');
    }
    crc = crc32(chunk, crc);
    hash.update(chunk);
    if (keep) chunks.push(chunk);
  }
  if (crc !== entry.crc32 || length !== entry.uncompressedSize) {
    throw new ArchiveError('ZIP_INTEGRITY', 'An archive member failed its integrity check.');
  }
  const workbook = office && /^ppt\/embeddings\/[A-Za-z0-9_.-]+\.xlsx$/iu.test(entry.fileName);
  if (!workbook && length >= 4 && [0x504b0304, 0x504b0506, 0x504b0708].includes(signature.readUInt32BE())) {
    throw new ArchiveError('ZIP_UNSUPPORTED', 'Nested ZIP packages are unsupported.');
  }
  return { sha256: hash.digest('hex'), content: keep ? Buffer.concat(chunks, length) : undefined };
}

export async function readArchive(input: Buffer, select: (path: string) => boolean = () => false, kind?: 'office') {
  if (input.byteLength > limits.compressed) throw new ArchiveError('ZIP_LIMIT', 'The archive exceeds the compressed size limit.');
  let zip: ZipFile | undefined;
  try {
    zip = await fromBufferPromise(input, { lazyEntries: true, strictFileNames: true, validateEntrySizes: true });
    if (zip.entryCount > limits.count) throw new ArchiveError('ZIP_LIMIT', 'The archive has too many members.');
    const files = new Map<string, Buffer>();
    const entries: Member[] = [];
    const paths = new Map<string, boolean>();
    const prefixes = new Set<string>();
    let total = 0;
    for await (const entry of zip.eachEntry()) {
      const directory = validateEntry(entry);
      const segments = safePath(entry.fileName);
      const canonical = segments.join('/');
      if (paths.has(canonical) || (!directory && prefixes.has(canonical))) {
        throw new ArchiveError('ZIP_COLLISION', 'Archive paths collide.');
      }
      for (let index = 1; index < segments.length; index++) {
        const parent = segments.slice(0, index).join('/');
        if (paths.get(parent) === false) throw new ArchiveError('ZIP_COLLISION', 'A file blocks an archive directory.');
        prefixes.add(parent);
      }
      paths.set(canonical, directory);
      total += entry.uncompressedSize;
      if (total > limits.expanded) throw new ArchiveError('ZIP_LIMIT', 'The expanded archive exceeds its size limit.');
      if (directory) continue;
      const path = entry.fileName;
      const { sha256, content } = await consume(zip, entry, select(path), kind === 'office');
      entries.push({ path, sha256, byteLength: entry.uncompressedSize });
      if (content) files.set(path, content);
    }
    return { entries, files };
  } catch (error) {
    if (error instanceof ArchiveError) throw error;
    throw new ArchiveError('ZIP_INVALID', 'The ZIP archive could not be decoded.');
  } finally {
    zip?.close();
  }
}
