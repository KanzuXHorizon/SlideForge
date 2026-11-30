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
const cropLabels = ['Left crop (%)', 'Top crop (%)', 'Right crop (%)', 'Bottom crop (%)'] as const;
const imageTypes = 'image/png,image/jpeg,image/webp,image/svg+xml';
const fullCrop = { x: 0, y: 0, width: 1, height: 1 };

function cropMargins({ x, y, width, height }: NonNullable<EditableShape['crop']>) {
  return [x, y, 1 - x - width, 1 - y - height].map((fraction) => String(Math.max(0, Number((fraction * 100).toFixed(8)))));
}

type ShapeEdit = Pick<EditableShape, 'geometry' | 'fill' | 'alt' | 'crop'>;

function ShapeFields({ item, disabled, onDirty, save, previewCrop, remove }: {
  item: EditableShape; disabled: boolean; onDirty: (dirty: boolean) => void;
  save: (edit: ShapeEdit) => Promise<boolean>;
  previewCrop: (crop: NonNullable<EditableShape['crop']>) => Promise<string | undefined>;
  remove: () => void;
}) {
  const { t } = useLocale();
  const [geometry, setGeometry] = useState(() => ({
    x: String(item.geometry.x), y: String(item.geometry.y), width: String(item.geometry.width), height: String(item.geometry.height),
  }));
  const [fill, setFill] = useState(item.fill);
  const [alt, setAlt] = useState(item.alt ?? '');
  const baseline = cropMargins(item.crop ?? fullCrop);
  const [margins, setMargins] = useState(baseline);
  const [preview, setPreview] = useState<{ key: string; svg?: string; error?: boolean }>();
  const [previewBusy, setPreviewBusy] = useState(false);
  const [left, top, right, bottom] = margins.map(Number) as [number, number, number, number];
  const validCrop = margins.every((value) => value !== '' && Number(value) >= 0) && left + right < 100 && top + bottom < 100;
  const crop = { x: left / 100, y: top / 100, width: (100 - left - right) / 100, height: (100 - top - bottom) / 100 };
  const cropDirty = margins.some((value, index) => value !== baseline[index]);
  const previewKey = margins.join(',');
  const dirty = fields.some(({ id }) => geometry[id] !== String(item.geometry[id])) || fill !== item.fill ||
    alt !== (item.alt ?? '') || cropDirty;
  useEffect(() => {
    onDirty(dirty);
    if (!dirty) return;
    const retain = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', retain);
    return () => window.removeEventListener('beforeunload', retain);
  }, [dirty, onDirty]);

  async function apply(event: FormEvent) {
    event.preventDefault();
    if (dirty && validCrop && !disabled) await save({
      geometry: { x: Number(geometry.x), y: Number(geometry.y), width: Number(geometry.width), height: Number(geometry.height) },
      fill, ...(alt !== (item.alt ?? '') ? { alt } : {}), ...(cropDirty ? { crop } : {}),
    });
  }

  async function showCrop() {
    setPreviewBusy(true);
    setPreview(undefined);
    try {
      const svg = await previewCrop(crop);
      setPreview({ key: previewKey, svg, error: !svg });
    } catch {
      setPreview({ key: previewKey, error: true });
    } finally {
      setPreviewBusy(false);
    }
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
      {item.shape === 'image' && <>
        <label>{t('Alternative text')}<input type="text" maxLength={400} value={alt} onChange={(event) => setAlt(event.target.value)} /></label>
        <fieldset className="motion-fields">
          <legend>{t('Crop image')}</legend>
          <div className="shape-coordinates">
            {cropLabels.map((label, index) => <label key={label}>{t(label)}
              <input type="number" required min={0} max={99.99999999} step="any" value={margins[index]}
                onChange={(event) => setMargins((values) => values.map((value, i) => i === index ? event.target.value : value))} />
            </label>)}
          </div>
          {!validCrop && <p className="problem" role="status">{t('Leave a visible area in the image.')}</p>}
          <div className="crop-actions">
            <button type="button" className="secondary" disabled={!validCrop || previewBusy} onClick={() => { void showCrop(); }}>
              {t(previewBusy ? 'Rendering preview…' : 'Preview crop')}
            </button>
            <button type="button" className="secondary" onClick={() => setMargins(cropMargins(fullCrop))}>{t('Reset crop')}</button>
          </div>
          {preview?.key === previewKey && preview.error && <p className="problem" role="alert">{t('Could not preview the crop.')}</p>}
          {preview?.key === previewKey && preview.svg && <img className="crop-preview"
            src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(preview.svg)}`} alt={t('Crop preview')} />}
        </fieldset>
      </>}
      <button className="secondary" disabled={!dirty || !validCrop}>{t(item.shape === 'image' ? 'Save image' : 'Save shape')}</button>
      <button className="secondary" type="button" disabled={dirty} onClick={remove}>{t(item.shape === 'image' ? 'Remove image' : 'Remove shape')}</button>
    </fieldset>
  </form>;
}

export function ShapePanel({ slide, revision, disabled, editing, onDirty, submit, insertImage, replaceImage, previewCrop }: {
  slide: Slide; revision: number; disabled: boolean; editing: boolean; onDirty: (dirty: boolean) => void;
  submit: (commands: SlideCommand[]) => Promise<boolean>;
  insertImage: (file: File, id: string) => Promise<boolean>;
  replaceImage: (file: File, id: string) => Promise<boolean>;
  previewCrop: (id: string, crop: NonNullable<EditableShape['crop']>) => Promise<string | undefined>;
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
        accept={imageTypes} onChange={(event) => setImage(event.target.files?.[0])} /></label>
      <button type="button" className="secondary" disabled={full || !image} onClick={() => { void addImage(); }}>{t('Insert image')}</button>
      {current && <label>{t('Selected shape')}<select value={current.id} onChange={(event) => setSelected(event.target.value)}>
        {slide.shapes?.map(({ id, shape }, index) =>
          <option key={id} value={id}>{index + 1}. {t(shapeLabels[shape])}</option>)}
      </select></label>}
    </fieldset>
    {current && <ShapeFields key={current.id + ':' + revision} item={current}
      disabled={disabled || Boolean(current.locked || slide.lockedElements?.includes(current.id))} onDirty={onDirty}
      previewCrop={(crop) => previewCrop(current.id, crop)}
      save={({ geometry, fill, crop, alt }) => {
        const target = { slideId: slide.id, elementId: current.id };
        const commands: SlideCommand[] = [{ operation: 'updateTransform', ...target, geometry }];
        if (crop) commands.push({ operation: 'updateImageCrop', ...target, crop });
        if (current.shape !== 'image' || alt !== undefined) commands.push({ operation: 'updateStyle', ...target, fill, alt });
        return submit(commands);
      }}
      remove={() => { void submit([{ operation: 'removeElement', slideId: slide.id, elementId: current.id }]); }} />}
    {current?.shape === 'image' && <ReplaceImageForm key={current.id} disabled={disabled || editing ||
      Boolean(current.locked || slide.lockedElements?.includes(current.id))} apply={(file) => replaceImage(file, current.id)} />}
  </details>;
}

function ReplaceImageForm({ disabled, apply }: { disabled: boolean; apply: (file: File) => Promise<boolean> }) {
  const { t } = useLocale();
  const [file, setFile] = useState<File>();
  async function replace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (file && await apply(file)) {
      form.reset();
      setFile(undefined);
    }
  }
  return <form className="replace-image" onSubmit={replace}>
    <fieldset className="motion-fields" disabled={disabled}>
      <label>{t('Replacement image file')}<input type="file" accept={imageTypes}
        onChange={(event) => setFile(event.target.files?.[0])} /></label>
      <button className="secondary" disabled={!file}>{t('Replace image')}</button>
    </fieldset>
  </form>;
}
