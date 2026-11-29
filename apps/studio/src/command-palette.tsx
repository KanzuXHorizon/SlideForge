import { useEffect, useState } from 'react';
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

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;
  const q = query.trim().toLowerCase();
  const matched = actions.filter((a) => !q || a.label.toLowerCase().includes(q) || a.category.toLowerCase().includes(q));

  return (
    <div className="palette-backdrop" role="presentation" onClick={onClose}>
      <div
        className="palette-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={t('Command palette')}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="palette-head">
          <input
            autoFocus
            type="search"
            aria-label={t('Command palette')}
            placeholder={t('Search commands…')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button type="button" className="secondary" onClick={onClose}>{t('Close')}</button>
        </div>
        <ul className="palette-list">
          {matched.slice(0, 12).map((act) => (
            <li key={act.id}>
              <button type="button" onClick={() => { act.run(); onClose(); }}>
                <span>{act.label}</span>
                <small className="muted">{act.category}</small>
              </button>
            </li>
          ))}
          {matched.length === 0 && <li className="muted palette-empty">{t('No matching slides.')}</li>}
        </ul>
      </div>
    </div>
  );
}

export function buildPaletteThemes(
  themes: readonly ThemeListing[],
  apply: (theme: ThemeListing) => void,
): PaletteAction[] {
  return themes.map((theme) => ({
    id: `theme:${theme.id}`,
    label: `Theme: ${theme.name}`,
    category: 'Design',
    run: () => apply(theme),
  }));
}
