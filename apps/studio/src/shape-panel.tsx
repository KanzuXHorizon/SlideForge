import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { EditableShape, Slide, SlideCommand } from '@slideforge/contracts';
import { useLocale } from './locale';

const fields = [
  { id: 'x', label: 'Horizontal position', min: -1920, max: 3840 },
  { id: 'y', label: 'Vertical position', min: -1080, max: 2160 },
  { id: 'width', label: 'Width', min: 1, max: 3840 },
  { id: 'height', label: 'Height', min: 1, max: 2160 },
] as const;
const insertableShapes = ['rectangle', 'rounded', 'ellipse'] as const;
const shapeLabels = { rectangle: 'Rectangle', rounded: 'Rounded rectangle', ellipse: 'Ellipse', text: 'Text box', image: 'Image' } as const;

function ShapeFields({ item, disabled, onDirty, save, remove }: {
  item: EditableShape; disabled: boolean; onDirty: (dirty: boolean) => void;
  save: (geometry: EditableShape['geometry'], fill: string) => Promise<boolean>;
  remove: () => void;
}) {
  const { t } = useLocale();
  const [geometry, setGeometry] = useState(() => ({
    x: String(item.geometry.x), y: String(item.geometry.y), width: String(item.geometry.width), height: String(item.geometry.height),
  }));
  const [fill, setFill] = useState(item.fill);
  const dirty = fields.some(({ id }) => geometry[id] !== String(item.geometry[id])) || fill !== item.fill;
  useEffect(() => {
    onDirty(dirty);
    if (!dirty) return;
    const retain = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', retain);
    return () => window.removeEventListener('beforeunload', retain);
  }, [dirty, onDirty]);

  async function apply(event: FormEvent) {
    event.preventDefault();
    if (dirty && !disabled) await save({
      x: Number(geometry.x), y: Number(geometry.y), width: Number(geometry.width), height: Number(geometry.height),
    }, fill);
  }
  return <form onSubmit={apply}>
    <fieldset className="motion-fields" disabled={disabled}>
      <div className="shape-coordinates">
        {fields.map(({ id, label, min, max }) => <label key={id}>{t(label)}
          <input type="number" required min={min} max={max} step="any" value={geometry[id]}
            onChange={(event) => setGeometry((value) => ({ ...value, [id]: event.target.value }))} />
        </label>)}
      </div>
      {item.shape !== 'image' && <label>{t('Shape fill')}<input type="color" value={fill.toLowerCase()} onChange={(event) => setFill(event.target.value)} /></label>}
      <button className="secondary" disabled={!dirty}>{t('Save shape')}</button>
      <button className="secondary" type="button" disabled={dirty} onClick={remove}>{t('Remove shape')}</button>
    </fieldset>
  </form>;
}

export function ShapePanel({ slide, revision, disabled, editing, onDirty, submit, insertImage }: {
  slide: Slide; revision: number; disabled: boolean; editing: boolean; onDirty: (dirty: boolean) => void;
  submit: (commands: SlideCommand[]) => Promise<boolean>;
  insertImage: (file: File, id: string) => Promise<boolean>;
}) {
  const { t } = useLocale();
  const [selected, setSelected] = useState(slide.shapes?.[0]?.id);
  const [kind, setKind] = useState<EditableShape['shape']>('rectangle');
  const [image, setImage] = useState<File>();
  const imageInput = useRef<HTMLInputElement>(null);
  const current = slide.shapes?.find(({ id }) => id === selected) ?? slide.shapes?.[0];
  const full = (slide.shapes?.length ?? 0) >= 100;
  async function insert() {
    const id = crypto.randomUUID();
    const element: EditableShape = { id, shape: kind, fill: '#456078', geometry: { x: 80, y: 608, width: 240, height: 120 } };
    if (await submit([{ operation: 'insertElement', slideId: slide.id, element }])) setSelected(id);
  }
  async function addImage() {
    if (!image) return;
    const id = crypto.randomUUID();
    if (await insertImage(image, id)) {
      setSelected(id);
      setImage(undefined);
      if (imageInput.current) imageInput.current.value = '';
    }
  }

  return <details className="motion-details">
    <summary>{t('Shapes and images')}</summary>
    <fieldset className="motion-fields" disabled={disabled || editing}>
      <label>{t('Shape type')}<select value={kind} onChange={(event) => {
        const choice = insertableShapes.find((shape) => shape === event.target.value);
        if (choice) setKind(choice);
      }}>
        {insertableShapes.map((shape) => <option value={shape} key={shape}>{t(shapeLabels[shape])}</option>)}
      </select></label>
      <button type="button" className="secondary" disabled={full} onClick={() => { void insert(); }}>{t('Insert shape')}</button>
      <label>{t('Image file')}<input ref={imageInput} type="file" disabled={full}
        accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={(event) => setImage(event.target.files?.[0])} /></label>
      <button type="button" className="secondary" disabled={full || !image} onClick={() => { void addImage(); }}>{t('Insert image')}</button>
      {current && <label>{t('Selected shape')}<select value={current.id} onChange={(event) => setSelected(event.target.value)}>
        {slide.shapes?.map(({ id, shape }, index) =>
          <option key={id} value={id}>{index + 1}. {t(shapeLabels[shape])}</option>)}
      </select></label>}
    </fieldset>
    {current && <ShapeFields key={current.id + ':' + revision} item={current} disabled={disabled} onDirty={onDirty}
      save={(geometry, fill) => {
        const commands: SlideCommand[] = [{ operation: 'updateTransform', slideId: slide.id, elementId: current.id, geometry }];
        if (current.shape !== 'image') commands.push({ operation: 'updateStyle', slideId: slide.id, elementId: current.id, fill });
        return submit(commands);
      }}
      remove={() => { void submit([{ operation: 'removeElement', slideId: slide.id, elementId: current.id }]); }} />}
  </details>;
}
