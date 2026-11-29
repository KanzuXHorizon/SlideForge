import { createRequire } from 'node:module';
import { ArchiveError } from './archive.js';

type XmlEvents = { doctype: string; error: Error; opentag: { name: string; attributes: Record<string, string> }; closetag: unknown; text: string };
interface SaxReader {
  on<Event extends keyof XmlEvents>(name: Event, callback: (value: XmlEvents[Event]) => void): void;
  write(text: string): SaxReader;
  close(): void;
}
// Saxes 6 declarations contain unconstrained generic parameters under TypeScript 5.9.
const { SaxesParser } = createRequire(import.meta.url)('saxes') as { SaxesParser: new (options: { xmlns: false }) => SaxReader };

export type Xml = { tag: string; attrs: Record<string, string>; children: Xml[]; text: string };
export const child = (node: Xml | undefined, local: string) => node?.children.find(({ tag }) => tag === local);
export const children = (node: Xml | undefined, local: string) => node?.children.filter(({ tag }) => tag === local) ?? [];
export function descend(node: Xml | undefined, local: string): Xml[] {
  if (!node) return [];
  return node.children.flatMap((member) => member.tag === local ? [member] : descend(member, local));
}

export function parseOfficeXml(input: Buffer | undefined) {
  if (!input || input.length > 4 * 1024 * 1024) throw new ArchiveError('ZIP_INVALID', 'Missing or oversized Office XML part.');
  const outer: Xml = { tag: '', attrs: {}, children: [], text: '' };
  const stack = [outer];
  let count = 0;
  const parser = new SaxesParser({ xmlns: false });
  const malformed = () => { throw new ArchiveError('ZIP_INVALID', 'Invalid or unsupported Office XML.'); };
  parser.on('doctype', malformed);
  parser.on('error', malformed);
  parser.on('opentag', (entry) => {
    if (++count > 65_000 || stack.length > 48 || Object.keys(entry.attributes).length > 64) malformed();
    const node: Xml = { tag: entry.name.split(':').at(-1)!, attrs: { ...entry.attributes }, children: [], text: '' };
    stack[stack.length - 1]!.children.push(node);
    stack.push(node);
  });
  parser.on('closetag', () => { stack.pop(); });
  parser.on('text', (text) => {
    const node = stack[stack.length - 1]!;
    node.text += text;
    if (node.text.length > 65_000) malformed();
  });
  try {
    parser.write(new TextDecoder('utf-8', { fatal: true }).decode(input)).close();
  } catch {
    malformed();
  }
  if (outer.children.length !== 1) malformed();
  return outer.children[0]!;
}
