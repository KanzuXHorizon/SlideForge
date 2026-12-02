import { useEffect, useRef, useState } from 'react';
import type { ThemeListing } from './client';
import { useLocale } from './locale';

export type PaletteAction = {
  id: string;
  label: string;
  category: string;
  run: () => void;
};

export function CommandPalette({ open, onClose, actions }: {
  open: boolean;
  onClose: () => void;
  actions: readonly PaletteAction[];
}) {
  const { t } = useLocale();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const q = query.trim().toLowerCase();
  const matched = actions.filter((a) => !q || a.label.toLowerCase().includes(q) || a.category.toLowerCase().includes(q)).slice(0, 12);
  const clampedIndex = matched.length > 0 ? Math.min(activeIndex, matched.length - 1) : -1;

  useEffect(() => {
    if (open) {
      previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      inputRef.current?.focus();
      return;
    }
    setQuery('');
    setActiveIndex(0);
    const previous = previousFocusRef.current;
    previousFocusRef.current = null;
    if (previous?.isConnected) {
      requestAnimationFrame(() => previous.focus());
    }
  }, [open]);

  useEffect(() => {
    if (!open || clampedIndex < 0) return;
    const item = matched[clampedIndex];
    if (item) document.getElementById(`palette-item-${item.id}`)?.scrollIntoView({ block: 'nearest' });
  }, [open, clampedIndex, matched]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      } else if (event.key === 'Tab' && dialogRef.current) {
        const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(
          'input, button:not(:disabled), [tabindex]:not([tabindex="-1"])',
        ));
        if (focusable.length === 0) return;
        const first = focusable[0]!;
        const last = focusable[focusable.length - 1]!;
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      } else if (event.key === 'ArrowDown' && matched.length > 0) {
        event.preventDefault();
        setActiveIndex((prev) => (prev + 1) % matched.length);
      } else if (event.key === 'ArrowUp' && matched.length > 0) {
        event.preventDefault();
        setActiveIndex((prev) => (prev - 1 + matched.length) % matched.length);
      } else if (event.key === 'Home' && matched.length > 0) {
        event.preventDefault();
        setActiveIndex(0);
      } else if (event.key === 'End' && matched.length > 0) {
        event.preventDefault();
        setActiveIndex(matched.length - 1);
      } else if (event.key === 'Enter' && clampedIndex >= 0 && matched[clampedIndex]) {
        event.preventDefault();
        matched[clampedIndex].run();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose, matched, clampedIndex]);

  if (!open) return null;

  return (
    <div className="palette-backdrop" role="presentation" onClick={onClose}>
      <div
        ref={dialogRef}
        className="palette-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={t('Command palette')}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="palette-head">
          <input
            ref={inputRef}
            type="search"
            aria-label={t('Command palette')}
            aria-activedescendant={clampedIndex >= 0 ? `palette-item-${matched[clampedIndex]!.id}` : undefined}
            placeholder={t('Search commands…')}
            value={query}
            onChange={(e) => { setQuery(e.target.value); setActiveIndex(0); }}
          />
          <button type="button" className="secondary" onClick={onClose}>{t('Close')}</button>
        </div>
        <ul className="palette-list" role="listbox" aria-label={t('Command palette')}>
          {matched.map((act, index) => (
            <li key={act.id} role="option" aria-selected={index === clampedIndex}>
              <button
                id={`palette-item-${act.id}`}
                type="button"
                className={index === clampedIndex ? 'active' : undefined}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => { act.run(); onClose(); }}
              >
                <span>{act.label}</span>
                <small className="muted">{act.category}</small>
              </button>
            </li>
          ))}
          {matched.length === 0 && <li className="muted palette-empty">{t('No matching slides.')}</li>}
        </ul>
        <div className="palette-foot muted">{t('↑↓ Navigate · Enter Run · Esc Close')}</div>
      </div>
    </div>
  );
}

export function buildPaletteThemes(
  themes: readonly ThemeListing[],
  apply: (theme: ThemeListing) => void,
  translate: (key: 'Design' | 'Theme: {name}', values?: Record<string, string>) => string = (k, v) => v ? k.replace('{name}', v.name ?? '') : k,
): PaletteAction[] {
  return themes.map((theme) => ({
    id: `theme:${theme.id}`,
    label: translate('Theme: {name}', { name: theme.name }),
    category: translate('Design'),
    run: () => apply(theme),
  }));
}
