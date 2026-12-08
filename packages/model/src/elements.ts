import { StudioError } from '@slideforge/contracts';
import type { EditableShape, Slide, SlideCommand } from '@slideforge/contracts';

function isLocked(slide: Slide, elementId: string) {
  const shape = slide.shapes?.find(({ id }) => id === elementId);
  return Boolean(shape?.locked || slide.lockedElements?.includes(elementId));
}

export function applyElementCommand(slide: Slide, command: SlideCommand): boolean {
  switch (command.operation) {
    case 'insertElement':
      if ((slide.shapes?.length ?? 0) >= 100 || slide.shapes?.some(({ id }) => id === command.element.id)) {
        throw new StudioError('conflict', 'The shape identity is in use or the slide is full.');
      }
      slide.shapes = [...(slide.shapes ?? []), command.element];
      return true;
    case 'duplicateElement': {
      const source = slide.shapes?.find(({ id }) => id === command.elementId);
      if (!source) throw new StudioError('missing', 'Shape not found.');
      if ((slide.shapes?.length ?? 0) >= 100 || slide.shapes?.some(({ id }) => id === command.newElementId)) {
        throw new StudioError('conflict', 'The target shape identity is in use or the slide is full.');
      }
      const copy: EditableShape = {
        ...structuredClone(source),
        id: command.newElementId,
        geometry: { ...source.geometry, x: source.geometry.x + 24, y: source.geometry.y + 24 },
      };
      slide.shapes = [...(slide.shapes ?? []), copy];
      return true;
    }
    case 'updateTransform': {
      const shape = slide.shapes?.find(({ id }) => id === command.elementId);
      if (!shape) throw new StudioError('missing', 'Shape not found.');
      if (isLocked(slide, command.elementId)) throw new StudioError('conflict', 'This element is locked.');
      shape.geometry = command.geometry;
      if (command.rotationDeg !== undefined) shape.rotationDeg = command.rotationDeg;
      return true;
    }
    case 'updateStyle': {
      const shape = slide.shapes?.find(({ id }) => id === command.elementId);
      if (!shape) throw new StudioError('missing', 'Shape not found.');
      if (isLocked(slide, command.elementId)) throw new StudioError('conflict', 'This element is locked.');
      if (command.fill === undefined && command.alt === undefined && command.text === undefined) {
        throw new StudioError('invalid', 'Provide at least one of fill, alt, or text to update.');
      }
      if (command.alt !== undefined) {
        if (shape.shape !== 'image') throw new StudioError('invalid', 'Alternative text requires an image.');
        if (command.alt.trim()) shape.alt = command.alt;
        else delete shape.alt;
      }
      if (command.text !== undefined) {
        if (shape.shape === 'image') throw new StudioError('invalid', 'Text content cannot be set on an image shape.');
        if (command.text.trim()) shape.text = command.text;
        else delete shape.text;
      }
      if (command.fill !== undefined) shape.fill = command.fill;
      return true;
    }
    case 'removeElement': {
      if (!slide.shapes?.some(({ id }) => id === command.elementId)) throw new StudioError('missing', 'Shape not found.');
      if (isLocked(slide, command.elementId)) throw new StudioError('conflict', 'This element is locked.');
      const tracks = slide.motion?.tracks;
      const removed = tracks?.filter(({ targetId }) => targetId === 'shape:' + command.elementId) ?? [];
      if (tracks?.some(({ dependsOn }) => removed.some(({ id }) => id === dependsOn))) {
        throw new StudioError('conflict', 'Remove dependent motion tracks before deleting this shape.');
      }
      slide.shapes = slide.shapes.filter(({ id }) => id !== command.elementId);
      if (slide.motion) slide.motion.tracks = slide.motion.tracks.filter(({ targetId }) => targetId !== 'shape:' + command.elementId);
      if (slide.lockedElements) slide.lockedElements = slide.lockedElements.filter((id) => id !== command.elementId);
      return true;
    }
    case 'setElementLock': {
      const shape = slide.shapes?.find(({ id }) => id === command.elementId);
      if (!shape) throw new StudioError('missing', 'Shape not found.');
      shape.locked = command.locked;
      const lockedSet = new Set(slide.lockedElements ?? []);
      if (command.locked) lockedSet.add(command.elementId);
      else lockedSet.delete(command.elementId);
      slide.lockedElements = [...lockedSet];
      return true;
    }
    case 'updateImageCrop': {
      const shape = slide.shapes?.find(({ id }) => id === command.elementId);
      if (!shape) throw new StudioError('missing', 'Shape not found.');
      if (isLocked(slide, command.elementId)) throw new StudioError('conflict', 'This element is locked.');
      const { x, y, width, height } = command.crop;
      if (shape.shape !== 'image' || x + width > 1 + 1e-10 || y + height > 1 + 1e-10) {
        throw new StudioError('invalid', 'Crop must be inside the image frame.');
      }
      shape.crop = command.crop;
      return true;
    }
    case 'replaceAsset': {
      const shape = slide.shapes?.find(({ id }) => id === command.elementId);
      if (!shape) throw new StudioError('missing', 'Shape not found.');
      if (isLocked(slide, command.elementId)) throw new StudioError('conflict', 'This element is locked.');
      if (shape.shape !== 'image') throw new StudioError('invalid', 'Asset replacement requires an image.');
      shape.assetSha256 = command.assetSha256;
      return true;
    }
    case 'groupElements': {
      const shapes = slide.shapes ?? [];
      if (!command.elementIds.every((id) => shapes.some((s) => s.id === id))) {
        throw new StudioError('missing', 'One or more shapes to group were not found.');
      }
      for (const s of shapes) if (command.elementIds.includes(s.id)) s.groupId = command.groupId;
      slide.groups = [...(slide.groups ?? []).filter((g) => g.id !== command.groupId), { id: command.groupId, elementIds: command.elementIds }];
      return true;
    }
    case 'ungroupElements': {
      for (const s of slide.shapes ?? []) if (s.groupId === command.groupId) delete s.groupId;
      slide.groups = (slide.groups ?? []).filter((g) => g.id !== command.groupId);
      return true;
    }
    case 'reorderLayers': {
      const shapes = slide.shapes ?? [];
      const byId = new Map(shapes.map((s) => [s.id, s]));
      if (command.order.length !== shapes.length || new Set(command.order).size !== shapes.length || command.order.some((id) => !byId.has(id))) {
        throw new StudioError('invalid', 'Layer order must contain every element on the slide once.');
      }
      slide.shapes = command.order.map((id) => byId.get(id)!);
      return true;
    }
    case 'alignElements': {
      const selected = (slide.shapes ?? []).filter((s) => command.elementIds.includes(s.id));
      if (selected.length !== command.elementIds.length) throw new StudioError('missing', 'Element to align was not found.');
      if (selected.some((s) => isLocked(slide, s.id))) throw new StudioError('conflict', 'Cannot align locked elements.');
      const minX = Math.min(...selected.map((s) => s.geometry.x));
      const maxX = Math.max(...selected.map((s) => s.geometry.x + s.geometry.width));
      const minY = Math.min(...selected.map((s) => s.geometry.y));
      const maxY = Math.max(...selected.map((s) => s.geometry.y + s.geometry.height));
      for (const s of selected) {
        if (command.align === 'left') s.geometry.x = minX;
        else if (command.align === 'right') s.geometry.x = maxX - s.geometry.width;
        else if (command.align === 'center') s.geometry.x = (minX + maxX) / 2 - s.geometry.width / 2;
        else if (command.align === 'top') s.geometry.y = minY;
        else if (command.align === 'bottom') s.geometry.y = maxY - s.geometry.height;
        else if (command.align === 'middle') s.geometry.y = (minY + maxY) / 2 - s.geometry.height / 2;
      }
      return true;
    }
    case 'distributeElements': {
      const selected = (slide.shapes ?? []).filter((s) => command.elementIds.includes(s.id));
      if (selected.length !== command.elementIds.length) throw new StudioError('missing', 'Element to distribute was not found.');
      if (selected.some((s) => isLocked(slide, s.id))) throw new StudioError('conflict', 'Cannot distribute locked elements.');
      if (command.axis === 'horizontal') {
        selected.sort((a, b) => a.geometry.x - b.geometry.x);
        const start = selected[0]!.geometry.x;
        const end = selected.at(-1)!.geometry.x;
        const step = (end - start) / (selected.length - 1);
        selected.forEach((s, idx) => { s.geometry.x = Math.round(start + idx * step); });
      } else {
        selected.sort((a, b) => a.geometry.y - b.geometry.y);
        const start = selected[0]!.geometry.y;
        const end = selected.at(-1)!.geometry.y;
        const step = (end - start) / (selected.length - 1);
        selected.forEach((s, idx) => { s.geometry.y = Math.round(start + idx * step); });
      }
      return true;
    }
    default:
      return false;
  }
}
