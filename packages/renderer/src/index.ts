import { targetBounds } from '@slideforge/scene';
import type { Mark, Rect, Scene } from '@slideforge/scene';
import { embeddedTypography } from '@slideforge/design-tokens';
import { matrixFor } from '@slideforge/motion';
import type { TargetValues } from '@slideforge/motion';

function escape(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

type ImageResolver = (sha256: string) => { mime: string; base64: string } | undefined;

function svgMark(mark: Mark, resolveImage: ImageResolver, motion: TargetValues | undefined): string {
  switch (mark.kind) {
    case 'ellipse':
      return `<ellipse cx="${mark.x + mark.width / 2}" cy="${mark.y + mark.height / 2}" rx="${mark.width / 2}" ry="${mark.height / 2}" fill="${escape(mark.fill)}"/>`;
    case 'rect': {
      const width = mark.barBase === undefined ? mark.width : mark.width * (motion?.progress ?? 1);
      const x = mark.barBase !== undefined && mark.x < mark.barBase ? mark.barBase - width : mark.x;
      return `<rect x="${x}" y="${mark.y}" width="${width}" height="${mark.height}" rx="${mark.radius ?? 0}" fill="${escape(mark.fill)}"/>`;
    }
    case 'line': {
      const stroke = motion?.strokeProgress === undefined ? '' : ` pathLength="1" stroke-dasharray="${motion.strokeProgress} 1"`;
      return `<line x1="${mark.x1}" y1="${mark.y1}" x2="${mark.x2}" y2="${mark.y2}" stroke="${escape(mark.stroke)}" stroke-width="2"${stroke}/>`;
    }
    case 'text':
      return `<text x="${mark.x}" y="${mark.y}" font-size="${mark.size}" font-weight="${mark.weight ?? 400}" text-anchor="${mark.align ?? 'start'}" fill="${escape(mark.fill)}">${escape(mark.text)}</text>`;
    case 'polygon':
      return `<polygon points="${mark.points.map((point) => point.join(',')).join(' ')}" fill="${escape(mark.fill)}"/>`;
    case 'image': {
      const image = resolveImage(mark.assetSha256);
      return image
        ? `<image x="${mark.x}" y="${mark.y}" width="${mark.width}" height="${mark.height}" preserveAspectRatio="xMidYMid meet" href="data:${escape(image.mime)};base64,${escape(image.base64)}"/>`
        : '';
    }
  }
}

function transformed(content: string, bounds: Rect, motion: TargetValues, index: number) {
  const center = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
  const matrix = matrixFor(motion, center).map((value) => Number(value.toFixed(8))).join(' ');
  const opacity = motion.opacity ?? 1;
  const group = `<g transform="matrix(${matrix})" opacity="${opacity}">`;
  const progress = motion.clipProgress;
  if (progress === undefined || progress === 1) return group + content + '</g>';
  const id = `motion-clip-${index}`;
  return group + `<clipPath id="${id}"><rect x="${bounds.x}" y="${bounds.y}" width="${bounds.width * progress}" height="${bounds.height}"/></clipPath><g clip-path="url(#${id})">${content}</g></g>`;
}

export function renderSvg(scene: Scene, resolveImage: ImageResolver = () => undefined, frame?: ReadonlyMap<string, TargetValues>): string {
  const { width, height, background, title, marks } = scene;
  const weights = new Set(marks.flatMap((mark) => mark.kind === 'text' ? [mark.weight ?? 400] : []));
  const fonts = weights.size ? `<style>${embeddedTypography(weights)}</style>` : '';
  const targets = frame?.size ? targetBounds(scene) : undefined;
  const content = marks.map((mark, index) => {
    const motion = mark.targetId ? frame?.get(mark.targetId) : undefined;
    const rendered = svgMark(mark, resolveImage, motion);
    const bounds = mark.targetId ? targets?.get(mark.targetId) : undefined;
    return motion && bounds ? transformed(rendered, bounds, motion, index) : rendered;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="SlideForge Inter, Arial, sans-serif" role="img"><title>${escape(title)}</title>${fonts}<rect width="${width}" height="${height}" fill="${escape(background)}"/>${content}</svg>`;
}
