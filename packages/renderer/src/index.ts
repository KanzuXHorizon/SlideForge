import type { Mark, Scene } from '@slideforge/scene';
import { embeddedTypography } from '@slideforge/design-tokens';

function escape(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

type ImageResolver = (sha256: string) => { mime: string; base64: string } | undefined;

function svgMark(mark: Mark, resolveImage: ImageResolver): string {
  switch (mark.kind) {
    case 'rect':
      return `<rect x="${mark.x}" y="${mark.y}" width="${mark.width}" height="${mark.height}" rx="${mark.radius ?? 0}" fill="${escape(mark.fill)}"/>`;
    case 'line':
      return `<line x1="${mark.x1}" y1="${mark.y1}" x2="${mark.x2}" y2="${mark.y2}" stroke="${escape(mark.stroke)}" stroke-width="2"/>`;
    case 'text':
      return `<text x="${mark.x}" y="${mark.y}" font-size="${mark.size}" font-weight="${mark.weight ?? 400}" text-anchor="${mark.align ?? 'start'}" fill="${escape(mark.fill)}">${escape(mark.text)}</text>`;
    case 'image': {
      const image = resolveImage(mark.assetSha256);
      return image
        ? `<image x="${mark.x}" y="${mark.y}" width="${mark.width}" height="${mark.height}" preserveAspectRatio="xMidYMid meet" href="data:${escape(image.mime)};base64,${escape(image.base64)}"/>`
        : '';
    }
  }
}

export function renderSvg(scene: Scene, resolveImage: ImageResolver = () => undefined): string {
  const { width, height, background, title, marks } = scene;
  const weights = new Set(marks.flatMap((mark) => mark.kind === 'text' ? [mark.weight ?? 400] : []));
  const fonts = weights.size ? `<style>${embeddedTypography(weights)}</style>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="SlideForge Inter, Arial, sans-serif" role="img"><title>${escape(title)}</title>${fonts}<rect width="${width}" height="${height}" fill="${escape(background)}"/>${marks.map((mark) => svgMark(mark, resolveImage)).join('')}</svg>`;
}
