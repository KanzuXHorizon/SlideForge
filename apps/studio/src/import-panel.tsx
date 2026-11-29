import { useState } from 'react';
import type { FormEvent } from 'react';
import type { Deck } from '@slideforge/contracts';
import { deckUrl } from './client';
import { useLocale } from './locale';

type ImportResult = { deck: Deck; report: { slides: number; limitations?: string[] } | null };
export function ImportPanel() {
  const { t } = useLocale();
  const [file, setFile] = useState<File>();
  const [result, setResult] = useState<ImportResult>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function load(event: FormEvent) {
    event.preventDefault();
    if (!file || busy) return;
    const extension = file.name.split('.').at(-1)?.toLowerCase();
    const kind = extension === 'slideforge' ? 'native' : extension === 'zip' ? 'raw' : extension === 'pptx' ? 'pptx' : null;
    if (!kind) { setError(t('Choose a supported presentation file.')); return; }
    setBusy(true);
    setError('');
    setResult(undefined);
    try {
      const response = await fetch('/api/import/' + kind, {
        method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: file,
      });
      const output = await response.json();
      if (!response.ok) throw new Error(output.error ?? t('Could not import the presentation.'));
      setResult(output);
    } catch (error) {
      setError(error instanceof Error ? error.message : t('Could not import the presentation.'));
    } finally {
      setBusy(false);
    }
  }
  return <details className="outline-create">
    <summary>{t('Import presentation')}</summary>
    <form onSubmit={load}>
      <label>{t('Presentation file')}<input type="file" accept=".slideforge,.zip,.pptx" required onChange={(event) => setFile(event.target.files?.[0])} /></label>
      <button className="secondary" disabled={!file || busy}>{t(busy ? 'Importing…' : 'Import file')}</button>
    </form>
    {error && <p className="problem" role="alert">{error}</p>}
    {result && <>
      <p role="status">{t('Imported {count} slides.', { count: result.report?.slides ?? result.deck.slides.length })}</p>
      {result.report?.limitations && <ul>{result.report.limitations.map((code) => <li key={code}>{code.replaceAll('_', ' ').toLowerCase()}</li>)}</ul>}
      <a className="primary" href={deckUrl(result.deck.id)}>{t('Open imported presentation')}</a>
    </>}
  </details>;
}
