import { createHash } from 'node:crypto';
import { imageSize } from 'image-size';
import type { AssetDescriptor } from '@slideforge/contracts';
import { sanitizeSvg } from './svg.js';

export class ImageError extends Error {
  constructor(readonly code: 'IMAGE_LIMIT' | 'IMAGE_UNSUPPORTED') {
    super(code === 'IMAGE_LIMIT' ? 'Image exceeds size limits.' : 'Image type is unsupported.');
  }
}

const mimeTypes = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' } as const;
export const maxImageBytes = 20 * 1024 * 1024;

export function prepareImage(input: Buffer, provenance: AssetDescriptor['provenance'] = 'user-local') {
  if (input.length > maxImageBytes) throw new ImageError('IMAGE_LIMIT');
  const svg = sanitizeSvg(input);
  let bytes: Buffer;
  let mime: AssetDescriptor['mime'];
  let width: number;
  let height: number;
  if (svg) {
    ({ width, height, bytes } = svg);
    mime = 'image/svg+xml';
  } else {
    try {
      const raster = imageSize(input);
      const format = raster.type;
      if (format !== 'png' && format !== 'jpg' && format !== 'webp') throw new ImageError('IMAGE_UNSUPPORTED');
      mime = mimeTypes[format];
      ({ width, height } = raster);
      bytes = Buffer.from(input);
    } catch {
      throw new ImageError('IMAGE_UNSUPPORTED');
    }
  }
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1 ||
      width > 16_384 || height > 16_384 || width * height > 50_000_000) {
    throw new ImageError('IMAGE_LIMIT');
  }
  const descriptor: AssetDescriptor = {
    sha256: createHash('sha256').update(bytes).digest('hex'), mime, width, height, byteLength: bytes.length, provenance,
  };
  return { descriptor, bytes };
}
