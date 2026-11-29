import { validWaterfallOrder, waterfallStages, type Slide, type WaterfallStages } from '@slideforge/contracts';
import { useLocale } from './locale';

const kinds = [
  ['opening', 'Opening amount'], ['change', 'Change'],
  ['subtotal', 'Subtotal'], ['total', 'Closing total'],
] as const;
type StageKind = WaterfallStages[number]['kind'];
type DraftStage = { kind: StageKind; label: string; value: string };

export function waterfallDraft(slide: Slide): DraftStage[] {
  return waterfallStages(slide).map((stage) => ({
    kind: stage.kind, label: stage.label, value: 'value' in stage ? String(stage.value) : '',
  }));
}

export function serializeWaterfall(stages: DraftStage[]): WaterfallStages {
  return stages.map(({ kind, label, value }) =>
    kind === 'opening' || kind === 'change' ? { kind, label, value: Number(value) } : { kind, label });
}

export function WaterfallFields({ stages, change }: {
  stages: DraftStage[];
  change: (draft: DraftStage[]) => void;
}) {
  const { t } = useLocale();
  function update(index: number, patch: Partial<DraftStage>) {
    change(stages.map((stage, position) => position === index ? { ...stage, ...patch } : stage));
  }
  function add() {
    const stop = stages.at(-1)?.kind === 'total' ? stages.length - 1 : stages.length;
    const entry: DraftStage = { label: '', value: '', kind: stages.length ? 'change' : 'opening' };
    change([...stages.slice(0, stop), entry, ...stages.slice(stop)]);
  }

  return <fieldset className="motion-fields">
    <legend>{t('Waterfall stages')}</legend>
    {stages.map((stage, index) => <fieldset className="flowchart-record" key={index}>
      <legend>{t('Stage {number}', { number: index + 1 })}</legend>
      <label>{t('Stage label')}<input required maxLength={120} pattern=".*\S.*" value={stage.label}
        onChange={(event) => update(index, { label: event.target.value })} /></label>
      <label>{t('Stage type')}<select value={stage.kind} onChange={(event) => {
        const kind = kinds.find(([kind]) => kind === event.target.value)?.[0];
        if (kind) update(index, { kind });
      }}>
        {kinds.map(([kind, label]) => <option key={kind} value={kind} disabled={
          (kind === 'opening' && index !== 0) || ((kind === 'subtotal' || kind === 'total') && index === 0) ||
          (kind === 'total' && index !== stages.length - 1)
        }>{t(label)}</option>)}
      </select></label>
      {stage.kind === 'opening' || stage.kind === 'change'
        ? <label>{t('Value')}<input required type="number" min={-1e12} max={1e12} step="any" value={stage.value}
          onChange={(event) => update(index, { value: event.target.value })} /></label>
        : <span className="muted">{t('Calculated from preceding stages')}</span>}
      <button type="button" className="secondary" onClick={() => change(stages.filter((_, position) => position !== index))}>
        {t('Remove stage')}
      </button>
    </fieldset>)}
    <button type="button" className="secondary" disabled={stages.length >= 12} onClick={add}>{t('Add stage')}</button>
    {!validWaterfallOrder(stages) && <p role="status">{t('A subtotal or total must follow a numeric stage.')}</p>}
  </fieldset>;
}
