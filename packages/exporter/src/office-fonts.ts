import { readFile } from 'node:fs/promises';
import type JSZip from 'jszip';
import type { Mark } from '@slideforge/scene';

type SceneText = Extract<Mark, { kind: 'text' }>;

export function officeFace(mark: SceneText) {
  const role = mark.fontFamily === 'serif' ? 'Serif' : mark.fontFamily === 'mono' ? 'Mono' : 'Sans';
  const weight = (mark.weight ?? 400) >= 700 ? 700 : (mark.weight ?? 400) >= 600 ? 600 : 400;
  return {
    family: 'SlideForge ' + role + (weight === 600 ? ' Semibold' : ''),
    style: weight === 700 ? 'bold' : 'regular',
    file: role + '-' + weight,
  } as const;
}

export async function embedSceneFonts(zip: JSZip, marks: Iterable<Mark>) {
  const families = new Map<string, Map<string, string>>();
  for (const mark of marks) {
    if (mark.kind !== 'text' || !mark.text.trim()) continue;
    const { family, style, file } = officeFace(mark);
    const styles = families.get(family) ?? new Map<string, string>();
    styles.set(style, file);
    families.set(family, styles);
  }
  if (!families.size) return;
  const relsPath = 'ppt/_rels/presentation.xml.rels';
  const presentation = await zip.file('ppt/presentation.xml')!.async('string');
  const rels = await zip.file(relsPath)!.async('string');
  const types = await zip.file('[Content_Types].xml')!.async('string');
  const entries: string[] = [];
  const relationships: string[] = [];
  for (const [family, styles] of families) {
    const faces: string[] = [];
    for (const style of ['regular', 'bold']) {
      const file = styles.get(style);
      if (!file) continue;
      const id = 'sfFont' + file;
      const path = 'fonts/' + file + '.fntdata';
      zip.file('ppt/' + path, await readFile(new URL('../' + path, import.meta.url)));
      relationships.push(`<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/font" Target="${path}"/>`);
      faces.push(`<p:${style} r:id="${id}"/>`);
    }
    entries.push(`<p:embeddedFont><p:font typeface="${family}"/>${faces.join('')}</p:embeddedFont>`);
  }
  if (!/<p:notesSz\b[^>]*\/>/u.test(presentation)) throw new Error('PPTX writer omitted notes size before embedded font list.');
  zip.file('ppt/presentation.xml', presentation
    .replace('<p:presentation ', '<p:presentation embedTrueTypeFonts="1" ')
    .replace(/<p:notesSz\b[^>]*\/>/u, (notesSize) => notesSize + '<p:embeddedFontLst>' + entries.join('') + '</p:embeddedFontLst>'));
  zip.file(relsPath, rels.replace('</Relationships>', relationships.join('') + '</Relationships>'));
  zip.file('[Content_Types].xml', types.replace('</Types>', '<Default Extension="fntdata" ContentType="application/x-fontdata"/></Types>'));
}
