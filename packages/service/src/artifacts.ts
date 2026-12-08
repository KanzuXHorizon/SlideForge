import { randomUUID } from 'node:crypto';
import { lstat, mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { StudioError } from '@slideforge/contracts';
import type { LocalExport } from '@slideforge/contracts';

type Artifact = LocalExport & { id: string; expires: number; localPath?: string };
const maxArtifactBytes = 8 * 1024 * 1024;
const maxArtifactEntries = 64;

export class Artifacts {
  private readonly records = new Map<string, Artifact>();

  add(output: LocalExport, localPath?: string) {
    const now = Date.now();
    for (const [id, record] of this.records) if (record.expires <= now) this.records.delete(id);
    if (output.bytes.length > maxArtifactBytes) throw new StudioError('invalid', 'Export exceeds the protocol artifact limit. Use Studio to download it.');
    while (this.records.size >= maxArtifactEntries) this.records.delete(this.records.keys().next().value!);
    const id = randomUUID();
    const artifact = { ...output, id, expires: now + 15 * 60 * 1000, localPath };
    this.records.set(id, artifact);
    return this.info(id);
  }

  private async writeAtomically(output: LocalExport, localPath: string, errorMessage: string) {
    const temporary = `${localPath}.${randomUUID()}.tmp`;
    try {
      const existing = await lstat(localPath).catch(() => undefined);
      if (existing && (existing.isDirectory() || existing.isSymbolicLink())) {
        throw new StudioError('invalid', 'outputPath must not reference a directory or symbolic link.');
      }
      await mkdir(dirname(localPath), { recursive: true });
      await writeFile(temporary, output.bytes, { flag: 'wx', mode: 0o600 });
      await rename(temporary, localPath);
    } catch (error) {
      await rm(temporary, { force: true }).catch(() => undefined);
      if (error instanceof StudioError) throw error;
      throw new StudioError('invalid', errorMessage);
    }
    if (output.bytes.length <= maxArtifactBytes) return this.add(output, localPath);
    const { extension, mimeType, fidelity, bytes } = output;
    return { extension, mimeType, fidelity, byteLength: bytes.length, localPath };
  }

  async deliver(output: LocalExport, directory: string, title: string) {
    const slug = title.normalize('NFC').replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').slice(0, 48).replace(/^-+|-+$/gu, '');
    const filename = `slideforge-${slug || 'deck'}-r${output.fidelity.revision}-${randomUUID()}.${output.extension}`;
    const localPath = join(directory, filename);
    return this.writeAtomically(
      output,
      localPath,
      'Could not save the file in the configured MCP export folder. Check the folder permissions and available space.',
    );
  }

  async deliverToPath(output: LocalExport, localPath: string) {
    return this.writeAtomically(
      output,
      localPath,
      'Could not write the export file to outputPath. Check directory permissions and available space.',
    );
  }

  get(id: string): Artifact {
    const record = this.records.get(id);
    if (!record || record.expires <= Date.now()) {
      this.records.delete(id);
      throw new StudioError('missing', 'Export artifact expired or was not found.');
    }
    this.records.delete(id);
    this.records.set(id, record);
    return record;
  }

  info(id: string) {
    const { extension, mimeType, fidelity, bytes, expires, localPath } = this.get(id);
    return { id, uri: 'slideforge://artifacts/' + id, extension, mimeType, fidelity, byteLength: bytes.length,
      expiresAt: new Date(expires).toISOString(), ...(localPath ? { localPath } : {}) };
  }
}
