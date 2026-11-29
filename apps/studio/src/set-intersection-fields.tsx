import type { SmartItem, VisualData } from '@slideforge/contracts';
import { useLocale } from './locale';

type Intersections = NonNullable<VisualData['venn']>['intersections'];

export function SetIntersectionFields({ items, intersections, change }: {
  items: SmartItem[];
  intersections: Intersections;
  change: (intersections: Intersections) => void;
}) {
  const { t } = useLocale();
  const itemIds = new Set(items.map(({ id }) => id));
  function update(index: number, patch: Partial<Intersections[number]>) {
    change(intersections.map((value, position) => position === index ? { ...value, ...patch } : value));
  }
  return <>
    {intersections.map(({ label, setIds }, index) => <fieldset className="flowchart-record" key={index}>
      <legend>{t('Intersection {number}', { number: index + 1 })}</legend>
      <label>{t('Shared membership label')}<input required maxLength={120} pattern=".*\S.*" value={label}
        onChange={(event) => update(index, { label: event.target.value })} /></label>
      {items.map(({ id, title }, position) => <label className="set-member" key={id}>
        <input type="checkbox" checked={setIds.includes(id)} onChange={(event) => update(index, {
          setIds: event.target.checked ? [...setIds, id] : setIds.filter((set) => set !== id),
        })} />
        {title.trim() || t('Set {number}', { number: position + 1 })}
      </label>)}
      {setIds.some((id) => !itemIds.has(id)) && <button type="button" className="secondary"
        onClick={() => update(index, { setIds: setIds.filter((id) => itemIds.has(id)) })}>{t('Remove missing sets')}</button>}
      <button type="button" className="secondary"
        onClick={() => change(intersections.filter((_, position) => position !== index))}>{t('Remove intersection')}</button>
    </fieldset>)}
    {items.length >= 2 && <button type="button" className="secondary" disabled={intersections.length >= 12}
      onClick={() => change([...intersections, { setIds: [], label: '' }])}>{t('Add intersection')}</button>}
  </>;
}
