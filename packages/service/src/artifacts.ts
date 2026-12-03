import { randomUUID } from 'node:crypto';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { StudioError } from '@slideforge/contracts';
import type { LocalExport } from '@slideforge/contracts';

type Artifact = LocalExport & { id: string; expires: number; localPath?: string };
const maxArtifactBytes = 8 * 1024 * 1024;
export class Artifacts {
  private readonly records = new Map<string, Artifact>();

  add(output: LocalExport, localPath?: string) {
    const now = Date.now();
    for (const [id, record] of this.records) if (record.expires <= now) this.records.delete(id);
    if (output.bytes.length > maxArtifactBytes) throw new StudioError('invalid', 'Export exceeds the protocol artifact limit. Use Studio to download it.');
    while (this.records.size >= 8) this.records.delete(this.records.keys().next().value!);
    const id = randomUUID();
    const artifact = { ...output, id, expires: now + 15 * 60 * 1000, localPath };
    this.records.set(id, artifact);
    return this.info(id);
  }

  async deliver(output: LocalExport, directory: string, title: string) {
    const slug = title.normalize('NFC').replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').slice(0, 48).replace(/^-+|-+$/gu, '');
    const filename = `slideforge-${slug || 'deck'}-r${output.fidelity.revision}-${randomUUID()}.${output.extension}`;
    const localPath = join(directory, filename);
    const temporary = `${localPath}.tmp`;
    try {
      await mkdir(directory, { recursive: true });
      await writeFile(temporary, output.bytes, { flag: 'wx', mode: 0o600 });
      await rename(temporary, localPath);
    } catch {
      await rm(temporary, { force: true }).catch(() => undefined);
      throw new StudioError('invalid', 'Could not save the file in the configured MCP export folder. Check the folder permissions and available space.');
    }
    if (output.bytes.length <= maxArtifactBytes) return this.add(output, localPath);
    const { extension, mimeType, fidelity, bytes } = output;
    return { extension, mimeType, fidelity, byteLength: bytes.length, localPath };
  }

  get(id: string): Artifact {
    const record = this.records.get(id);
    if (!record || record.expires <= Date.now()) {
      this.records.delete(id);
      throw new StudioError('missing', 'Export artifact expired or was not found.');
    }
    return record;
  }

  info(id: string) {
    const { extension, mimeType, fidelity, bytes, expires, localPath } = this.get(id);
    return { id, uri: 'slideforge://artifacts/' + id, extension, mimeType, fidelity, byteLength: bytes.length,
      expiresAt: new Date(expires).toISOString(), ...(localPath ? { localPath } : {}) };
  }
}
