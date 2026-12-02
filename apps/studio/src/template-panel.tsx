import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import type { Slide, SmartItem, TemplateChoice, TemplateListing, VisualData } from '@slideforge/contracts';
import { listTemplates, searchIcons, type IconListing } from './client';
import { useLocale } from './locale';
import { SetIntersectionFields } from './set-intersection-fields';

type CategoryKey = 'all' | 'chart' | 'diagram' | 'kpi' | 'editorial' | 'planning' | 'academic';
type Intersections = NonNullable<VisualData['venn']>['intersections'];

function classifyTemplate(tpl: TemplateListing): Exclude<CategoryKey, 'all'> {
  const id = tpl.id;
  if (/chart|line|area|bar|pie|slice|radial|xygraph|heatmap|radar|boxplot|histogram|world_map|wordCloud|compare|visual_percentage/iu.test(id)) return 'chart';
  if (/diagram|venn|swot|pyramid|funnel|target|chevron|circular|hub_and_spoke|flow|timeline|cycle|connection|orgchart|journey|sequence|gears|puzzle|architecture|process|step_boxes/iu.test(id)) return 'diagram';
  if (/big-numbers|action-number|table|dashboard|thermometer|countdown|timer|roi_calculator/iu.test(id)) return 'kpi';
  if (/gantt|calendar|kanban|task/iu.test(id)) return 'planning';
  if (/math|code|research|citation|bilingual|academic-poster/iu.test(id)) return 'academic';
  return 'editorial';
}

