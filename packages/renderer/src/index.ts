import { editorialPhotoKey, markBounds, targetBounds } from '@slideforge/scene';
import type { Mark, Rect, Scene } from '@slideforge/scene';
import { embeddedTypography, fontStackCss, mixHex, type FontFamily } from '@slideforge/design-tokens';
import { matrixFor } from '@slideforge/motion';
import type { TargetValues, TransitionPlayback } from '@slideforge/motion';

function escape(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

type ImageResolver = (sha256: string) => { mime: string; base64: string } | undefined;
export type SvgPlayback = { durationMs: number; frames: ReadonlyArray<ReadonlyMap<string, TargetValues>> };

const number = (value: number) => Number(value.toFixed(6));

function animateRules(name: string, selector: string, durationMs: number, declarations: string[]) {
  if (declarations.length < 2 || declarations.every((value) => value === declarations[0])) return '';
  const keys = declarations.map((value, index) => `${number(index * 100 / (declarations.length - 1))}%{${value}}`).join('');
  return `@keyframes ${name}{${keys}}${selector}{animation:${name} ${durationMs}ms linear both}`;
}

function rectangleGeometry(mark: Extract<Mark, { kind: 'rect' }>, progress = 1) {
  const width = mark.barBase === undefined ? mark.width : mark.width * progress;
  const height = mark.barBaseY === undefined ? mark.height : mark.height * progress;
  return {
    x: mark.barBase !== undefined && mark.x < mark.barBase ? mark.barBase - width : mark.x,
    y: mark.barBaseY !== undefined && mark.y < mark.barBaseY ? mark.barBaseY - height : mark.y,
    width, height,
  };
}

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
      const { x, y, width, height } = rectangleGeometry(mark, motion?.progress);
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
      const attrs = `x="${mark.x}" y="${mark.y}" width="${mark.width}" height="${mark.height}" preserveAspectRatio="${ratio}" href="data:${escape(image.mime)};base64,${escape(image.base64)}"${opacity}`;
      const img = mark.alt
        ? `<image ${attrs} role="img" aria-label="${escape(mark.alt)}"/>`
        : `<image ${attrs}/>`;
      if (mark.crop) {
        const cid = `crop-${index}`;
        defs.push(`<clipPath id="${cid}"><rect x="${mark.crop.x}" y="${mark.crop.y}" width="${mark.crop.width}" height="${mark.crop.height}"/></clipPath>`);
        return `<g clip-path="url(#${cid})">${img}</g>`;
      }
      const shape = mark.maskShape ?? (mark.maskCircle ? 'circle' : undefined);
      if (shape === 'circle') {
        const cid = `mask-c-${index}`;
        const r = Math.min(mark.width, mark.height) / 2;
        defs.push(`<clipPath id="${cid}"><circle cx="${mark.x + mark.width / 2}" cy="${mark.y + mark.height / 2}" r="${r}"/></clipPath>`);
        return `<g clip-path="url(#${cid})">${img}</g>`;
      }
      if (shape === 'pill') {
        const cid = `mask-p-${index}`;
        const r = Math.min(mark.width, mark.height) / 2;
        defs.push(`<clipPath id="${cid}"><rect x="${mark.x}" y="${mark.y}" width="${mark.width}" height="${mark.height}" rx="${r}" ry="${r}"/></clipPath>`);
        return `<g clip-path="url(#${cid})">${img}</g>`;
      }
      if (shape === 'arch') {
        const cid = `mask-a-${index}`;
        const rx = mark.width / 2;
        const ry = Math.min(mark.width / 2, mark.height * 0.48);
        const d = `M ${mark.x} ${mark.y + mark.height} L ${mark.x} ${mark.y + ry} A ${rx} ${ry} 0 0 1 ${mark.x + mark.width} ${mark.y + ry} L ${mark.x + mark.width} ${mark.y + mark.height} Z`;
        defs.push(`<clipPath id="${cid}"><path d="${d}"/></clipPath>`);
        return `<g clip-path="url(#${cid})">${img}</g>`;
      }
      if (shape === 'diamond') {
        const cid = `mask-d-${index}`;
        const cx = mark.x + mark.width / 2;
        const cy = mark.y + mark.height / 2;
        const pts = `${cx},${mark.y} ${mark.x + mark.width},${cy} ${cx},${mark.y + mark.height} ${mark.x},${cy}`;
        defs.push(`<clipPath id="${cid}"><polygon points="${pts}"/></clipPath>`);
        return `<g clip-path="url(#${cid})">${img}</g>`;
      }
      if (shape === 'hexagon') {
        const cid = `mask-h-${index}`;
        const cx = mark.x + mark.width / 2;
        const yTop = mark.y + mark.height * 0.25;
        const yBot = mark.y + mark.height * 0.75;
        const pts = `${cx},${mark.y} ${mark.x + mark.width},${yTop} ${mark.x + mark.width},${yBot} ${cx},${mark.y + mark.height} ${mark.x},${yBot} ${mark.x},${yTop}`;
        defs.push(`<clipPath id="${cid}"><polygon points="${pts}"/></clipPath>`);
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

function transformed(content: string, bounds: Rect, motion: TargetValues, index: number, className?: string, clipClass?: string) {
  const center = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
  const matrix = matrixFor(motion, center).map((value) => Number(value.toFixed(8))).join(' ');
  const opacity = motion.opacity ?? 1;
  const group = `<g${className ? ` class="${className}"` : ''} transform="matrix(${matrix})" opacity="${opacity}">`;
  const progress = motion.clipProgress ?? 1;
  if (progress === 1 && !clipClass) return group + content + '</g>';
  const id = `motion-clip-${index}`;
  return group + `<clipPath id="${id}"><rect${clipClass ? ` class="${clipClass}"` : ''} x="${bounds.x}" y="${bounds.y}" width="${bounds.width * progress}" height="${bounds.height}"/></clipPath><g clip-path="url(#${id})">${content}</g></g>`;
}

export function renderSvg(scene: Scene, resolveImage: ImageResolver = () => undefined, frame?: ReadonlyMap<string, TargetValues>, playback?: SvgPlayback): string {
  const { width, height, background, title, marks } = scene;
  const textMarks = marks.filter((mark): mark is Extract<Mark, { kind: 'text' }> => mark.kind === 'text');
  const weights = new Set(textMarks.map((mark) => mark.weight ?? 400));
  const families = new Set<FontFamily>(textMarks.map((mark) => mark.fontFamily ?? 'sans'));
  const fonts = weights.size ? `<style>${embeddedTypography(weights, families)}</style>` : '';
  const targets = frame?.size || playback ? targetBounds(scene) : undefined;
  const defs: string[] = [];
  const animations: string[] = [];
  const classes = new Map<string, string>();
  const content = marks.map((mark, index) => {
    const target = mark.targetId;
    let motion = target ? frame?.get(target) : undefined;
    const bounds = mark.targetId ? targets?.get(mark.targetId) : undefined;
    if (!playback || !target || !bounds || !playback.frames.some((state) => state.has(target))) {
      const rendered = svgMark(mark, resolveImage, motion, index, defs);
      return motion && bounds ? transformed(rendered, bounds, motion, index) : rendered;
    }
    const states = playback.frames.map((state) => state.get(target) ?? {});
    let group = classes.get(target);
    if (!group) {
      group = `sf-target-${classes.size}`;
      classes.set(target, group);
      const center = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
      animations.push(animateRules(group, `.${group}`, playback.durationMs, states.map((state) => {
        const transform = matrixFor(state, center).map(number).join(',');
        return `opacity:${number(state.opacity ?? 1)};transform:matrix(${transform})`;
      })));
    }
    const unique = `sf-mark-${index}`;
    if (mark.kind === 'rect' && (mark.barBase !== undefined || mark.barBaseY !== undefined)) {
      animations.push(animateRules(unique, `.${unique}>rect`, playback.durationMs, states.map((state) =>
        Object.entries(rectangleGeometry(mark, state.progress)).map(([key, value]) => `${key}:${number(value)}px`).join(';'))));
    }
    if ((mark.kind === 'line' || mark.kind === 'path') && states.some((state) => state.strokeProgress !== undefined)) {
      motion = { ...motion, strokeProgress: motion?.strokeProgress ?? 1 };
      animations.push(animateRules(unique, `.${unique}>:first-child`, playback.durationMs, states.map((state) =>
        `stroke-dasharray:${number(state.strokeProgress ?? 1)} 1`)));
    }
    const rendered = svgMark(mark, resolveImage, motion, index, defs);
    const animatedMark = `<g class="${unique}">${rendered}</g>`;
    const clipClass = states.some((state) => state.clipProgress !== undefined) ? `sf-clip-${index}` : undefined;
    if (clipClass) animations.push(animateRules(clipClass, `.${clipClass}`, playback.durationMs, states.map((state) =>
      `width:${number(bounds.width * (state.clipProgress ?? 1))}px`)));
    return transformed(animatedMark, bounds, motion ?? {}, index, group, clipClass);
  }).join('');
  const defsBlock = defs.length ? `<defs>${defs.join('')}</defs>` : '';
  const animation = animations.some(Boolean) ? `<style>@media(prefers-reduced-motion:no-preference){${animations.join('')}}</style>` : '';
  const descriptions = marks.flatMap((mark) => mark.kind === 'image' && mark.alt ? [escape(mark.alt)] : []);
  const description = descriptions.length ? `<desc>${descriptions.join(' · ')}</desc>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="SlideForge Inter, Arial, sans-serif" role="img"><title>${escape(title)}</title>${description}${fonts}${animation}${defsBlock}<rect width="${width}" height="${height}" fill="${escape(background)}"/>${content}</svg>`;
}

export function renderInteractiveSvg(scene: Scene, resolveImage: ImageResolver = () => undefined): string {
  const { width, height, background, title, marks } = scene;
  const textMarks = marks.filter((mark): mark is Extract<Mark, { kind: 'text' }> => mark.kind === 'text');
  const weights = new Set(textMarks.map((mark) => mark.weight ?? 400));
  const families = new Set<FontFamily>(textMarks.map((mark) => mark.fontFamily ?? 'sans'));
  const fonts = weights.size ? `<style>${embeddedTypography(weights, families)}</style>` : '';
  const targets = targetBounds(scene);
  const defs: string[] = [];
  const content = marks.map((mark, index) => {
    const rendered = svgMark(mark, resolveImage, undefined, index, defs);
    if (!rendered || !mark.targetId) return rendered;
    const bounds = targets.get(mark.targetId);
    const origin = bounds
      ? ` style="transform-box:view-box;transform-origin:${number(bounds.x + bounds.width / 2)}px ${number(bounds.y + bounds.height / 2)}px"`
      : '';
    return `<g data-sf-target="${escape(mark.targetId)}"${origin}>${rendered}</g>`;
  }).join('');
  const defsBlock = defs.length ? `<defs>${defs.join('')}</defs>` : '';
  const descriptions = marks.flatMap((mark) => mark.kind === 'image' && mark.alt ? [escape(mark.alt)] : []);
  const description = descriptions.length ? `<desc>${descriptions.join(' · ')}</desc>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="SlideForge Inter, Arial, sans-serif" role="img"><title>${escape(title)}</title>${description}${fonts}${defsBlock}<rect width="${width}" height="${height}" fill="${escape(background)}"/>${content}</svg>`;
}

function transitionRules(transition: TransitionPlayback) {
  return (['outgoing', 'incoming'] as const).map((key) => animateRules(
    `sf-${key}`, `.sf-${key}`, transition.durationMs,
    transition[key].map(({ opacity, transform, clipPath }) => `opacity:${opacity};transform:${transform};clip-path:${clipPath}`),
  )).join('');
}

function transitionLayer(svg: string, role: string, opacity: number) {
  return `<image class="sf-${role}" opacity="${opacity}" width="1920" height="1080" href="data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}"/>`;
}

function transitionRoot(style: string, content: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080" overflow="hidden" font-family="SlideForge Inter, Arial, sans-serif" role="img"><style>${style}</style>${content}</svg>`;
}

const transitionOrigins = '.sf-incoming,.sf-outgoing{transform-origin:center;transform-box:view-box}';

export function renderTransitionSvg(previous: string, current: string, transition: TransitionPlayback) {
  const style = `${transitionOrigins}@media(prefers-reduced-motion:no-preference){${transitionRules(transition)}}`;
  return transitionRoot(style, transitionLayer(previous, 'outgoing', 0) + transitionLayer(current, 'incoming', 1));
}

const morphIdentity = (mark: Mark) => mark.sharedKey ?? mark.targetId;

function isEditorialPhoto(mark: Mark): mark is Extract<Mark, { kind: 'image' }> {
  return mark.kind === 'image' && mark.sharedKey === editorialPhotoKey;
}

function sharedPrimitive(scene: Scene, key: string) {
  const matches = scene.marks.filter((mark) => morphIdentity(mark) === key);
  const mark = matches[0];
  if (matches.length !== 1 || !mark || (mark.opacity ?? 1) !== 1) return;
  if (mark.kind !== 'rect' && mark.kind !== 'ellipse' && mark.kind !== 'image' && mark.kind !== 'text') return;
  if (mark.kind === 'text' && (!mark.sharedKey || mark.truncated)) return;
  if (mark.kind === 'image' && mark.crop) return;
  if (isEditorialPhoto(mark) && (mark.maskRadius || mark.maskCircle || mark.maskShape)) return;
  const bounds = markBounds(mark);
  if (bounds.width <= 0 || bounds.height <= 0) return;
  const place = scene.marks.indexOf(mark);
  const potentialOccluders = isEditorialPhoto(mark) ? scene.marks.slice(0, place) : scene.marks.slice(place + 1);
  if (potentialOccluders.some((item) => {
    const box = markBounds(item);
    return box.x < bounds.x + bounds.width && box.x + box.width > bounds.x
      && box.y < bounds.y + bounds.height && box.y + box.height > bounds.y;
  })) return;
  return mark;
}

function morphGeometry(mark: NonNullable<ReturnType<typeof sharedPrimitive>>) {
  if (mark.kind === 'text') {
    const { bounds, y, size, text, weight, fontFamily, fill, letterSpacing, tabularNums } = mark;
    return { x: bounds.x, y, width: size, height: size, style: { kind: mark.kind, text, weight, fontFamily, fill, letterSpacing, tabularNums } };
  }
  const { x, y, width, height, ...style } = mark;
  return {
    x, y, width, height, style: isEditorialPhoto(mark)
      ? { kind: mark.kind, assetSha256: mark.assetSha256, fit: mark.fit ?? 'contain' } : style,
  };
}

function flatFill(mark: Mark) {
  if (mark.kind !== 'rect' && mark.kind !== 'ellipse') return undefined;
  if (mark.stroke || (mark.kind === 'rect' && (mark.radius || mark.gradient))) return undefined;
  return /^#[0-9a-f]{6}$/iu.test(mark.fill) ? mark.fill : undefined;
}

/** Match single primitives with explicit scene identities. */
export function renderSharedTransitionSvg(
  previous: Scene, current: Scene, keys: readonly string[],
  transition: TransitionPlayback, resolveImage: ImageResolver,
) {
  const defs: string[] = [];
  const styles: string[] = [];
  const matched = new Set<string>();
  const objects: string[] = [];
  const media: string[] = [];
  const weights = new Set<number>();
  const families = new Set<FontFamily>();
  for (const key of new Set(keys)) {
    const from = sharedPrimitive(previous, key);
    const to = sharedPrimitive(current, key);
    if (!from || !to) continue;
    const { x: fx, y: fy, width: fw, height: fh, style: fromAppearance } = morphGeometry(from);
    const { x: tx, y: ty, width: tw, height: th, style: toAppearance } = morphGeometry(to);
    const fromFill = flatFill(from);
    const toFill = flatFill(to);
    const flat = fromFill !== undefined && toFill !== undefined;
    const photo = isEditorialPhoto(from) && isEditorialPhoto(to);
    if (!flat && !photo && from.kind !== 'text' && (fw !== tw || fh !== th)) continue;
    const appearance = (style: typeof fromAppearance) => JSON.stringify(flat ? { ...style, fill: '' } : style);
    if (appearance(fromAppearance) !== appearance(toAppearance)) continue;
    const index = matched.size;
    const object = svgMark(to, resolveImage, undefined, index, defs);
    if (!object) continue;
    if (to.kind === 'text') {
      weights.add(to.weight ?? 400);
      families.add(to.fontFamily ?? 'sans');
    }
    const label = 'sf-morph-' + index;
    if (photo) {
      // Resize the image viewport so SVG recalculates the crop with the original pixel ratio.
      const frames = transition.incoming.map(({ opacity }) => {
        const lerp = (start: number, end: number) => number(start + (end - start) * opacity);
        return `x:${lerp(fx, tx)}px;y:${lerp(fy, ty)}px;width:${lerp(fw, tw)}px;height:${lerp(fh, th)}px`;
      });
      styles.push(animateRules(label, '.' + label + ' > image', transition.durationMs, frames));
    } else styles.push(animateRules(label, '.' + label, transition.durationMs,
      transition.incoming.map(({ opacity }) => {
        const rest = 1 - opacity;
        const sx = 1 + (fw / tw - 1) * rest;
        const sy = 1 + (fh / th - 1) * rest;
        const x = fx * rest + tx * opacity - tx * sx;
        const y = fy * rest + ty * opacity - ty * sy;
        return `transform:translate(${number(x)}px,${number(y)}px) scale(${number(sx)},${number(sy)})`;
      })));
    if (flat && fromFill !== toFill) {
      styles.push(animateRules(label + '-fill', '.' + label + ' > :is(rect,ellipse)', transition.durationMs,
        transition.incoming.map(({ opacity }) => `fill:${mixHex(toFill, fromFill, opacity)}`)));
    }
    const layer = photo ? media : objects;
    layer.push(`<g class="sf-shared ${label}" opacity="0" data-sf-shared="${escape(key)}">${object}</g>`);
    matched.add(key);
  }
  if (!matched.size) return undefined;
  const withoutShared = (scene: Scene) => renderSvg({
    ...scene, background: 'transparent', marks: scene.marks.filter((mark) => !matched.has(morphIdentity(mark) ?? '')),
  }, resolveImage);
  const fadeRules = (role: string, opacityFor: (progress: number) => number) => animateRules(
    `sf-morph-${role}`, `.sf-${role}`, transition.durationMs,
    transition.incoming.map(({ opacity }) => `opacity:${number(opacityFor(opacity))}`),
  );
  const style = (weights.size ? embeddedTypography(weights, families) : '') + '@media(prefers-reduced-motion:no-preference){'
    + fadeRules('morph-background', (progress) => progress)
    + fadeRules('outgoing', (progress) => Math.max(0, 1 - 2 * progress))
    + fadeRules('incoming', (progress) => Math.max(0, 2 * progress - 1))
    + `.sf-shared{opacity:1;transform-box:view-box;transform-origin:0 0}${styles.join('')}`
    + `@keyframes sf-morph-final{from{opacity:0}to{opacity:1}}.sf-final{animation:sf-morph-final ${transition.durationMs}ms steps(1,end) both}}`;
  const content = `<title>${escape(current.title)}</title><defs>${defs.join('')}</defs><rect width="1920" height="1080" fill="${escape(previous.background)}"/>`
    + `<rect class="sf-morph-background" opacity="0" width="1920" height="1080" fill="${escape(current.background)}"/>`
    + media.join('')
    + `${transitionLayer(withoutShared(previous), 'outgoing', 0)}${transitionLayer(withoutShared(current), 'incoming', 0)}`
    + objects.join('') + transitionLayer(renderSvg(current, resolveImage), 'final', 1);
  return transitionRoot(style, content);
}
