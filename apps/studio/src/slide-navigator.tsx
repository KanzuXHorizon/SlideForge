import { useEffect, useRef, useState } from 'react';
import type { FormEvent, MouseEvent } from 'react';
import type { Deck, Slide, SlideCommand } from '@slideforge/contracts';
import { svgUrl } from './client';
import { useLocale } from './locale';
import { CopySlidesDialog } from './copy-slides-dialog';

export type NavigationMode = 'rail' | 'outline' | 'grid';
const displayModes: Array<{ id: NavigationMode; label: 'Rail' | 'Outline' | 'Grid' }> = [
  { id: 'rail', label: 'Rail' }, { id: 'outline', label: 'Outline' }, { id: 'grid', label: 'Grid' },
];

export function SlideNavigator({ deck, active, selected, disabled, hidden, mode, setMode, select, submit }: {
  deck: Deck;
  active: Slide[];
  selected: string;
  disabled: boolean;
  hidden: boolean;
  mode: NavigationMode;
  setMode: (mode: NavigationMode) => void;
  select: (id: string) => void;
  submit: (commands: SlideCommand[]) => Promise<boolean>;
}) {
  const { t } = useLocale();
  const viewport = useRef<HTMLDivElement>(null);
  const [windowSize, setWindowSize] = useState({ width: 0, height: 600 });
  const [scrollTop, setScrollTop] = useState(0);
  const [query, setQuery] = useState('');
  const [jump, setJump] = useState('');
  const [showTrash, setShowTrash] = useState(false);
  const [copyIds, setCopyIds] = useState<string[]>();
  const copyTrigger = useRef<HTMLButtonElement>(null);
  const [selection, setSelection] = useState<Set<string>>(() => new Set());
  const anchor = useRef(selected);
  const needle = query.trim().toLocaleLowerCase();
  const records = active.map((slide, index) => ({ slide, number: index + 1 }));
  const found = needle
    ? records.filter(({ slide }) => [slide.title, slide.body].some((value) => value.toLocaleLowerCase().includes(needle)))
    : records;

  const columns = mode === 'grid' ? Math.max(1, Math.floor(windowSize.width / 172)) : 1;
  const rowHeight = mode === 'outline' ? 43 : mode === 'grid' ? 148 : 128;
  const rows = Math.ceil(found.length / columns);
  const start = Math.min(rows, Math.max(0, Math.floor(scrollTop / rowHeight) - 3));
  const end = Math.min(rows, start + Math.ceil(windowSize.height / rowHeight) + 7);
  const visible = found.slice(start * columns, end * columns);
  const viewportSelection = found.findIndex(({ slide }) => slide.id === selected);
  const selectedIndex = active.findIndex(({ id }) => id === selected);
  const current = active[selectedIndex];
  const checked = selection.size ? active.filter(({ id }) => selection.has(id)) : current ? [current] : [];

  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWindowSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  function reveal(index: number) {
    const element = viewport.current;
    if (!element || index < 0) return;
    const top = Math.floor(index / columns) * rowHeight;
    if (top < element.scrollTop || top + rowHeight > element.scrollTop + windowSize.height) {
      element.scrollTop = top;
      setScrollTop(top);
    }
  }

  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const top = viewportSelection < 0 ? 0 : Math.floor(viewportSelection / columns) * rowHeight;
    if (top < element.scrollTop || top + rowHeight > element.scrollTop + element.clientHeight || needle) {
      element.scrollTop = top;
      setScrollTop(element.scrollTop);
    } else {
      setScrollTop(element.scrollTop);
    }
  }, [mode, columns, rowHeight, selected, needle, found.length, viewportSelection]);

  function click(event: MouseEvent, id: string) {
    if (disabled) return;
    if (event.shiftKey) {
      const base = active.findIndex((slide) => slide.id === anchor.current);
      const next = active.findIndex((slide) => slide.id === id);
      if (base >= 0) setSelection(new Set(active.slice(Math.min(base, next), Math.max(base, next) + 1).map((slide) => slide.id)));
    } else if (event.ctrlKey || event.metaKey) {
      setSelection((previous) => {
        const next = new Set(previous.size ? previous : [selected]);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      });
      anchor.current = id;
    } else {
      setSelection(new Set());
      anchor.current = id;
    }
    select(id);
  }

  async function insert(duplicate: boolean) {
    const id = crypto.randomUUID();
    const command: SlideCommand = duplicate && current
      ? { operation: 'duplicateSlide', slideId: current.id, newSlideId: id }
      : { operation: 'addSlide', slideId: id, afterId: current?.id };
    if (await submit([command])) {
      setQuery('');
      setSelection(new Set());
      select(id);
    }
  }

  function move(direction: -1 | 1) {
    if (!current) return;
    const destination = selectedIndex + direction;
    if (destination < 0 || destination >= active.length) return;
    const order = active.map(({ id }) => id);
    const [id] = order.splice(selectedIndex, 1);
    order.splice(destination, 0, id!);
    void submit([{ operation: 'reorderSlides', order }]);
  }

  function jumpTo(event: FormEvent) {
    event.preventDefault();
    const index = Number(jump) - 1;
    const target = active[index];
    if (disabled || !target) return;
    setSelection(new Set());
    select(target.id);
    setQuery('');
    reveal(index);
  }

  return <nav className="rail" aria-label={t("Slides")} hidden={hidden}>
    <div className="nav-options">
      <div className="nav-modes" role="group" aria-label={t("Slide navigation view")}>
        {displayModes.map(({ id, label }) => <button key={id} className="nav-mode" type="button" aria-pressed={mode === id} onClick={() => setMode(id)}>{t(label)}</button>)}
      </div>
      <button className="secondary nav-add" type="button" disabled={disabled || deck.slides.length >= 200} onClick={() => { void insert(false); }}>{t("New slide")}</button>
      <label className="sr-only" htmlFor="slide-search">{t("Search slides")}</label>
      <input id="slide-search" placeholder={t("Search slides")} value={query} onChange={(event) => {
        setQuery(event.target.value);
        if (viewport.current) viewport.current.scrollTop = 0;
      }} />
      <form className="jump-form" onSubmit={jumpTo}>
        <label className="sr-only" htmlFor="jump-number">{t("Slide number")}</label>
        <input id="jump-number" placeholder={t("Slide #")} min={1} max={active.length} required type="number" value={jump} onChange={(event) => setJump(event.target.value)} />
        <button className="secondary" disabled={disabled}>{t("Go")}</button>
      </form>
      <details className="slide-actions">
        <summary>{t("Slide actions")}</summary>
        {selection.size > 0 && <p>{t('{count} selected', { count: checked.length })}</p>}
        <button type="button" disabled={disabled || deck.slides.length >= 200} onClick={() => { void insert(true); }}>{t("Duplicate slide")}</button>
        <button ref={copyTrigger} type="button" disabled={disabled || !checked.length || checked.length > 50}
          onClick={() => setCopyIds(checked.map(({ id }) => id))}>{t('Copy to another presentation')}</button>
        <button type="button" disabled={disabled || selectedIndex < 1} onClick={() => move(-1)}>{t("Move earlier")}</button>
        <button type="button" disabled={disabled || selectedIndex >= active.length - 1} onClick={() => move(1)}>{t("Move later")}</button>
        <button type="button" disabled={disabled || checked.length > 40} onClick={() => {
          void submit(checked.map(({ id }) => ({ operation: 'setSlideHidden', slideId: id, hidden: !checked.every((slide) => slide.hidden) })));
        }}>{t(checked.length && checked.every((slide) => slide.hidden) ? 'Show in presentation' : 'Hide in presentation')}</button>
        <button type="button" disabled={disabled || checked.length >= active.length || checked.length > 40} onClick={() => {
          void submit(checked.map(({ id }) => ({ operation: 'trashSlide', slideId: id }))).then((saved) => {
            if (saved) setSelection(new Set());
          });
        }}>{t("Move to trash")}</button>
        <button type="button" onClick={() => setShowTrash((value) => !value)} aria-expanded={showTrash}>{t("Slide trash")}</button>
        {showTrash && <ul className="slide-trash-list">
          {deck.slides.filter(({ trashed }) => trashed).map((slide) => <li key={slide.id}>
            <span>{slide.title || t('Blank slide')}</span> <button type="button" disabled={disabled}
              onClick={() => { void submit([{ operation: 'restoreSlide', slideId: slide.id }]); }}>{t("Restore slide")}</button>
          </li>)}
          {!deck.slides.some(({ trashed }) => trashed) && <li>{t("Trash is empty.")}</li>}
        </ul>}
      </details>
    </div>
    {copyIds && <CopySlidesDialog source={deck} slideIds={copyIds} onClose={() => {
      setCopyIds(undefined);
      copyTrigger.current?.focus();
    }} />}
    <div className="slide-viewport" ref={viewport} onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}>
      {found.length === 0 && <p className="muted">{t("No matching slides.")}</p>}
      <div className="slide-rows" style={{
        gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gridAutoRows: rowHeight,
        paddingTop: start * rowHeight, paddingBottom: (rows - end) * rowHeight,
      }}>
        {visible.map(({ slide, number }) => <button type="button" key={slide.id}
          className={`thumbnail thumb-${mode}`} disabled={disabled && slide.id !== selected}
          aria-current={slide.id === selected ? 'true' : undefined} data-selected={selection.has(slide.id) || undefined}
          onClick={(event) => click(event, slide.id)}>
          {mode !== 'outline' && <img src={`${svgUrl(deck.id, slide.id)}?v=${deck.revision}`} alt="" loading="lazy" />}
          <span>{number}. {slide.title || t('Blank slide')}{slide.hidden && ` (${t('hidden')})`}</span>
        </button>)}
      </div>
    </div>
  </nav>;
}
