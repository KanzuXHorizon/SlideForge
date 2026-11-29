import { useState } from 'react';
import type { FormEvent } from 'react';
import type { LocaleTag } from '@slideforge/contracts';
import { deckUrl, generateOutline } from './client';
import { useLocale } from './locale';

export function OutlineForm({ title, language }: { title: string; language: LocaleTag }) {
  const { t } = useLocale();
  const [outline, setOutline] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError('');
    try {
      const slides = outline.trim().split(/\r?\n[ \t]*\r?\n/u).map((part) => {
        const [heading = '', ...lines] = part.trim().split(/\r?\n/u);
        const bullets = lines.length > 0 && lines.every((line) => /^[-*] /u.test(line));
        const items = bullets ? lines.map((line) => ({ title: line.slice(2), body: '' })) : [];
        return { title: heading, body: bullets ? '' : lines.join('\n'), items, rows: [], intent: 'auto' as const };
      });
      const result = await generateOutline({ requestId: crypto.randomUUID(), locale: language, title, subtitle: '', slides });
      if (result.status === 'created') location.assign(deckUrl(result.deck.id));
      else setError(t('The outline did not fit the supported layouts.'));
    } catch (error) {
      setError(error instanceof Error ? error.message : t('The outline did not fit the supported layouts.'));
    } finally {
      setPending(false);
    }
  }
  return <details className="outline-create">
    <summary>{t('Create from outline')}</summary>
    <form onSubmit={submit}>
      <label>{t('Slide outline')}<textarea rows={7} maxLength={6000} required value={outline} onChange={(event) => setOutline(event.target.value)} /></label>
      <p className="muted">{t('Separate slides with a blank line. Start each slide with its title.')}</p>
      {error && <p role="alert" className="problem">{error}</p>}
      <button className="primary" disabled={pending || !title.trim()}>{t(pending ? 'Building presentation…' : 'Build presentation offline')}</button>
    </form>
  </details>;
}
