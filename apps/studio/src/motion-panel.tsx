import { useState } from 'react';
import type { FormEvent } from 'react';
import type { MotionTimeline, MotionTrack, Slide } from '@slideforge/contracts';
import { useLocale } from './locale';

const effects = {
  fade: { property: 'opacity', from: 0, to: 1, label: 'Fade in' },
  move: { property: 'translateX', from: -72, to: 0, label: 'Slide in' },
  reveal: { property: 'clipProgress', from: 0, to: 1, label: 'Reveal' },
} as const;
const names: Record<string, string> = { title: 'Title', body: 'Body', chart: 'Chart', artwork: 'Artwork' };

export function MotionPanel({ slide, disabled, time, seek, save }: {
  slide: Slide;
  disabled: boolean;
  time: number | undefined;
  seek: (time: number | undefined) => void;
  save: (motion: MotionTimeline) => Promise<unknown>;
}) {
  const { t } = useLocale();
  const [target, setTarget] = useState('title');
  const [effect, setEffect] = useState<keyof typeof effects>('fade');
  const [duration, setDuration] = useState('400');
  const stages = slide.motion?.stages ?? [];
  const tracks = slide.motion?.tracks ?? [];
  const entry = stages.find(({ trigger }) => trigger === 'onEnter');
  const targets = [
    slide.title && 'title', slide.body && 'body', slide.rows.length && 'chart', slide.reference?.images?.length && 'artwork',
  ].filter((key): key is string => typeof key === 'string' && Boolean(key));
  const selected = targets.includes(target) ? target : targets[0];
  const duplicate = tracks.some((track) => track.targetId === selected && track.property === effects[effect].property && track.stageId === entry?.id);
  const end = Math.min(120_000, Math.max(400, ...tracks.map(({ durationMs, delayMs, repeat }) => durationMs * (repeat ?? 1) + delayMs)));

  async function add(event: FormEvent) {
    event.preventDefault();
    if (!selected || duplicate || disabled) return;
    const stage = entry ?? { id: crypto.randomUUID(), trigger: 'onEnter' as const };
    const { property, from, to } = effects[effect];
    const track: MotionTrack = {
      id: crypto.randomUUID(), targetId: selected, stageId: stage.id, trigger: 'onEnter', property,
      durationMs: Number(duration), delayMs: 0, easing: 'linear',
      keyframes: [{ offset: 0, value: from }, { offset: 1, value: to }],
    };
    await save({ stages: entry ? stages : [...stages, stage], tracks: [...tracks, track] });
  }

  return <details className="motion-details">
    <summary>{t("Motion preview")}</summary>
    {tracks.length > 0 && <>
      <label>{t('Preview time')}
        <input type="range" min={0} max={end} step={1} value={time ?? end}
          onChange={(event) => seek(Number(event.target.value))} />
      </label>
      <output>{time === undefined ? t('Static view') : `${time} ms`}</output>
      <button className="secondary" type="button" disabled={time === undefined} onClick={() => seek(undefined)}>{t("Static view")}</button>
      <ul className="motion-tracks">
        {tracks.map((track) => <li key={track.id}>
          <span>{names[track.targetId] ?? track.targetId} · {track.property} · {track.durationMs} ms</span>
          <button type="button" disabled={disabled || tracks.some(({ dependsOn }) => dependsOn === track.id)} className="secondary"
            onClick={() => { void save({ stages, tracks: tracks.filter(({ id }) => id !== track.id) }); }}>{t("Remove effect")}</button>
        </li>)}
      </ul>
    </>}
    <form onSubmit={add}>
      <fieldset disabled={disabled || !selected} className="motion-fields">
        <label>{t("Animation target")}<select value={selected ?? ''} onChange={(event) => setTarget(event.target.value)}>
          {targets.map((key) => <option key={key} value={key}>{t(names[key] as 'Title' | 'Body' | 'Chart' | 'Artwork')}</option>)}
        </select></label>
        <label>{t("Animation effect")}<select value={effect} onChange={(event) => {
          const next = event.target.value;
          if (next === 'fade' || next === 'move' || next === 'reveal') setEffect(next);
        }}>
          {Object.entries(effects).map(([id, entry]) => <option key={id} value={id}>{t(entry.label)}</option>)}
        </select></label>
        <label>{t("Duration (ms)")}<input type="number" min={0} max={10_000} required value={duration}
          onChange={(event) => setDuration(event.target.value)} /></label>
        <button className="secondary" disabled={duplicate}>{t("Add animation")}</button>
      </fieldset>
    </form>
  </details>;
}
