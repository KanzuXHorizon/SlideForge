import { randomUUID } from 'node:crypto';
import { StudioError } from '@slideforge/contracts';
import type { LocalExport } from '@slideforge/contracts';

type Artifact = LocalExport & { id: string; expires: number };
export class Artifacts {
  private readonly records = new Map<string, Artifact>();

  add(output: LocalExport) {
    const now = Date.now();
    for (const [id, record] of this.records) if (record.expires <= now) this.records.delete(id);
    if (output.bytes.length > 8 * 1024 * 1024) throw new StudioError('invalid', 'Export exceeds the protocol artifact limit. Use Studio to download it.');
    while (this.records.size >= 8) this.records.delete(this.records.keys().next().value!);
    const id = randomUUID();
    const artifact = { ...output, id, expires: now + 15 * 60 * 1000 };
    this.records.set(id, artifact);
    return this.info(id);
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
    const { extension, mimeType, fidelity, bytes } = this.get(id);
    return { id, uri: 'slideforge://artifacts/' + id, extension, mimeType, fidelity, byteLength: bytes.length };
  }
}
