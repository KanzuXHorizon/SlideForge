import { TextDecoder } from 'node:util';
import { parseFragment } from 'parse5';
import type { DefaultTreeAdapterTypes } from 'parse5';

type Element = DefaultTreeAdapterTypes.Element;
const namespace = 'http://www.w3.org/2000/svg';
const tags = new Set(['g', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'defs', 'clipPath', 'linearGradient', 'radialGradient', 'stop']);
const names = new Set(['id', 'd', 'points', 'x', 'y', 'width', 'height', 'cx', 'cy', 'r', 'rx', 'ry', 'x1', 'x2', 'y1', 'y2',
  'fx', 'fy', 'transform', 'gradientUnits', 'gradientTransform', 'offset', 'opacity', 'fill', 'fill-rule', 'fill-opacity',
  'clip-rule', 'clip-path', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-linecap', 'stroke-linejoin',
  'stroke-dasharray', 'stroke-dashoffset', 'stroke-miterlimit', 'stop-color', 'stop-opacity']);
const safeValue = /^[0-9A-Za-z_#.,%+() \t\r\n-]{1,12000}$/u;
const color = /^(?:#[a-f0-9]{3,8}|[A-Za-z]+|(?:rgb|rgba)\([0-9,.% ]+\)|url\(#[a-z0-9_-]+\))$/iu;

function escape(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
}

function element(node: DefaultTreeAdapterTypes.ChildNode): node is Element {
  return 'tagName' in node && node.namespaceURI === namespace;
}

function attributes(node: Element) {
  return node.attrs.flatMap(({ name, value, namespace }) => {
    if (namespace || !names.has(name) || !safeValue.test(value)) return [];
    if (['fill', 'stroke', 'stop-color'].includes(name) && !color.test(value)) return [];
    if (name === 'clip-path' && !/^url\(#[A-Za-z0-9_-]+\)$/u.test(value)) return [];
    return [' ' + name + '="' + escape(value) + '"'];
  }).join('');
}

export function sanitizeSvg(input: Uint8Array) {
  if (input.length > 1_048_576) return;
  let source: string;
  try {
    source = new TextDecoder('utf-8', { fatal: true }).decode(input);
  } catch {
    return;
  }
  if (!/^\s*(?:<\?xml[^?]*\?>\s*)?<svg(?:\s|>)/iu.test(source)) return;
  const root = parseFragment(source).childNodes.find((node): node is Element => element(node) && node.tagName === 'svg');
  if (!root) return;
  const get = (name: string) => root.attrs.find((attr) => attr.name === name)?.value;
  const box = get('viewBox')?.trim().split(/[,\s]+/u).map(Number);
  const dimension = (name: string) => {
    const value = get(name);
    return /^\d+(?:\.\d+)?(?:px)?$/u.test(value ?? '') ? Number.parseFloat(value!) : undefined;
  };
  const size = box?.length === 4 && box.every(Number.isFinite) ? box : [0, 0, dimension('width') ?? 0, dimension('height') ?? 0];
  const [x = 0, y = 0, w = 0, h = 0] = size;
  const width = Math.ceil(w);
  const height = Math.ceil(h);
  let count = 0;

  function visit(node: DefaultTreeAdapterTypes.ChildNode, depth: number): string {
    if (!element(node) || !tags.has(node.tagName) || depth > 24 || ++count > 1024) return '';
    const child = node.childNodes.map((value) => visit(value, depth + 1)).join('');
    const tag = node.tagName;
    return '<' + tag + attributes(node) + (child ? '>' + child + '</' + tag + '>' : '/>');
  }
  const body = root.childNodes.map((child) => visit(child, 1)).join('');
  if (!body || count > 1024) return;
  return {
    width,
    height,
    bytes: Buffer.from('<svg xmlns="' + namespace + '" width="' + width + '" height="' + height +
      '" viewBox="' + [x, y, w, h].join(' ') + '"' + attributes(root).replace(/ (?:width|height)="[^"]*"/gu, '') + '>' + body + '</svg>'),
  };
}
