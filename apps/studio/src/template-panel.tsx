import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import type { Slide, SmartItem, TemplateChoice, TemplateListing } from '@slideforge/contracts';
import { listTemplates } from './client';
import { useLocale } from './locale';

export function TemplatePanel({ slide, disabled, onDirty, save }: {
  slide: Slide;
  disabled: boolean;
  onDirty: (dirty: boolean) => void;
  save: (template: TemplateChoice, items: SmartItem[]) => Promise<unknown>;
}) {
  const { t } = useLocale();
  const initial: TemplateChoice = slide.template ?? { id: 'standard' };
  const [config, setConfig] = useState<TemplateChoice>(initial);
  const [items, setItems] = useState(slide.items ?? []);
  const [options, setOptions] = useState<TemplateListing[]>();
  const [loadError, setLoadError] = useState(false);
  const [open, setOpen] = useState(false);
  const current = options?.find(({ id }) => id === config.id);
  const dirty = JSON.stringify(config) !== JSON.stringify(initial) || JSON.stringify(items) !== JSON.stringify(slide.items ?? []);
  const overLimit = items.length > (current?.maxItems ?? 0);

  useEffect(() => {
    if (!open || options) return;
    let cancelled = false;
    listTemplates().then((result) => {
      if (!cancelled) setOptions(result);
    }).catch(() => { if (!cancelled) setLoadError(true); });
    return () => { cancelled = true; };
  }, [open, options]);

  useEffect(() => {
    onDirty(dirty);
    if (!dirty) return;
    const retain = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', retain);
    return () => window.removeEventListener('beforeunload', retain);
  }, [dirty, onDirty]);

  function modify(id: string, property: 'title' | 'body', value: string) {
    setItems((previous) => previous.map((item) => item.id === id ? { ...item, [property]: value } : item));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (current && dirty && !overLimit && !disabled) await save(config, items);
  }

  return <details className="motion-details" onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary>{t("Template and content groups")}</summary>
    {loadError && <p role="alert">Could not load the template catalog.</p>}
    {!options && open && !loadError && <p>{t("Loading templates…")}</p>}
    {options && <form onSubmit={submit}>
      <fieldset disabled={disabled} className="motion-fields">
        <label>{t("Slide template")}<select value={config.id} onChange={(event) => {
          const next = options.find(({ id }) => id === event.target.value);
          if (next) setConfig(next.id === 'list' || next.id === 'textlist' ? { id: next.id, columns: 1, marker: 'bullet' } : { id: next.id });
        }}>
          {options.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </select></label>
        {(config.id === 'list' || config.id === 'textlist') && <>
          <label>{t("Columns")}<input type="number" required min={1} max={3} value={config.columns}
            onChange={(event) => setConfig({ ...config, columns: Number(event.target.value) })} /></label>
          <label>{t("List marker")}<select value={config.marker} onChange={(event) => {
            const value = event.target.value;
            if (value === 'bullet' || value === 'number' || value === 'check') setConfig({ ...config, marker: value });
          }}>
            <option value="bullet">{t("Bullet")}</option><option value="number">{t("Number")}</option><option value="check">{t("Check")}</option>
          </select></label>
        </>}
        {overLimit && <p className="problem">This template supports up to {current?.maxItems} groups. Remove groups or choose a different template.</p>}
        {items.map((item, index) => <fieldset key={item.id} className="template-item">
          <legend>Group {index + 1}</legend>
          <label>Group {index + 1} heading<input required maxLength={100} value={item.title}
            onChange={(event) => modify(item.id, 'title', event.target.value)} /></label>
          <label>Group {index + 1} details<textarea rows={2} maxLength={240} value={item.body}
            onChange={(event) => modify(item.id, 'body', event.target.value)} /></label>
          {config.id === 'icon-grid' && <label>Group {index + 1} icon<select value={item.icon ?? 'circle'} onChange={(event) => {
            const icon = event.target.value;
            if (icon === 'circle' || icon === 'check' || icon === 'diamond') {
              setItems((previous) => previous.map((entry) => entry.id === item.id ? { ...entry, icon } : entry));
            }
          }}><option value="circle">Circle</option><option value="check">{t("Check")}</option><option value="diamond">Diamond</option></select></label>}
          <button type="button" className="secondary" onClick={() => setItems((previous) => previous.filter(({ id }) => id !== item.id))}>Remove group {index + 1}</button>
        </fieldset>)}
        {current && current.maxItems > 0 && <button type="button" className="secondary" disabled={items.length >= current.maxItems}
          onClick={() => setItems((previous) => [...previous, { id: crypto.randomUUID(), title: '', body: '' }])}>{t("Add group")}</button>}
        <button className="secondary" disabled={!dirty || !current || overLimit}>{t("Apply template")}</button>
      </fieldset>
    </form>}
  </details>;
}
