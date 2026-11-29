import { targetBounds } from '@slideforge/scene';
import type { Mark, Rect, Scene } from '@slideforge/scene';
import { embeddedTypography, fontStackCss, type FontFamily } from '@slideforge/design-tokens';
import { matrixFor } from '@slideforge/motion';
import type { TargetValues } from '@slideforge/motion';

function escape(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

type ImageResolver = (sha256: string) => { mime: string; base64: string } | undefined;

function styleAttrs(mark: {
  stroke?: string;
  strokeWidth?: number;
  strokeDasharray?: string;
  strokeLinecap?: 'round' | 'butt' | 'square';
  strokeLinejoin?: 'round' | 'miter' | 'bevel';
  opacity?: number;
}) {
  const stroke = mark.stroke ? ` stroke="${escape(mark.stroke)}" stroke-width="${mark.strokeWidth ?? 2}"` : '';
  const dash = mark.strokeDasharray ? ` stroke-dasharray="${escape(mark.strokeDasharray)}"` : '';
  const cap = mark.strokeLinecap ? ` stroke-linecap="${mark.strokeLinecap}"` : '';
  const join = mark.strokeLinejoin ? ` stroke-linejoin="${mark.strokeLinejoin}"` : '';
  const opacity = mark.opacity !== undefined && mark.opacity !== 1 ? ` opacity="${mark.opacity}"` : '';
  return stroke + dash + cap + join + opacity;
}

function svgMark(mark: Mark, resolveImage: ImageResolver, motion: TargetValues | undefined, index: number, defs: string[]): string {
  switch (mark.kind) {
    case 'ellipse':
      return `<ellipse cx="${mark.x + mark.width / 2}" cy="${mark.y + mark.height / 2}" rx="${mark.width / 2}" ry="${mark.height / 2}" fill="${escape(mark.fill)}"${styleAttrs(mark)}/>`;
    case 'rect': {
      const p = motion?.progress ?? 1;
      const width = mark.barBase === undefined ? mark.width : mark.width * p;
      const x = mark.barBase !== undefined && mark.x < mark.barBase ? mark.barBase - width : mark.x;
      const height = mark.barBaseY === undefined ? mark.height : mark.height * p;
      const y = mark.barBaseY !== undefined && mark.y < mark.barBaseY ? mark.barBaseY - height : mark.y;
      let fillAttr = `fill="${escape(mark.fill)}"`;
      if (mark.gradient) {
        const gid = `grad-${index}`;
        const horiz = mark.gradient.direction === 'horizontal';
        const op1 = mark.gradient.fromOpacity ?? 1;
        const op2 = mark.gradient.toOpacity ?? 1;
        defs.push(`<linearGradient id="${gid}" x1="0" y1="0" x2="${horiz ? '1' : '0'}" y2="${horiz ? '0' : '1'}"><stop offset="0%" stop-color="${escape(mark.gradient.from)}" stop-opacity="${op1}"/><stop offset="100%" stop-color="${escape(mark.gradient.to)}" stop-opacity="${op2}"/></linearGradient>`);
        fillAttr = `fill="url(#${gid})"`;
      }
      return `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${mark.radius ?? 0}" ${fillAttr}${styleAttrs(mark)}/>`;
    }
    case 'line': {
      const stroke = motion?.strokeProgress !== undefined
        ? ` pathLength="1" stroke-dasharray="${motion.strokeProgress} 1"`
        : mark.strokeDasharray
          ? ` stroke-dasharray="${escape(mark.strokeDasharray)}"`
          : '';
      const cap = mark.strokeLinecap ? ` stroke-linecap="${mark.strokeLinecap}"` : '';
      const opacity = mark.opacity !== undefined && mark.opacity !== 1 ? ` opacity="${mark.opacity}"` : '';
      return `<line x1="${mark.x1}" y1="${mark.y1}" x2="${mark.x2}" y2="${mark.y2}" stroke="${escape(mark.stroke)}" stroke-width="${mark.strokeWidth ?? 2}"${stroke}${cap}${opacity}/>`;
    }
    case 'text': {
      const opacity = mark.opacity !== undefined && mark.opacity !== 1 ? ` opacity="${mark.opacity}"` : '';
      const family = mark.fontFamily && mark.fontFamily !== 'sans' ? ` font-family="${escape(fontStackCss(mark.fontFamily))}"` : '';
      const tracking = mark.letterSpacing ? ` letter-spacing="${mark.letterSpacing}em"` : '';
      const tabular = mark.tabularNums ? ` font-variant-numeric="tabular-nums"` : '';
      return `<text x="${mark.x}" y="${mark.y}" font-size="${mark.size}" font-weight="${mark.weight ?? 400}" text-anchor="${mark.align ?? 'start'}" fill="${escape(mark.fill)}"${family}${tracking}${tabular}${opacity}>${escape(mark.text)}</text>`;
    }
    case 'polygon':
      return `<polygon points="${mark.points.map((point) => point.join(',')).join(' ')}" fill="${escape(mark.fill)}"${styleAttrs(mark)}/>`;
    case 'path': {
      const dash = motion?.strokeProgress === undefined ? '' : ` pathLength="1" stroke-dasharray="${motion.strokeProgress} 1"`;
      const fill = mark.fill ? ` fill="${escape(mark.fill)}"` : ' fill="none"';
      return `<path d="${escape(mark.d)}"${fill}${styleAttrs(mark)}${dash}/>`;
    }
    case 'image': {
      const image = resolveImage(mark.assetSha256);
      if (!image) return '';
      const opacity = mark.opacity !== undefined && mark.opacity !== 1 ? ` opacity="${mark.opacity}"` : '';
      const ratio = mark.fit === 'cover' ? 'xMidYMid slice' : 'xMidYMid meet';
      const img = `<image x="${mark.x}" y="${mark.y}" width="${mark.width}" height="${mark.height}" preserveAspectRatio="${ratio}" href="data:${escape(image.mime)};base64,${escape(image.base64)}"${opacity}/>`;
      if (mark.crop) {
        const cid = `crop-${index}`;
        defs.push(`<clipPath id="${cid}"><rect x="${mark.crop.x}" y="${mark.crop.y}" width="${mark.crop.width}" height="${mark.crop.height}"/></clipPath>`);
        return `<g clip-path="url(#${cid})">${img}</g>`;
      }
      if (mark.maskCircle) {
        const cid = `mask-c-${index}`;
        const r = Math.min(mark.width, mark.height) / 2;
        defs.push(`<clipPath id="${cid}"><circle cx="${mark.x + mark.width / 2}" cy="${mark.y + mark.height / 2}" r="${r}"/></clipPath>`);
        return `<g clip-path="url(#${cid})">${img}</g>`;
      }
      if (mark.maskRadius) {
        const cid = `mask-r-${index}`;
        defs.push(`<clipPath id="${cid}"><rect x="${mark.x}" y="${mark.y}" width="${mark.width}" height="${mark.height}" rx="${mark.maskRadius}"/></clipPath>`);
        return `<g clip-path="url(#${cid})">${img}</g>`;
      }
      return img;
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
  const textMarks = marks.filter((mark): mark is Extract<Mark, { kind: 'text' }> => mark.kind === 'text');
  const weights = new Set(textMarks.map((mark) => mark.weight ?? 400));
  const families = new Set<FontFamily>(textMarks.map((mark) => mark.fontFamily ?? 'sans'));
  const fonts = weights.size ? `<style>${embeddedTypography(weights, families)}</style>` : '';
  const targets = frame?.size ? targetBounds(scene) : undefined;
  const defs: string[] = [];
  const content = marks.map((mark, index) => {
    const motion = mark.targetId ? frame?.get(mark.targetId) : undefined;
    const rendered = svgMark(mark, resolveImage, motion, index, defs);
    const bounds = mark.targetId ? targets?.get(mark.targetId) : undefined;
    return motion && bounds ? transformed(rendered, bounds, motion, index) : rendered;
  }).join('');
  const defsBlock = defs.length ? `<defs>${defs.join('')}</defs>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="SlideForge Inter, Arial, sans-serif" role="img"><title>${escape(title)}</title>${fonts}${defsBlock}<rect width="${width}" height="${height}" fill="${escape(background)}"/>${content}</svg>`;
}
