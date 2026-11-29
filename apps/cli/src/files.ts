import { link, mkdtemp, open, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';

export async function readLocalArchive(path: string, maxBytes: number) {
  const file = await open(path, 'r');
  try {
    const stat = await file.stat();
    if (!stat.isFile() || stat.size > maxBytes) throw new Error('Archive source is not a bounded file.');
    const data = Buffer.alloc(stat.size + 1);
    let offset = 0;
    while (offset < data.length) {
      const { bytesRead } = await file.read(data, offset, data.length - offset, offset);
      if (!bytesRead) break;
      offset += bytesRead;
    }
    if (offset !== stat.size) throw new Error('Archive changed while reading.');
    return data.subarray(0, offset);
  } finally {
    await file.close();
  }
}

export async function publishFile(path: string, content: Buffer) {
  const output = resolve(path);
  const staging = await mkdtemp(join(dirname(output), '.slideforge-export-'));
  try {
    const file = join(staging, 'export');
    await writeFile(file, content, { mode: 0o600, flag: 'wx', flush: true });
    await link(file, output);
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}