export function TemplatePanel({ slide, disabled, onDirty, save }: {
  slide: Slide;
  disabled: boolean;
  onDirty: (dirty: boolean) => void;
  save: (template: TemplateChoice, items: SmartItem[], intersections?: Intersections) => Promise<unknown>;
}) {
  const { locale, t } = useLocale();
  const initial: TemplateChoice = slide.template ?? { id: 'standard' };
  const [config, setConfig] = useState<TemplateChoice>(initial);
  const [items, setItems] = useState(slide.items ?? []);
  const originalIntersections = slide.visualData?.venn?.intersections ?? [];
  const [intersections, setIntersections] = useState(originalIntersections);
  const [options, setOptions] = useState<TemplateListing[]>();
  const [iconSuggestions, setIconSuggestions] = useState<IconListing[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<CategoryKey>('all');
  const [loadError, setLoadError] = useState(false);
  const [open, setOpen] = useState(false);
  const current = options?.find(({ id }) => id === config.id);
  const changedIntersections = JSON.stringify(intersections) !== JSON.stringify(originalIntersections);
  const dirty = JSON.stringify(config) !== JSON.stringify(initial) || JSON.stringify(items) !== JSON.stringify(slide.items ?? []) || changedIntersections;
  const layout = initial.id === config.id ? slide.layout ?? 'default' : 'default';
  const maxItems = current?.itemLimitsByLayout?.[layout] ?? current?.maxItems ?? 0;
  const overLimit = items.length > maxItems;
  const editingIntersections = config.id === 'vennDiagram' || changedIntersections;
  const invalidIntersections = editingIntersections && intersections.some(({ setIds }) =>
    setIds.length < 2 || setIds.length > 4 || setIds.some((id) => !items.some((item) => item.id === id)));

  useEffect(() => {
    if (!open || options) return;
    let cancelled = false;
    listTemplates().then((result) => {
      if (!cancelled) setOptions(result);
    }).catch(() => { if (!cancelled) setLoadError(true); });
    searchIcons('', 30, locale).then((icons) => {
      if (!cancelled) setIconSuggestions(icons);
    }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [open, options, locale]);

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

  function selectTemplate(id: TemplateListing['id']) {
    setConfig(id === 'list' || id === 'textlist' ? { id, columns: 1, marker: 'bullet' } : { id });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (current && dirty && !overLimit && !invalidIntersections && !disabled) {
      await save(config, items, changedIntersections ? intersections : undefined);
    }
  }

  const query = search.trim().toLowerCase();
  const filteredOptions = (options ?? []).filter((opt) => {
    if (category !== 'all' && classifyTemplate(opt) !== category) return false;
    if (!query) return true;
    return opt.label.toLowerCase().includes(query) || opt.id.toLowerCase().includes(query) || (opt.capability ?? '').toLowerCase().includes(query);
  });
  const selectOptions = filteredOptions.some((o) => o.id === config.id) || !current
    ? filteredOptions
    : [current, ...filteredOptions];

  return <details className="motion-details" onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary>{t('Template and content groups')}</summary>
    {loadError && <p role="alert">{t('Could not load the template catalog.')}</p>}
    {!options && open && !loadError && <p>{t('Loading templates…')}</p>}
    {options && <form onSubmit={submit}>
      <fieldset disabled={disabled} className="motion-fields">
        <label>{t('Search templates')}
          <input type="search" value={search} placeholder={t('Search templates')} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <div className="template-categories" role="group" aria-label={t('Search templates')}>
          {([
            { id: 'all', label: 'All categories' },
            { id: 'chart', label: 'Charts' },
            { id: 'diagram', label: 'Diagrams' },
            { id: 'kpi', label: 'KPI & Data' },
            { id: 'editorial', label: 'Editorial' },
            { id: 'planning', label: 'Planning' },
            { id: 'academic', label: 'Academic' },
          ] as const).map((cat) => (
            <button key={cat.id} type="button" className="cat-chip" aria-pressed={category === cat.id}
              onClick={() => setCategory(cat.id)}>
              {t(cat.label)}
            </button>
          ))}
        </div>
        <label>{t('Slide template')}<select value={config.id} onChange={(event) => {
          const next = options.find(({ id }) => id === event.target.value);
          if (next) selectTemplate(next.id);
        }}>
          {selectOptions.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </select></label>
        <div className="template-gallery">
          {filteredOptions.slice(0, 12).map((opt) => (
            <button key={opt.id} type="button" className={`tpl-card${config.id === opt.id ? ' active' : ''}`}
              aria-pressed={config.id === opt.id} onClick={() => selectTemplate(opt.id)}>
              <strong>{opt.label}</strong>
              <small>{opt.capability ?? opt.id}</small>
            </button>
          ))}
        </div>
        {(config.id === 'list' || config.id === 'textlist') && <>
          <label>{t('Columns')}<input type="number" required min={1} max={3} value={config.columns}
            onChange={(event) => setConfig({ ...config, columns: Number(event.target.value) })} /></label>
          <label>{t('List marker')}<select value={config.marker} onChange={(event) => {
            const value = event.target.value;
            if (value === 'bullet' || value === 'number' || value === 'check') setConfig({ ...config, marker: value });
          }}>
            <option value="bullet">{t('Bullet')}</option><option value="number">{t('Number')}</option><option value="check">{t('Check')}</option>
          </select></label>
        </>}
        {overLimit && <p className="problem">{t('This layout supports up to {count} groups.', { count: String(maxItems) })}</p>}
        {items.map((item, index) => <fieldset key={item.id} className="template-item">
          <legend>{t('Group {index}', { index: index + 1 })}</legend>
          <label>{t('Group {index} heading', { index: index + 1 })}<input required maxLength={100} value={item.title}
            onChange={(event) => modify(item.id, 'title', event.target.value)} /></label>
          <label>{t('Group {index} details', { index: index + 1 })}<textarea rows={2} maxLength={240} value={item.body}
            onChange={(event) => modify(item.id, 'body', event.target.value)} /></label>
          {config.id === 'icon-grid' ? <label>{t('Group {index} icon', { index: index + 1 })}<select value={item.icon ?? 'circle'} onChange={(event) => {
            const icon = event.target.value;
            if (icon === 'circle' || icon === 'check' || icon === 'diamond') {
              setItems((previous) => previous.map((entry) => entry.id === item.id ? { ...entry, icon } : entry));
            }
          }}><option value="circle">{t('Circle')}</option><option value="check">{t('Check')}</option><option value="diamond">{t('Diamond')}</option></select></label> : <>
            <label>{t('Group {index} Lucide icon', { index: index + 1 })}
              <input
                list={`lucide-icons-${slide.id}`}
                pattern="[a-z0-9-]*"
                maxLength={64}
                placeholder="book-open"
                value={item.icon ?? ''}
                onChange={(event) => {
                  const val = event.target.value.trim().toLowerCase();
                  if (val.length >= 2) {
                    void searchIcons(val, 20, locale).then(setIconSuggestions).catch(() => undefined);
                  }
                  setItems((previous) => previous.map((entry) => {
                    if (entry.id !== item.id) return entry;
                    if (!val) {
                      const next = { ...entry };
                      delete next.icon;
                      return next;
                    }
                    return { ...entry, icon: val };
                  }));
                }}
              />
            </label>
            <label>{t('Group {index} badge', { index: index + 1 })}
              <input
                maxLength={40}
                value={item.badge ?? ''}
                onChange={(event) => {
                  const val = event.target.value;
                  setItems((previous) => previous.map((entry) => {
                    if (entry.id !== item.id) return entry;
                    if (!val.trim()) {
                      const next = { ...entry };
                      delete next.badge;
                      return next;
                    }
                    return { ...entry, badge: val };
                  }));
                }}
              />
            </label>
            <label>{t('Group {index} emphasis', { index: index + 1 })}
              <select
                value={item.state ?? 'default'}
                onChange={(event) => {
                  const val = event.target.value;
                  if (val === 'default' || val === 'active' || val === 'muted') {
                    setItems((previous) => previous.map((entry) => entry.id === item.id ? { ...entry, state: val } : entry));
                  }
                }}
              >
                <option value="default">{t('Emphasis: default')}</option>
                <option value="active">{t('Emphasis: active focus')}</option>
                <option value="muted">{t('Emphasis: muted')}</option>
              </select>
            </label>
          </>}
          <button type="button" className="secondary" onClick={() => setItems((previous) => previous.filter(({ id }) => id !== item.id))}>Remove group {index + 1}</button>
        </fieldset>)}
        {current && maxItems > 0 && <button type="button" className="secondary" disabled={items.length >= maxItems}
          onClick={() => setItems((previous) => [...previous, { id: crypto.randomUUID(), title: '', body: '' }])}>{t('Add group')}</button>}
        <datalist id={`lucide-icons-${slide.id}`}>
          {iconSuggestions.map((ic) => <option key={ic.id} value={ic.id}>{ic.title}</option>)}
        </datalist>
        {editingIntersections && <SetIntersectionFields items={items} intersections={intersections} change={setIntersections} />}
        {invalidIntersections && <p role="status">{t('Choose at least two existing sets for each intersection.')}</p>}
        <button className="secondary" disabled={!dirty || !current || overLimit || invalidIntersections}>{t('Apply template')}</button>
      </fieldset>
    </form>}
  </details>;
}
