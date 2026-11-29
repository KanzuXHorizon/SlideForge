import type { Mark, Scene } from '@slideforge/scene';

function escape(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

function svgMark(mark: Mark): string {
  switch (mark.kind) {
    case 'rect':
      return `<rect x="${mark.x}" y="${mark.y}" width="${mark.width}" height="${mark.height}" rx="${mark.radius ?? 0}" fill="${escape(mark.fill)}"/>`;
    case 'line':
      return `<line x1="${mark.x1}" y1="${mark.y1}" x2="${mark.x2}" y2="${mark.y2}" stroke="${escape(mark.stroke)}" stroke-width="2"/>`;
    case 'text':
      return `<text x="${mark.x}" y="${mark.y}" font-size="${mark.size}" font-weight="${mark.weight ?? 400}" text-anchor="${mark.align ?? 'start'}" fill="${escape(mark.fill)}">${escape(mark.text)}</text>`;
  }
}

export function renderSvg(scene: Scene): string {
  const { width, height, background, title, marks } = scene;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="Arial, sans-serif" role="img"><title>${escape(title)}</title><rect width="${width}" height="${height}" fill="${escape(background)}"/>${marks.map(svgMark).join('')}</svg>`;
}
